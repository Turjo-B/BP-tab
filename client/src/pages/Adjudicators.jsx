import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ImportCSV from '../components/ImportCSV';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Adjudicators() {
  const { tid } = useParams();
  const [adjs, setAdjs] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [teams, setTeams] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showConflict, setShowConflict] = useState(null); // adj id
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState({ name: '', institution_id: '', base_score: 75, gender: '', independent: false, trainee: false, notes: '' });
  const [conflictForm, setConflictForm] = useState({ type: 'personal', target_id: '', target_type: 'team' });
  const [loading, setLoading] = useState(false);

  const load = () => Promise.all([
    api.get(`/tournaments/${tid}/adjudicators`),
    api.get(`/tournaments/${tid}/institutions`),
    api.get(`/tournaments/${tid}/teams`),
    api.get(`/tournaments/${tid}/conflicts`),
  ]).then(([a, i, t, c]) => { setAdjs(a.data); setInstitutions(i.data); setTeams(t.data); setConflicts(c.data); });
  useEffect(() => { load(); }, [tid]);

  const openAdd = () => { setEditing(null); setForm({ name: '', institution_id: '', base_score: 75, gender: '', independent: false, trainee: false, notes: '' }); setShowForm(true); };
  const openEdit = (a) => { setEditing(a.id); setForm({ name: a.name, institution_id: a.institution_id || '', base_score: a.base_score, gender: a.gender || '', independent: !!a.independent, trainee: !!a.trainee, notes: a.notes || '' }); setShowForm(true); };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    setLoading(true);
    try {
      if (editing) { await api.put(`/tournaments/${tid}/adjudicators/${editing}`, form); toast.success('Updated'); }
      else { await api.post(`/tournaments/${tid}/adjudicators`, form); toast.success('Adjudicator added'); }
      setShowForm(false); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleImport = async (csv) => {
    setLoading(true);
    try {
      const r = await api.post(`/tournaments/${tid}/adjudicators/import`, { csv });
      toast.success(`Imported ${r.data.length} adjudicators`);
      setShowImport(false); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleScoreChange = async (adj, score) => {
    const val = parseFloat(score);
    if (isNaN(val)) return;
    try {
      await api.put(`/tournaments/${tid}/adjudicators/${adj.id}`, { ...adj, base_score: val });
      setAdjs(prev => prev.map(a => a.id === adj.id ? { ...a, base_score: val } : a));
    } catch (e) { toast.error(e.message); }
  };

  const addConflict = async (e) => {
    e.preventDefault();
    if (!conflictForm.target_id) return toast.error('Select a target');
    try {
      await api.post(`/tournaments/${tid}/conflicts`, { ...conflictForm, adj_id: showConflict });
      toast.success('Conflict added'); load();
      setConflictForm({ type: 'personal', target_id: '', target_type: 'team' });
    } catch (e) { toast.error(e.message); }
  };

  const removeConflict = async (id) => {
    try { await api.delete(`/tournaments/${tid}/conflicts/${id}`); toast.success('Conflict removed'); load(); }
    catch (e) { toast.error(e.message); }
  };

  const doDelete = async () => {
    try { await api.delete(`/tournaments/${tid}/adjudicators/${confirmDelete}`); toast.success('Deleted'); setConfirmDelete(null); load(); }
    catch (e) { toast.error(e.message); }
  };

  const filtered = adjs.filter(a => a.name.toLowerCase().includes(search.toLowerCase()) || (a.institution_name || '').toLowerCase().includes(search.toLowerCase()));
  const adjConflicts = showConflict ? conflicts.filter(c => c.adj_id === showConflict) : [];

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Adjudicators <span className="text-slate-500 text-lg">({adjs.length})</span></h1>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={() => setShowImport(s => !s)}>Import CSV</button>
          <button className="btn-primary text-sm" onClick={openAdd}>+ Add Adjudicator</button>
        </div>
      </div>

      {showImport && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-2">Import Adjudicators via CSV</h3>
          <p className="text-xs text-slate-400 mb-3">Format: <code className="bg-slate-700 px-1 rounded">name, institution_code, score</code></p>
          <ImportCSV onImport={handleImport} loading={loading} placeholder="Alice Judge, OXON, 82&#10;Bob Panelist, CAMB, 75" />
        </div>
      )}

      {showForm && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Adjudicator' : 'Add Adjudicator'}</h3>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus /></div>
              <div><label className="label">Institution</label>
                <select className="input" value={form.institution_id} onChange={e => setForm(f => ({ ...f, institution_id: e.target.value }))}>
                  <option value="">— Independent —</option>
                  {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              <div><label className="label">Base Score (0–100)</label><input type="number" min="0" max="100" step="0.5" className="input" value={form.base_score} onChange={e => setForm(f => ({ ...f, base_score: parseFloat(e.target.value) || 75 })) } /></div>
              <div><label className="label">Gender</label>
                <select className="input" value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}>
                  <option value="">—</option><option>Male</option><option>Female</option><option>Non-binary</option><option>Other</option>
                </select>
              </div>
            </div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.independent} onChange={e => setForm(f => ({ ...f, independent: e.target.checked }))} className="rounded" />
                <span className="text-sm text-slate-300">Independent</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.trainee} onChange={e => setForm(f => ({ ...f, trainee: e.target.checked }))} className="rounded" />
                <span className="text-sm text-slate-300">Trainee</span>
              </label>
            </div>
            <div><label className="label">Notes</label><input className="input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Add'}</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {showConflict && (
        <div className="card border-yellow-500/30">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-slate-200">Conflicts for: {adjs.find(a => a.id === showConflict)?.name}</h3>
            <button className="btn-ghost text-xs" onClick={() => setShowConflict(null)}>Close</button>
          </div>
          <form onSubmit={addConflict} className="flex gap-3 mb-4">
            <select className="input w-32" value={conflictForm.type} onChange={e => setConflictForm(f => ({ ...f, type: e.target.value }))}>
              <option value="personal">Personal</option>
              <option value="institutional">Institutional</option>
            </select>
            <select className="input w-36" value={conflictForm.target_type} onChange={e => setConflictForm(f => ({ ...f, target_type: e.target.value, target_id: '' }))}>
              <option value="team">Team</option>
              <option value="adj">Adjudicator</option>
            </select>
            <select className="input flex-1" value={conflictForm.target_id} onChange={e => setConflictForm(f => ({ ...f, target_id: e.target.value }))}>
              <option value="">Select…</option>
              {conflictForm.target_type === 'team' ? teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>) : adjs.filter(a => a.id !== showConflict).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <button type="submit" className="btn-primary whitespace-nowrap">Add Conflict</button>
          </form>
          <div className="space-y-1">
            {adjConflicts.length === 0 ? <p className="text-slate-500 text-sm">No conflicts set</p> : adjConflicts.map(c => {
              const target = c.target_type === 'team' ? teams.find(t => t.id === c.target_id) : adjs.find(a => a.id === c.target_id);
              return (
                <div key={c.id} className="flex items-center justify-between py-1.5 px-3 bg-slate-700/50 rounded-lg text-sm">
                  <span><span className={`badge mr-2 ${c.type === 'personal' ? 'bg-red-500/20 text-red-400' : 'bg-orange-500/20 text-orange-400'}`}>{c.type}</span>{target?.name || 'Unknown'} ({c.target_type})</span>
                  <button className="text-red-400 hover:text-red-300 text-xs" onClick={() => removeConflict(c.id)}>Remove</button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <input className="input" placeholder="Search adjudicators…" value={search} onChange={e => setSearch(e.target.value)} />

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700 bg-slate-800/80">
            {['Name', 'Institution', 'Score', 'Flags', 'Conflicts', 'Actions'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>)}
          </tr></thead>
          <tbody>
            {filtered.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No adjudicators</td></tr>
            : filtered.map(a => (
              <tr key={a.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3 font-medium text-slate-100">{a.name}</td>
                <td className="px-4 py-3">{a.institution_code ? <span className="badge bg-indigo-500/20 text-indigo-400">{a.institution_code}</span> : <span className="text-slate-500">Indep.</span>}</td>
                <td className="px-4 py-3">
                  <input type="number" min="0" max="100" step="0.5" className="w-16 bg-slate-700 border border-slate-600 rounded px-2 py-0.5 text-sm text-slate-100" defaultValue={a.base_score} onBlur={e => handleScoreChange(a, e.target.value)} />
                </td>
                <td className="px-4 py-3 space-x-1">
                  {!!a.trainee && <span className="badge bg-yellow-500/20 text-yellow-400">Trainee</span>}
                  {!!a.independent && <span className="badge bg-blue-500/20 text-blue-400">Indep</span>}
                </td>
                <td className="px-4 py-3 text-slate-400 text-xs">{conflicts.filter(c => c.adj_id === a.id).length} conflict(s)</td>
                <td className="px-4 py-3 space-x-2">
                  <button className="btn-ghost text-xs" onClick={() => { setShowConflict(a.id === showConflict ? null : a.id); setShowForm(false); }}>Conflicts</button>
                  <button className="btn-ghost text-xs" onClick={() => openEdit(a)}>Edit</button>
                  <button className="btn-ghost text-xs text-red-400" onClick={() => setConfirmDelete(a.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirmDelete} title="Delete Adjudicator" onConfirm={doDelete} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
