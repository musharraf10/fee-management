import { useEffect, useState } from 'react';
import { BarChart3, Download, Printer } from 'lucide-react';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import {
  getDailyReportRequest,
  getMonthlyReportRequest,
  getOutstandingReportRequest,
  getOverdueReportRequest,
  getPaymentMethodReportRequest,
  getReversedPaymentsReportRequest,
  getStudentReportRequest,
} from '../../services/reportService';
import {
  exportDuesRequest,
  exportMonthlyCollectionRequest,
  exportPaymentsRequest,
} from '../../services/importService';
import { listStudentsRequest } from '../../services/studentService';
import { ACADEMIC_YEARS, MONTHS, getMonthName } from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import StatusBadge from '../../components/common/StatusBadge';

const REPORT_TYPES = [
  { key: 'daily', label: 'Daily Collection' },
  { key: 'monthly', label: 'Monthly Collection' },
  { key: 'outstanding', label: 'Pending Dues' },
  { key: 'overdue', label: 'Overdue Students' },
  { key: 'student', label: 'Student Statement' },
  { key: 'payment_methods', label: 'Payment Methods' },
  { key: 'fee_generation', label: 'Monthly Fee Generation' },
  { key: 'reversed', label: 'Reversed Payments' },
];

export function Reports() {
  const { isAdmin } = useAuth();
  const now = new Date();

  const [reportType, setReportType] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [feeMonth, setFeeMonth] = useState('');
  const [feeYear, setFeeYear] = useState(String(now.getFullYear()));
  const [branch, setBranch] = useState('');
  const [year, setYear] = useState('');
  const [students, setStudents] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listStudentsRequest({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const list = res?.data?.students || [];
        setStudents(list);
        if (list.length > 0) setSelectedStudentId((prev) => prev || list[0]._id);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const params = {
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      feeMonth: feeMonth || undefined,
      feeYear: feeYear || undefined,
      branch: branch || undefined,
      year: year || undefined,
    };

    const load = async () => {
      if (reportType === 'daily') return getDailyReportRequest(params);
      if (reportType === 'monthly' || reportType === 'fee_generation')
        return getMonthlyReportRequest(params);
      if (reportType === 'outstanding') return getOutstandingReportRequest(params);
      if (reportType === 'overdue') return getOverdueReportRequest(params);
      if (reportType === 'payment_methods') return getPaymentMethodReportRequest(params);
      if (reportType === 'reversed') return getReversedPaymentsReportRequest(params);
      if (reportType === 'student') {
        if (!selectedStudentId) return { data: null };
        return getStudentReportRequest(selectedStudentId);
      }
      return { data: null };
    };

    const timer = setTimeout(() => {
      load()
        .then((res) => {
          if (active) setReportData(res?.data || null);
        })
        .catch((err) => {
          if (active) toast.error(getApiErrorMessage(err, 'Failed to load report.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [reportType, startDate, endDate, feeMonth, feeYear, branch, year, selectedStudentId]);

  const handleExcelDownload = async () => {
    try {
      if (reportType === 'daily') {
        await exportPaymentsRequest({ startDate, endDate });
        toast.success('Payments report downloaded.');
        return;
      }
      if (reportType === 'outstanding' || reportType === 'overdue') {
        await exportDuesRequest({
          overdueOnly: reportType === 'overdue' ? 'true' : 'false',
          feeMonth,
          feeYear,
        });
        toast.success('Dues report downloaded.');
        return;
      }
      if (reportType === 'monthly' || reportType === 'fee_generation') {
        await exportMonthlyCollectionRequest({ feeYear });
        toast.success('Monthly collection report downloaded.');
        return;
      }

      // Client-side SheetJS export for aggregated summary views
      let rows = [];
      if (reportType === 'payment_methods') {
        rows = (reportData?.rows || []).map((r) => ({
          Method: r.paymentMethod,
          Transactions: r.transactionCount,
          'Total Amount': r.totalAmount,
          'Average Payment': r.avgAmount,
        }));
      } else if (reportType === 'reversed') {
        rows = (reportData?.records || []).map((r) => ({
          Receipt: r.receiptNumber,
          'Roll Number': r.student?.rollNumber,
          Student: r.student?.name,
          Amount: r.amount,
          Method: r.paymentMethod,
          Reason: r.reversalReason,
          'Reversed At': formatDate(r.reversedAt),
        }));
      } else if (reportType === 'student' && reportData?.feeRecords) {
        rows = reportData.feeRecords.map((f) => ({
          Month: `${getMonthName(f.feeMonth)} ${f.feeYear}`,
          'Total Fee': f.totalFeeAmount,
          Paid: f.paidAmount,
          Outstanding: f.outstandingAmount,
          Status: f.status,
        }));
      }

      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Report');
      XLSX.writeFile(wb, `hostel-mess-${reportType}-report.xlsx`);
      toast.success('Report downloaded.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to export report.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <BarChart3 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Financial Reports</h2>
            <p className="text-xs text-slate-500">
              Server-aggregated collection, dues, method, generation, and reversal reports.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print Report
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={handleExcelDownload}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Download className="h-4 w-4" />
              Export Excel
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 no-print">
        {REPORT_TYPES.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setLoading(true);
              setReportType(tab.key);
            }}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              reportType === tab.key
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 no-print">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          {(reportType === 'daily' ||
            reportType === 'payment_methods' ||
            reportType === 'reversed') && (
            <>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start Date"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                aria-label="End Date"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </>
          )}

          {(reportType === 'monthly' ||
            reportType === 'fee_generation' ||
            reportType === 'outstanding' ||
            reportType === 'overdue') && (
            <>
              <select
                value={feeMonth}
                onChange={(e) => setFeeMonth(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                onChange={(e) => setFeeYear(e.target.value)}
                placeholder="Fee Year"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </>
          )}

          {reportType === 'student' ? (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="lg:col-span-3 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {students.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.rollNumber} — {s.name} (Y{s.year} {s.branch})
                </option>
              ))}
            </select>
          ) : (
            <>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">All Student Years</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="Branch (e.g. CSE)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              />
            </>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <Loader label="Generating report..." />
        ) : reportType === 'daily' ? (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-6 border-b border-slate-200 pb-3 text-sm">
              <div>
                <span className="text-slate-500">Total Collected: </span>
                <span className="font-semibold text-green-700">
                  {formatCurrency(reportData?.summary?.totalAmount || 0)}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Transactions: </span>
                <span className="font-semibold text-slate-900">
                  {reportData?.summary?.totalTransactions || 0}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5 text-right">Transactions</th>
                    <th className="px-4 py-2.5 text-right">Total Collected</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(reportData?.byDay || []).map((d) => (
                    <tr key={d._id}>
                      <td className="px-4 py-2.5 font-medium">{d._id}</td>
                      <td className="px-4 py-2.5 text-right">{d.count}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-green-700">
                        {formatCurrency(d.totalCollected)}
                      </td>
                    </tr>
                  ))}
                  {(!reportData?.byDay || reportData.byDay.length === 0) && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                        No collections found for the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : reportType === 'monthly' || reportType === 'fee_generation' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right">Students</th>
                  <th className="px-4 py-3 text-right">Billed</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3 text-right">Rate</th>
                  <th className="px-4 py-3 text-right">Paid / Partial / Pending / Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportData?.rows || []).map((r) => (
                  <tr key={`${r.feeYear}-${r.feeMonth}`}>
                    <td className="px-4 py-3 font-medium">
                      {r.monthName} {r.feeYear}
                    </td>
                    <td className="px-4 py-3 text-right">{r.studentCount}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(r.totalBilled)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">
                      {formatCurrency(r.totalCollected)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-orange-700">
                      {formatCurrency(r.totalOutstanding)}
                    </td>
                    <td className="px-4 py-3 text-right">{r.collectionRate}%</td>
                    <td className="px-4 py-3 text-right text-xs text-slate-600">
                      {r.paidCount} / {r.partialCount} / {r.pendingCount} / {r.overdueCount}
                    </td>
                  </tr>
                ))}
                {(!reportData?.rows || reportData.rows.length === 0) && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No monthly records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : reportType === 'outstanding' || reportType === 'overdue' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Roll No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Period</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportData?.records || []).map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {r.student?.rollNumber}
                    </td>
                    <td className="px-4 py-3">{r.student?.name}</td>
                    <td className="px-4 py-3 text-xs">
                      {getMonthName(r.feeMonth)} {r.feeYear}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(r.totalFeeAmount)}</td>
                    <td className="px-4 py-3 text-right text-green-700">
                      {formatCurrency(r.paidAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-700">
                      {formatCurrency(r.outstandingAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs">{formatDate(r.dueDate)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                  </tr>
                ))}
                {(!reportData?.records || reportData.records.length === 0) && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No pending or overdue records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : reportType === 'payment_methods' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3 text-right">Transactions</th>
                  <th className="px-4 py-3 text-right">Total Collected</th>
                  <th className="px-4 py-3 text-right">Average Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportData?.rows || []).map((r) => (
                  <tr key={r.paymentMethod}>
                    <td className="px-4 py-3 font-medium">{r.paymentMethod}</td>
                    <td className="px-4 py-3 text-right">{r.transactionCount}</td>
                    <td className="px-4 py-3 text-right font-semibold text-green-700">
                      {formatCurrency(r.totalAmount)}
                    </td>
                    <td className="px-4 py-3 text-right">{formatCurrency(r.avgAmount)}</td>
                  </tr>
                ))}
                {(!reportData?.rows || reportData.rows.length === 0) && (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No valid payments found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : reportType === 'reversed' ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Receipt No.</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Reversed By</th>
                  <th className="px-4 py-3">Reversed Date</th>
                  <th className="px-4 py-3">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(reportData?.records || []).map((r) => (
                  <tr key={r._id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {r.receiptNumber}
                    </td>
                    <td className="px-4 py-3">
                      {r.student?.rollNumber} — {r.student?.name}
                    </td>
                    <td className="px-4 py-3 text-xs">{r.paymentMethod}</td>
                    <td className="px-4 py-3 text-right font-semibold text-red-700">
                      {formatCurrency(r.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs">{r.reversedByUser?.name || '—'}</td>
                    <td className="px-4 py-3 text-xs">{formatDate(r.reversedAt)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.reversalReason}</td>
                  </tr>
                ))}
                {(!reportData?.records || reportData.records.length === 0) && (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                      No reversed payments found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            {reportData?.student ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {reportData.student.rollNumber} — {reportData.student.name}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Year {reportData.student.year} • {reportData.student.branch}
                    </p>
                  </div>
                  <div className="flex gap-6 text-sm">
                    <div>
                      <span className="text-slate-500">Billed: </span>
                      <span className="font-semibold">
                        {formatCurrency(reportData.summary?.totalFeesGenerated)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Paid: </span>
                      <span className="font-semibold text-green-700">
                        {formatCurrency(reportData.summary?.totalPaid)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500">Outstanding: </span>
                      <span className="font-semibold text-red-700">
                        {formatCurrency(reportData.summary?.totalOutstanding)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                      <tr>
                        <th className="px-4 py-2.5">Period</th>
                        <th className="px-4 py-2.5 text-right">Total Fee</th>
                        <th className="px-4 py-2.5 text-right">Paid</th>
                        <th className="px-4 py-2.5 text-right">Outstanding</th>
                        <th className="px-4 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(reportData.feeRecords || []).map((f) => (
                        <tr key={f._id}>
                          <td className="px-4 py-2.5 font-medium">
                            {getMonthName(f.feeMonth)} {f.feeYear}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {formatCurrency(f.totalFeeAmount)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-green-700">
                            {formatCurrency(f.paidAmount)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold">
                            {formatCurrency(f.outstandingAmount)}
                          </td>
                          <td className="px-4 py-2.5">
                            <StatusBadge status={f.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                Select a student to view their payment statement.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default Reports;
