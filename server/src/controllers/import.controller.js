import ImportJob from '../models/ImportJob.js';
import Student from '../models/Student.js';
import FeeRecord from '../models/FeeRecord.js';
import Payment from '../models/Payment.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  AUDIT_ACTIONS,
  AUDIT_MODULES,
  FEE_STATUS,
  MONTH_NAMES,
  STUDENT_STATUS,
} from '../utils/constants.js';
import { createAuditLog, getClientIp } from '../services/auditLog.service.js';
import {
  buildDuesExportBuffer,
  buildMonthlyCollectionExportBuffer,
  buildPaymentsExportBuffer,
  buildStudentTemplateBuffer,
  buildStudentsExportBuffer,
  parseAndValidateExcelBuffer,
  validateImportRows,
} from '../services/import.service.js';
import { roundCurrency, syncOverdueStatuses } from '../services/fee.service.js';

export const downloadTemplate = asyncHandler(async (_req, res) => {
  const buffer = buildStudentTemplateBuffer();
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="student-import-template.xlsx"');
  res.send(buffer);
});

export const previewImport = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Please upload an Excel file (.xlsx or .xls).');
  }

  const parsedRows = parseAndValidateExcelBuffer(req.file.buffer);
  const validation = await validateImportRows(parsedRows);

  res.json({
    success: true,
    data: {
      fileName: req.file.originalname,
      ...validation,
    },
  });
});

export const confirmImport = asyncHandler(async (req, res) => {
  const { fileName, rows } = req.body;

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new ApiError(400, 'No rows provided for import confirmation.');
  }

  const validation = await validateImportRows(rows);

  const importedStudents = [];
  const runtimeDuplicates = [];

  for (const row of validation.validRows) {
    try {
      const created = await Student.create({
        rollNumber: row.rollNumber,
        name: row.name,
        year: row.year,
        branch: row.branch,
        status: STUDENT_STATUS.ACTIVE,
      });
      importedStudents.push(created);
    } catch (err) {
      if (err?.code === 11000) {
        runtimeDuplicates.push({
          ...row,
          category: 'duplicate',
          reason: 'Student with this Roll Number already exists in database',
        });
      } else {
        throw err;
      }
    }
  }

  const allDuplicates = [...validation.duplicateRows, ...runtimeDuplicates];
  const allRejected = [...allDuplicates, ...validation.invalidRows];

  const summary = {
    totalRows: validation.summary.totalRows,
    successCount: importedStudents.length,
    rejectedCount: allRejected.length,
    duplicateCount: allDuplicates.length,
    invalidCount: validation.invalidRows.length,
  };

  const importJob = await ImportJob.create({
    fileName: String(fileName || 'students-import.xlsx').trim(),
    uploadedBy: req.user._id,
    uploadedByName: req.user.name,
    totalRows: summary.totalRows,
    successCount: summary.successCount,
    rejectedCount: summary.rejectedCount,
    duplicateCount: summary.duplicateCount,
    invalidCount: summary.invalidCount,
    rejectedDetails: allRejected.slice(0, 200).map((r) => ({
      rowNumber: r.rowNumber,
      rollNumber: r.rollNumber,
      reason: r.reason,
    })),
  });

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.EXCEL_IMPORT,
    module: AUDIT_MODULES.IMPORT_EXPORT,
    description: `Imported ${summary.successCount} of ${summary.totalRows} students from ${importJob.fileName} (${summary.rejectedCount} rejected)`,
    recordId: importJob._id,
    newValues: summary,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.status(201).json({
    success: true,
    message: `Imported ${summary.successCount} student(s) successfully.`,
    data: {
      summary,
      importJob,
    },
  });
});

export const getImportHistory = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 15));
  const skip = (page - 1) * limit;

  const [jobs, total] = await Promise.all([
    ImportJob.find().sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ImportJob.countDocuments(),
  ]);

  res.json({
    success: true,
    data: {
      jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
  });
});

export const exportStudents = asyncHandler(async (req, res) => {
  const { year = '', branch = '', status = '', search = '' } = req.query;
  const query = {};

  if (year !== '' && year !== undefined) {
    const parsedYear = Number(year);
    if (Number.isInteger(parsedYear) && parsedYear >= 1 && parsedYear <= 4) {
      query.year = parsedYear;
    }
  }
  if (branch && String(branch).trim()) {
    query.branch = String(branch).trim().toUpperCase();
  }
  if (status && Object.values(STUDENT_STATUS).includes(status)) {
    query.status = status;
  }
  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [{ rollNumber: regex }, { name: regex }];
  }

  const students = await Student.find(query).sort({ rollNumber: 1 }).lean();
  const buffer = buildStudentsExportBuffer(students);

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.EXCEL_EXPORT,
    module: AUDIT_MODULES.IMPORT_EXPORT,
    description: `Exported ${students.length} student record(s) to Excel`,
    newValues: { count: students.length, filters: { year, branch, status, search } },
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="students-export.xlsx"');
  res.send(buffer);
});

export const exportPayments = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', paymentMethod = '', status = '' } = req.query;
  const query = {};
  if (paymentMethod) query.paymentMethod = paymentMethod;
  if (status) query.status = status;
  if (startDate || endDate) {
    query.paymentDate = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) query.paymentDate.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        query.paymentDate.$lte = e;
      }
    }
    if (Object.keys(query.paymentDate).length === 0) delete query.paymentDate;
  }

  const payments = await Payment.find(query)
    .populate('studentId', 'rollNumber name')
    .populate('feeRecordId', 'feeMonth feeYear')
    .populate('recordedBy', 'name')
    .sort({ paymentDate: -1 })
    .lean();

  const buffer = buildPaymentsExportBuffer(payments);

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.EXCEL_EXPORT,
    module: AUDIT_MODULES.IMPORT_EXPORT,
    description: `Exported ${payments.length} payment record(s) to Excel`,
    newValues: { count: payments.length, type: 'payments' },
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="payments-export.xlsx"');
  res.send(buffer);
});

export const exportDues = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();
  const { overdueOnly = 'false', feeMonth = '', feeYear = '' } = req.query;
  const query = { outstandingAmount: { $gt: 0 } };
  if (overdueOnly === 'true') {
    query.status = FEE_STATUS.OVERDUE;
  }
  if (feeMonth && Number(feeMonth) >= 1 && Number(feeMonth) <= 12) {
    query.feeMonth = Number(feeMonth);
  }
  if (feeYear && Number(feeYear) >= 2020) {
    query.feeYear = Number(feeYear);
  }

  const dues = await FeeRecord.find(query)
    .populate('studentId', 'rollNumber name year branch')
    .sort({ outstandingAmount: -1, dueDate: 1 })
    .lean();

  const buffer = buildDuesExportBuffer(dues);

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.EXCEL_EXPORT,
    module: AUDIT_MODULES.IMPORT_EXPORT,
    description: `Exported ${dues.length} pending due record(s) to Excel`,
    newValues: { count: dues.length, type: 'dues', overdueOnly },
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="pending-dues-export.xlsx"');
  res.send(buffer);
});

export const exportMonthlyCollection = asyncHandler(async (req, res) => {
  const { feeYear = '' } = req.query;
  const match = {};
  if (feeYear && Number(feeYear) >= 2020) {
    match.feeYear = Number(feeYear);
  }

  const agg = await FeeRecord.aggregate([
    { $match: match },
    {
      $group: {
        _id: { feeYear: '$feeYear', feeMonth: '$feeMonth' },
        studentCount: { $sum: 1 },
        totalBilled: { $sum: '$totalFeeAmount' },
        totalCollected: { $sum: '$paidAmount' },
        totalOutstanding: { $sum: '$outstandingAmount' },
        paidCount: { $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.PAID] }, 1, 0] } },
        partialCount: {
          $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.PARTIALLY_PAID] }, 1, 0] },
        },
        pendingCount: { $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.PENDING] }, 1, 0] } },
        overdueCount: { $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.OVERDUE] }, 1, 0] } },
      },
    },
    { $sort: { '_id.feeYear': -1, '_id.feeMonth': -1 } },
  ]);

  const formatted = agg.map((r) => ({
    feeMonth: r._id.feeMonth,
    feeYear: r._id.feeYear,
    monthName: MONTH_NAMES[r._id.feeMonth - 1],
    studentCount: r.studentCount,
    totalBilled: roundCurrency(r.totalBilled),
    totalCollected: roundCurrency(r.totalCollected),
    totalOutstanding: roundCurrency(r.totalOutstanding),
    collectionRate:
      r.totalBilled > 0 ? Math.round((r.totalCollected / r.totalBilled) * 1000) / 10 : 0,
    paidCount: r.paidCount,
    partialCount: r.partialCount,
    pendingCount: r.pendingCount,
    overdueCount: r.overdueCount,
  }));

  const buffer = buildMonthlyCollectionExportBuffer(formatted);

  await createAuditLog({
    user: req.user,
    action: AUDIT_ACTIONS.EXCEL_EXPORT,
    module: AUDIT_MODULES.IMPORT_EXPORT,
    description: `Exported monthly collection report (${formatted.length} month rows) to Excel`,
    newValues: { count: formatted.length, type: 'monthly-collection' },
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', 'attachment; filename="monthly-collection-export.xlsx"');
  res.send(buffer);
});
