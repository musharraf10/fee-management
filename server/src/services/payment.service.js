import mongoose from 'mongoose';
import FeeRecord from '../models/FeeRecord.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import {
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
} from '../utils/constants.js';
import {
  generatePaymentId,
  generateReceiptNumber,
  generateReversalId,
  generateReversalReceiptNumber,
} from '../utils/generateReceiptId.js';
import { createAuditLog } from './auditLog.service.js';
import { computeFeeStatus, roundCurrency } from './fee.service.js';

/**
 * Recalculates FeeRecord paidAmount, outstandingAmount, and status
 * purely from valid payment transactions in the database inside a session.
 */
export async function recalculateFeeBalance(feeRecordId, session) {
  const feeRecord = await FeeRecord.findById(feeRecordId).session(session);
  if (!feeRecord) {
    throw new ApiError(404, 'Fee record not found.');
  }

  const validPayments = await Payment.find({
    feeRecordId: feeRecord._id,
    type: PAYMENT_TYPE.PAYMENT,
    status: PAYMENT_STATUS.VALID,
  })
    .select('amount')
    .session(session)
    .lean();

  const totalPaid = roundCurrency(
    validPayments.reduce((acc, p) => acc + Number(p.amount || 0), 0)
  );
  const outstanding = Math.max(0, roundCurrency(feeRecord.totalFeeAmount - totalPaid));
  const status = computeFeeStatus({
    totalFeeAmount: feeRecord.totalFeeAmount,
    paidAmount: totalPaid,
    dueDate: feeRecord.dueDate,
  });

  feeRecord.paidAmount = totalPaid;
  feeRecord.outstandingAmount = outstanding;
  feeRecord.status = status;
  await feeRecord.save({ session });

  return feeRecord;
}

export async function recordPaymentTransaction({
  feeRecordId,
  amount,
  paymentMethod,
  transactionReference = '',
  paymentDate = null,
  idempotencyKey = null,
  actor,
  ipAddress = null,
  simulateAuditFailure = false,
}) {
  const normalizedAmount = roundCurrency(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0) {
    throw new ApiError(400, 'Payment amount must be greater than 0.');
  }

  if (idempotencyKey) {
    const existingByKey = await Payment.findOne({ idempotencyKey }).lean();
    if (existingByKey) {
      throw new ApiError(
        409,
        `Duplicate payment submission detected (receipt ${existingByKey.receiptNumber}).`
      );
    }
  }

  const session = await mongoose.startSession();
  let createdPayment;
  let updatedFeeRecord;

  try {
    await session.withTransaction(async () => {
      if (idempotencyKey) {
        const dupInTx = await Payment.findOne({ idempotencyKey }).session(session).lean();
        if (dupInTx) {
          throw new ApiError(
            409,
            `Duplicate payment submission detected (receipt ${dupInTx.receiptNumber}).`
          );
        }
      }

      // Recalculate balance first inside transaction so concurrent updates lock FeeRecord
      const feeRecord = await recalculateFeeBalance(feeRecordId, session);
      const student = await Student.findById(feeRecord.studentId).session(session).lean();

      if (!student) {
        throw new ApiError(404, 'Associated student record not found.');
      }

      if (feeRecord.outstandingAmount <= 0) {
        throw new ApiError(400, 'This monthly fee record is already fully paid.');
      }

      if (normalizedAmount > feeRecord.outstandingAmount) {
        throw new ApiError(
          400,
          `Payment amount (₹${normalizedAmount}) exceeds outstanding balance (₹${feeRecord.outstandingAmount}).`
        );
      }

      const previousFeeState = {
        paidAmount: feeRecord.paidAmount,
        outstandingAmount: feeRecord.outstandingAmount,
        status: feeRecord.status,
      };

      const effectiveDate = paymentDate ? new Date(paymentDate) : new Date();
      if (Number.isNaN(effectiveDate.getTime())) {
        throw new ApiError(400, 'Invalid payment date.');
      }

      const paymentPayload = {
        paymentId: generatePaymentId(),
        receiptNumber: generateReceiptNumber(),
        studentId: student._id,
        feeRecordId: feeRecord._id,
        amount: normalizedAmount,
        paymentMethod,
        transactionReference: String(transactionReference || '').trim(),
        paymentDate: effectiveDate,
        recordedBy: actor._id,
        type: PAYMENT_TYPE.PAYMENT,
        status: PAYMENT_STATUS.VALID,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      };

      const [paymentDoc] = await Payment.create([paymentPayload], { session });
      createdPayment = paymentDoc;

      updatedFeeRecord = await recalculateFeeBalance(feeRecord._id, session);

      if (simulateAuditFailure) {
        throw new Error('Simulated audit log failure');
      }

      await createAuditLog(
        {
          user: actor,
          action: AUDIT_ACTIONS.PAYMENT_CREATE,
          module: AUDIT_MODULES.PAYMENT,
          description: `Recorded ${paymentMethod} payment of ₹${normalizedAmount} for ${student.rollNumber} (${paymentDoc.receiptNumber})`,
          recordId: paymentDoc._id,
          previousValues: previousFeeState,
          newValues: {
            paymentId: paymentDoc.paymentId,
            receiptNumber: paymentDoc.receiptNumber,
            amount: paymentDoc.amount,
            paymentMethod: paymentDoc.paymentMethod,
            paidAmount: updatedFeeRecord.paidAmount,
            outstandingAmount: updatedFeeRecord.outstandingAmount,
            feeStatus: updatedFeeRecord.status,
          },
          ipAddress,
          status: 'Success',
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  const populatedPayment = await Payment.findById(createdPayment._id)
    .populate('studentId', 'rollNumber name year branch')
    .populate('feeRecordId', 'feeMonth feeYear totalFeeAmount paidAmount outstandingAmount status')
    .populate('recordedBy', 'name email role')
    .lean();

  return {
    payment: populatedPayment,
    feeRecord: updatedFeeRecord,
  };
}

export async function reversePaymentTransaction({
  paymentId,
  reason,
  actor,
  ipAddress = null,
}) {
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 3) {
    throw new ApiError(400, 'A reversal reason (minimum 3 characters) is required.');
  }

  const session = await mongoose.startSession();
  let reversalPayment;
  let updatedFeeRecord;

  try {
    await session.withTransaction(async () => {
      const original = await Payment.findById(paymentId).session(session);
      if (!original) {
        throw new ApiError(404, 'Payment record not found.');
      }

      if (original.type !== PAYMENT_TYPE.PAYMENT) {
        throw new ApiError(400, 'Cannot reverse a reversal transaction.');
      }

      if (original.status === PAYMENT_STATUS.REVERSED) {
        throw new ApiError(409, 'This payment has already been reversed.');
      }

      const student = await Student.findById(original.studentId).session(session).lean();
      const feeBefore = await FeeRecord.findById(original.feeRecordId).session(session).lean();

      const reversalPayload = {
        paymentId: generateReversalId(),
        receiptNumber: generateReversalReceiptNumber(),
        studentId: original.studentId,
        feeRecordId: original.feeRecordId,
        amount: original.amount,
        paymentMethod: original.paymentMethod,
        transactionReference: original.transactionReference,
        paymentDate: new Date(),
        recordedBy: actor._id,
        type: PAYMENT_TYPE.REVERSAL,
        status: PAYMENT_STATUS.VALID,
        originalPaymentId: original._id,
        reversalReason: cleanReason,
      };

      const [revDoc] = await Payment.create([reversalPayload], { session });
      reversalPayment = revDoc;

      original.status = PAYMENT_STATUS.REVERSED;
      original.reversalPaymentId = revDoc._id;
      original.reversalReason = cleanReason;
      original.reversedBy = actor._id;
      original.reversedAt = new Date();
      await original.save({ session });

      updatedFeeRecord = await recalculateFeeBalance(original.feeRecordId, session);

      await createAuditLog(
        {
          user: actor,
          action: AUDIT_ACTIONS.PAYMENT_REVERSE,
          module: AUDIT_MODULES.PAYMENT,
          description: `Reversed payment ${original.receiptNumber} (₹${original.amount}) for ${student?.rollNumber || original.studentId}`,
          recordId: original._id,
          previousValues: {
            paymentStatus: PAYMENT_STATUS.VALID,
            paidAmount: feeBefore?.paidAmount,
            outstandingAmount: feeBefore?.outstandingAmount,
            feeStatus: feeBefore?.status,
          },
          newValues: {
            paymentStatus: PAYMENT_STATUS.REVERSED,
            reversalPaymentId: revDoc.paymentId,
            reversalReceiptNumber: revDoc.receiptNumber,
            paidAmount: updatedFeeRecord.paidAmount,
            outstandingAmount: updatedFeeRecord.outstandingAmount,
            feeStatus: updatedFeeRecord.status,
          },
          reason: cleanReason,
          ipAddress,
          status: 'Success',
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  const populatedReversal = await Payment.findById(reversalPayment._id)
    .populate('studentId', 'rollNumber name year branch')
    .populate('feeRecordId', 'feeMonth feeYear totalFeeAmount paidAmount outstandingAmount status')
    .populate('recordedBy', 'name email role')
    .populate('originalPaymentId', 'paymentId receiptNumber amount paymentDate')
    .lean();

  return {
    reversal: populatedReversal,
    feeRecord: updatedFeeRecord,
  };
}
