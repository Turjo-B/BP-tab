import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

export default function Standings() {
  const { tid } = useParams();
  const [teamStandings, setTeamStandings] = useState([]);
  const [speakerStandings, setSpeakerStandings] = useState([]);
  const [tab, setTab] = useState('teams');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [teams, speakers] = await Promise.all([
        api.get(`/tournaments/${tid}/standings/teams`),
        api.get(`/tournaments/${tid}/standings/speakers`),
      ]);
      setTeamStandings(teams.data);
      setSpeakerStandings(speakers.data);
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [tid]);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-100">Standings</h1>
        <button className="btn-secondary text-sm" onClick={load}>Refresh</button>
      </div>

      <div className="flex gap-1 bg-slate-800 rounded-xl p-1 w-fit">
        {['teams', 'speakers'].map(t => (
          <button key={t} className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${tab === t ? 'bg-indigo-500 text-white' : 'text-slate-400 hover:text-slate-200'}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {loading ? <p className="text-slate-400">Loading…</p> : tab === 'teams' ? (
        <div className="overflow-x-auto rounded-xl border border-slate-700">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-700 bg-slate-800/80">
              {['Rank', 'Team', 'Institution', 'Pts', 'Wins', 'Total Speaks', 'Avg Speaks', 'Rounds'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {teamStandings.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-slate-500">No confirmed ballots yet</td></tr>
              ) : teamStandings.map(t => (
                <tr key={t.id} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                  <td className="px-4 py-3">
                    <span className={`font-bold ${t.rank <= 8 ? 'text-indigo-400' : 'text-slate-400'}`}>{t.rank}</span>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-100">{t.emoji && `${t.emoji} `}{t.name}</td>
                  <td className="px-4 py-3">{t.institution_code ? <span className="badge bg-indigo-500/20 text-indigo-400">{t.institution_code}</span> : '—'}</td>
                  <td className="px-4 py-3 font-bold text-slate-100">{t.total_points}</td>
                  <td className="px-4 py-3 text-slate-300">{t.wins}</td>
                  <td className="px-4 py-3 text-slate-300">{t.total_speaks.toFixed(1)}</td>
                  <td className="px-4 py-3 text-slate-300">{t.avg_speaks.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-400">{t.rounds_counted}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-700">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-slate-700 bg-slate-800/80">
              {['Rank', 'Speaker', 'Team', 'Institution', 'Total', 'Average', 'Rounds'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {speakerStandings.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No speaker scores yet</td></tr>
              ) : speakerStandings.map(s => (
                <tr key={s.id} className="border-b border-slate-700/50 hover:bg-slate-700/20">
                  <td className="px-4 py-3"><span className={`font-bold ${s.rank <= 10 ? 'text-indigo-400' : 'text-slate-400'}`}>{s.rank}</span></td>
                  <td className="px-4 py-3 font-medium text-slate-100">{s.name}</td>
                  <td className="px-4 py-3 text-slate-300">{s.team_name}</td>
                  <td className="px-4 py-3">{s.institution_name ? <span className="badge bg-indigo-500/20 text-indigo-400 text-xs">{s.institution_name}</span> : '—'}</td>
                  <td className="px-4 py-3 font-bold text-slate-100">{s.total_score.toFixed(1)}</td>
                  <td className="px-4 py-3 text-slate-300">{s.avg_score.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-400">{s.rounds_spoken}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
