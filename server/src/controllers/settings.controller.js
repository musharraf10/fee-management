import Settings from '../models/Settings.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { AUDIT_ACTIONS, AUDIT_MODULES } from '../utils/constants.js';
import { createAuditLog, getClientIp } from '../services/auditLog.service.js';

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await Settings.getOrCreateDefault();
  res.json({
    success: true,
    data: { settings },
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await Settings.getOrCreateDefault();

  const previousValues = {
    hostelName: settings.hostelName,
    defaultMonthlyFee: settings.defaultMonthlyFee,
    defaultDueDay: settings.defaultDueDay,
    currentAcademicYear: settings.currentAcademicYear,
  };

  const feeChanged =
    req.body.defaultMonthlyFee !== undefined &&
    Number(req.body.defaultMonthlyFee) !== settings.defaultMonthlyFee;

  if (req.body.hostelName !== undefined) settings.hostelName = String(req.body.hostelName).trim();
  if (req.body.defaultMonthlyFee !== undefined)
    settings.defaultMonthlyFee = Number(req.body.defaultMonthlyFee);
  if (req.body.defaultDueDay !== undefined) settings.defaultDueDay = Number(req.body.defaultDueDay);
  if (req.body.currentAcademicYear !== undefined)
    settings.currentAcademicYear = String(req.body.currentAcademicYear).trim();
  settings.updatedBy = req.user._id;

  await settings.save();

  const newValues = {
    hostelName: settings.hostelName,
    defaultMonthlyFee: settings.defaultMonthlyFee,
    defaultDueDay: settings.defaultDueDay,
    currentAcademicYear: settings.currentAcademicYear,
  };

  await createAuditLog({
    user: req.user,
    action: feeChanged ? AUDIT_ACTIONS.FEE_CONFIG_UPDATE : AUDIT_ACTIONS.SETTINGS_UPDATE,
    module: feeChanged ? AUDIT_MODULES.FEE : AUDIT_MODULES.SETTINGS,
    description: feeChanged
      ? `Updated default monthly mess fee from ₹${previousValues.defaultMonthlyFee} to ₹${newValues.defaultMonthlyFee} (future records only)`
      : 'Updated hostel mess application settings',
    recordId: settings._id,
    previousValues,
    newValues,
    ipAddress: getClientIp(req),
    status: 'Success',
  });

  res.json({
    success: true,
    message: 'Settings updated successfully. Existing fee records remain unchanged.',
    data: { settings },
  });
});
