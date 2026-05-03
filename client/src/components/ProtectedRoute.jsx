import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../api';

export default function ProtectedRoute({ children }) {
  const [status, setStatus] = useState('checking'); // 'checking' | 'ok' | 'redirect'

  useEffect(() => {
    const token = localStorage.getItem('tab_token');
    if (!token) { setStatus('redirect'); return; }
    api.get('/auth/me').then(res => {
      localStorage.setItem('tab_user', JSON.stringify(res.data));
      setStatus('ok');
    }).catch(() => {
      localStorage.removeItem('tab_token');
      localStorage.removeItem('tab_user');
      setStatus('redirect');
    });
  }, []);

  if (status === 'checking') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-slate-400">Authenticating…</div>
      </div>
    );
  }
  if (status === 'redirect') return <Navigate to="/login" replace />;
  return children;
}
