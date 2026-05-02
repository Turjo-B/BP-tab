import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

const ROLE_COLORS = { chair: 'bg-indigo-500/20 text-indigo-400', panelist: 'bg-slate-600 text-slate-300', trainee: 'bg-yellow-500/20 text-yellow-400' };

export default function AdjudicatorAllocation() {
  const { tid, rid } = useParams();
  const navigate = useNavigate();
  const [round, setRound] = useState(null);
  const [debates, setDebates] = useState([]);
  const [allAdjs, setAllAdjs] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [allocating, setAllocating] = useState(false);
  const [dragAdj, setDragAdj] = useState(null);

  const loadAll = async () => {
    const [rounds, alloc, adjs, conf] = await Promise.all([
      api.get(`/tournaments/${tid}/rounds`),
      api.get(`/tournaments/${tid}/rounds/${rid}/allocation`),
      api.get(`/tournaments/${tid}/adjudicators`),
      api.get(`/tournaments/${tid}/conflicts`),
    ]);
    setRound(rounds.data.find(x => x.id === rid));
    setDebates(alloc.data);
    setAllAdjs(adjs.data);
    setConflicts(conf.data);
  };

  useEffect(() => { loadAll(); }, [tid, rid]);

  const autoAllocate = async () => {
    setAllocating(true);
    try {
      await api.post(`/tournaments/${tid}/rounds/${rid}/auto-allocate`);
      toast.success('Adjudicators allocated!');
      await loadAll();
    } catch (e) { toast.error(e.message); } finally { setAllocating(false); }
  };

  const removeAdj = async (debate, adjId) => {
    const newAdjs = debate.adjudicators.filter(a => a.adj_id !== adjId).map(a => ({ adj_id: a.adj_id, role: a.role }));
    try {
      await api.put(`/tournaments/${tid}/debates/${debate.id}/adjudicators`, { adjudicators: newAdjs });
      await loadAll();
    } catch (e) { toast.error(e.message); }
  };

  const changeRole = async (debate, adjId, role) => {
    const newAdjs = debate.adjudicators.map(a => ({ adj_id: a.adj_id, role: a.adj_id === adjId ? role : a.role }));
    try {
      await api.put(`/tournaments/${tid}/debates/${debate.id}/adjudicators`, { adjudicators: newAdjs });
      await loadAll();
    } catch (e) { toast.error(e.message); }
  };

  const addAdjToDebate = async (debate, adjId, role = 'panelist') => {
    if (debate.adjudicators.some(a => a.adj_id === adjId)) return toast.error('Already in this debate');
    const newAdjs = [...debate.adjudicators.map(a => ({ adj_id: a.adj_id, role: a.role })), { adj_id: adjId, role }];
    try {
      await api.put(`/tournaments/${tid}/debates/${debate.id}/adjudicators`, { adjudicators: newAdjs });
      await loadAll();
    } catch (e) { toast.error(e.message); }
  };

  const getConflictType = (adjId, debate) => {
    const adj = allAdjs.find(a => a.id === adjId);
    if (!adj) return null;
    const debateTeams = [debate.og_team_id, debate.oo_team_id, debate.cg_team_id, debate.co_team_id].filter(Boolean);
    for (const c of conflicts) {
      if (c.adj_id === adjId && debateTeams.includes(c.target_id)) return 'hard';
    }
    return null;
  };

  const allocatedAdjIds = new Set(debates.flatMap(d => (d.adjudicators || []).map(a => a.adj_id)));
  const unallocatedAdjs = allAdjs.filter(a => !allocatedAdjIds.has(a.id));

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Adjudicator Allocation — {round?.name}</h1>
          <p className="text-slate-400 text-sm mt-1">{allocatedAdjIds.size} allocated · {unallocatedAdjs.length} unallocated</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={() => navigate(`/tournaments/${tid}/rounds/${rid}/draw`)}>← Draw</button>
          <button className="btn-primary text-sm" onClick={autoAllocate} disabled={allocating}>
            {allocating ? 'Allocating…' : 'Auto-Allocate'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          {debates.map((d, i) => {
            const chair = d.adjudicators?.find(a => a.role === 'chair');
            const panelists = d.adjudicators?.filter(a => a.role === 'panelist') || [];
            const trainees = d.adjudicators?.filter(a => a.role === 'trainee') || [];
            return (
              <div key={d.id} className="card" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragAdj) { addAdjToDebate(d, dragAdj.id); setDragAdj(null); } }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-slate-500">Debate {i + 1} · Bracket {d.bracket}</span>
                  <div className="flex gap-1 text-xs text-slate-400">
                    {[d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id].filter(Boolean).map((tid2, pi) => {
                      const t = allAdjs; // just positions
                      return null;
                    })}
                  </div>
                </div>
                <div className="text-xs text-slate-400 mb-3 flex gap-3">
                  {['OG','OO','CG','CO'].map((pos, pi) => {
                    const teamId = [d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id][pi];
                    const teamAdj = allAdjs.find(() => false); // placeholder
                    return <span key={pos}><span className="font-medium text-slate-300">{pos}</span> {d[['og_team_id','oo_team_id','cg_team_id','co_team_id'][pi]] ? '✓' : '—'}</span>;
                  })}
                </div>
                <div className="space-y-1">
                  {[...(chair ? [chair] : []), ...panelists, ...trainees].map(a => {
                    const conflict = getConflictType(a.adj_id, d);
                    const adjInfo = allAdjs.find(x => x.id === a.adj_id);
                    return (
                      <div key={a.id || a.adj_id} className={`flex items-center justify-between px-3 py-2 rounded-lg text-sm ${conflict === 'hard' ? 'bg-red-500/10 border border-red-500/30' : 'bg-slate-700/50'}`}>
                        <div className="flex items-center gap-2">
                          <span className={`badge ${ROLE_COLORS[a.role]}`}>{a.role}</span>
                          <span className="text-slate-200">{a.name}</span>
                          {adjInfo && <span className="text-xs text-slate-500">({adjInfo.base_score})</span>}
                          {conflict === 'hard' && <span className="text-xs text-red-400">⚠ Conflict</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <select className="bg-slate-700 border border-slate-600 rounded px-1 py-0.5 text-xs text-slate-200" value={a.role} onChange={e => changeRole(d, a.adj_id, e.target.value)}>
                            <option value="chair">Chair</option>
                            <option value="panelist">Panelist</option>
                            <option value="trainee">Trainee</option>
                          </select>
                          <button className="text-red-400 hover:text-red-300 text-xs" onClick={() => removeAdj(d, a.adj_id)}>✕</button>
                        </div>
                      </div>
                    );
                  })}
                  {(!chair && panelists.length === 0) && <p className="text-slate-500 text-xs px-2">No adjudicators assigned</p>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-3">
          <h3 className="font-semibold text-slate-300 text-sm">Unallocated ({unallocatedAdjs.length})</h3>
          <div className="space-y-1 max-h-[70vh] overflow-y-auto">
            {unallocatedAdjs.map(a => (
              <div key={a.id} className="flex items-center justify-between px-3 py-2 bg-slate-700/50 rounded-lg cursor-grab text-sm" draggable onDragStart={() => setDragAdj(a)}>
                <div>
                  <span className="text-slate-200">{a.name}</span>
                  {!!a.trainee && <span className="badge bg-yellow-500/20 text-yellow-400 ml-2 text-xs">Trainee</span>}
                </div>
                <span className="text-xs text-slate-500">{a.base_score}</span>
              </div>
            ))}
            {unallocatedAdjs.length === 0 && <p className="text-slate-500 text-xs">All adjudicators allocated</p>}
          </div>
          <p className="text-xs text-slate-500">Drag adjudicators onto debates to assign them.</p>
        </div>
      </div>
    </div>
  );
}
