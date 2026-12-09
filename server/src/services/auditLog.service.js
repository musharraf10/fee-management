import AuditLog from '../models/AuditLog.js';

export function getClientIp(req) {
  if (!req) return null;
  const forwarded = req.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
}

/**
 * Creates an append-only audit log entry.
 * Accepts an optional Mongoose ClientSession so financial mutations and audit writes commit atomically.
 */
export async function createAuditLog(
  {
    user = null,
    userId = null,
    userName = 'System',
    userRole = null,
    action,
    module,
    description,
    recordId = null,
    previousValues = null,
    newValues = null,
    reason = null,
    ipAddress = null,
    status = 'Success',
  },
  session = null
) {
  const payload = {
    userId: user?._id || user?.id || userId || null,
    userName: user?.name || user?.email || userName || 'System',
    userRole: user?.role || userRole || null,
    action,
    module,
    description,
    recordId: recordId != null ? String(recordId) : null,
    previousValues,
    newValues,
    reason,
    ipAddress,
    status,
  };

  const options = session ? { session } : {};
  const [created] = await AuditLog.create([payload], options);
  return created;
}

export default {
  createAuditLog,
  getClientIp,
};
