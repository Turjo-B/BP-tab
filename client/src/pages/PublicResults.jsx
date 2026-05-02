import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';

const POSITIONS = { og: { label: 'OG', color: 'text-green-400' }, oo: { label: 'OO', color: 'text-red-400' }, cg: { label: 'CG', color: 'text-blue-400' }, co: { label: 'CO', color: 'text-purple-400' } };

export default function PublicResults() {
  const { tid } = useParams();
  const [tournament, setTournament] = useState(null);
  const [tab, setTab] = useState('standings');
  const [rounds, setRounds] = useState([]);
  const [selectedRound, setSelectedRound] = useState(null);
  const [draw, setDraw] = useState([]);
  const [teamStandings, setTeamStandings] = useState([]);
  const [speakerStandings, setSpeakerStandings] = useState([]);
  const [breaks, setBreaks] = useState([]);
  const [lastUpdate, setLastUpdate] = useState(null);

  const fetchAll = async () => {
    try {
      const [t, r, ts, ss, br] = await Promise.all([
        api.get(`/tournaments/${tid}`),
        api.get(`/tournaments/${tid}/rounds`),
        api.get(`/tournaments/${tid}/standings/teams`),
        api.get(`/tournaments/${tid}/standings/speakers`),
        api.get(`/tournaments/${tid}/breaks`),
      ]);
      setTournament(t.data);
      setRounds(r.data);
      setTeamStandings(ts.data);
      setSpeakerStandings(ss.data);
      setBreaks(br.data);
      setLastUpdate(new Date());
      const current = r.data.filter(x => x.status !== 'draft').sort((a, b) => b.seq - a.seq)[0];
      if (current && (!selectedRound || selectedRound === 'auto')) {
        setSelectedRound(current.id);
      }
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    fetchAll();
    const interval = setInterval(fetchAll, 30000);
    return () => clearInterval(interval);
  }, [tid]);

  useEffect(() => {
    if (!selectedRound || selectedRound === 'auto') return;
    api.get(`/tournaments/${tid}/rounds/${selectedRound}/draw`).then(r => setDraw(r.data)).catch(() => setDraw([]));
  }, [selectedRound, tid]);

  const confirmedRounds = rounds.filter(r => r.status !== 'draft');

  return (
    <div className="min-h-screen bg-bg text-slate-100">
      <header className="bg-slate-800 border-b border-slate-700 px-6 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{tournament?.name || 'Tournament'}</h1>
            <p className="text-slate-400 text-sm">{tournament?.format} · Public Results</p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p>Auto-refreshes every 30s</p>
            {lastUpdate && <p>Updated {lastUpdate.toLocaleTimeString()}</p>}
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="flex gap-1 bg-slate-800 rounded-xl p-1 w-fit">
          {['draw', 'standings', 'speakers', 'breaks'].map(t => (
            <button key={t} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${tab === t ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-slate-200'}`} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>

        {tab === 'draw' && (
          <div className="space-y-4">
            <div className="flex gap-3 items-center">
              <select className="input max-w-xs" value={selectedRound || ''} onChange={e => setSelectedRound(e.target.value)}>
                {confirmedRounds.map(r => <option key={r.id} value={r.id}>{r.name} ({r.status})</option>)}
              </select>
            </div>
            {draw.length === 0 ? <p className="text-slate-500">No draw available for this round.</p> : (
              <div className="space-y-3">
                {draw.map((d, i) => (
                  <div key={d.id} className="card">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-slate-500">Debate {i+1}</span>
                      {d.venue && <span className="text-xs text-slate-500">📍 {d.venue.name}</span>}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(POSITIONS).map(([pos, info]) => (
                        <div key={pos} className="flex items-center gap-2">
                          <span className={`text-xs font-bold ${info.color}`}>{info.label}</span>
                          <span className="text-slate-200 text-sm">{d[`${pos}_team`]?.name || '—'}</span>
                        </div>
                      ))}
                    </div>
                    {d.adjudicators?.length > 0 && (
                      <p className="text-xs text-slate-500 mt-2">
                        ⚖️ {d.adjudicators.filter(a => a.role === 'chair').map(a => a.name).join(', ')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'standings' && (
          <div className="overflow-x-auto rounded-xl border border-slate-700">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-700 bg-slate-800/80">
                {['Rank', 'Team', 'Pts', 'Wins', 'Speaks'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>)}
              </tr></thead>
              <tbody>
                {teamStandings.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No results yet</td></tr>
                : teamStandings.map(t => (
                  <tr key={t.id} className="border-b border-slate-700/50">
                    <td className="px-4 py-3 font-bold text-slate-400">{t.rank}</td>
                    <td className="px-4 py-3 font-medium text-slate-100">{t.name}</td>
                    <td className="px-4 py-3 font-bold text-slate-100">{t.total_points}</td>
                    <td className="px-4 py-3 text-slate-300">{t.wins}</td>
                    <td className="px-4 py-3 text-slate-300">{t.total_speaks?.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'speakers' && (
          <div className="overflow-x-auto rounded-xl border border-slate-700">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-700 bg-slate-800/80">
                {['Rank', 'Speaker', 'Team', 'Total', 'Avg'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>)}
              </tr></thead>
              <tbody>
                {speakerStandings.length === 0 ? <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No scores yet</td></tr>
                : speakerStandings.map(s => (
                  <tr key={s.id} className="border-b border-slate-700/50">
                    <td className="px-4 py-3 font-bold text-slate-400">{s.rank}</td>
                    <td className="px-4 py-3 font-medium text-slate-100">{s.name}</td>
                    <td className="px-4 py-3 text-slate-300">{s.team_name}</td>
                    <td className="px-4 py-3 font-bold text-slate-100">{s.total_score?.toFixed(1)}</td>
                    <td className="px-4 py-3 text-slate-300">{s.avg_score?.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'breaks' && (
          <div className="space-y-4">
            {breaks.length === 0 ? <p className="text-slate-500">No break generated yet.</p>
            : breaks.map(cat => (
              <div key={cat.id} className="card">
                <h3 className="font-semibold text-slate-200 mb-3">{cat.name} Break (Top {cat.break_size})</h3>
                {cat.teams?.length === 0 ? <p className="text-slate-500 text-sm">Not generated yet.</p>
                : cat.teams.filter(bt => bt.remark === 'none').map(bt => (
                  <div key={bt.id} className="flex items-center gap-3 py-1.5">
                    <span className="w-6 text-sm font-bold text-indigo-400">{bt.rank}</span>
                    <span className="font-medium text-slate-100">{bt.team_name}</span>
                    {bt.institution_name && <span className="text-xs text-slate-500">{bt.institution_name}</span>}
                    <span className="text-xs text-green-400 ml-auto">✓ Breaking</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
