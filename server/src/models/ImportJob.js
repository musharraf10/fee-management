import mongoose from 'mongoose';

const rejectedDetailSchema = new mongoose.Schema(
  {
    rowNumber: Number,
    rollNumber: String,
    reason: String,
  },
  { _id: false }
);

const importJobSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: true,
      trim: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    uploadedByName: {
      type: String,
      required: true,
      trim: true,
    },
    totalRows: {
      type: Number,
      required: true,
      min: 0,
    },
    successCount: {
      type: Number,
      required: true,
      min: 0,
    },
    rejectedCount: {
      type: Number,
      required: true,
      min: 0,
    },
    duplicateCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    invalidCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    rejectedDetails: {
      type: [rejectedDetailSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const ImportJob = mongoose.model('ImportJob', importJobSchema);
export default ImportJob;
