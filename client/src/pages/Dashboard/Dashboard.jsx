import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../services/api';
import { getDashboardStatsRequest } from '../../services/reportService';
import { getMonthName } from '../../constants/feeStatus';
import { formatCurrency } from '../../utils/formatCurrency';
import { formatDate, formatDateTime } from '../../utils/formatDate';
import Loader from '../../components/common/Loader';
import StatusBadge from '../../components/common/StatusBadge';

const METHOD_COLORS = ['#0f172a', '#16a34a', '#d97706'];

export function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    getDashboardStatsRequest()
      .then((res) => {
        if (active) setData(res?.data || null);
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'Failed to load dashboard metrics.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <Loader label="Loading dashboard metrics..." />;
  }

  const cards = data?.cards || {};
  const kpiCards = [
    {
      label: 'Total Active Students',
      value: cards.totalActiveStudents ?? 0,
      icon: Users,
      accent: 'text-slate-900',
      bg: 'bg-slate-100 text-slate-700',
    },
    {
      label: 'Collection This Month',
      value: formatCurrency(cards.totalCollectionThisMonth ?? 0),
      icon: IndianRupee,
      accent: 'text-green-700',
      bg: 'bg-green-50 text-green-700',
    },
    {
      label: 'Total Outstanding',
      value: formatCurrency(cards.totalOutstandingAmount ?? 0),
      icon: TrendingUp,
      accent: 'text-orange-700',
      bg: 'bg-orange-50 text-orange-700',
    },
    {
      label: 'Paid Students This Month',
      value: cards.paidStudentsThisMonth ?? 0,
      icon: CheckCircle2,
      accent: 'text-green-700',
      bg: 'bg-green-50 text-green-700',
    },
    {
      label: 'Partially Paid Students',
      value: cards.partiallyPaidStudents ?? 0,
      icon: Clock,
      accent: 'text-orange-700',
      bg: 'bg-orange-50 text-orange-700',
    },
    {
      label: 'Overdue Students',
      value: cards.overdueStudents ?? 0,
      icon: AlertTriangle,
      accent: 'text-red-700',
      bg: 'bg-red-50 text-red-700',
    },
  ];

  const monthlyChart = data?.monthlyCollectionChart || [];
  const methodChart = data?.paymentMethodDistribution || [];
  const recentPayments = data?.recentPayments || [];
  const recentActivities = data?.recentActivities || [];
  const topOutstanding = data?.topOutstandingDues || [];
  const upcomingDues = data?.upcomingDueDates || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-5"
            >
              <div>
                <p className="text-xs font-medium text-slate-500">{card.label}</p>
                <p className={`mt-1.5 text-2xl font-semibold ${card.accent}`}>{card.value}</p>
              </div>
              <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${card.bg}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Monthly Collection Overview (Last 6 Months)
          </h3>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="billed" name="Total Billed" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="collected"
                  name="Collected"
                  fill="#16a34a"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Payment Method Distribution</h3>
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={methodChart}
                  dataKey="amount"
                  nameKey="method"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {methodChart.map((entry, idx) => (
                    <Cell key={entry.method} fill={METHOD_COLORS[idx % METHOD_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {methodChart.map((m, idx) => (
              <div key={m.method} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: METHOD_COLORS[idx % METHOD_COLORS.length] }}
                  />
                  <span className="text-slate-700">{m.method}</span>
                </div>
                <span className="font-semibold text-slate-900">
                  {formatCurrency(m.amount)} ({m.count})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Top Outstanding Dues</h3>
            <Link to="/dues" className="text-xs font-medium text-slate-700 hover:underline">
              View All
            </Link>
          </div>
          {topOutstanding.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No outstanding dues.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Month</th>
                    <th className="px-4 py-2.5 text-right">Outstanding</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topOutstanding.map((row) => (
                    <tr key={row._id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {row.studentId?.rollNumber} — {row.studentId?.name}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {getMonthName(row.feeMonth)} {row.feeYear}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-red-700">
                        {formatCurrency(row.outstandingAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Due Dates</h3>
            <Link to="/dues" className="text-xs font-medium text-slate-700 hover:underline">
              View All
            </Link>
          </div>
          {upcomingDues.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No upcoming due dates.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Student</th>
                    <th className="px-4 py-2.5">Due Date</th>
                    <th className="px-4 py-2.5 text-right">Outstanding</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingDues.map((row) => (
                    <tr key={row._id}>
                      <td className="px-4 py-2.5 font-medium text-slate-900">
                        {row.studentId?.rollNumber} — {row.studentId?.name}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{formatDate(row.dueDate)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-orange-700">
                        {formatCurrency(row.outstandingAmount)}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Recent Payments</h3>
            <Link to="/payments" className="text-xs font-medium text-slate-700 hover:underline">
              View Ledger
            </Link>
          </div>
          {recentPayments.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {recentPayments.map((p) => (
                <li key={p._id} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="font-medium text-slate-900">
                      {p.studentId?.rollNumber} — {p.studentId?.name}
                    </p>
                    <p className="text-slate-500">
                      {p.receiptNumber} • {p.paymentMethod} • {formatDate(p.paymentDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-semibold ${
                        p.type === 'Reversal' ? 'text-red-700' : 'text-green-700'
                      }`}
                    >
                      {p.type === 'Reversal' ? `-${formatCurrency(p.amount)}` : formatCurrency(p.amount)}
                    </p>
                    <StatusBadge status={p.status} className="mt-1" />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">Recent Activities</h3>
          </div>
          {recentActivities.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No activity recorded yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {recentActivities.map((act) => (
                <li key={act._id} className="flex items-start justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="font-medium text-slate-900">{act.description}</p>
                    <p className="text-slate-500">
                      {act.userName} • {act.module} • {formatDateTime(act.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={act.status} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
