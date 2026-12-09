import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../services/api';
import {
  confirmImportRequest,
  downloadTemplateRequest,
  exportDuesRequest,
  exportMonthlyCollectionRequest,
  exportPaymentsRequest,
  exportStudentsRequest,
  getImportHistoryRequest,
  previewImportRequest,
} from '../../services/importService';
import { formatDateTime } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';

export function ImportExport() {
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [history, setHistory] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(true);

  const fetchHistory = useCallback(async (pageToLoad = historyPage) => {
    setHistoryLoading(true);
    try {
      const res = await getImportHistoryRequest({ page: pageToLoad, limit: 10 });
      setHistory(res?.data?.jobs || []);
      setHistoryPagination(
        res?.data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load import history.'));
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage]);

  useEffect(() => {
    let active = true;
    getImportHistoryRequest({ page: historyPage, limit: 10 })
      .then((res) => {
        if (!active) return;
        setHistory(res?.data?.jobs || []);
        setHistoryPagination(
          res?.data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
        );
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'Failed to load import history.'));
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [historyPage]);

  const handleDownloadTemplate = async () => {
    try {
      await downloadTemplateRequest();
      toast.success('Template downloaded.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to download template.'));
    }
  };

  const handleExportStudents = async () => {
    try {
      await exportStudentsRequest();
      toast.success('Student directory exported.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to export students.'));
    }
  };

  const handleExportPayments = async () => {
    try {
      await exportPaymentsRequest();
      toast.success('Payment history exported.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to export payments.'));
    }
  };

  const handleExportDues = async () => {
    try {
      await exportDuesRequest();
      toast.success('Pending dues exported.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to export pending dues.'));
    }
  };

  const handleExportMonthly = async () => {
    try {
      await exportMonthlyCollectionRequest();
      toast.success('Monthly collection summary exported.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to export monthly collection.'));
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setSelectedFile(file);
    setPreviewData(null);
    setImportResult(null);
  };

  const handlePreview = async () => {
    if (!selectedFile) {
      toast.error('Please choose an Excel (.xlsx or .xls) file first.');
      return;
    }

    setPreviewLoading(true);
    setImportResult(null);
    try {
      const res = await previewImportRequest(selectedFile);
      setPreviewData(res?.data || null);
      toast.success('Excel file parsed and validated.');
    } catch (err) {
      setPreviewData(null);
      toast.error(getApiErrorMessage(err, 'Failed to parse Excel file.'));
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!previewData) return;
    const allRows = [
      ...(previewData.validRows || []),
      ...(previewData.duplicateRows || []),
      ...(previewData.invalidRows || []),
    ];

    setConfirmLoading(true);
    try {
      const res = await confirmImportRequest({
        fileName: previewData.fileName,
        rows: allRows,
      });
      setImportResult(res?.data?.summary || null);
      setPreviewData(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      toast.success(res?.message || 'Import completed.');
      fetchHistory();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Import confirmation failed.'));
    } finally {
      setConfirmLoading(false);
    }
  };

  const rejectedRows = [
    ...(previewData?.duplicateRows || []),
    ...(previewData?.invalidRows || []),
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Student Excel Import</h2>
              <p className="mt-1 text-xs text-slate-500">
                Mandatory columns: <span className="font-mono font-medium">Roll Number</span>,{' '}
                <span className="font-mono font-medium">Name</span>,{' '}
                <span className="font-mono font-medium">Year</span> (1–4),{' '}
                <span className="font-mono font-medium">Branch</span>
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border file:border-slate-300 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 hover:file:bg-slate-100"
            />
            <button
              type="button"
              disabled={!selectedFile || previewLoading}
              onClick={handlePreview}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {previewLoading ? 'Validating...' : 'Preview File'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Quick Exports</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export clean Excel workbooks directly from live database records.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExportStudents}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-green-600" />
              Export Students (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportPayments}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-green-600" />
              Export Payments (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportDues}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-orange-600" />
              Export Pending Dues (.xlsx)
            </button>
            <button
              type="button"
              onClick={handleExportMonthly}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-slate-700" />
              Export Monthly Collection (.xlsx)
            </button>
          </div>
        </div>
      </div>

      {importResult && (
        <div className="rounded-xl border border-green-200 bg-green-50 p-5">
          <div className="flex items-center gap-2 text-green-800">
            <CheckCircle2 className="h-5 w-5" />
            <h3 className="text-sm font-semibold">Import Completed</h3>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            <div className="rounded-lg bg-white p-3 border border-green-100">
              <p className="text-xs text-slate-500">Total Rows</p>
              <p className="mt-0.5 text-lg font-semibold text-slate-900">{importResult.totalRows}</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-green-100">
              <p className="text-xs text-slate-500">Imported</p>
              <p className="mt-0.5 text-lg font-semibold text-green-700">{importResult.successCount}</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-green-100">
              <p className="text-xs text-slate-500">Rejected</p>
              <p className="mt-0.5 text-lg font-semibold text-red-700">{importResult.rejectedCount}</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-green-100">
              <p className="text-xs text-slate-500">Duplicates</p>
              <p className="mt-0.5 text-lg font-semibold text-orange-700">{importResult.duplicateCount}</p>
            </div>
            <div className="rounded-lg bg-white p-3 border border-green-100">
              <p className="text-xs text-slate-500">Invalid</p>
              <p className="mt-0.5 text-lg font-semibold text-red-700">{importResult.invalidCount}</p>
            </div>
          </div>
        </div>
      )}

      {previewData && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Import Preview: {previewData.fileName}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Total: {previewData.summary.totalRows} | Valid:{' '}
                <span className="font-semibold text-green-700">{previewData.summary.validCount}</span>{' '}
                | Duplicates:{' '}
                <span className="font-semibold text-orange-700">
                  {previewData.summary.duplicateCount}
                </span>{' '}
                | Invalid:{' '}
                <span className="font-semibold text-red-700">{previewData.summary.invalidCount}</span>
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={confirmLoading || previewData.summary.validCount === 0}
                onClick={handleConfirmImport}
                className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {confirmLoading
                  ? 'Importing...'
                  : `Confirm Import (${previewData.summary.validCount} Valid)`}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-green-700">
                <CheckCircle2 className="h-4 w-4" />
                Valid Rows ({previewData.validRows.length})
              </h4>
              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Roll No.</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Year</th>
                      <th className="px-3 py-2">Branch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewData.validRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          No valid rows to import.
                        </td>
                      </tr>
                    ) : (
                      previewData.validRows.map((row) => (
                        <tr key={`${row.rowNumber}-${row.rollNumber}`}>
                          <td className="px-3 py-2 text-slate-500">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono font-medium">{row.rollNumber}</td>
                          <td className="px-3 py-2">{row.name}</td>
                          <td className="px-3 py-2">{row.year}</td>
                          <td className="px-3 py-2">{row.branch}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-red-700">
                <XCircle className="h-4 w-4" />
                Rejected Rows ({rejectedRows.length})
              </h4>
              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 font-semibold text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Roll No.</th>
                      <th className="px-3 py-2">Issue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rejectedRows.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                          No rejected rows.
                        </td>
                      </tr>
                    ) : (
                      rejectedRows.map((row, idx) => (
                        <tr key={`${row.rowNumber}-${idx}`} className="bg-red-50/40">
                          <td className="px-3 py-2 text-slate-500">{row.rowNumber}</td>
                          <td className="px-3 py-2 font-mono font-medium">
                            {row.rollNumber || '—'}
                          </td>
                          <td className="px-3 py-2 text-red-700">
                            <span className="inline-flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {row.reason}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">Import History</h3>
        </div>
        {historyLoading ? (
          <Loader label="Loading import history..." />
        ) : history.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">No Excel imports recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Filename</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Total Rows</th>
                  <th className="px-4 py-3">Imported</th>
                  <th className="px-4 py-3">Rejected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((job) => (
                  <tr key={job._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(job.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{job.fileName}</td>
                    <td className="px-4 py-3 text-slate-700">{job.uploadedByName}</td>
                    <td className="px-4 py-3 text-slate-700">{job.totalRows}</td>
                    <td className="px-4 py-3 font-semibold text-green-700">{job.successCount}</td>
                    <td className="px-4 py-3 font-semibold text-red-700">{job.rejectedCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination
          page={historyPagination.page}
          totalPages={historyPagination.totalPages}
          total={historyPagination.total}
          limit={historyPagination.limit}
          onPageChange={(p) => setHistoryPage(p)}
        />
      </div>
    </div>
  );
}

export default ImportExport;
