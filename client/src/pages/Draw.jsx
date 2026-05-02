import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ConfirmDialog';

const POS_LABELS = ['og_team', 'oo_team', 'cg_team', 'co_team'];
const POS_NAMES = { og_team: 'OG', oo_team: 'OO', cg_team: 'CG', co_team: 'CO' };
const POS_COLORS = { og_team: 'text-green-400', oo_team: 'text-red-400', cg_team: 'text-blue-400', co_team: 'text-purple-400' };

export default function Draw() {
  const { tid, rid } = useParams();
  const navigate = useNavigate();
  const [round, setRound] = useState(null);
  const [debates, setDebates] = useState([]);
  const [teams, setTeams] = useState([]);
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [swapping, setSwapping] = useState(null); // { debateId, field }

  const loadAll = async () => {
    const [r, d, t, v] = await Promise.all([
      api.get(`/tournaments/${tid}/rounds`),
      api.get(`/tournaments/${tid}/rounds/${rid}/draw`),
      api.get(`/tournaments/${tid}/teams`),
      api.get(`/tournaments/${tid}/venues`),
    ]);
    setRound(r.data.find(x => x.id === rid) || null);
    setDebates(d.data);
    setTeams(t.data);
    setVenues(v.data);
  };

  useEffect(() => { loadAll(); }, [tid, rid]);

  const generateDraw = async () => {
    if (debates.length > 0 && !confirmClear) return setConfirmClear(true);
    setGenerating(true);
    try {
      await api.post(`/tournaments/${tid}/rounds/${rid}/generate-draw`);
      toast.success('Draw generated!');
      await loadAll();
    } catch (e) { toast.error(e.message); } finally { setGenerating(false); setConfirmClear(false); }
  };

  const confirmDraw = async () => {
    try {
      await api.post(`/tournaments/${tid}/rounds/${rid}/confirm-draw`);
      toast.success('Draw confirmed');
      await loadAll();
    } catch (e) { toast.error(e.message); }
  };

  const handleSwap = async (debateId, field, newTeamId) => {
    try {
      await api.put(`/tournaments/${tid}/debates/${debateId}`, { [`${field}_id`]: newTeamId });
      toast.success('Swapped');
      setSwapping(null);
      await loadAll();
    } catch (e) { toast.error(e.message); }
  };

  const handleVenueChange = async (debateId, venueId) => {
    try {
      await api.put(`/tournaments/${tid}/debates/${debateId}`, { venue_id: venueId || null });
      setDebates(prev => prev.map(d => d.id === debateId ? { ...d, venue_id: venueId, venue: venues.find(v => v.id === venueId) || null } : d));
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Draw — {round?.name}</h1>
          {round?.motion && <p className="text-slate-400 text-sm mt-1 italic">"{round.motion}"</p>}
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={() => navigate(`/tournaments/${tid}/rounds/${rid}/allocation`)}>Allocate Judges</button>
          <button className="btn-secondary text-sm" onClick={() => navigate(`/tournaments/${tid}/rounds/${rid}/ballots`)}>Ballots</button>
          <button className="btn-primary text-sm" onClick={generateDraw} disabled={generating}>
            {generating ? 'Generating…' : debates.length > 0 ? 'Regenerate Draw' : 'Generate Draw'}
          </button>
          {debates.length > 0 && round?.status === 'draft' && (
            <button className="btn-secondary text-sm bg-green-600/20 text-green-400 hover:bg-green-600/30" onClick={confirmDraw}>Confirm Draw</button>
          )}
        </div>
      </div>

      {round?.status === 'confirmed' && <div className="bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-2 text-green-400 text-sm">Draw confirmed ✓</div>}
      {round?.status === 'completed' && <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl px-4 py-2 text-blue-400 text-sm">Round completed ✓</div>}

      {debates.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-4xl mb-3">🎲</p>
          <p className="text-slate-400">No draw yet. Click "Generate Draw" to create pairings.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-700">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-800/80">
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">#</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Venue</th>
                {['OG', 'OO', 'CG', 'CO'].map(p => <th key={p} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{p}</th>)}
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Chair</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Bracket</th>
              </tr>
            </thead>
            <tbody>
              {debates.map((d, i) => {
                const chair = d.adjudicators?.find(a => a.role === 'chair');
                const panelists = d.adjudicators?.filter(a => a.role === 'panelist') || [];
                return (
                  <tr key={d.id} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                    <td className="px-4 py-3 text-slate-400 font-mono">{i + 1}</td>
                    <td className="px-4 py-3">
                      <select className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 w-28" value={d.venue_id || ''} onChange={e => handleVenueChange(d.id, e.target.value)}>
                        <option value="">No venue</option>
                        {venues.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                      </select>
                    </td>
                    {(['og_team', 'oo_team', 'cg_team', 'co_team']).map(pos => (
                      <td key={pos} className="px-4 py-3">
                        {swapping?.debateId === d.id && swapping?.field === pos ? (
                          <select className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200 w-36" autoFocus onBlur={() => setSwapping(null)}
                            onChange={e => e.target.value && handleSwap(d.id, pos, e.target.value)}
                            defaultValue="">
                            <option value="">Select team…</option>
                            {teams.filter(t => t.id !== d[`${pos}_id`]).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                          </select>
                        ) : (
                          <button className={`text-left hover:underline ${POS_COLORS[pos]}`} onClick={() => setSwapping({ debateId: d.id, field: pos })}>
                            {d[pos]?.name || <span className="text-slate-500 italic">TBD</span>}
                          </button>
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-slate-300 text-xs">
                      {chair ? <span>{chair.name} <span className="text-slate-500">({chair.base_score})</span></span> : <span className="text-slate-500">—</span>}
                      {panelists.map(p => <span key={p.id} className="block text-slate-400">{p.name}</span>)}
                    </td>
                    <td className="px-4 py-3"><span className="badge bg-slate-700 text-slate-300">{d.bracket}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog open={confirmClear} title="Regenerate Draw?" message="This will clear the existing draw and adjudicator allocations. Continue?" onConfirm={generateDraw} onCancel={() => setConfirmClear(false)} />
    </div>
  );
}
