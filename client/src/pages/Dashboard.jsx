import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import useStore from '../store';
import toast from 'react-hot-toast';

function StatCard({ label, value, icon }) {
  return (
    <div className="card flex items-center gap-4">
      <div className="text-3xl">{icon}</div>
      <div>
        <p className="text-2xl font-bold text-slate-100">{value}</p>
        <p className="text-xs text-slate-400">{label}</p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { tid } = useParams();
  const navigate = useNavigate();
  const setActiveTournament = useStore(s => s.setActiveTournament);
  const [tournament, setTournament] = useState(null);
  const [stats, setStats] = useState({ teams: 0, adjs: 0, rounds: 0, currentRound: null });
  const [editMotion, setEditMotion] = useState({ open: false, round: null, motion: '' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/tournaments/${tid}`),
      api.get(`/tournaments/${tid}/teams`),
      api.get(`/tournaments/${tid}/adjudicators`),
      api.get(`/tournaments/${tid}/rounds`),
    ]).then(([t, teams, adjs, rounds]) => {
      setTournament(t.data);
      setActiveTournament(t.data);
      const roundsData = rounds.data;
      const current = roundsData.filter(r => r.status !== 'completed').sort((a, b) => a.seq - b.seq)[0] || roundsData[roundsData.length - 1];
      setStats({ teams: teams.data.length, adjs: adjs.data.length, rounds: roundsData.filter(r => r.status === 'completed').length, currentRound: current, totalRounds: roundsData.length });
    }).catch(e => toast.error(e.message)).finally(() => setLoading(false));
  }, [tid]);

  if (loading) return <div className="text-slate-400">Loading…</div>;
  if (!tournament) return <div className="text-slate-400">Tournament not found</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">{tournament.name}</h1>
        <p className="text-slate-400 text-sm mt-1">{tournament.format} · {tournament.rounds_count} preliminary rounds · Break {tournament.break_size}</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Teams" value={stats.teams} icon="👥" />
        <StatCard label="Adjudicators" value={stats.adjs} icon="⚖️" />
        <StatCard label="Rounds Complete" value={`${stats.rounds}/${stats.totalRounds || 0}`} icon="✅" />
        <StatCard label="Current Round" value={stats.currentRound?.name || '—'} icon="🔄" />
      </div>

      {stats.currentRound && (
        <div className="card">
          <h2 className="font-semibold text-slate-200 mb-3">Current Round: {stats.currentRound.name}</h2>
          <div className="flex flex-wrap gap-3">
            <button className="btn-primary" onClick={() => navigate(`/tournaments/${tid}/rounds/${stats.currentRound.id}/draw`)}>View Draw</button>
            <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/rounds/${stats.currentRound.id}/allocation`)}>Allocate Judges</button>
            <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/rounds/${stats.currentRound.id}/ballots`)}>Enter Ballots</button>
          </div>
        </div>
      )}

      <div className="card">
        <h2 className="font-semibold text-slate-200 mb-3">Quick Actions</h2>
        <div className="flex flex-wrap gap-3">
          <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/teams`)}>Manage Teams</button>
          <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/adjudicators`)}>Manage Adjudicators</button>
          <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/rounds`)}>All Rounds</button>
          <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/standings`)}>Standings</button>
          <button className="btn-secondary" onClick={() => navigate(`/tournaments/${tid}/breaks`)}>Breaks</button>
        </div>
      </div>
    </div>
  );
}
