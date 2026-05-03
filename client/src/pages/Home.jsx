import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';
import Navbar from '../components/Navbar';

export default function Home() {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/tournaments').then(r => setTournaments(r.data)).catch(e => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Delete this tournament and all its data?')) return;
    try {
      await api.delete(`/tournaments/${id}`);
      setTournaments(prev => prev.filter(t => t.id !== id));
      toast.success('Tournament deleted');
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <Navbar />
      <div className="flex-1 overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-100">BP Tab</h1>
            <p className="text-slate-400 mt-1">British Parliamentary Tournament Manager</p>
          </div>
          <button className="btn-primary" onClick={() => navigate('/tournaments/new')}>+ New Tournament</button>
        </div>

        {loading ? (
          <p className="text-slate-400">Loading…</p>
        ) : tournaments.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-5xl mb-4">🏆</p>
            <p className="text-slate-300 font-medium text-lg">No tournaments yet</p>
            <p className="text-slate-500 mt-2 mb-6">Create your first BP tournament to get started.</p>
            <button className="btn-primary" onClick={() => navigate('/tournaments/new')}>Create Tournament</button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {tournaments.map(t => (
              <div
                key={t.id}
                className="card cursor-pointer hover:border-indigo-500/50 transition-colors"
                onClick={() => navigate(`/tournaments/${t.id}`)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-100 truncate">{t.name}</h3>
                    {t.short_name && <p className="text-xs text-slate-500">{t.short_name}</p>}
                    <div className="flex gap-3 mt-3 text-xs text-slate-400">
                      <span>📋 {t.format}</span>
                      <span>🔄 {t.rounds_count} rounds</span>
                      <span>🏆 Break {t.break_size}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-2">{new Date(t.created_at).toLocaleDateString()}</p>
                  </div>
                  <button
                    className="btn-ghost text-xs text-red-400 hover:text-red-300 ml-2"
                    onClick={e => handleDelete(e, t.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
