import {
  LayoutDashboard,
  Users,
  ReceiptIndianRupee,
  CreditCard,
  AlertCircle,
  FileSpreadsheet,
  BarChart3,
  ShieldCheck,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, adminOnly: false },
  { label: 'Students', path: '/students', icon: Users, adminOnly: false },
  { label: 'Fee Management', path: '/fees', icon: ReceiptIndianRupee, adminOnly: false },
  { label: 'Payments', path: '/payments', icon: CreditCard, adminOnly: false },
  { label: 'Due Students', path: '/dues', icon: AlertCircle, adminOnly: false },
  { label: 'Import / Export', path: '/import-export', icon: FileSpreadsheet, adminOnly: true },
  { label: 'Reports', path: '/reports', icon: BarChart3, adminOnly: false },
  { label: 'Audit Logs', path: '/audit-logs', icon: ShieldCheck, adminOnly: true },
  { label: 'Settings', path: '/settings', icon: Settings, adminOnly: true },
];
