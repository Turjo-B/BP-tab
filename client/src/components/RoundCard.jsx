import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';

const statusColor = {
  draft: 'bg-slate-500/20 text-slate-400',
  confirmed: 'bg-yellow-500/20 text-yellow-400',
  completed: 'bg-green-500/20 text-green-400',
};

export default function RoundCard({ round, onEdit }) {
  const { tid } = useParams();
  const navigate = useNavigate();

  return (
    <div className="card flex items-center justify-between gap-4 hover:border-indigo-500/50 transition-colors">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center text-indigo-400 font-bold">
          {round.seq}
        </div>
        <div>
          <p className="font-medium text-slate-100">{round.name}</p>
          <p className="text-xs text-slate-500 mt-0.5">{round.stage === 'elimination' ? '🏆 Elimination' : '🔄 Preliminary'}</p>
          {round.motion && <p className="text-xs text-slate-400 mt-1 italic truncate max-w-xs">"{round.motion}"</p>}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className={`badge ${statusColor[round.status] || statusColor.draft}`}>{round.status}</span>
        <button className="btn-ghost text-xs" onClick={() => onEdit(round)}>Edit</button>
        <button className="btn-secondary text-xs" onClick={() => navigate(`/tournaments/${tid}/rounds/${round.id}/draw`)}>Draw</button>
        <button className="btn-secondary text-xs" onClick={() => navigate(`/tournaments/${tid}/rounds/${round.id}/ballots`)}>Ballots</button>
      </div>
    </div>
  );
}
