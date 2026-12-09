import { Loader2 } from 'lucide-react';

export function Loader({ label = 'Loading...', fullScreen = false }) {
  const wrapperClass = fullScreen
    ? 'min-h-screen flex items-center justify-center bg-slate-50'
    : 'py-12 flex items-center justify-center';

  return (
    <div className={wrapperClass}>
      <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-slate-800" />
        <span>{label}</span>
      </div>
    </div>
  );
}

export default Loader;
