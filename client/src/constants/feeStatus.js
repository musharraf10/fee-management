export const FEE_STATUS = {
  PENDING: 'Pending',
  PARTIALLY_PAID: 'Partially Paid',
  PAID: 'Paid',
  OVERDUE: 'Overdue',
};

export const PAYMENT_STATUS = {
  VALID: 'Valid',
  REVERSED: 'Reversed',
};

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer'];

export const STUDENT_STATUS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

export const ACADEMIC_YEARS = [1, 2, 3, 4];

export const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export function getMonthName(monthNumber) {
  return MONTHS.find((m) => m.value === Number(monthNumber))?.label || String(monthNumber);
}
