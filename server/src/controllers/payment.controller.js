import mongoose from 'mongoose';
import FeeRecord from '../models/FeeRecord.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { PAYMENT_METHODS, PAYMENT_STATUS, PAYMENT_TYPE } from '../utils/constants.js';
import { getClientIp } from '../services/auditLog.service.js';
import {
  recordPaymentTransaction,
  reversePaymentTransaction,
} from '../services/payment.service.js';
import { roundCurrency, syncOverdueStatuses } from '../services/fee.service.js';

export const listPayments = asyncHandler(async (req, res) => {
  const {
    search = '',
    paymentMethod = '',
    status = '',
    type = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 20,
  } = req.query;

  const match = {};
  if (paymentMethod && Object.values(PAYMENT_METHODS).includes(paymentMethod)) {
    match.paymentMethod = paymentMethod;
  }
  if (status && Object.values(PAYMENT_STATUS).includes(status)) {
    match.status = status;
  }
  if (type && Object.values(PAYMENT_TYPE).includes(type)) {
    match.type = type;
  }
  if (startDate || endDate) {
    match.paymentDate = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) match.paymentDate.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        match.paymentDate.$lte = e;
      }
    }
    if (Object.keys(match.paymentDate).length === 0) delete match.paymentDate;
  }

  const searchMatch = {};
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    searchMatch.$or = [
      { receiptNumber: regex },
      { paymentId: regex },
      { 'student.rollNumber': regex },
      { 'student.name': regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'students',
        localField: 'studentId',
        foreignField: '_id',
        as: 'student',
      },
    },
    { $unwind: '$student' },
    {
      $lookup: {
        from: 'feerecords',
        localField: 'feeRecordId',
        foreignField: '_id',
        as: 'feeRecord',
      },
    },
    { $unwind: '$feeRecord' },
    {
      $lookup: {
        from: 'users',
        localField: 'recordedBy',
        foreignField: '_id',
        as: 'recordedByUser',
        pipeline: [{ $project: { name: 1, email: 1, role: 1 } }],
      },
    },
    {
      $unwind: {
        path: '$recordedByUser',
        preserveNullAndEmptyArrays: true,
      },
    },
    ...(Object.keys(searchMatch).length > 0 ? [{ $match: searchMatch }] : []),
    { $sort: { paymentDate: -1, createdAt: -1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limitNum }],
        totalCount: [{ $count: 'count' }],
      },
    },
  ];

  const [agg] = await Payment.aggregate(pipeline);
  const payments = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;

  res.json({
    success: true,
    data: {
      payments,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const createPayment = asyncHandler(async (req, res) => {
  const idempotencyKey =
    req.headers['idempotency-key'] || req.body.idempotencyKey || null;

  const result = await recordPaymentTransaction({
    feeRecordId: req.body.feeRecordId,
    amount: req.body.amount,
    paymentMethod: req.body.paymentMethod,
    transactionReference: req.body.transactionReference,
    paymentDate: req.body.paymentDate,
    idempotencyKey,
    actor: req.user,
    ipAddress: getClientIp(req),
  });

  res.status(201).json({
    success: true,
    message: `Payment recorded successfully (${result.payment.receiptNumber}).`,
    data: result,
  });
});

export const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('studentId', 'rollNumber name year branch status')
    .populate('feeRecordId', 'feeMonth feeYear academicYear totalFeeAmount paidAmount outstandingAmount dueDate status')
    .populate('recordedBy', 'name email role')
    .populate('reversedBy', 'name email role')
    .populate('originalPaymentId', 'paymentId receiptNumber amount paymentDate paymentMethod')
    .populate('reversalPaymentId', 'paymentId receiptNumber amount paymentDate reversalReason')
    .lean();

  if (!payment) {
    throw new ApiError(404, 'Payment record not found.');
  }

  res.json({
    success: true,
    data: { payment },
  });
});

export const reversePayment = asyncHandler(async (req, res) => {
  const result = await reversePaymentTransaction({
    paymentId: req.params.id,
    reason: req.body.reason,
    actor: req.user,
    ipAddress: getClientIp(req),
  });

  res.status(201).json({
    success: true,
    message: 'Payment reversed successfully. Original payment preserved with reversal link.',
    data: result,
  });
});

export const getStudentFinancialStatement = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();
  const { studentId } = req.params;

  const student = await Student.findById(studentId).lean();
  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  const objId = new mongoose.Types.ObjectId(studentId);
  const [feeRecords, payments] = await Promise.all([
    FeeRecord.find({ studentId: objId }).sort({ feeYear: -1, feeMonth: -1 }).lean(),
    Payment.find({ studentId: objId })
      .populate('feeRecordId', 'feeMonth feeYear')
      .populate('recordedBy', 'name email')
      .populate('reversedBy', 'name email')
      .populate('originalPaymentId', 'receiptNumber paymentId')
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean(),
  ]);

  const totalFeesGenerated = roundCurrency(
    feeRecords.reduce((sum, f) => sum + Number(f.totalFeeAmount || 0), 0)
  );
  const totalPaid = roundCurrency(
    feeRecords.reduce((sum, f) => sum + Number(f.paidAmount || 0), 0)
  );
  const totalOutstanding = roundCurrency(
    feeRecords.reduce((sum, f) => sum + Number(f.outstandingAmount || 0), 0)
  );

  res.json({
    success: true,
    data: {
      student,
      summary: {
        totalFeesGenerated,
        totalPaid,
        totalOutstanding,
      },
      feeRecords,
      payments,
    },
  });
});
