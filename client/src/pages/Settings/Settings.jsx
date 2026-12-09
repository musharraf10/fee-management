import { useEffect, useState } from 'react';
import { Save, Shield, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../services/api';
import { getSettingsRequest, updateSettingsRequest } from '../../services/settingsService';
import {
  createUserRequest,
  listUsersRequest,
  updateUserStatusRequest,
} from '../../services/authService';
import { formatDateTime } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import StatusBadge from '../../components/common/StatusBadge';

export function Settings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [hostelName, setHostelName] = useState('');
  const [defaultMonthlyFee, setDefaultMonthlyFee] = useState('');
  const [defaultDueDay, setDefaultDueDay] = useState('');
  const [currentAcademicYear, setCurrentAcademicYear] = useState('');

  const [users, setUsers] = useState([]);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState('viewer');
  const [creatingUser, setCreatingUser] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getSettingsRequest(), listUsersRequest()])
      .then(([settingsRes, usersRes]) => {
        if (!active) return;
        const s = settingsRes?.data?.settings;
        if (s) {
          setHostelName(s.hostelName || '');
          setDefaultMonthlyFee(String(s.defaultMonthlyFee ?? 4500));
          setDefaultDueDay(String(s.defaultDueDay ?? 10));
          setCurrentAcademicYear(s.currentAcademicYear || '');
        }
        setUsers(usersRes?.data?.users || []);
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'Failed to load settings.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettingsRequest({
        hostelName: hostelName.trim(),
        defaultMonthlyFee: Number(defaultMonthlyFee),
        defaultDueDay: Number(defaultDueDay),
        currentAcademicYear: currentAcademicYear.trim(),
      });
      toast.success('Settings saved. New fee applies to future records only.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreatingUser(true);
    try {
      const res = await createUserRequest({
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role: newRole,
      });
      toast.success('User account created.');
      setUsers((prev) => [res.data.user, ...prev]);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewRole('viewer');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to create user.'));
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleUserStatus = async (user) => {
    try {
      const res = await updateUserStatusRequest(user._id, !user.isActive);
      setUsers((prev) => prev.map((u) => (u._id === user._id ? res.data.user : u)));
      toast.success(res.message || 'User status updated.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update user status.'));
    }
  };

  if (loading) {
    return <Loader label="Loading application settings..." />;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">Mess Fee & General Settings</h2>
        <p className="mt-1 text-xs text-slate-500">
          Updating the default monthly fee applies only to future generated fee records. Existing
          monthly fee records are preserved unchanged.
        </p>

        <form onSubmit={handleSaveSettings} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Hostel / Mess Name</label>
            <input
              type="text"
              value={hostelName}
              onChange={(e) => setHostelName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Current Academic Year
            </label>
            <input
              type="text"
              value={currentAcademicYear}
              onChange={(e) => setCurrentAcademicYear(e.target.value)}
              placeholder="2026-27"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Default Monthly Mess Fee (₹)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={defaultMonthlyFee}
              onChange={(e) => setDefaultMonthlyFee(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Default Due Day of Month (1–28)
            </label>
            <input
              type="number"
              min="1"
              max="28"
              value={defaultDueDay}
              onChange={(e) => setDefaultDueDay(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              required
            />
          </div>
          <div className="sm:col-span-2 flex justify-end border-t border-slate-200 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Configuration'}
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">Create Staff Account</h3>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Create read-only Viewer or Admin accounts. Public registration is disabled.
          </p>

          <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Full Name</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="viewer">Viewer (Read-Only)</option>
                <option value="admin">Admin (Full Access)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={creatingUser}
              className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {creatingUser ? 'Creating...' : 'Create Account'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
            <Shield className="h-4 w-4 text-slate-700" />
            <h3 className="text-base font-semibold text-slate-900">User Accounts</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={u.isActive ? 'Active' : 'Inactive'} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {formatDateTime(u.lastLoginAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(u)}
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        {u.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
