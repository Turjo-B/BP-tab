import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ImportCSV from '../components/ImportCSV';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Teams() {
  const { tid } = useParams();
  const [teams, setTeams] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState({ name: '', institution_id: '', break_category: 'open', emoji: '', notes: '' });
  const [loading, setLoading] = useState(false);

  const load = () => Promise.all([
    api.get(`/tournaments/${tid}/teams`),
    api.get(`/tournaments/${tid}/institutions`),
  ]).then(([t, i]) => { setTeams(t.data); setInstitutions(i.data); });

  useEffect(() => { load(); }, [tid]);

  const openAdd = () => { setEditing(null); setForm({ name: '', institution_id: '', break_category: 'open', emoji: '', notes: '' }); setShowForm(true); };
  const openEdit = (t) => { setEditing(t.id); setForm({ name: t.name, institution_id: t.institution_id || '', break_category: t.break_category || 'open', emoji: t.emoji || '', notes: t.notes || '' }); setShowForm(true); };
  const cancelForm = () => { setShowForm(false); setEditing(null); };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Team name required');
    setLoading(true);
    try {
      if (editing) {
        await api.put(`/tournaments/${tid}/teams/${editing}`, form);
        toast.success('Team updated');
      } else {
        await api.post(`/tournaments/${tid}/teams`, form);
        toast.success('Team added');
      }
      setShowForm(false); setEditing(null); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleImport = async (csv) => {
    setLoading(true);
    try {
      const r = await api.post(`/tournaments/${tid}/teams/import`, { csv });
      toast.success(`Imported ${r.data.length} teams`);
      setShowImport(false); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const doDelete = async () => {
    try {
      await api.delete(`/tournaments/${tid}/teams/${confirmDelete}`);
      toast.success('Team deleted'); setConfirmDelete(null); load();
    } catch (e) { toast.error(e.message); }
  };

  const filtered = teams.filter(t => t.name.toLowerCase().includes(search.toLowerCase()) || (t.institution_name || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Teams <span className="text-slate-500 text-lg">({teams.length})</span></h1>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={() => setShowImport(s => !s)}>Import CSV</button>
          <button className="btn-primary text-sm" onClick={openAdd}>+ Add Team</button>
        </div>
      </div>

      {showImport && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-2">Import Teams via CSV</h3>
          <p className="text-xs text-slate-400 mb-3">Format: <code className="bg-slate-700 px-1 rounded">team_name, institution_code, speaker1_name, speaker2_name</code></p>
          <ImportCSV onImport={handleImport} loading={loading} placeholder="Team Alpha, OXON, Alice Smith, Bob Jones&#10;Team Beta, CAMB, Carol Lee, Dave Kim" />
        </div>
      )}

      {showForm && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Team' : 'Add Team'}</h3>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Team Name *</label>
                <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
              </div>
              <div>
                <label className="label">Institution</label>
                <select className="input" value={form.institution_id} onChange={e => setForm(f => ({ ...f, institution_id: e.target.value }))}>
                  <option value="">— Independent —</option>
                  {institutions.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Break Category</label>
                <input className="input" value={form.break_category} onChange={e => setForm(f => ({ ...f, break_category: e.target.value }))} placeholder="open" />
              </div>
              <div>
                <label className="label">Emoji</label>
                <input className="input" value={form.emoji} onChange={e => setForm(f => ({ ...f, emoji: e.target.value }))} placeholder="🦁" maxLength={4} />
              </div>
            </div>
            <div>
              <label className="label">Notes</label>
              <input className="input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Add Team'}</button>
              <button type="button" className="btn-secondary" onClick={cancelForm}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <input className="input" placeholder="Search teams or institutions…" value={search} onChange={e => setSearch(e.target.value)} />

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700 bg-slate-800/80">
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Team</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Institution</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Speakers</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Category</th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase">Actions</th>
          </tr></thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">{search ? 'No matches' : 'No teams yet'}</td></tr>
            ) : filtered.map(t => (
              <tr key={t.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3">
                  <span className="font-medium text-slate-100">{t.emoji && `${t.emoji} `}{t.name}</span>
                </td>
                <td className="px-4 py-3">
                  {t.institution_code ? <span className="badge bg-indigo-500/20 text-indigo-400">{t.institution_code}</span> : <span className="text-slate-500">Independent</span>}
                </td>
                <td className="px-4 py-3 text-slate-300">{t.speakers?.map(s => s.name).join(', ') || <span className="text-slate-500">No speakers</span>}</td>
                <td className="px-4 py-3"><span className="badge bg-slate-700 text-slate-300">{t.break_category}</span></td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button className="btn-ghost text-xs" onClick={() => openEdit(t)}>Edit</button>
                  <button className="btn-ghost text-xs text-red-400" onClick={() => setConfirmDelete(t.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirmDelete} title="Delete Team" message="This will also delete the team's speakers and all related ballot data." onConfirm={doDelete} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
