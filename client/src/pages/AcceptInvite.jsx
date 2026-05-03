import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

export default function AcceptInvite() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [infoLoading, setInfoLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get(`/invite/info/${token}`).then(res => {
      setInfo(res.data);
    }).catch(err => {
      setError(err.message);
    }).finally(() => setInfoLoading(false));
  }, [token]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post(`/invite/accept/${token}`, { name: form.name, email: form.email, password: form.password });
      localStorage.setItem('tab_token', res.data.token);
      localStorage.setItem('tab_user', JSON.stringify(res.data.user));
      toast.success(`Welcome to ${info?.tournament_name || 'TabSystem'}!`);
      navigate('/');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (infoLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400">Loading invite…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="card w-full max-w-md text-center space-y-4">
          <div className="text-4xl">❌</div>
          <h1 className="text-xl font-bold text-slate-100">Invalid Invite</h1>
          <p className="text-red-400 text-sm">{error}</p>
          <button className="btn-secondary w-full" onClick={() => navigate('/login')}>Go to Login</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="card w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="text-4xl mb-2">🎟️</div>
          <h1 className="text-xl font-bold text-slate-100">You've been invited!</h1>
          <p className="text-slate-400 text-sm mt-1">
            Join <span className="text-indigo-400 font-medium">{info?.tournament_name}</span> as staff.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Your Name</label>
            <input
              type="text"
              className="input w-full"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Email</label>
            <input
              type="email"
              className="input w-full"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Password</label>
            <input
              type="password"
              className="input w-full"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              required
              minLength={8}
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Confirm Password</label>
            <input
              type="password"
              className="input w-full"
              value={form.confirm}
              onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))}
              required
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Creating account…' : 'Accept Invite & Join'}
          </button>
        </form>
      </div>
    </div>
  );
}
