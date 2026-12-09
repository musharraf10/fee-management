import FeeRecord from '../models/FeeRecord.js';
import Settings from '../models/Settings.js';
import Student from '../models/Student.js';
import { ApiError } from '../utils/ApiError.js';
import { FEE_STATUS, MONTH_NAMES, STUDENT_STATUS } from '../utils/constants.js';

export function getStartOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function computeFeeStatus({ totalFeeAmount, paidAmount, dueDate }) {
  const total = roundCurrency(totalFeeAmount);
  const paid = roundCurrency(paidAmount);
  const outstanding = Math.max(0, roundCurrency(total - paid));

  if (outstanding <= 0) {
    return FEE_STATUS.PAID;
  }

  const todayStart = getStartOfToday();
  const due = new Date(dueDate);
  const dueDayStart = new Date(due.getFullYear(), due.getMonth(), due.getDate());

  if (dueDayStart < todayStart) {
    return FEE_STATUS.OVERDUE;
  }

  if (paid > 0) {
    return FEE_STATUS.PARTIALLY_PAID;
  }

  return FEE_STATUS.PENDING;
}

export async function syncOverdueStatuses() {
  const todayStart = getStartOfToday();
  await FeeRecord.updateMany(
    {
      outstandingAmount: { $gt: 0 },
      dueDate: { $lt: todayStart },
      status: { $in: [FEE_STATUS.PENDING, FEE_STATUS.PARTIALLY_PAID] },
    },
    {
      $set: { status: FEE_STATUS.OVERDUE },
    }
  );
}

export function deriveAcademicYear(feeMonth, feeYear) {
  // Academic year typically starts June/July (month >= 6 => YYYY-(YY+1))
  const startYear = feeMonth >= 6 ? feeYear : feeYear - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endShort}`;
}

export async function generateMonthlyFees({
  feeMonth,
  feeYear,
  academicYear,
  dueDate,
  feeAmount,
  year,
  branch,
  createdBy,
}) {
  const settings = await Settings.getOrCreateDefault();
  const effectiveFeeAmount =
    feeAmount !== undefined && feeAmount !== null && feeAmount !== ''
      ? roundCurrency(feeAmount)
      : roundCurrency(settings.defaultMonthlyFee);

  if (effectiveFeeAmount <= 0) {
    throw new ApiError(400, 'Monthly fee amount must be greater than 0.');
  }

  const effectiveDueDate = dueDate
    ? new Date(dueDate)
    : new Date(feeYear, feeMonth - 1, Math.min(28, Math.max(1, settings.defaultDueDay)));

  if (Number.isNaN(effectiveDueDate.getTime())) {
    throw new ApiError(400, 'Invalid due date.');
  }

  const effectiveAcademicYear =
    academicYear && String(academicYear).trim()
      ? String(academicYear).trim()
      : deriveAcademicYear(feeMonth, feeYear);

  const studentQuery = { status: STUDENT_STATUS.ACTIVE };
  if (year) studentQuery.year = Number(year);
  if (branch && String(branch).trim()) studentQuery.branch = String(branch).trim().toUpperCase();

  const activeStudents = await Student.find(studentQuery).select('_id').lean();
  if (activeStudents.length === 0) {
    throw new ApiError(400, 'No active students found matching the selected criteria.');
  }

  const studentIds = activeStudents.map((s) => s._id);
  const existingRecords = await FeeRecord.find({
    studentId: { $in: studentIds },
    feeMonth,
    feeYear,
  })
    .select('studentId')
    .lean();

  const existingSet = new Set(existingRecords.map((r) => r.studentId.toString()));
  const targetStudents = activeStudents.filter((s) => !existingSet.has(s._id.toString()));

  const initialStatus = computeFeeStatus({
    totalFeeAmount: effectiveFeeAmount,
    paidAmount: 0,
    dueDate: effectiveDueDate,
  });

  if (targetStudents.length > 0) {
    const docs = targetStudents.map((student) => ({
      studentId: student._id,
      academicYear: effectiveAcademicYear,
      feeMonth,
      feeYear,
      totalFeeAmount: effectiveFeeAmount,
      paidAmount: 0,
      outstandingAmount: effectiveFeeAmount,
      dueDate: effectiveDueDate,
      status: initialStatus,
      createdBy,
    }));

    await FeeRecord.insertMany(docs, { ordered: false });
  }

  return {
    feeMonth,
    monthName: MONTH_NAMES[feeMonth - 1],
    feeYear,
    academicYear: effectiveAcademicYear,
    dueDate: effectiveDueDate,
    totalFeeAmount: effectiveFeeAmount,
    totalEligibleStudents: activeStudents.length,
    createdCount: targetStudents.length,
    skippedCount: existingRecords.length,
  };
}
