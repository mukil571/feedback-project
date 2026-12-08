import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Plus } from 'lucide-react';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';

export default function AppLayout() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo to="/dashboard" />
          <div className="flex items-center gap-2">
            <Link to="/dashboard/forms/new" className="btn-primary hidden sm:inline-flex">
              <Plus size={16} /> New form
            </Link>
            <span className="hidden px-2 text-sm text-slate-500 md:inline">{admin?.name}</span>
            <button
              className="btn-ghost"
              onClick={async () => { await logout(); navigate('/'); }}
              aria-label="Log out"
            >
              <LogOut size={16} /> <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
