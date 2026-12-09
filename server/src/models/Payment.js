import mongoose from 'mongoose';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
} from '../utils/constants.js';

const paymentSchema = new mongoose.Schema(
  {
    paymentId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    feeRecordId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FeeRecord',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Payment amount must be greater than 0'],
    },
    paymentMethod: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_METHODS),
      index: true,
    },
    transactionReference: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_TYPE),
      default: PAYMENT_TYPE.PAYMENT,
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.VALID,
      index: true,
    },
    originalPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
      index: true,
    },
    reversalPaymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    reversalReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reversedAt: {
      type: Date,
      default: null,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 120,
    },
  },
  {
    timestamps: true,
  }
);

paymentSchema.index(
  { idempotencyKey: 1 },
  { unique: true, sparse: true }
);
paymentSchema.index({ paymentDate: -1, status: 1, type: 1 });

const Payment = mongoose.model('Payment', paymentSchema);
export default Payment;
