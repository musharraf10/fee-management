import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Plus, Printer, RotateCcw, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import {
  getPaymentByIdRequest,
  listPaymentsRequest,
  reversePaymentRequest,
} from '../../services/paymentService';
import { PAYMENT_METHODS, PAYMENT_STATUS, getMonthName } from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import StatusBadge from '../../components/common/StatusBadge';
import PaymentForm from './PaymentForm';

export function Payments() {
  const { isAdmin } = useAuth();

  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [reloadTick, setReloadTick] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [receiptPayment, setReceiptPayment] = useState(null);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reversing, setReversing] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listPaymentsRequest({
        search: search || undefined,
        paymentMethod: paymentMethod || undefined,
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 20,
      })
        .then((res) => {
          if (!active) return;
          setPayments(res?.data?.payments || []);
          setPagination(res?.data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
        })
        .catch((err) => {
          if (active) toast.error(getApiErrorMessage(err, 'Failed to load payments.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, paymentMethod, status, startDate, endDate, page, reloadTick]);

  const handleOpenReceipt = async (paymentId) => {
    try {
      const res = await getPaymentByIdRequest(paymentId);
      setReceiptPayment(res?.data?.payment || null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load payment receipt.'));
    }
  };

  const handleReverse = async (e) => {
    e.preventDefault();
    if (!reverseTarget) return;
    if (reverseReason.trim().length < 3) {
      toast.error('Please enter a reversal reason (at least 3 characters).');
      return;
    }

    setReversing(true);
    try {
      const res = await reversePaymentRequest(reverseTarget._id, reverseReason.trim());
      toast.success(res?.message || 'Payment reversed.');
      setReverseTarget(null);
      setReverseReason('');
      setReloadTick((t) => t + 1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to reverse payment.'));
    } finally {
      setReversing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Payment Ledger</h2>
            <p className="text-xs text-slate-500">
              Immutable mess fee payments, partial settlements, and reversal transactions.
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            <Plus className="h-4 w-4" />
            Record Payment
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 no-print">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Receipt no. or roll no..."
            className="lg:col-span-2"
          />

          <select
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Methods</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value={PAYMENT_STATUS.VALID}>Valid</option>
            <option value={PAYMENT_STATUS.REVERSED}>Reversed</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            aria-label="From date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            aria-label="To date"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white no-print">
        {loading ? (
          <Loader label="Loading payment transactions..." />
        ) : payments.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No payment records found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your filters or record a new student payment.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Receipt No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Fee Month</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/students/${p.student?._id}`}
                        className="font-medium text-slate-900 hover:underline"
                      >
                        {p.student?.rollNumber} — {p.student?.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.feeRecord
                        ? `${getMonthName(p.feeRecord.feeMonth)} ${p.feeRecord.feeYear}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">{p.type}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.paymentMethod}</td>
                    <td
                      className={`px-4 py-3 text-right font-semibold ${
                        p.type === 'Reversal'
                          ? 'text-red-700'
                          : p.status === 'Reversed'
                          ? 'text-slate-400 line-through'
                          : 'text-green-700'
                      }`}
                    >
                      {p.type === 'Reversal' ? `-${formatCurrency(p.amount)}` : formatCurrency(p.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenReceipt(p._id)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="h-3.5 w-3.5" />
                          Receipt
                        </button>
                        {isAdmin && p.type === 'Payment' && p.status === 'Valid' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(p);
                              setReverseReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reverse
                          </button>
                        )}
                      </div>
                    </td>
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

      {formOpen && (
        <PaymentForm
          open={formOpen}
          onSuccess={(created) => {
            setFormOpen(false);
            setReloadTick((t) => t + 1);
            if (created?._id) handleOpenReceipt(created._id);
          }}
          onClose={() => setFormOpen(false)}
        />
      )}

      {reverseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-lg">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Reverse Payment</h3>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReverse} className="space-y-4 p-6">
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <p className="font-semibold">
                  Reversing Receipt {reverseTarget.receiptNumber} ({formatCurrency(reverseTarget.amount)})
                </p>
                <p className="mt-1">
                  The original payment record will be preserved and marked Reversed, and a linked
                  reversal transaction will be created.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Reversal Reason <span className="text-red-600">*</span>
                </label>
                <textarea
                  rows={3}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="Explain why this payment is being reversed..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversing}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {reversing ? 'Reversing...' : 'Confirm Reversal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-lg print:border-0 print:shadow-none">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Hostel Mess Fee Receipt
                </p>
                <h3 className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {receiptPayment.receiptNumber}
                </h3>
              </div>
              <StatusBadge status={receiptPayment.status} />
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Payment ID</dt>
                <dd className="font-mono text-xs font-medium text-slate-900">
                  {receiptPayment.paymentId}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Transaction Type</dt>
                <dd className="font-medium text-slate-900">{receiptPayment.type}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Student</dt>
                <dd className="font-medium text-slate-900">
                  {receiptPayment.studentId?.name} ({receiptPayment.studentId?.rollNumber})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Year / Branch</dt>
                <dd className="text-slate-700">
                  Year {receiptPayment.studentId?.year} • {receiptPayment.studentId?.branch}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Fee Period</dt>
                <dd className="font-medium text-slate-900">
                  {receiptPayment.feeRecordId
                    ? `${getMonthName(receiptPayment.feeRecordId.feeMonth)} ${receiptPayment.feeRecordId.feeYear}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Payment Date</dt>
                <dd className="text-slate-700">{formatDateTime(receiptPayment.paymentDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Payment Method</dt>
                <dd className="font-medium text-slate-900">{receiptPayment.paymentMethod}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Reference</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {receiptPayment.transactionReference || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Amount</dt>
                <dd className="text-lg font-bold text-slate-900">
                  {formatCurrency(receiptPayment.amount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Remaining Fee Balance</dt>
                <dd className="font-semibold text-orange-700">
                  {formatCurrency(receiptPayment.feeRecordId?.outstandingAmount ?? 0)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-slate-500">Recorded By</dt>
                <dd className="text-xs text-slate-700">
                  {receiptPayment.recordedBy?.name} ({receiptPayment.recordedBy?.email})
                </dd>
              </div>
              {receiptPayment.reversalReason && (
                <div className="col-span-2 rounded-lg bg-red-50 p-3 text-xs text-red-800">
                  <p className="font-semibold">Reversal Note</p>
                  <p className="mt-0.5">{receiptPayment.reversalReason}</p>
                </div>
              )}
            </dl>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4 no-print">
              <button
                type="button"
                onClick={() => setReceiptPayment(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                Print Receipt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Payments;
