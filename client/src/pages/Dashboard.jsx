import React, { useEffect, useState, useCallback } from 'react';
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

function InviteModal({ tid, onClose }) {
  const [inviteUrl, setInviteUrl] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.post(`/tournaments/${tid}/invite`).then(res => {
      const base = window.location.origin;
      setInviteUrl(`${base}/invite/${res.data.token}`);
    }).catch(err => {
      toast.error(err.message);
      onClose();
    }).finally(() => setLoading(false));
  }, [tid]);

  function copy() {
    navigator.clipboard.writeText(inviteUrl);
    toast.success('Invite link copied!');
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-100">Invite Staff Member</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-300 text-xl leading-none">&times;</button>
        </div>
        {loading ? (
          <p className="text-slate-400 text-sm">Generating invite link…</p>
        ) : (
          <>
            <p className="text-slate-400 text-xs">Share this link. It expires in 48 hours.</p>
            <div className="flex gap-2">
              <input
                readOnly
                value={inviteUrl}
                className="input flex-1 text-xs"
                onFocus={e => e.target.select()}
              />
              <button className="btn-primary px-3 text-sm" onClick={copy}>Copy</button>
            </div>
          </>
        )}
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
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [qrUrl, setQrUrl] = useState(null);

  let currentUser = null;
  try { currentUser = JSON.parse(localStorage.getItem('tab_user') || 'null'); } catch {}

  const loadStaff = useCallback(() => {
    api.get(`/tournaments/${tid}/staff`).then(res => setStaff(res.data)).catch(() => {});
  }, [tid]);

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

    loadStaff();

    // Load QR code URL
    api.get(`/tournaments/${tid}/qr`).then(res => setQrUrl(res.data.qr)).catch(() => {});
  }, [tid, loadStaff]);

  function removeStaff(staffEntry) {
    if (!window.confirm('Remove this staff member?')) return;
    const req = staffEntry.user_id
      ? api.delete(`/tournaments/${tid}/staff/${staffEntry.user_id}`)
      : api.delete(`/tournaments/${tid}/invite/${staffEntry.invite_token}`);
    req.then(() => {
      toast.success('Removed');
      loadStaff();
    }).catch(err => toast.error(err.message));
  }

  const publicUrl = `${window.location.origin}/public/${tid}`;

  if (loading) return <div className="text-slate-400">Loading…</div>;
  if (!tournament) return <div className="text-slate-400">Tournament not found</div>;

  return (
    <div className="space-y-6 max-w-4xl">
      {showInvite && <InviteModal tid={tid} onClose={() => { setShowInvite(false); loadStaff(); }} />}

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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Staff card */}
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-200">Staff Members</h2>
            <button className="btn-primary text-xs px-3 py-1.5" onClick={() => setShowInvite(true)}>+ Invite</button>
          </div>
          {staff.length === 0 ? (
            <p className="text-slate-500 text-sm">No staff yet.</p>
          ) : (
            <ul className="space-y-2">
              {staff.map(s => (
                <li key={s.access_id} className="flex items-center justify-between">
                  <div>
                    {s.accepted ? (
                      <span className="text-sm text-slate-200">{s.name}</span>
                    ) : (
                      <span className="text-sm text-slate-500 italic">Invite pending…</span>
                    )}
                    <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-full ${s.role === 'admin' ? 'bg-indigo-500/20 text-indigo-400' : 'bg-slate-700 text-slate-400'}`}>
                      {s.role}
                    </span>
                  </div>
                  {s.role !== 'admin' && currentUser?.id !== s.user_id && (
                    <button
                      onClick={() => removeStaff(s)}
                      className="text-xs text-red-500 hover:text-red-400 transition-colors"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Public results / QR card */}
        <div className="card space-y-3">
          <h2 className="font-semibold text-slate-200">Public Results</h2>
          <p className="text-xs text-slate-400">Share this link for live results (no login required).</p>
          <div className="flex gap-2">
            <input readOnly value={publicUrl} className="input flex-1 text-xs" onFocus={e => e.target.select()} />
            <button
              className="btn-secondary text-xs px-3"
              onClick={() => { navigator.clipboard.writeText(publicUrl); toast.success('Link copied!'); }}
            >
              Copy
            </button>
          </div>
          {qrUrl && (
            <div className="flex justify-center pt-2">
              <img src={qrUrl} alt="QR code" className="w-32 h-32 rounded border border-slate-700" />
            </div>
          )}
        </div>
      </div>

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
