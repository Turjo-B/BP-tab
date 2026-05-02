import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

export default function Feedback() {
  const { tid } = useParams();
  const [feedback, setFeedback] = useState([]);
  const [adjs, setAdjs] = useState([]);
  const [rounds, setRounds] = useState([]);
  const [debates, setDebates] = useState([]);
  const [filterAdj, setFilterAdj] = useState('');
  const [filterRound, setFilterRound] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ debate_id: '', source_adj_id: '', target_adj_id: '', score: 3, comments: '' });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    const params = new URLSearchParams();
    if (filterAdj) params.set('adj_id', filterAdj);
    if (filterRound) params.set('round_id', filterRound);
    const [fb, adjList, roundList] = await Promise.all([
      api.get(`/tournaments/${tid}/feedback?${params}`),
      api.get(`/tournaments/${tid}/adjudicators`),
      api.get(`/tournaments/${tid}/rounds`),
    ]);
    setFeedback(fb.data);
    setAdjs(adjList.data);
    setRounds(roundList.data);
  };

  useEffect(() => { load(); }, [tid, filterAdj, filterRound]);

  const loadDebatesForRound = async (roundId) => {
    if (!roundId) { setDebates([]); return; }
    const r = await api.get(`/tournaments/${tid}/rounds/${roundId}/draw`);
    setDebates(r.data);
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    if (!form.debate_id || !form.target_adj_id || !form.score) return toast.error('Fill in required fields');
    setLoading(true);
    try {
      await api.post(`/tournaments/${tid}/feedback`, form);
      toast.success('Feedback submitted');
      setShowForm(false);
      setForm({ debate_id: '', source_adj_id: '', target_adj_id: '', score: 3, comments: '' });
      load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const avgByAdj = {};
  for (const fb of feedback) {
    if (!avgByAdj[fb.target_adj_id]) avgByAdj[fb.target_adj_id] = { sum: 0, count: 0, name: fb.target_adj_name };
    avgByAdj[fb.target_adj_id].sum += fb.score;
    avgByAdj[fb.target_adj_id].count++;
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Feedback</h1>
        <button className="btn-primary text-sm" onClick={() => setShowForm(s => !s)}>+ Submit Feedback</button>
      </div>

      {showForm && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-4">Submit Feedback</h3>
          <form onSubmit={submitFeedback} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Round</label>
                <select className="input" onChange={e => loadDebatesForRound(e.target.value)}>
                  <option value="">Select round…</option>
                  {rounds.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Debate *</label>
                <select className="input" value={form.debate_id} onChange={e => setForm(f => ({ ...f, debate_id: e.target.value }))}>
                  <option value="">Select debate…</option>
                  {debates.map((d, i) => <option key={d.id} value={d.id}>Debate {i+1}: {d.og_team?.name || '?'} vs {d.oo_team?.name || '?'}</option>)}
                </select>
              </div>
              <div>
                <label className="label">From (optional)</label>
                <select className="input" value={form.source_adj_id} onChange={e => setForm(f => ({ ...f, source_adj_id: e.target.value }))}>
                  <option value="">Anonymous</option>
                  {adjs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">About (Adjudicator) *</label>
                <select className="input" value={form.target_adj_id} onChange={e => setForm(f => ({ ...f, target_adj_id: e.target.value }))}>
                  <option value="">Select adjudicator…</option>
                  {adjs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Score (1–5) *</label>
              <div className="flex gap-2">
                {[1,2,3,4,5].map(s => (
                  <button key={s} type="button" className={`w-10 h-10 rounded-lg font-bold text-sm transition-colors ${form.score === s ? 'bg-indigo-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`} onClick={() => setForm(f => ({ ...f, score: s }))}>
                    {s}
                  </button>
                ))}
                <span className="text-slate-400 text-sm self-center ml-2">{['', 'Very Poor', 'Poor', 'Average', 'Good', 'Excellent'][form.score]}</span>
              </div>
            </div>
            <div>
              <label className="label">Comments</label>
              <textarea className="input h-20 resize-none" value={form.comments} onChange={e => setForm(f => ({ ...f, comments: e.target.value }))} placeholder="Optional feedback…" />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary" disabled={loading}>Submit</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Filter by Adjudicator</label>
          <select className="input" value={filterAdj} onChange={e => setFilterAdj(e.target.value)}>
            <option value="">All adjudicators</option>
            {adjs.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Filter by Round</label>
          <select className="input" value={filterRound} onChange={e => setFilterRound(e.target.value)}>
            <option value="">All rounds</option>
            {rounds.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
      </div>

      {Object.values(avgByAdj).length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-3">Average Scores</h3>
          <div className="flex flex-wrap gap-3">
            {Object.values(avgByAdj).map((a, i) => (
              <div key={i} className="bg-slate-700 rounded-lg px-3 py-2 text-sm">
                <span className="text-slate-300">{a.name}: </span>
                <span className="font-bold text-indigo-400">{(a.sum / a.count).toFixed(1)}</span>
                <span className="text-slate-500 text-xs ml-1">({a.count})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700 bg-slate-800/80">
            {['Round', 'From', 'About', 'Score', 'Comments', 'Date'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>)}
          </tr></thead>
          <tbody>
            {feedback.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No feedback yet</td></tr>
            : feedback.map(fb => (
              <tr key={fb.id} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                <td className="px-4 py-3 text-slate-400">{fb.round_name}</td>
                <td className="px-4 py-3 text-slate-300">{fb.source_adj_name || 'Anonymous'}</td>
                <td className="px-4 py-3 font-medium text-slate-100">{fb.target_adj_name}</td>
                <td className="px-4 py-3">
                  <span className={`font-bold ${fb.score >= 4 ? 'text-green-400' : fb.score <= 2 ? 'text-red-400' : 'text-yellow-400'}`}>{fb.score}/5</span>
                </td>
                <td className="px-4 py-3 text-slate-400 text-xs max-w-xs truncate">{fb.comments || '—'}</td>
                <td className="px-4 py-3 text-slate-500 text-xs">{fb.submitted_at ? new Date(fb.submitted_at).toLocaleDateString() : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
