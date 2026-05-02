import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

export default function Checkins() {
  const { tid } = useParams();
  const [rounds, setRounds] = useState([]);
  const [selectedRound, setSelectedRound] = useState('');
  const [data, setData] = useState({ teams: [], adjudicators: [] });
  const [tab, setTab] = useState('teams');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get(`/tournaments/${tid}/rounds`).then(r => {
      setRounds(r.data);
      const current = r.data.filter(x => x.status !== 'completed').sort((a, b) => a.seq - b.seq)[0];
      if (current) setSelectedRound(current.id);
    });
  }, [tid]);

  useEffect(() => {
    if (!selectedRound) return;
    setLoading(true);
    api.get(`/tournaments/${tid}/rounds/${selectedRound}/checkins`)
      .then(r => setData(r.data))
      .catch(e => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [selectedRound, tid]);

  const toggle = async (entityId, entityType, currentlyIn) => {
    try {
      await api.post(`/tournaments/${tid}/checkins`, { round_id: selectedRound, entity_id: entityId, entity_type: entityType, checked_in: !currentlyIn });
      setData(prev => ({
        ...prev,
        [entityType === 'team' ? 'teams' : 'adjudicators']: prev[entityType === 'team' ? 'teams' : 'adjudicators'].map(e => e.id === entityId ? { ...e, checked_in: currentlyIn ? 0 : 1 } : e),
      }));
    } catch (e) { toast.error(e.message); }
  };

  const markAll = async (entityType, value) => {
    const entities = entityType === 'team' ? data.teams : data.adjudicators;
    try {
      await Promise.all(entities.map(e => api.post(`/tournaments/${tid}/checkins`, { round_id: selectedRound, entity_id: e.id, entity_type: entityType, checked_in: value })));
      setData(prev => ({
        ...prev,
        [entityType === 'team' ? 'teams' : 'adjudicators']: prev[entityType === 'team' ? 'teams' : 'adjudicators'].map(e => ({ ...e, checked_in: value ? 1 : 0 })),
      }));
      toast.success(value ? 'All checked in' : 'All checked out');
    } catch (e) { toast.error(e.message); }
  };

  const entities = tab === 'teams' ? data.teams : data.adjudicators;
  const entityType = tab === 'teams' ? 'team' : 'adjudicator';
  const checkedCount = entities.filter(e => e.checked_in).length;

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold text-slate-100">Check-ins</h1>

      <div>
        <label className="label">Round</label>
        <select className="input max-w-xs" value={selectedRound} onChange={e => setSelectedRound(e.target.value)}>
          <option value="">Select round…</option>
          {rounds.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
      </div>

      {selectedRound && (
        <>
          <div className="flex gap-2 items-center justify-between">
            <div className="flex gap-1 bg-slate-800 rounded-xl p-1">
              {['teams', 'adjudicators'].map(t => (
                <button key={t} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${tab === t ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-slate-200'}`} onClick={() => setTab(t)}>
                  {t} ({tab === t ? `${checkedCount}/${entities.length}` : (t === 'teams' ? `${data.teams.filter(e => e.checked_in).length}/${data.teams.length}` : `${data.adjudicators.filter(e => e.checked_in).length}/${data.adjudicators.length}`)})
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary text-sm" onClick={() => markAll(entityType, true)}>Mark All In</button>
              <button className="btn-ghost text-sm" onClick={() => markAll(entityType, false)}>Clear All</button>
            </div>
          </div>

          {loading ? <p className="text-slate-400">Loading…</p> : (
            <div className="space-y-1">
              {entities.length === 0 ? <p className="text-slate-500">No {tab} found.</p> : entities.map(e => (
                <div key={e.id} className={`flex items-center justify-between px-4 py-3 rounded-xl transition-colors ${e.checked_in ? 'bg-green-500/10 border border-green-500/20' : 'bg-slate-800 border border-slate-700'}`}>
                  <div>
                    <span className={`font-medium ${e.checked_in ? 'text-slate-100' : 'text-slate-400'}`}>{e.name}</span>
                    {e.institution_name && <span className="text-xs text-slate-500 ml-2">{e.institution_name}</span>}
                  </div>
                  <button
                    onClick={() => toggle(e.id, entityType, e.checked_in)}
                    className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${e.checked_in ? 'bg-green-500/20 text-green-400 hover:bg-red-500/20 hover:text-red-400' : 'bg-slate-700 text-slate-400 hover:bg-green-500/20 hover:text-green-400'}`}
                  >
                    {e.checked_in ? '✓ In' : 'Check In'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
