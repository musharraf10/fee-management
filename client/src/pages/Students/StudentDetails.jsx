import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import { getStudentFinancialStatementRequest } from '../../services/paymentService';
import { getMonthName } from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import StatusBadge from '../../components/common/StatusBadge';
import PaymentForm from '../Payments/PaymentForm';

export function StudentDetails() {
  const { id } = useParams();
  const { isAdmin } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [payFeeTarget, setPayFeeTarget] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    getStudentFinancialStatementRequest(id)
      .then((res) => {
        if (active) setData(res?.data || null);
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'Failed to load student statement.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, reloadTick]);

  if (loading) {
    return <Loader label="Loading student profile & financial statement..." />;
  }

  if (!data?.student) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm font-medium text-slate-700">Student record not found.</p>
        <Link
          to="/students"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-slate-900 underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </Link>
      </div>
    );
  }

  const { student, summary, feeRecords = [], payments = [] } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          Print Statement
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wide text-slate-500">
              Roll Number: {student.rollNumber}
            </p>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{student.name}</h2>
          </div>
          <StatusBadge status={student.status} />
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-slate-500">Year</dt>
            <dd className="mt-0.5 font-medium text-slate-900">Year {student.year}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Branch</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{student.branch}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Registered On</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{formatDate(student.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Last Updated</dt>
            <dd className="mt-0.5 font-medium text-slate-900">{formatDate(student.updatedAt)}</dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Fees Generated</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">
            {formatCurrency(summary?.totalFeesGenerated || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Paid</p>
          <p className="mt-1 text-xl font-semibold text-green-700">
            {formatCurrency(summary?.totalPaid || 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Outstanding</p>
          <p className="mt-1 text-xl font-semibold text-red-700">
            {formatCurrency(summary?.totalOutstanding || 0)}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">Monthly Fee History</h3>
        </div>
        {feeRecords.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No monthly fee records generated for this student yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right">Total Fee</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                  {isAdmin && <th className="px-4 py-3 text-right no-print">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {feeRecords.map((f) => (
                  <tr key={f._id}>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {getMonthName(f.feeMonth)} {f.feeYear}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(f.totalFeeAmount)}</td>
                    <td className="px-4 py-3 text-right text-green-700">
                      {formatCurrency(f.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {formatCurrency(f.outstandingAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(f.dueDate)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={f.status} />
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right no-print">
                        {f.outstandingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => setPayFeeTarget({ ...f, student })}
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
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Payment & Reversal Transactions
          </h3>
        </div>
        {payments.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No payment transactions recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Receipt No.</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Fee Month</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {p.receiptNumber}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(p.paymentDate)}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {p.feeRecordId
                        ? `${getMonthName(p.feeRecordId.feeMonth)} ${p.feeRecordId.feeYear}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">{p.type}</td>
                    <td className="px-4 py-3 text-xs">{p.paymentMethod}</td>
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
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {p.reversalReason
                        ? `Reason: ${p.reversalReason}`
                        : p.transactionReference || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {payFeeTarget && (
        <PaymentForm
          open={Boolean(payFeeTarget)}
          initialFeeRecord={payFeeTarget}
          onSuccess={() => {
            setPayFeeTarget(null);
            setReloadTick((t) => t + 1);
          }}
          onClose={() => setPayFeeTarget(null)}
        />
      )}
    </div>
  );
}

export default StudentDetails;
