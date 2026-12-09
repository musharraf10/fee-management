import AuditLog from '../models/AuditLog.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS, AUDIT_MODULES } from '../utils/constants.js';

export const listAuditLogs = asyncHandler(async (req, res) => {
  const {
    startDate = '',
    endDate = '',
    userId = '',
    action = '',
    module = '',
    status = '',
    search = '',
    page = 1,
    limit = 25,
  } = req.query;

  const query = {};

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) {
      const s = new Date(startDate);
      if (!Number.isNaN(s.getTime())) query.createdAt.$gte = s;
    }
    if (endDate) {
      const e = new Date(endDate);
      if (!Number.isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        query.createdAt.$lte = e;
      }
    }
    if (Object.keys(query.createdAt).length === 0) delete query.createdAt;
  }

  if (userId) query.userId = userId;
  if (action && Object.values(AUDIT_ACTIONS).includes(action)) query.action = action;
  if (module && Object.values(AUDIT_MODULES).includes(module)) query.module = module;
  if (status && ['Success', 'Failure'].includes(status)) query.status = status;

  if (search && String(search).trim()) {
    const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    query.$or = [{ description: regex }, { userName: regex }, { recordId: regex }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));
  const skip = (pageNum - 1) * limitNum;

  const [logs, total, users] = await Promise.all([
    AuditLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    AuditLog.countDocuments(query),
    User.find().select('_id name email role').sort({ name: 1 }).lean(),
  ]);

  res.json({
    success: true,
    data: {
      logs,
      filters: {
        users,
        actions: Object.values(AUDIT_ACTIONS),
        modules: Object.values(AUDIT_MODULES),
      },
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getAuditLogById = asyncHandler(async (req, res) => {
  const log = await AuditLog.findById(req.params.id).lean();
  if (!log) {
    throw new ApiError(404, 'Audit log entry not found.');
  }

  res.json({
    success: true,
    data: { log },
  });
});
