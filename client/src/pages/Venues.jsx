import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Venues() {
  const { tid } = useParams();
  const [venues, setVenues] = useState([]);
  const [form, setForm] = useState({ name: '', priority: 1, notes: '' });
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => api.get(`/tournaments/${tid}/venues`).then(r => setVenues(r.data));
  useEffect(() => { load(); }, [tid]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    setLoading(true);
    try {
      if (editing) { await api.put(`/tournaments/${tid}/venues/${editing}`, form); toast.success('Updated'); }
      else { await api.post(`/tournaments/${tid}/venues`, form); toast.success('Venue added'); }
      setForm({ name: '', priority: 1, notes: '' }); setEditing(null); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const startEdit = (v) => { setEditing(v.id); setForm({ name: v.name, priority: v.priority, notes: v.notes || '' }); };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-100">Venues</h1>
      <div className="card">
        <h2 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Venue' : 'Add Venue'}</h2>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Name *</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Main Hall" /></div>
            <div><label className="label">Priority (higher = better)</label><input type="number" className="input" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: parseInt(e.target.value) || 1 }))} /></div>
          </div>
          <div><label className="label">Notes</label><input className="input" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} /></div>
          <div className="flex gap-3">
            <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Add'}</button>
            {editing && <button type="button" className="btn-secondary" onClick={() => { setEditing(null); setForm({ name: '', priority: 1, notes: '' }); }}>Cancel</button>}
          </div>
        </form>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-slate-700 bg-slate-800/80">
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Venue</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Priority</th>
            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Notes</th>
            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase">Actions</th>
          </tr></thead>
          <tbody>
            {venues.length === 0 ? <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-500">No venues yet</td></tr>
            : venues.map(v => (
              <tr key={v.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3 font-medium text-slate-100">{v.name}</td>
                <td className="px-4 py-3 text-slate-300">{v.priority}</td>
                <td className="px-4 py-3 text-slate-500 text-xs">{v.notes || '—'}</td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button className="btn-ghost text-xs" onClick={() => startEdit(v)}>Edit</button>
                  <button className="btn-ghost text-xs text-red-400" onClick={() => setConfirmDelete(v.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ConfirmDialog open={!!confirmDelete} title="Delete Venue" onConfirm={async () => { await api.delete(`/tournaments/${tid}/venues/${confirmDelete}`); setConfirmDelete(null); load(); toast.success('Deleted'); }} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
