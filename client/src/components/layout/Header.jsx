import { Menu, UserCircle } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../constants/navigation';
import { useAuth } from '../../hooks/useAuth';
import StatusBadge from '../common/StatusBadge';

export function Header({ onMenuClick }) {
  const { user } = useAuth();
  const location = useLocation();

  const currentNav = NAV_ITEMS.find(
    (item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
  );
  const pageTitle = currentNav?.label || 'Hostel Mess Fee Management';

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-slate-900 sm:text-lg">{pageTitle}</h1>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-slate-900">{user?.name}</p>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        <StatusBadge status={user?.role === 'admin' ? 'admin' : 'viewer'} />
        <UserCircle className="h-7 w-7 text-slate-400 sm:hidden" />
      </div>
    </header>
  );
}

export default Header;
