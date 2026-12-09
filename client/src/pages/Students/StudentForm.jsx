import { useState } from 'react';
import { X } from 'lucide-react';
import { ACADEMIC_YEARS, STUDENT_STATUS } from '../../constants/feeStatus';

const COMMON_BRANCHES = ['CSE', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL', 'AIDS', 'AIML'];

export function StudentForm({ open, initialStudent = null, submitting = false, onSubmit, onClose }) {
  const isEdit = Boolean(initialStudent);

  const [rollNumber, setRollNumber] = useState(initialStudent?.rollNumber || '');
  const [name, setName] = useState(initialStudent?.name || '');
  const [year, setYear] = useState(String(initialStudent?.year || 1));
  const [branch, setBranch] = useState(initialStudent?.branch || 'CSE');
  const [status, setStatus] = useState(initialStudent?.status || STUDENT_STATUS.ACTIVE);
  const [validationError, setValidationError] = useState('');

  if (!open) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');

    const cleanRoll = rollNumber.trim().toUpperCase();
    const cleanName = name.trim();
    const cleanBranch = branch.trim().toUpperCase();
    const parsedYear = Number(year);

    if (!cleanRoll || !cleanName || !cleanBranch) {
      setValidationError('Roll Number, Name, Year, and Branch are all mandatory.');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 4) {
      setValidationError('Year must be between 1 and 4.');
      return;
    }

    onSubmit({
      rollNumber: cleanRoll,
      name: cleanName,
      year: parsedYear,
      branch: cleanBranch,
      ...(isEdit ? { status } : {}),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-lg">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            {isEdit ? 'Edit Student Profile' : 'Add New Student'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {validationError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {validationError}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Roll Number <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. 23IT001"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Student Name <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full name"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Year <span className="text-red-600">*</span>
              </label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              >
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>
                    Year {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                Branch <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                list="branch-suggestions"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="e.g. IT, CSE, ECE"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
                required
              />
              <datalist id="branch-suggestions">
                {COMMON_BRANCHES.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>
          </div>

          {isEdit && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-800"
              >
                <option value={STUDENT_STATUS.ACTIVE}>Active</option>
                <option value={STUDENT_STATUS.INACTIVE}>Inactive</option>
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default StudentForm;
