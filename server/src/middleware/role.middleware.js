import { ApiError } from '../utils/ApiError.js';
import { AUDIT_ACTIONS, AUDIT_MODULES } from '../utils/constants.js';
import { createAuditLog, getClientIp } from '../services/auditLog.service.js';

export function authorize(...allowedRoles) {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        return next(new ApiError(401, 'Authentication required.'));
      }

      if (!allowedRoles.includes(req.user.role)) {
        await createAuditLog({
          user: req.user,
          action: AUDIT_ACTIONS.AUTH_DENIED,
          module: AUDIT_MODULES.AUTH,
          description: `Unauthorized attempt to ${req.method} ${req.originalUrl} by role ${req.user.role}`,
          ipAddress: getClientIp(req),
          status: 'Failure',
        }).catch(() => {});

        return next(
          new ApiError(403, 'Access denied. You do not have permission for this action.')
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export default authorize;
