import { useEffect, useState } from 'react';
import { CalendarPlus, CreditCard, Edit2, ReceiptIndianRupee, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import {
  generateFeesRequest,
  listFeesRequest,
  updateFeeRecordRequest,
} from '../../services/feeService';
import { getSettingsRequest } from '../../services/settingsService';
import {
  ACADEMIC_YEARS,
  FEE_STATUS,
  MONTHS,
  getMonthName,
} from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, toInputDate } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import StatusBadge from '../../components/common/StatusBadge';
import PaymentForm from '../Payments/PaymentForm';

export function Fees() {
  const { isAdmin } = useAuth();
  const now = new Date();

  const [fees, setFees] = useState([]);
  const [summary, setSummary] = useState({ totalFees: 0, totalPaid: 0, totalOutstanding: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);

  // Filters
  const [feeMonth, setFeeMonth] = useState('');
  const [feeYear, setFeeYear] = useState(String(now.getFullYear()));
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [page, setPage] = useState(1);

  // Generate Modal
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genMonth, setGenMonth] = useState(String(now.getMonth() + 1));
  const [genYear, setGenYear] = useState(String(now.getFullYear()));
  const [genDueDate, setGenDueDate] = useState('');
  const [genFeeAmount, setGenFeeAmount] = useState('');
  const [genStudentYear, setGenStudentYear] = useState('');
  const [genBranch, setGenBranch] = useState('');
  const [generating, setGenerating] = useState(false);

  // Adjust Modal
  const [adjustTarget, setAdjustTarget] = useState(null);
  const [adjTotalFee, setAdjTotalFee] = useState('');
  const [adjDueDate, setAdjDueDate] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  const [payTarget, setPayTarget] = useState(null);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    getSettingsRequest()
      .then((res) => {
        if (!active) return;
        const s = res?.data?.settings || null;
        setSettings(s);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listFeesRequest({
        feeMonth: feeMonth || undefined,
        feeYear: feeYear || undefined,
        status: status || undefined,
        search: search || undefined,
        year: year || undefined,
        page,
        limit: 20,
      })
        .then((res) => {
          if (!active) return;
          setFees(res?.data?.fees || []);
          setSummary(res?.data?.summary || { totalFees: 0, totalPaid: 0, totalOutstanding: 0 });
          setPagination(res?.data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
        })
        .catch((err) => {
          if (active) toast.error(getApiErrorMessage(err, 'Failed to load fee records.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [feeMonth, feeYear, status, search, year, page, reloadTick]);

  const handleOpenGenerate = () => {
    const m = Number(genMonth);
    const y = Number(genYear);
    const dueDay = settings?.defaultDueDay || 10;
    const defaultDate = new Date(y, m - 1, dueDay);
    setGenDueDate(toInputDate(defaultDate));
    setGenFeeAmount(settings ? String(settings.defaultMonthlyFee) : '4500');
    setGenerateOpen(true);
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await generateFeesRequest({
        feeMonth: Number(genMonth),
        feeYear: Number(genYear),
        dueDate: genDueDate || undefined,
        feeAmount: genFeeAmount ? Number(genFeeAmount) : undefined,
        year: genStudentYear ? Number(genStudentYear) : undefined,
        branch: genBranch.trim() || undefined,
      });
      toast.success(res?.message || 'Monthly fees generated.');
      setGenerateOpen(false);
      setFeeMonth(genMonth);
      setFeeYear(genYear);
      setPage(1);
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to generate monthly fees.'));
    } finally {
      setGenerating(false);
    }
  };

  const openAdjustModal = (fee) => {
    setAdjustTarget(fee);
    setAdjTotalFee(String(fee.totalFeeAmount));
    setAdjDueDate(toInputDate(fee.dueDate));
    setAdjReason('');
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    if (!adjustTarget) return;
    if (adjReason.trim().length < 3) {
      toast.error('Please enter a clear adjustment reason.');
      return;
    }

    setAdjusting(true);
    try {
      await updateFeeRecordRequest(adjustTarget._id, {
        totalFeeAmount: Number(adjTotalFee),
        dueDate: adjDueDate,
        reason: adjReason.trim(),
      });
      toast.success('Fee record adjusted with audit log.');
      setAdjustTarget(null);
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to adjust fee record.'));
    } finally {
      setAdjusting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ReceiptIndianRupee className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Monthly Mess Fee Records</h2>
            <p className="text-xs text-slate-500">
              Configured default monthly fee:{' '}
              <span className="font-semibold text-slate-800">
                {formatCurrency(settings?.defaultMonthlyFee || 4500)}
              </span>
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={handleOpenGenerate}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            <CalendarPlus className="h-4 w-4" />
            Generate Monthly Fees
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Filtered Total Billed</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatCurrency(summary.totalFees)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Filtered Total Paid</p>
          <p className="mt-1 text-xl font-semibold text-green-700">
            {formatCurrency(summary.totalPaid)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Filtered Outstanding</p>
          <p className="mt-1 text-xl font-semibold text-orange-700">
            {formatCurrency(summary.totalOutstanding)}
          </p>
        </div>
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
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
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
            placeholder="Year"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          />

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {Object.values(FEE_STATUS).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          >
            <option value="">All Student Years</option>
            {ACADEMIC_YEARS.map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <Loader label="Loading fee records..." />
        ) : fees.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No fee records found</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your filters or generate monthly fees for active students.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right">Total Fee</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fees.map((fee) => (
                  <tr key={fee._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {fee.student?.rollNumber}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{fee.student?.name}</p>
                      <p className="text-xs text-slate-500">
                        Year {fee.student?.year} • {fee.student?.branch}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {getMonthName(fee.feeMonth)} {fee.feeYear}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-900">
                      {formatCurrency(fee.totalFeeAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-green-700">
                      {formatCurrency(fee.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatCurrency(fee.outstandingAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(fee.dueDate)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={fee.status} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {fee.outstandingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => setPayTarget(fee)}
                              className="inline-flex items-center gap-1 rounded-md bg-green-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-green-700"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              Pay
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openAdjustModal(fee)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                            Adjust
                          </button>
                        </div>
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

      {generateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Generate Monthly Mess Fees</h3>
              <button
                type="button"
                onClick={() => setGenerateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleGenerate} className="space-y-4 p-6">
              <p className="text-xs text-slate-500">
                Creates fee records for all active students who do not already have a record for
                the selected month and year.
              </p>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Month</label>
                  <select
                    value={genMonth}
                    onChange={(e) => setGenMonth(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    {MONTHS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Year</label>
                  <input
                    type="number"
                    min="2020"
                    max="2100"
                    value={genYear}
                    onChange={(e) => setGenYear(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Fee Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={genFeeAmount}
                    onChange={(e) => setGenFeeAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Due Date</label>
                  <input
                    type="date"
                    value={genDueDate}
                    onChange={(e) => setGenDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Student Year (Optional)
                  </label>
                  <select
                    value={genStudentYear}
                    onChange={(e) => setGenStudentYear(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">All Years</option>
                    {ACADEMIC_YEARS.map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Branch (Optional)
                  </label>
                  <input
                    type="text"
                    value={genBranch}
                    onChange={(e) => setGenBranch(e.target.value)}
                    placeholder="e.g. CSE"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setGenerateOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {generating ? 'Generating...' : 'Generate Fees'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Adjust Student Fee</h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAdjust} className="space-y-4 p-6">
              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  {adjustTarget.student?.rollNumber} — {adjustTarget.student?.name}
                </p>
                <p className="mt-0.5">
                  {getMonthName(adjustTarget.feeMonth)} {adjustTarget.feeYear} • Already Paid:{' '}
                  {formatCurrency(adjustTarget.paidAmount)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Total Fee Amount (₹)
                </label>
                <input
                  type="number"
                  min={adjustTarget.paidAmount}
                  step="0.01"
                  value={adjTotalFee}
                  onChange={(e) => setAdjTotalFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Due Date</label>
                <input
                  type="date"
                  value={adjDueDate}
                  onChange={(e) => setAdjDueDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Adjustment Reason <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={2}
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g. Mess rebate approved for 5 days"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjusting}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {adjusting ? 'Saving...' : 'Save Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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

export default Fees;
