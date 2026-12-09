import mongoose from 'mongoose';
import { STUDENT_STATUS } from '../utils/constants.js';

const studentSchema = new mongoose.Schema(
  {
    rollNumber: {
      type: String,
      required: [true, 'Roll Number is required'],
      unique: true,
      trim: true,
      uppercase: true,
      maxlength: 30,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Student Name is required'],
      trim: true,
      maxlength: 120,
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: [1, 'Year must be between 1 and 4'],
      max: [4, 'Year must be between 1 and 4'],
      validate: {
        validator: Number.isInteger,
        message: 'Year must be a whole number between 1 and 4',
      },
      index: true,
    },
    branch: {
      type: String,
      required: [true, 'Branch is required'],
      trim: true,
      uppercase: true,
      maxlength: 30,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(STUDENT_STATUS),
      default: STUDENT_STATUS.ACTIVE,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

studentSchema.index({ name: 'text', rollNumber: 'text' });

const Student = mongoose.model('Student', studentSchema);
export default Student;
