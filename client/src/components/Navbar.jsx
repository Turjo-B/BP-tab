import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function Navbar({ onMenuToggle }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  let user = null;
  try { user = JSON.parse(localStorage.getItem('tab_user') || 'null'); } catch {}

  function logout() {
    localStorage.removeItem('tab_token');
    localStorage.removeItem('tab_user');
    toast.success('Signed out');
    navigate('/login');
  }

  if (!user) return null;

  return (
    <header className="h-12 bg-slate-800 border-b border-slate-700 flex items-center justify-between px-4 flex-shrink-0 relative z-10">
      {/* Hamburger — only on mobile */}
      <button
        onClick={onMenuToggle}
        className="md:hidden flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-700 transition-colors"
        aria-label="Toggle menu"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Spacer for desktop (hamburger is hidden) */}
      <div className="hidden md:block" />

      {/* User menu */}
      <div className="relative">
        <button
          onClick={() => setOpen(o => !o)}
          className="flex items-center gap-2 text-sm text-slate-300 hover:text-slate-100 transition-colors"
        >
          <span className="w-7 h-7 rounded-full bg-indigo-500/30 text-indigo-400 flex items-center justify-center font-bold text-xs">
            {user.name?.[0]?.toUpperCase() || '?'}
          </span>
          <span className="max-w-[140px] truncate">{user.name}</span>
          <svg className="w-3 h-3 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
        {open && (
          <>
            <div className="fixed inset-0" onClick={() => setOpen(false)} />
            <div className="absolute right-0 top-8 w-44 bg-slate-800 border border-slate-700 rounded-lg shadow-xl overflow-hidden">
              <div className="px-3 py-2 border-b border-slate-700">
                <p className="text-xs text-slate-400 truncate">{user.email}</p>
              </div>
              <button
                onClick={logout}
                className="w-full text-left px-3 py-2 text-sm text-red-400 hover:bg-slate-700 transition-colors"
              >
                Sign out
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
