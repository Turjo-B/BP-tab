import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

export default function NewTournament() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', short_name: '', rounds_count: 5, break_size: 8 });
  const [loading, setLoading] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Tournament name is required');
    setLoading(true);
    try {
      const r = await api.post('/tournaments', { ...form, format: 'BP' });
      toast.success('Tournament created!');
      navigate(`/tournaments/${r.data.id}`);
    } catch (e) {
      toast.error(e.message);
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-8">
      <div className="w-full max-w-lg">
        <button className="text-slate-400 hover:text-slate-200 text-sm mb-6 flex items-center gap-1" onClick={() => navigate('/')}>
          ← Back
        </button>
        <div className="card">
          <h1 className="text-2xl font-bold text-slate-100 mb-6">New Tournament</h1>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="label">Tournament Name *</label>
              <input className="input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. XXVI DU Open" autoFocus />
            </div>
            <div>
              <label className="label">Short Name / Slug</label>
              <input className="input" value={form.short_name} onChange={e => set('short_name', e.target.value)} placeholder="e.g. DUO26" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Preliminary Rounds</label>
                <input type="number" min="1" max="12" className="input" value={form.rounds_count} onChange={e => set('rounds_count', parseInt(e.target.value) || 5)} />
              </div>
              <div>
                <label className="label">Break Size</label>
                <select className="input" value={form.break_size} onChange={e => set('break_size', parseInt(e.target.value))}>
                  <option value={4}>4</option>
                  <option value={8}>8</option>
                  <option value={16}>16</option>
                  <option value={32}>32</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" className="btn-secondary flex-1" onClick={() => navigate('/')}>Cancel</button>
              <button type="submit" className="btn-primary flex-1" disabled={loading}>
                {loading ? 'Creating…' : 'Create Tournament'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
