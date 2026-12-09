import FeeRecord from '../models/FeeRecord.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { FEE_STATUS } from '../utils/constants.js';
import { getStartOfToday, syncOverdueStatuses } from '../services/fee.service.js';

function getDayBounds() {
  const todayStart = getStartOfToday();
  const todayEnd = new Date(todayStart);
  todayEnd.setHours(23, 59, 59, 999);

  const weekEnd = new Date(todayStart);
  weekEnd.setDate(weekEnd.getDate() + 7);
  weekEnd.setHours(23, 59, 59, 999);

  return { todayStart, todayEnd, weekEnd };
}

async function queryDueRecords({
  filter = 'all_pending',
  feeMonth = '',
  feeYear = '',
  branch = '',
  year = '',
  search = '',
  sortBy = 'highest_outstanding',
  page = 1,
  limit = 20,
}) {
  await syncOverdueStatuses();
  const { todayStart, todayEnd, weekEnd } = getDayBounds();

  const match = {};

  switch (filter) {
    case 'due_today':
      match.outstandingAmount = { $gt: 0 };
      match.dueDate = { $gte: todayStart, $lte: todayEnd };
      break;
    case 'due_this_week':
      match.outstandingAmount = { $gt: 0 };
      match.dueDate = { $gte: todayStart, $lte: weekEnd };
      break;
    case 'overdue':
      match.outstandingAmount = { $gt: 0 };
      match.dueDate = { $lt: todayStart };
      break;
    case 'paid':
      match.status = FEE_STATUS.PAID;
      break;
    case 'all_pending':
    default:
      match.outstandingAmount = { $gt: 0 };
      break;
  }

  if (feeMonth !== '' && Number(feeMonth) >= 1 && Number(feeMonth) <= 12) {
    match.feeMonth = Number(feeMonth);
  }
  if (feeYear !== '' && Number(feeYear) >= 2020) {
    match.feeYear = Number(feeYear);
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

  let sortStage = { outstandingAmount: -1, dueDate: 1 };
  if (sortBy === 'oldest_overdue') {
    sortStage = { dueDate: 1, outstandingAmount: -1 };
  } else if (sortBy === 'nearest_due') {
    sortStage = { dueDate: 1, 'student.rollNumber': 1 };
  } else if (sortBy === 'student_name') {
    sortStage = { 'student.name': 1, dueDate: 1 };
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
    {
      $addFields: {
        daysOverdue: {
          $cond: [
            {
              $and: [{ $gt: ['$outstandingAmount', 0] }, { $lt: ['$dueDate', todayStart] }],
            },
            {
              $floor: {
                $divide: [{ $subtract: [todayStart, '$dueDate'] }, 86400000],
              },
            },
            0,
          ],
        },
      },
    },
    { $sort: sortStage },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limitNum }],
        totalCount: [{ $count: 'count' }],
        totals: [
          {
            $group: {
              _id: null,
              totalOutstanding: { $sum: '$outstandingAmount' },
              totalPaid: { $sum: '$paidAmount' },
              totalFeeAmount: { $sum: '$totalFeeAmount' },
            },
          },
        ],
      },
    },
  ];

  const [agg] = await FeeRecord.aggregate(pipeline);
  const dues = agg?.items || [];
  const total = agg?.totalCount?.[0]?.count || 0;
  const summary = agg?.totals?.[0] || {
    totalOutstanding: 0,
    totalPaid: 0,
    totalFeeAmount: 0,
  };

  return {
    dues,
    summary,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  };
}

export const listDues = asyncHandler(async (req, res) => {
  const data = await queryDueRecords(req.query);
  res.json({ success: true, data });
});

export const listOverdue = asyncHandler(async (req, res) => {
  const data = await queryDueRecords({
    ...req.query,
    filter: 'overdue',
    sortBy: req.query.sortBy || 'oldest_overdue',
  });
  res.json({ success: true, data });
});

export const listUpcoming = asyncHandler(async (req, res) => {
  const data = await queryDueRecords({
    ...req.query,
    filter: 'due_this_week',
    sortBy: req.query.sortBy || 'nearest_due',
  });
  res.json({ success: true, data });
});
