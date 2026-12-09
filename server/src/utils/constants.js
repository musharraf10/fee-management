export const ROLES = Object.freeze({
  ADMIN: 'admin',
  VIEWER: 'viewer',
});

export const STUDENT_STATUS = Object.freeze({
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
});

export const FEE_STATUS = Object.freeze({
  PENDING: 'Pending',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
});

export const PAYMENT_METHODS = Object.freeze({
  CASH: 'Cash',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
});

export const PAYMENT_STATUS = Object.freeze({
  VALID: 'Valid',
  REVERSED: 'Reversed',
});

export const PAYMENT_TYPE = Object.freeze({
  PAYMENT: 'Payment',
  REVERSAL: 'Reversal',
});

export const AUDIT_MODULES = Object.freeze({
  AUTH: 'Auth',
  STUDENT: 'Student',
  FEE: 'Fee',
  PAYMENT: 'Payment',
  IMPORT_EXPORT: 'Import/Export',
  SETTINGS: 'Settings',
});

export const AUDIT_ACTIONS = Object.freeze({
  LOGIN: 'LOGIN',
  LOGOUT: 'LOGOUT',
  LOGIN_FAILED: 'LOGIN_FAILED',
  AUTH_DENIED: 'AUTH_DENIED',
  STUDENT_CREATE: 'STUDENT_CREATE',
  STUDENT_UPDATE: 'STUDENT_UPDATE',
  STUDENT_DEACTIVATE: 'STUDENT_DEACTIVATE',
  FEE_CONFIG_UPDATE: 'FEE_CONFIG_UPDATE',
  FEE_GENERATE: 'FEE_GENERATE',
  FEE_ADJUST: 'FEE_ADJUST',
  PAYMENT_CREATE: 'PAYMENT_CREATE',
  PAYMENT_REVERSE: 'PAYMENT_REVERSE',
  EXCEL_IMPORT: 'EXCEL_IMPORT',
  EXCEL_EXPORT: 'EXCEL_EXPORT',
  SETTINGS_UPDATE: 'SETTINGS_UPDATE',
});

export const MONTH_NAMES = Object.freeze([
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]);
