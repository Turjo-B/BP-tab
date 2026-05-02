import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Speakers() {
  const { tid } = useParams();
  const [speakers, setSpeakers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [form, setForm] = useState({ team_id: '', name: '', email: '', gender: '', language_status: 'native' });
  const [loading, setLoading] = useState(false);

  const load = () => Promise.all([
    api.get(`/tournaments/${tid}/speakers`),
    api.get(`/tournaments/${tid}/teams`),
  ]).then(([s, t]) => { setSpeakers(s.data); setTeams(t.data); });
  useEffect(() => { load(); }, [tid]);

  const openAdd = () => { setEditing(null); setForm({ team_id: teams[0]?.id || '', name: '', email: '', gender: '', language_status: 'native' }); setShowForm(true); };
  const openEdit = (s) => { setEditing(s.id); setForm({ team_id: s.team_id, name: s.name, email: s.email || '', gender: s.gender || '', language_status: s.language_status || 'native' }); setShowForm(true); };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.team_id) return toast.error('Name and team required');
    setLoading(true);
    try {
      if (editing) { await api.put(`/tournaments/${tid}/speakers/${editing}`, form); toast.success('Updated'); }
      else { await api.post(`/tournaments/${tid}/speakers`, form); toast.success('Speaker added'); }
      setShowForm(false); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const doDelete = async () => {
    try { await api.delete(`/tournaments/${tid}/speakers/${confirmDelete}`); toast.success('Deleted'); setConfirmDelete(null); load(); }
    catch (e) { toast.error(e.message); }
  };

  const filtered = speakers.filter(s => s.name.toLowerCase().includes(search.toLowerCase()) || (s.team_name || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Speakers <span className="text-slate-500 text-lg">({speakers.length})</span></h1>
        <button className="btn-primary text-sm" onClick={openAdd}>+ Add Speaker</button>
      </div>

      {showForm && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Speaker' : 'Add Speaker'}</h3>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Team *</label>
                <select className="input" value={form.team_id} onChange={e => setForm(f => ({ ...f, team_id: e.target.value }))}>
                  <option value="">Select team…</option>
                  {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Name *</label>
                <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
              </div>
              <div>
                <label className="label">Gender</label>
                <select className="input" value={form.gender} onChange={e => setForm(f => ({ ...f, gender: e.target.value }))}>
                  <option value="">—</option>
                  <option>Male</option><option>Female</option><option>Non-binary</option><option>Other</option>
                </select>
              </div>
              <div>
                <label className="label">Language Status</label>
                <select className="input" value={form.language_status} onChange={e => setForm(f => ({ ...f, language_status: e.target.value }))}>
                  <option value="native">Native</option>
                  <option value="esl">ESL</option>
                  <option value="efl">EFL</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Add'}</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <input className="input" placeholder="Search speakers or teams…" value={search} onChange={e => setSearch(e.target.value)} />

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700 bg-slate-800/80">
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Name</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Team</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Institution</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Language</th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase">Actions</th>
          </tr></thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No speakers</td></tr>
            ) : filtered.map(s => (
              <tr key={s.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3 font-medium text-slate-100">{s.name}</td>
                <td className="px-4 py-3 text-slate-300">{s.team_name}</td>
                <td className="px-4 py-3">{s.institution_code ? <span className="badge bg-indigo-500/20 text-indigo-400">{s.institution_code}</span> : '—'}</td>
                <td className="px-4 py-3"><span className="badge bg-slate-700 text-slate-300 uppercase">{s.language_status}</span></td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button className="btn-ghost text-xs" onClick={() => openEdit(s)}>Edit</button>
                  <button className="btn-ghost text-xs text-red-400" onClick={() => setConfirmDelete(s.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirmDelete} title="Delete Speaker" onConfirm={doDelete} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
