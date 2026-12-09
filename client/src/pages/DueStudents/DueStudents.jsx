import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import { listDuesRequest } from '../../services/dueService';
import { ACADEMIC_YEARS, MONTHS, getMonthName } from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import StatusBadge from '../../components/common/StatusBadge';
import PaymentForm from '../Payments/PaymentForm';

const FILTER_TABS = [
  { key: 'all_pending', label: 'All Pending' },
  { key: 'due_today', label: 'Due Today' },
  { key: 'due_this_week', label: 'Due This Week' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'paid', label: 'Paid' },
];

export function DueStudents() {
  const { isAdmin } = useAuth();

  const [dues, setDues] = useState([]);
  const [summary, setSummary] = useState({ totalOutstanding: 0, totalPaid: 0, totalFeeAmount: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  const [filter, setFilter] = useState('all_pending');
  const [feeMonth, setFeeMonth] = useState('');
  const [feeYear, setFeeYear] = useState('');
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('highest_outstanding');
  const [page, setPage] = useState(1);

  const [payTarget, setPayTarget] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listDuesRequest({
        filter,
        feeMonth: feeMonth || undefined,
        feeYear: feeYear || undefined,
        branch: branch || undefined,
        year: year || undefined,
        search: search || undefined,
        sortBy,
        page,
        limit: 20,
      })
        .then((res) => {
          if (!active) return;
          setDues(res?.data?.dues || []);
          setSummary(
            res?.data?.summary || { totalOutstanding: 0, totalPaid: 0, totalFeeAmount: 0 }
          );
          setPagination(res?.data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
        })
        .catch((err) => {
          if (active) toast.error(getApiErrorMessage(err, 'Failed to load due students.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [filter, feeMonth, feeYear, branch, year, search, sortBy, page, reloadTick]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Due & Overdue Students</h2>
            <p className="text-xs text-slate-500">
              Filtered outstanding balance:{' '}
              <span className="font-semibold text-red-700">
                {formatCurrency(summary.totalOutstanding)}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setFilter(tab.key);
              setPage(1);
            }}
            className={`rounded-lg border px-3.5 py-1.5 text-xs font-medium transition-colors ${
              filter === tab.key
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search roll no. or name..."
            className="lg:col-span-2"
          />

          <select
            value={feeMonth}
            onChange={(e) => {
              setFeeMonth(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Months</option>
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>

          <input
            type="number"
            min="2020"
            max="2100"
            value={feeYear}
            onChange={(e) => {
              setFeeYear(e.target.value);
              setPage(1);
            }}
            placeholder="Fee Year"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700"
            >
              <option value="">Year</option>
              {ACADEMIC_YEARS.map((y) => (
                <option key={y} value={y}>
                  Y{y}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                setPage(1);
              }}
              placeholder="Branch"
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm uppercase text-slate-700"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="highest_outstanding">Sort: Highest Outstanding</option>
            <option value="oldest_overdue">Sort: Oldest Overdue Date</option>
            <option value="nearest_due">Sort: Nearest Due Date</option>
            <option value="student_name">Sort: Student Name</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <Loader label="Loading due records..." />
        ) : dues.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No records match this filter</p>
            <p className="mt-1 text-xs text-slate-500">
              Try switching tabs or clearing filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Year / Branch</th>
                  <th className="px-4 py-3">Fee Month</th>
                  <th className="px-4 py-3 text-right">Total Fee</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Days Overdue</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dues.map((row) => (
                  <tr key={row._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {row.student?.rollNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/students/${row.student?._id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {row.student?.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      Year {row.student?.year} • {row.student?.branch}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {getMonthName(row.feeMonth)} {row.feeYear}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(row.totalFeeAmount)}</td>
                    <td className="px-4 py-3 text-right text-green-700">
                      {formatCurrency(row.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(row.outstandingAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(row.dueDate)}</td>
                    <td className="px-4 py-3 text-right text-xs font-semibold">
                      {row.daysOverdue > 0 ? (
                        <span className="text-red-700">{row.daysOverdue}d</span>
                      ) : (
                        <span className="text-slate-400">0d</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        {row.outstandingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => setPayTarget(row)}
                            className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Pay
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          page={pagination.page}
          totalPages={pagination.totalPages}
          total={pagination.total}
          limit={pagination.limit}
          onPageChange={(nextPage) => setPage(nextPage)}
        />
      </div>

      {payTarget && (
        <PaymentForm
          open={Boolean(payTarget)}
          initialFeeRecord={payTarget}
          onSuccess={() => {
            setPayTarget(null);
            setReloadTick((t) => t + 1);
          }}
          onClose={() => setPayTarget(null)}
        />
      )}
    </div>
  );
}

export default DueStudents;
