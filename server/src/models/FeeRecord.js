import mongoose from 'mongoose';
import { FEE_STATUS } from '../utils/constants.js';

const feeRecordSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    academicYear: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    feeMonth: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    feeYear: {
      type: Number,
      required: true,
      min: 2020,
      max: 2100,
    },
    totalFeeAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    outstandingAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(FEE_STATUS),
      default: FEE_STATUS.PENDING,
      required: true,
      index: true,
    },
    adjustmentNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate monthly fee records per student
feeRecordSchema.index({ studentId: 1, feeMonth: 1, feeYear: 1 }, { unique: true });
feeRecordSchema.index({ feeYear: -1, feeMonth: -1, status: 1 });

const FeeRecord = mongoose.model('FeeRecord', feeRecordSchema);
export default FeeRecord;
