import AuditLog from '../models/AuditLog.js';
import FeeRecord from '../models/FeeRecord.js';
import Payment from '../models/Payment.js';
import Student from '../models/Student.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  FEE_STATUS,
  MONTH_NAMES,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PAYMENT_TYPE,
  STUDENT_STATUS,
} from '../utils/constants.js';
import { getStartOfToday, roundCurrency, syncOverdueStatuses } from '../services/fee.service.js';
import { getStudentFinancialStatement } from './payment.controller.js';

function buildStudentMatch(branch, year) {
  const match = {};
  if (year !== '' && year !== undefined && Number(year) >= 1 && Number(year) <= 4) {
    match['student.year'] = Number(year);
  }
  if (branch && String(branch).trim()) {
    match['student.branch'] = String(branch).trim().toUpperCase();
  }
  return match;
}

function buildDateRange(startDate, endDate, fallbackSingleDate) {
  const range = {};
  const start = startDate || fallbackSingleDate;
  const end = endDate || fallbackSingleDate;
  if (start) {
    const s = new Date(start);
    if (!Number.isNaN(s.getTime())) {
      s.setHours(0, 0, 0, 0);
      range.$gte = s;
    }
  }
  if (end) {
    const e = new Date(end);
    if (!Number.isNaN(e.getTime())) {
      e.setHours(23, 59, 59, 999);
      range.$lte = e;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

export const getDashboardStats = asyncHandler(async (_req, res) => {
  await syncOverdueStatuses();

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const monthStart = new Date(currentYear, currentMonth - 1, 1);
  const monthEnd = new Date(currentYear, currentMonth, 0, 23, 59, 59, 999);
  const todayStart = getStartOfToday();

  const sixMonthsAgo = new Date(currentYear, currentMonth - 6, 1);

  const [
    totalActiveStudents,
    monthCollectionAgg,
    feeTotalsAgg,
    currentMonthStatusAgg,
    monthlyTrendPayments,
    monthlyTrendFees,
    methodDistAgg,
    recentPayments,
    recentActivities,
    topOutstandingDues,
    upcomingDueDates,
  ] = await Promise.all([
    Student.countDocuments({ status: STUDENT_STATUS.ACTIVE }),
    Payment.aggregate([
      {
        $match: {
          type: PAYMENT_TYPE.PAYMENT,
          status: PAYMENT_STATUS.VALID,
          paymentDate: { $gte: monthStart, $lte: monthEnd },
        },
      },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    FeeRecord.aggregate([
      {
        $group: {
          _id: null,
          totalOutstanding: { $sum: '$outstandingAmount' },
          partiallyPaidCount: {
            $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.PARTIALLY_PAID] }, 1, 0] },
          },
          overdueCount: {
            $sum: { $cond: [{ $eq: ['$status', FEE_STATUS.OVERDUE] }, 1, 0] },
          },
        },
      },
    ]),
    FeeRecord.aggregate([
      { $match: { feeMonth: currentMonth, feeYear: currentYear } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Payment.aggregate([
      {
        $match: {
          type: PAYMENT_TYPE.PAYMENT,
          status: PAYMENT_STATUS.VALID,
          paymentDate: { $gte: sixMonthsAgo },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$paymentDate' },
            month: { $month: '$paymentDate' },
          },
          collected: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    FeeRecord.aggregate([
      {
        $group: {
          _id: { year: '$feeYear', month: '$feeMonth' },
          billed: { $sum: '$totalFeeAmount' },
          collected: { $sum: '$paidAmount' },
        },
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } },
      { $limit: 6 },
    ]),
    Payment.aggregate([
      {
        $match: {
          type: PAYMENT_TYPE.PAYMENT,
          status: PAYMENT_STATUS.VALID,
        },
      },
      {
        $group: {
          _id: '$paymentMethod',
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
    ]),
    Payment.find()
      .populate('studentId', 'rollNumber name')
      .populate('feeRecordId', 'feeMonth feeYear')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    AuditLog.find()
      .select('userName action module description status createdAt')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    FeeRecord.find({ outstandingAmount: { $gt: 0 } })
      .populate('studentId', 'rollNumber name year branch')
      .sort({ outstandingAmount: -1, dueDate: 1 })
      .limit(6)
      .lean(),
    FeeRecord.find({ outstandingAmount: { $gt: 0 }, dueDate: { $gte: todayStart } })
      .populate('studentId', 'rollNumber name year branch')
      .sort({ dueDate: 1, outstandingAmount: -1 })
      .limit(6)
      .lean(),
  ]);

  const paidThisMonth =
    currentMonthStatusAgg.find((s) => s._id === FEE_STATUS.PAID)?.count || 0;

  // Build 6-month continuous chart series
  const chartMap = new Map();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(currentYear, currentMonth - 1 - offset, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${m}`;
    chartMap.set(key, {
      key,
      label: `${MONTH_NAMES[m - 1].slice(0, 3)} ${String(y).slice(-2)}`,
      collected: 0,
      billed: 0,
    });
  }
  for (const row of monthlyTrendPayments) {
    const key = `${row._id.year}-${row._id.month}`;
    if (chartMap.has(key)) {
      chartMap.get(key).collected = roundCurrency(row.collected);
    }
  }
  for (const row of monthlyTrendFees) {
    const key = `${row._id.year}-${row._id.month}`;
    if (chartMap.has(key)) {
      chartMap.get(key).billed = roundCurrency(row.billed);
    }
  }

  const paymentMethodDistribution = Object.values(PAYMENT_METHODS).map((method) => {
    const found = methodDistAgg.find((m) => m._id === method);
    return {
      method,
      amount: roundCurrency(found?.amount || 0),
      count: found?.count || 0,
    };
  });

  res.json({
    success: true,
    data: {
      cards: {
        totalActiveStudents,
        totalCollectionThisMonth: roundCurrency(monthCollectionAgg[0]?.total || 0),
        totalOutstandingAmount: roundCurrency(feeTotalsAgg[0]?.totalOutstanding || 0),
        paidStudentsThisMonth: paidThisMonth,
        partiallyPaidStudents: feeTotalsAgg[0]?.partiallyPaidCount || 0,
        overdueStudents: feeTotalsAgg[0]?.overdueCount || 0,
      },
      monthlyCollectionChart: Array.from(chartMap.values()),
      paymentMethodDistribution,
      recentPayments,
      recentActivities,
      topOutstandingDues,
      upcomingDueDates,
    },
  });
});

export const getDailyCollectionReport = asyncHandler(async (req, res) => {
  const { date = '', startDate = '', endDate = '', paymentMethod = '', branch = '', year = '' } =
    req.query;

  const match = {
    type: PAYMENT_TYPE.PAYMENT,
    status: PAYMENT_STATUS.VALID,
  };
  const dateRange = buildDateRange(startDate, endDate, date);
  if (dateRange) {
    match.paymentDate = dateRange;
  }
  if (paymentMethod && Object.values(PAYMENT_METHODS).includes(paymentMethod)) {
    match.paymentMethod = paymentMethod;
  }

  const studentMatch = buildStudentMatch(branch, year);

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
    ...(Object.keys(studentMatch).length > 0 ? [{ $match: studentMatch }] : []),
    { $sort: { paymentDate: -1 } },
    {
      $facet: {
        records: [{ $limit: 500 }],
        byDay: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$paymentDate' } },
              totalCollected: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: -1 } },
        ],
        summary: [
          {
            $group: {
              _id: null,
              totalAmount: { $sum: '$amount' },
              totalTransactions: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];

  const [agg] = await Payment.aggregate(pipeline);
  res.json({
    success: true,
    data: {
      records: agg?.records || [],
      byDay: agg?.byDay || [],
      summary: agg?.summary?.[0] || { totalAmount: 0, totalTransactions: 0 },
    },
  });
});

export const getMonthlyCollectionReport = asyncHandler(async (req, res) => {
  const { feeMonth = '', feeYear = '', branch = '', year = '' } = req.query;

  const match = {};
  if (feeMonth && Number(feeMonth) >= 1 && Number(feeMonth) <= 12) {
    match.feeMonth = Number(feeMonth);
  }
  if (feeYear && Number(feeYear) >= 2020) {
    match.feeYear = Number(feeYear);
  }
  const studentMatch = buildStudentMatch(branch, year);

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
  ];

  const rows = await FeeRecord.aggregate(pipeline);
  const formatted = rows.map((r) => ({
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

  res.json({
    success: true,
    data: {
      rows: formatted,
    },
  });
});

export const getOutstandingReport = asyncHandler(async (req, res) => {
  await syncOverdueStatuses();
  const { feeMonth = '', feeYear = '', branch = '', year = '', overdueOnly = 'false' } =
    req.query;
  const todayStart = getStartOfToday();

  const match = { outstandingAmount: { $gt: 0 } };
  if (overdueOnly === 'true') {
    match.dueDate = { $lt: todayStart };
  }
  if (feeMonth && Number(feeMonth) >= 1 && Number(feeMonth) <= 12) {
    match.feeMonth = Number(feeMonth);
  }
  if (feeYear && Number(feeYear) >= 2020) {
    match.feeYear = Number(feeYear);
  }
  const studentMatch = buildStudentMatch(branch, year);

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
    {
      $addFields: {
        daysOverdue: {
          $cond: [
            { $lt: ['$dueDate', todayStart] },
            { $floor: { $divide: [{ $subtract: [todayStart, '$dueDate'] }, 86400000] } },
            0,
          ],
        },
      },
    },
    { $sort: { outstandingAmount: -1, dueDate: 1 } },
    {
      $facet: {
        records: [{ $limit: 500 }],
        summary: [
          {
            $group: {
              _id: null,
              totalOutstanding: { $sum: '$outstandingAmount' },
              totalRecords: { $sum: 1 },
            },
          },
        ],
      },
    },
  ];

  const [agg] = await FeeRecord.aggregate(pipeline);
  res.json({
    success: true,
    data: {
      records: agg?.records || [],
      summary: agg?.summary?.[0] || { totalOutstanding: 0, totalRecords: 0 },
    },
  });
});

export const getPaymentMethodReport = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', branch = '', year = '' } = req.query;

  const match = {
    type: PAYMENT_TYPE.PAYMENT,
    status: PAYMENT_STATUS.VALID,
  };
  const dateRange = buildDateRange(startDate, endDate);
  if (dateRange) match.paymentDate = dateRange;

  const studentMatch = buildStudentMatch(branch, year);

  const rows = await Payment.aggregate([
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
    {
      $group: {
        _id: '$paymentMethod',
        totalAmount: { $sum: '$amount' },
        transactionCount: { $sum: 1 },
        avgAmount: { $avg: '$amount' },
      },
    },
    { $sort: { totalAmount: -1 } },
  ]);

  res.json({
    success: true,
    data: {
      rows: rows.map((r) => ({
        paymentMethod: r._id,
        totalAmount: roundCurrency(r.totalAmount),
        transactionCount: r.transactionCount,
        avgAmount: roundCurrency(r.avgAmount),
      })),
    },
  });
});

export const getReversedPaymentsReport = asyncHandler(async (req, res) => {
  const { startDate = '', endDate = '', branch = '', year = '' } = req.query;

  const match = {
    type: PAYMENT_TYPE.PAYMENT,
    status: PAYMENT_STATUS.REVERSED,
  };
  const dateRange = buildDateRange(startDate, endDate);
  if (dateRange) match.reversedAt = dateRange;

  const studentMatch = buildStudentMatch(branch, year);

  const records = await Payment.aggregate([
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
        localField: 'reversedBy',
        foreignField: '_id',
        as: 'reversedByUser',
        pipeline: [{ $project: { name: 1, email: 1 } }],
      },
    },
    { $unwind: { path: '$reversedByUser', preserveNullAndEmptyArrays: true } },
    ...(Object.keys(studentMatch).length > 0 ? [{ $match: studentMatch }] : []),
    { $sort: { reversedAt: -1, createdAt: -1 } },
    { $limit: 500 },
  ]);

  const totalReversedAmount = roundCurrency(
    records.reduce((sum, r) => sum + Number(r.amount || 0), 0)
  );

  res.json({
    success: true,
    data: {
      records,
      summary: {
        totalReversedAmount,
        totalCount: records.length,
      },
    },
  });
});

export const getStudentReport = getStudentFinancialStatement;
