import mongoose from 'mongoose';
import FeeRecord from '../models/FeeRecord.js';
import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS, AUDIT_MODULES, FEE_STATUS } from '../utils/constants.js';
import { createAuditLog, getClientIp } from '../services/auditLog.service.js';
import {
  computeFeeStatus,
  generateMonthlyFees,
  roundCurrency,
  syncOverdueStatuses,
} from '../services/fee.service.js';

export const listFees = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();

  const {
    feeMonth = '',
    feeYear = '',
    status = '',
    search = '',
    year = '',
    branch = '',
    page = 1,
    limit = 20,
  } = req.query;

  const match = {};
  if (feeMonth !== '' && Number(feeMonth) >= 1 && Number(feeMonth) <= 12) {
    match.feeMonth = Number(feeMonth);
  }
  if (feeYear !== '' && Number(feeYear) >= 2020) {
    match.feeYear = Number(feeYear);
  }
  if (status && Object.values(FEE_STATUS).includes(status)) {
    match.status = status;
  }

  const studentMatch = {};
  if (year !== '' && Number(year) >= 1 && Number(year) <= 4) {
    studentMatch['student.year'] = Number(year);
  }
  if (branch && String(branch).trim()) {
    studentMatch['student.branch'] = String(branch).trim().toUpperCase();
  }
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    studentMatch.$or = [{ 'student.rollNumber': regex }, { 'student.name': regex }];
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
    ...(Object.keys(studentMatch).length > 0 ? [{ $match: studentMatch }] : []),
    { $sort: { feeYear: -1, feeMonth: -1, 'student.rollNumber': 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limitNum }],
        totalCount: [{ $count: 'count' }],
        totals: [
          {
            $group: {
              _id: null,
              totalFees: { $sum: '$totalFeeAmount' },
              totalPaid: { $sum: '$paidAmount' },
              totalOutstanding: { $sum: '$outstandingAmount' },
            },
          },
        ],
      },
    },
  ];

  const [agg] = await FeeRecord.aggregate(pipeline);
  const fees = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;
  const summary = agg?.totals?.[0] || {
    totalFees: 0,
    totalPaid: 0,
    totalOutstanding: 0,
  };

  res.json({
    success: true,
    data: {
      fees,
      summary,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const generateFees = asyncHandler(async (req, res) => {
  const result = await generateMonthlyFees({
    feeMonth: req.body.feeMonth,
    feeYear: req.body.feeYear,
    academicYear: req.body.academicYear,
    dueDate: req.body.dueDate,
    feeAmount: req.body.feeAmount,
    year: req.body.year,
    branch: req.body.branch,
    createdBy: req.user._id,
  });

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.FEE_GENERATE,
    module: AUDIT_MODULES.FEE,
    description: `Generated ${result.monthName} ${result.feeYear} fees: ${result.createdCount} created, ${result.skippedCount} skipped`,
    newValues: result,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.status(201).json({
    success: true,
    message: `Generated ${result.createdCount} fee record(s) for ${result.monthName} ${result.feeYear} (${result.skippedCount} already existed).`,
    data: result,
  });
});

export const getFeeById = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();
  const fee = await FeeRecord.findById(req.params.id)
    .populate('studentId', 'rollNumber name year branch status')
    .lean();

  if (!fee) {
    throw new ApiError(404, 'Fee record not found.');
  }

  res.json({
    success: true,
    data: { fee },
  });
});

export const getStudentFees = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();
  const { studentId } = req.params;

  const student = await Student.findById(studentId).lean();
  if (!student) {
    throw new ApiError(404, 'Student not found.');
  }

  const fees = await FeeRecord.find({ studentId: new mongoose.Types.ObjectId(studentId) })
    .sort({ feeYear: -1, feeMonth: -1 })
    .lean();

  res.json({
    success: true,
    data: {
      student,
      fees,
    },
  });
});

export const updateFeeRecord = asyncHandler(async (req, res) => {
  const fee = await FeeRecord.findById(req.params.id).populate(
    'studentId',
    'rollNumber name'
  );
  if (!fee) {
    throw new ApiError(404, 'Fee record not found.');
  }

  const previousValues = {
    totalFeeAmount: fee.totalFeeAmount,
    outstandingAmount: fee.outstandingAmount,
    dueDate: fee.dueDate,
    status: fee.status,
  };

  if (req.body.totalFeeAmount !== undefined) {
    const nextTotal = roundCurrency(req.body.totalFeeAmount);
    if (nextTotal < fee.paidAmount) {
      throw new ApiError(
        400,
        `Total fee amount cannot be less than already paid amount (₹${fee.paidAmount}).`
      );
    }
    fee.totalFeeAmount = nextTotal;
  }

  if (req.body.dueDate !== undefined) {
    const nextDue = new Date(req.body.dueDate);
    if (Number.isNaN(nextDue.getTime())) {
      throw new ApiError(400, 'Invalid due date.');
    }
    fee.dueDate = nextDue;
  }

  fee.outstandingAmount = Math.max(0, roundCurrency(fee.totalFeeAmount - fee.paidAmount));
  fee.status = computeFeeStatus({
    totalFeeAmount: fee.totalFeeAmount,
    paidAmount: fee.paidAmount,
    dueDate: fee.dueDate,
  });
  fee.adjustmentNote = String(req.body.reason).trim();

  await fee.save();

  const newValues = {
    totalFeeAmount: fee.totalFeeAmount,
    outstandingAmount: fee.outstandingAmount,
    dueDate: fee.dueDate,
    status: fee.status,
  };

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.FEE_ADJUST,
    module: AUDIT_MODULES.FEE,
    description: `Adjusted fee for ${fee.studentId?.rollNumber || fee.studentId} (${fee.feeMonth}/${fee.feeYear})`,
    recordId: fee._id,
    previousValues,
    newValues,
    reason: fee.adjustmentNote,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.json({
    success: true,
    message: 'Fee record updated successfully.',
    data: { fee },
  });
});
