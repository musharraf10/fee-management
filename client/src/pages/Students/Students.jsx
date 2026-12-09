import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Edit2, Eye, Plus, UserMinus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import { getApiErrorMessage } from '../../services/api';
import {
  createStudentRequest,
  deactivateStudentRequest,
  listStudentsRequest,
  updateStudentRequest,
} from '../../services/studentService';
import { exportStudentsRequest } from '../../services/importService';
import { ACADEMIC_YEARS, STUDENT_STATUS } from '../../constants/feeStatus';
import { formatDate } from '../../utils/formatDate';
import SearchBar from '../../components/common/SearchBar';
import StatusBadge from '../../components/common/StatusBadge';
import Pagination from '../../components/common/Pagination';
import Loader from '../../components/common/Loader';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import StudentForm from './StudentForm';

export function Students() {
  const { isAdmin } = useAuth();

  const [students, setStudents] = useState([]);
  const [branches, setBranches] = useState([]);
  const [totalStudentsCount, setTotalStudentsCount] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [branch, setBranch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);
  const [exporting, setExporting] = useState(false);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listStudentsRequest({
        search: search || undefined,
        year: year || undefined,
        branch: branch || undefined,
        status: status || undefined,
        page,
        limit: 20,
      });
      setStudents(res?.data?.students || []);
      setPagination(res?.data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      setTotalStudentsCount(res?.data?.totalStudentsCount || 0);
      setBranches(res?.data?.branches || []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load students.'));
    } finally {
      setLoading(false);
    }
  }, [search, year, branch, status, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchStudents();
    }, 200);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const handleSaveStudent = async (payload) => {
    setSubmitting(true);
    try {
      if (editingStudent) {
        await updateStudentRequest(editingStudent._id, payload);
        toast.success('Student updated successfully.');
      } else {
        await createStudentRequest(payload);
        toast.success('Student created successfully.');
      }
      setFormOpen(false);
      setEditingStudent(null);
      fetchStudents();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to save student.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await deactivateStudentRequest(deactivateTarget._id);
      toast.success(`Deactivated ${deactivateTarget.rollNumber}.`);
      setDeactivateTarget(null);
      fetchStudents();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to deactivate student.'));
    } finally {
      setDeactivating(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportStudentsRequest({ search, year, branch, status });
      toast.success('Students exported to Excel.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Export failed.'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Student Directory</h2>
            <p className="text-xs text-slate-500">
              Total registered students: <span className="font-semibold text-slate-700">{totalStudentsCount}</span>
            </p>
          </div>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={exporting}
              onClick={handleExport}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export Excel'}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingStudent(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
              Add Student
            </button>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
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
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          >
            <option value="">All Years</option>
            {ACADEMIC_YEARS.map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>

          <select
            value={branch}
            onChange={(e) => {
              setBranch(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-700 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value={STUDENT_STATUS.ACTIVE}>Active</option>
            <option value={STUDENT_STATUS.INACTIVE}>Inactive</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <Loader label="Loading students..." />
        ) : students.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-medium text-slate-700">No students found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Roll Number</th>
                  <th className="px-4 py-3">Student Name</th>
                  <th className="px-4 py-3">Year</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {student.rollNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{student.name}</td>
                    <td className="px-4 py-3 text-slate-600">Year {student.year}</td>
                    <td className="px-4 py-3 text-slate-600">{student.branch}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={student.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDate(student.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/students/${student._id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Link>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStudent(student);
                                setFormOpen(true);
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            {student.status === STUDENT_STATUS.ACTIVE && (
                              <button
                                type="button"
                                onClick={() => setDeactivateTarget(student)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                                Deactivate
                              </button>
                            )}
                          </>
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
        <StudentForm
          key={editingStudent?._id || 'new'}
          open={formOpen}
          initialStudent={editingStudent}
          submitting={submitting}
          onSubmit={handleSaveStudent}
          onClose={() => {
            setFormOpen(false);
            setEditingStudent(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate Student"
        message={`Are you sure you want to deactivate ${deactivateTarget?.name} (${deactivateTarget?.rollNumber})? Financial history will be preserved.`}
        confirmLabel="Deactivate"
        variant="danger"
        loading={deactivating}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </div>
  );
}

export default Students;
