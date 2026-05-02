import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import RoundCard from '../components/RoundCard';
import ConfirmDialog from '../components/ConfirmDialog';

export default function Rounds() {
  const { tid } = useParams();
  const [rounds, setRounds] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', stage: 'preliminary', motion: '', info_slide: '' });
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => api.get(`/tournaments/${tid}/rounds`).then(r => setRounds(r.data));
  useEffect(() => { load(); }, [tid]);

  const openEdit = (r) => {
    setEditing(r.id);
    setForm({ name: r.name, stage: r.stage, motion: r.motion || '', info_slide: r.info_slide || '', status: r.status });
    setShowForm(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editing) { await api.put(`/tournaments/${tid}/rounds/${editing}`, form); toast.success('Round updated'); }
      else { await api.post(`/tournaments/${tid}/rounds`, form); toast.success('Round created'); }
      setShowForm(false); setEditing(null); load();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Rounds</h1>
        <button className="btn-primary text-sm" onClick={() => { setEditing(null); setForm({ name: '', stage: 'preliminary', motion: '', info_slide: '' }); setShowForm(true); }}>+ Add Round</button>
      </div>

      {showForm && (
        <div className="card">
          <h3 className="font-semibold text-slate-200 mb-4">{editing ? 'Edit Round' : 'New Round'}</h3>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Round Name</label><input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Round 1" /></div>
              <div><label className="label">Stage</label>
                <select className="input" value={form.stage} onChange={e => setForm(f => ({ ...f, stage: e.target.value }))}>
                  <option value="preliminary">Preliminary</option>
                  <option value="elimination">Elimination</option>
                </select>
              </div>
              {editing && <div><label className="label">Status</label>
                <select className="input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                  <option value="draft">Draft</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                </select>
              </div>}
            </div>
            <div><label className="label">Motion</label><input className="input" value={form.motion} onChange={e => setForm(f => ({ ...f, motion: e.target.value }))} placeholder="This House Would…" /></div>
            <div><label className="label">Info Slide</label><textarea className="input h-20 resize-none" value={form.info_slide} onChange={e => setForm(f => ({ ...f, info_slide: e.target.value }))} placeholder="Additional context…" /></div>
            <div className="flex gap-3">
              <button type="submit" className="btn-primary" disabled={loading}>{editing ? 'Update' : 'Create'}</button>
              <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      <div className="space-y-3">
        {rounds.length === 0 ? (
          <div className="card text-center py-10">
            <p className="text-slate-400">No rounds yet. Add a round to get started.</p>
          </div>
        ) : rounds.map(r => <RoundCard key={r.id} round={r} onEdit={openEdit} />)}
      </div>
      <ConfirmDialog open={!!confirmDelete} title="Delete Round" message="This will delete the draw and all ballots for this round." onConfirm={async () => { await api.delete(`/tournaments/${tid}/rounds/${confirmDelete}`); setConfirmDelete(null); load(); toast.success('Deleted'); }} onCancel={() => setConfirmDelete(null)} />
    </div>
  );
}
