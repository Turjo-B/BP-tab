import React from 'react';

const REMARK_COLORS = {
  none: 'text-green-400',
  capped: 'text-yellow-400',
  lost_coin: 'text-orange-400',
  ineligible: 'text-red-400',
};

export default function BreakBracket({ teams }) {
  if (!teams?.length) return <p className="text-slate-500 text-sm">No teams in break yet.</p>;

  return (
    <div className="space-y-1">
      {teams.map((bt, i) => (
        <div key={bt.id} className={`flex items-center gap-3 px-4 py-2 rounded-lg ${bt.remark === 'none' ? 'bg-slate-800' : 'bg-slate-800/50 opacity-70'}`}>
          <span className="w-6 text-center text-sm font-bold text-slate-400">{bt.rank}</span>
          <span className="flex-1 font-medium text-slate-100">{bt.team_name}</span>
          {bt.institution_name && <span className="text-xs text-slate-500">{bt.institution_name}</span>}
          <span className={`text-xs font-medium capitalize ${REMARK_COLORS[bt.remark] || 'text-slate-400'}`}>
            {bt.remark === 'none' ? '✓ Breaking' : bt.remark.replace('_', ' ')}
          </span>
        </div>
      ))}
    </div>
  );
}
