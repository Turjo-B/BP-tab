import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Institutions() {
  const { tid } = useParams();
  const [institutions, setInstitutions] = useState([]);
  const [form, setForm] = useState({ name: '', code: '' });
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => api.get(`/tournaments/${tid}/institutions`).then(r => setInstitutions(r.data));
  useEffect(() => { load(); }, [tid]);

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    setLoading(true);
    try {
      if (editing) {
        await api.put(`/tournaments/${tid}/institutions/${editing}`, form);
        toast.success('Institution updated');
      } else {
        await api.post(`/tournaments/${tid}/institutions`, form);
        toast.success('Institution added');
      }
      setForm({ name: '', code: '' }); setEditing(null); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const startEdit = (inst) => { setEditing(inst.id); setForm({ name: inst.name, code: inst.code || '' }); };
  const cancelEdit = () => { setEditing(null); setForm({ name: '', code: '' }); };

  const doDelete = async () => {
    try {
      await api.delete(`/tournaments/${tid}/institutions/${confirmDelete}`);
      toast.success('Deleted'); setConfirmDelete(null); load();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-100">Institutions</h1>

      <div className="card">
        <h2 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Institution' : 'Add Institution'}</h2>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Name *</label>
              <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Oxford University" />
            </div>
            <div>
              <label className="label">Code</label>
              <input className="input" value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))} placeholder="e.g. OXON" maxLength={8} />
            </div>
          </div>
          <div className="flex gap-3">
            <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Add'}</button>
            {editing && <button type="button" className="btn-secondary" onClick={cancelEdit}>Cancel</button>}
          </div>
        </form>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-700">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-700 bg-slate-800/80">
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Name</th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">Code</th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-400 uppercase">Actions</th>
            </tr>
          </thead>
          <tbody>
            {institutions.length === 0 ? (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-slate-500">No institutions yet</td></tr>
            ) : institutions.map(inst => (
              <tr key={inst.id} className="border-b border-slate-700/50 hover:bg-slate-700/30">
                <td className="px-4 py-3 font-medium text-slate-200">{inst.name}</td>
                <td className="px-4 py-3"><span className="badge bg-slate-700 text-slate-300">{inst.code || '—'}</span></td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button className="btn-ghost text-xs" onClick={() => startEdit(inst)}>Edit</button>
                  <button className="btn-ghost text-xs text-red-400" onClick={() => setConfirmDelete(inst.id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog open={!!confirmDelete} title="Delete Institution" message="This may affect teams and adjudicators linked to this institution." onConfirm={doDelete} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
