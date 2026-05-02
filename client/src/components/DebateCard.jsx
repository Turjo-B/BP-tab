import React from 'react';

const POS_COLORS = {
  OG: 'bg-green-500/20 text-green-400',
  OO: 'bg-red-500/20 text-red-400',
  CG: 'bg-blue-500/20 text-blue-400',
  CO: 'bg-purple-500/20 text-purple-400',
};

function TeamChip({ label, team }) {
  return (
    <div className="flex items-center gap-1">
      <span className={`badge ${POS_COLORS[label]}`}>{label}</span>
      <span className="text-slate-200 text-sm">{team?.name || <span className="text-slate-500 italic">TBD</span>}</span>
      {team?.institution_code && <span className="text-xs text-slate-500">({team.institution_code})</span>}
    </div>
  );
}

export default function DebateCard({ debate, index }) {
  const chair = debate.adjudicators?.find(a => a.role === 'chair');
  const panelists = debate.adjudicators?.filter(a => a.role === 'panelist') || [];
  const trainees = debate.adjudicators?.filter(a => a.role === 'trainee') || [];

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-slate-500">Debate {index + 1}</span>
          {debate.bracket > 0 && <span className="badge bg-indigo-500/20 text-indigo-400">Bracket {debate.bracket}</span>}
        </div>
        {debate.venue && <span className="text-xs text-slate-500">📍 {debate.venue.name}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <TeamChip label="OG" team={debate.og_team} />
        <TeamChip label="OO" team={debate.oo_team} />
        <TeamChip label="CG" team={debate.cg_team} />
        <TeamChip label="CO" team={debate.co_team} />
      </div>
      {debate.adjudicators?.length > 0 && (
        <div className="border-t border-slate-700 pt-2 text-xs text-slate-400 space-y-0.5">
          {chair && <p>⚖️ Chair: <span className="text-slate-200">{chair.name}</span> <span className="text-slate-500">({chair.base_score})</span></p>}
          {panelists.map(p => <p key={p.id}>👤 Panelist: <span className="text-slate-200">{p.name}</span></p>)}
          {trainees.map(t => <p key={t.id}>📋 Trainee: <span className="text-slate-200">{t.name}</span></p>)}
        </div>
      )}
    </div>
  );
}
