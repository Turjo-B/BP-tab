import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import BreakBracket from '../components/BreakBracket';

const REMARKS = ['none', 'capped', 'lost_coin', 'ineligible'];

export default function Breaks() {
  const { tid } = useParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [showNewCat, setShowNewCat] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', slug: '', break_size: 8, rule: 'standard' });
  const [showElimForm, setShowElimForm] = useState(false);
  const [elimRound, setElimRound] = useState('');

  const load = async () => {
    const [cats, rds] = await Promise.all([
      api.get(`/tournaments/${tid}/breaks`),
      api.get(`/tournaments/${tid}/rounds`),
    ]);
    setCategories(cats.data);
    setRounds(rds.data);
    if (!activeCategory && cats.data.length > 0) setActiveCategory(cats.data[0].id);
  };

  useEffect(() => { load(); }, [tid]);

  const generateBreak = async () => {
    setGenerating(true);
    try {
      await api.post(`/tournaments/${tid}/breaks/generate`, { category_id: activeCategory });
      toast.success('Break generated!');
      await load();
    } catch (e) { toast.error(e.message); } finally { setGenerating(false); }
  };

  const updateRemark = async (breakTeamId, remark) => {
    try {
      await api.put(`/tournaments/${tid}/break-teams/${breakTeamId}`, { remark });
      await load();
    } catch (e) { toast.error(e.message); }
  };

  const addCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/tournaments/${tid}/breaks/categories`, catForm);
      toast.success('Category added');
      setShowNewCat(false);
      await load();
    } catch (e) { toast.error(e.message); }
  };

  const generateElim = async () => {
    if (!elimRound) return toast.error('Select a round');
    try {
      await api.post(`/tournaments/${tid}/rounds/${elimRound}/generate-elimination-draw`, { category_id: activeCategory });
      toast.success('Elimination draw generated!');
      navigate(`/tournaments/${tid}/rounds/${elimRound}/draw`);
    } catch (e) { toast.error(e.message); }
  };

  const currentCat = categories.find(c => c.id === activeCategory);
  const elimRounds = rounds.filter(r => r.stage === 'elimination');

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Breaks</h1>
        <div className="flex gap-2">
          <button className="btn-ghost text-sm" onClick={() => setShowNewCat(s => !s)}>+ Category</button>
          <button className="btn-primary text-sm" onClick={generateBreak} disabled={generating || !activeCategory}>
            {generating ? 'Generating…' : 'Generate Break'}
          </button>
        </div>
      </div>

      {showNewCat && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-3">New Break Category</h3>
          <form onSubmit={addCategory} className="grid grid-cols-2 gap-3">
            <div><label className="label">Name</label><input className="input" value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value }))} placeholder="ESL" /></div>
            <div><label className="label">Slug</label><input className="input" value={catForm.slug} onChange={e => setCatForm(f => ({ ...f, slug: e.target.value }))} placeholder="esl" /></div>
            <div><label className="label">Break Size</label><input type="number" className="input" value={catForm.break_size} onChange={e => setCatForm(f => ({ ...f, break_size: parseInt(e.target.value) }))} /></div>
            <div><label className="label">Rule</label>
              <select className="input" value={catForm.rule} onChange={e => setCatForm(f => ({ ...f, rule: e.target.value }))}>
                <option value="standard">Standard</option>
                <option value="aida">AIDA (max 2/institution)</option>
              </select>
            </div>
            <div className="col-span-2 flex gap-2">
              <button type="submit" className="btn-primary">Add</button>
              <button type="button" className="btn-secondary" onClick={() => setShowNewCat(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {categories.length > 1 && (
        <div className="flex gap-2">
          {categories.map(c => (
            <button key={c.id} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeCategory === c.id ? 'bg-indigo-500 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`} onClick={() => setActiveCategory(c.id)}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {currentCat && (
        <div className="card">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-slate-200">{currentCat.name} Break</h2>
            <div className="text-xs text-slate-400">Top {currentCat.break_size} · {currentCat.rule === 'aida' ? 'AIDA' : 'Standard'}</div>
          </div>
          {currentCat.teams?.length === 0 ? (
            <p className="text-slate-500 text-sm mt-3">No break generated yet. Click "Generate Break" to calculate.</p>
          ) : (
            <div className="mt-3 space-y-1">
              {currentCat.teams.map(bt => (
                <div key={bt.id} className={`flex items-center gap-3 px-4 py-2 rounded-lg ${bt.remark === 'none' ? 'bg-slate-700/50' : 'bg-slate-800/50 opacity-60'}`}>
                  <span className="w-6 text-center text-sm font-bold text-slate-400">{bt.rank}</span>
                  <span className="flex-1 font-medium text-slate-100">{bt.team_name}</span>
                  {bt.institution_name && <span className="text-xs text-slate-500">{bt.institution_name}</span>}
                  <select className="bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-xs text-slate-200" value={bt.remark} onChange={e => updateRemark(bt.id, e.target.value)}>
                    {REMARKS.map(r => <option key={r} value={r}>{r === 'none' ? '✓ Breaking' : r.replace('_', ' ')}</option>)}
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {currentCat?.teams?.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-3">Generate Elimination Draw</h3>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="label">Elimination Round</label>
              <select className="input" value={elimRound} onChange={e => setElimRound(e.target.value)}>
                <option value="">Select round…</option>
                {elimRounds.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <button className="btn-primary" onClick={generateElim} disabled={!elimRound}>Generate Elim Draw</button>
          </div>
          {elimRounds.length === 0 && <p className="text-xs text-slate-500 mt-2">Add an elimination round first (in the Rounds section).</p>}
        </div>
      )}
    </div>
  );
}
