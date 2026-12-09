import mongoose from 'mongoose';
import env from '../config/env.js';

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      immutable: true,
    },
    hostelName: {
      type: String,
      default: 'B.Tech Hostel Mess',
      trim: true,
      maxlength: 120,
    },
    defaultMonthlyFee: {
      type: Number,
      required: true,
      default: () => env.defaultMonthlyFee,
      min: [1, 'Default monthly fee must be greater than 0'],
    },
    defaultDueDay: {
      type: Number,
      required: true,
      default: () => Math.min(28, Math.max(1, env.defaultDueDay)),
      min: [1, 'Due day must be between 1 and 28'],
      max: [28, 'Due day must be between 1 and 28'],
    },
    currentAcademicYear: {
      type: String,
      default: '2026-27',
      trim: true,
      maxlength: 20,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

settingsSchema.statics.getOrCreateDefault = async function getOrCreateDefault() {
  let doc = await this.findOne({ key: 'default' });
  if (!doc) {
    doc = await this.create({ key: 'default' });
  }
  return doc;
};

const Settings = mongoose.model('Settings', settingsSchema);
export default Settings;
