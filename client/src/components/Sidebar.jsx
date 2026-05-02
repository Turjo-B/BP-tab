import React from 'react';
import { NavLink, useParams } from 'react-router-dom';
import useStore from '../store';

const NavItem = ({ to, label, icon }) => (
  <NavLink
    to={to}
    className={({ isActive }) =>
      `flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        isActive ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-700'
      }`
    }
  >
    <span>{icon}</span>
    <span>{label}</span>
  </NavLink>
);

export default function Sidebar() {
  const { tid } = useParams();
  const tournament = useStore(s => s.activeTournament);

  if (!tid) return null;

  const base = `/tournaments/${tid}`;

  return (
    <aside className="w-56 flex-shrink-0 bg-slate-800 border-r border-slate-700 flex flex-col h-screen overflow-y-auto">
      <div className="px-4 py-4 border-b border-slate-700">
        <NavLink to="/" className="text-xs text-slate-500 hover:text-slate-300 flex items-center gap-1 mb-2">
          ← All Tournaments
        </NavLink>
        <h2 className="font-bold text-slate-100 text-sm truncate">{tournament?.name || 'Loading…'}</h2>
        <span className="text-xs text-slate-500">{tournament?.format || 'BP'}</span>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        <p className="text-xs text-slate-600 uppercase tracking-wider px-3 mb-2">Overview</p>
        <NavItem to={base} label="Dashboard" icon="🏠" />

        <p className="text-xs text-slate-600 uppercase tracking-wider px-3 mt-4 mb-2">Setup</p>
        <NavItem to={`${base}/institutions`} label="Institutions" icon="🏛️" />
        <NavItem to={`${base}/teams`} label="Teams" icon="👥" />
        <NavItem to={`${base}/speakers`} label="Speakers" icon="🎤" />
        <NavItem to={`${base}/adjudicators`} label="Adjudicators" icon="⚖️" />
        <NavItem to={`${base}/venues`} label="Venues" icon="📍" />

        <p className="text-xs text-slate-600 uppercase tracking-wider px-3 mt-4 mb-2">Rounds</p>
        <NavItem to={`${base}/rounds`} label="Rounds" icon="🔄" />

        <p className="text-xs text-slate-600 uppercase tracking-wider px-3 mt-4 mb-2">Results</p>
        <NavItem to={`${base}/standings`} label="Standings" icon="📊" />
        <NavItem to={`${base}/breaks`} label="Breaks" icon="🏆" />

        <p className="text-xs text-slate-600 uppercase tracking-wider px-3 mt-4 mb-2">Tools</p>
        <NavItem to={`${base}/checkins`} label="Check-ins" icon="✅" />
        <NavItem to={`${base}/feedback`} label="Feedback" icon="💬" />

        <div className="mt-4 px-3">
          <a
            href={`/public/${tid}`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-slate-700 transition-colors"
          >
            <span>🌐</span><span>Public Results</span>
          </a>
        </div>
      </nav>
    </aside>
  );
}
