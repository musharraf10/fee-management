import { useEffect, useState } from 'react';
import { Eye, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../services/api';
import { listAuditLogsRequest } from '../../services/auditService';
import { formatDateTime } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import Pagination from '../../components/common/Pagination';
import SearchBar from '../../components/common/SearchBar';
import StatusBadge from '../../components/common/StatusBadge';

export function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [filterMeta, setFilterMeta] = useState({ users: [], actions: [], modules: [] });
  const [pagination, setPagination] = useState({ page: 1, limit: 25, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [userId, setUserId] = useState('');
  const [action, setAction] = useState('');
  const [module, setModule] = useState('');
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      listAuditLogsRequest({
        search: search || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        userId: userId || undefined,
        action: action || undefined,
        module: module || undefined,
        page,
        limit: 25,
      })
        .then((res) => {
          if (!active) return;
          setLogs(res?.data?.logs || []);
          setFilterMeta(res?.data?.filters || { users: [], actions: [], modules: [] });
          setPagination(res?.data?.pagination || { page: 1, limit: 25, total: 0, totalPages: 1 });
        })
        .catch((err) => {
          if (active) toast.error(getApiErrorMessage(err, 'Failed to load audit logs.'));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, startDate, endDate, userId, action, module, page]);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Audit Logs</h2>
          <p className="text-xs text-slate-500">
            Immutable, append-only trail of all authentication, student, fee, payment, and export
            actions.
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
            placeholder="Search description, user, ID..."
            className="lg:col-span-2"
          />

          <select
            value={userId}
            onChange={(e) => {
              setUserId(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Users</option>
            {filterMeta.users.map((u) => (
              <option key={u._id} value={u._id}>
                {u.name} ({u.role})
              </option>
            ))}
          </select>

          <select
            value={module}
            onChange={(e) => {
              setModule(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Modules</option>
            {filterMeta.modules.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Actions</option>
            {filterMeta.actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Start date"
              className="rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-700"
            />
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className="rounded-lg border border-slate-300 px-2 py-2 text-xs text-slate-700"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <Loader label="Loading audit logs..." />
        ) : logs.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No audit log entries match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date & Time</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Module</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Record ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{log.userName}</p>
                      {log.userRole && (
                        <p className="text-[11px] uppercase text-slate-500">{log.userRole}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">{log.action}</td>
                    <td className="px-4 py-3 text-xs text-slate-700">{log.module}</td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-md">
                      {log.description}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {log.recordId || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </button>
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

      {selectedLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-slate-500">
                  {selectedLog.module} • {selectedLog.action}
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  Audit Entry Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">Timestamp</dt>
                <dd className="font-medium text-slate-900">
                  {formatDateTime(selectedLog.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">User</dt>
                <dd className="font-medium text-slate-900">
                  {selectedLog.userName} ({selectedLog.userRole || 'N/A'})
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Record ID</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {selectedLog.recordId || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">IP Address</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {selectedLog.ipAddress || '—'}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-slate-500">Description</dt>
                <dd className="mt-0.5 text-slate-800">{selectedLog.description}</dd>
              </div>
              {selectedLog.reason && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">Reason</dt>
                  <dd className="mt-0.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-800">
                    {selectedLog.reason}
                  </dd>
                </div>
              )}
              {selectedLog.previousValues && (
                <div className="sm:col-span-2">
                  <dt className="mb-1 text-xs text-slate-500">Previous Values</dt>
                  <pre className="overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800">
                    {JSON.stringify(selectedLog.previousValues, null, 2)}
                  </pre>
                </div>
              )}
              {selectedLog.newValues && (
                <div className="sm:col-span-2">
                  <dt className="mb-1 text-xs text-slate-500">New Values</dt>
                  <pre className="overflow-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800">
                    {JSON.stringify(selectedLog.newValues, null, 2)}
                  </pre>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

export default AuditLogs;
