import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { PAYMENT_METHODS, getMonthName } from '../../constants/feeStatus';
import { getApiErrorMessage } from '../../services/api';
import { getStudentFeesRequest } from '../../services/feeService';
import { createPaymentRequest } from '../../services/paymentService';
import { listStudentsRequest } from '../../services/studentService';
import { formatCurrency } from '../../utils/formatCurrency';
import { toInputDate } from '../../utils/formatDate';
import SearchBar from '../../components/common/SearchBar';

function createIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `pay-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function PaymentForm({ open, initialFeeRecord = null, onSuccess, onClose }) {
  const [studentSearch, setStudentSearch] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(
    initialFeeRecord?.student?._id || initialFeeRecord?.studentId?._id || ''
  );
  const [studentFees, setStudentFees] = useState([]);
  const [feeRecordId, setFeeRecordId] = useState(initialFeeRecord?._id || '');
  const [amount, setAmount] = useState(
    initialFeeRecord ? String(initialFeeRecord.outstandingAmount) : ''
  );
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [transactionReference, setTransactionReference] = useState('');
  const [paymentDate, setPaymentDate] = useState(toInputDate(new Date()));
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || initialFeeRecord) return;
    let active = true;
    const timer = setTimeout(() => {
      listStudentsRequest({ search: studentSearch || undefined, limit: 25 })
        .then((res) => {
          if (active) setStudents(res?.data?.students || []);
        })
        .catch(() => {});
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, initialFeeRecord, studentSearch]);

  useEffect(() => {
    if (!open || !selectedStudentId || initialFeeRecord) return;
    let active = true;
    getStudentFeesRequest(selectedStudentId)
      .then((res) => {
        if (!active) return;
        const unpaid = (res?.data?.fees || []).filter((f) => f.outstandingAmount > 0);
        setStudentFees(unpaid);
        if (unpaid.length > 0) {
          setFeeRecordId(unpaid[0]._id);
          setAmount(String(unpaid[0].outstandingAmount));
        } else {
          setFeeRecordId('');
          setAmount('');
        }
      })
      .catch(() => {
        if (active) setStudentFees([]);
      });
    return () => {
      active = false;
    };
  }, [open, selectedStudentId, initialFeeRecord]);

  if (!open) return null;

  const selectedFee =
    initialFeeRecord || studentFees.find((f) => f._id === feeRecordId) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmount = Number(amount);

    if (!feeRecordId) {
      toast.error('Please select a monthly fee record.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      toast.error('Payment amount must be greater than 0.');
      return;
    }
    if (selectedFee && numAmount > selectedFee.outstandingAmount) {
      toast.error(
        `Amount cannot exceed outstanding balance (${formatCurrency(selectedFee.outstandingAmount)}).`
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await createPaymentRequest({
        feeRecordId,
        amount: numAmount,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        paymentDate,
        idempotencyKey,
      });
      toast.success(res?.message || 'Payment recorded successfully.');
      onSuccess?.(res?.data?.payment);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to record payment.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">Record Mess Fee Payment</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {!initialFeeRecord ? (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Find Student
                </label>
                <SearchBar
                  value={studentSearch}
                  onChange={setStudentSearch}
                  placeholder="Type roll number or student name..."
                />
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                >
                  <option value="">Select a student...</option>
                  {students.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.rollNumber} — {s.name} (Y{s.year} {s.branch})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Pending Monthly Fee Record
                </label>
                <select
                  value={feeRecordId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setFeeRecordId(nextId);
                    const matched = studentFees.find((f) => f._id === nextId);
                    setAmount(matched ? String(matched.outstandingAmount) : '');
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  required
                >
                  <option value="">
                    {selectedStudentId
                      ? studentFees.length === 0
                        ? 'No pending fees for this student'
                        : 'Select fee month...'
                      : 'Select a student first'}
                  </option>
                  {studentFees.map((f) => (
                    <option key={f._id} value={f._id}>
                      {getMonthName(f.feeMonth)} {f.feeYear} — Outstanding:{' '}
                      {formatCurrency(f.outstandingAmount)} ({f.status})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                {initialFeeRecord.student?.rollNumber} — {initialFeeRecord.student?.name}
              </p>
              <p className="mt-0.5">
                {getMonthName(initialFeeRecord.feeMonth)} {initialFeeRecord.feeYear} • Total:{' '}
                {formatCurrency(initialFeeRecord.totalFeeAmount)} • Paid:{' '}
                {formatCurrency(initialFeeRecord.paidAmount)}
              </p>
            </div>
          )}

          {selectedFee && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
              <span className="text-slate-600">Outstanding Balance</span>
              <span className="font-semibold text-slate-900">
                {formatCurrency(selectedFee.outstandingAmount)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Amount (₹) <span className="text-red-600">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                max={selectedFee ? selectedFee.outstandingAmount : undefined}
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Full or partial amount"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Method <span className="text-red-600">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Transaction Ref (Optional)
              </label>
              <input
                type="text"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                placeholder="UTR / Cheque / Ref No."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !feeRecordId}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PaymentForm;
