const STATUS_STYLES = {
  Paid: 'bg-green-50 text-green-700 border-green-200',
  Valid: 'bg-green-50 text-green-700 border-green-200',
  Active: 'bg-green-50 text-green-700 border-green-200',
  Success: 'bg-green-50 text-green-700 border-green-200',
  Completed: 'bg-green-50 text-green-700 border-green-200',

  Pending: 'bg-orange-50 text-orange-700 border-orange-200',
  'Partially Paid': 'bg-orange-50 text-orange-700 border-orange-200',
  'Due Today': 'bg-orange-50 text-orange-700 border-orange-200',

  Overdue: 'bg-red-50 text-red-700 border-red-200',
  Reversed: 'bg-red-50 text-red-700 border-red-200',
  Failure: 'bg-red-50 text-red-700 border-red-200',
  Failed: 'bg-red-50 text-red-700 border-red-200',

  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  admin: 'bg-slate-900 text-white border-slate-900',
  viewer: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function StatusBadge({ status, className = '' }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {status}
    </span>
  );
}

export default StatusBadge;
