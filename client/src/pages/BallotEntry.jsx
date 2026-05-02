import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api';
import toast from 'react-hot-toast';

const POSITIONS = [
  { key: 'og', label: 'Opening Government', color: 'text-green-400' },
  { key: 'oo', label: 'Opening Opposition', color: 'text-red-400' },
  { key: 'cg', label: 'Closing Government', color: 'text-blue-400' },
  { key: 'co', label: 'Closing Opposition', color: 'text-purple-400' },
];

function BallotForm({ debate, onSaved, onClose }) {
  const { tid } = useParams();
  const [ballotData, setBallotData] = useState({ og_rank: '', oo_rank: '', cg_rank: '', co_rank: '', og_points: 75, oo_points: 73, cg_points: 71, co_points: 69 });
  const [speakerScores, setSpeakerScores] = useState({});
  const [loading, setLoading] = useState(false);
  const [existingBallot, setExistingBallot] = useState(null);

  useEffect(() => {
    api.get(`/tournaments/${tid}/debates/${debate.id}/ballots`).then(r => {
      if (r.data.length > 0) {
        const b = r.data[0];
        setExistingBallot(b);
        setBallotData({ og_rank: b.og_rank || '', oo_rank: b.oo_rank || '', cg_rank: b.cg_rank || '', co_rank: b.co_rank || '', og_points: b.og_points ?? 75, oo_points: b.oo_points ?? 73, cg_points: b.cg_points ?? 71, co_points: b.co_points ?? 69 });
        const scores = {};
        for (const ss of (b.speaker_scores || [])) scores[ss.speaker_id] = ss.score;
        setSpeakerScores(scores);
      }
    });
  }, [debate.id]);

  const allSpeakers = POSITIONS.flatMap(pos => {
    const team = debate[`${pos.key}_team`];
    if (!team) return [];
    return (debate[`${pos.key}_team_speakers`] || []).map(s => ({ ...s, pos: pos.key, teamName: team.name, color: pos.color }));
  });

  // Get speakers per team from debate data
  const getTeamSpeakers = (posKey) => {
    const team = debate[`${posKey}_team`];
    if (!team) return [];
    return team.speakers || [];
  };

  const submit = async () => {
    const ranks = [ballotData.og_rank, ballotData.oo_rank, ballotData.cg_rank, ballotData.co_rank].map(Number);
    if (ranks.some(r => !r)) return toast.error('Please enter all ranks');
    const rankSet = new Set(ranks);
    if (rankSet.size !== 4 || ![1,2,3,4].every(r => rankSet.has(r))) return toast.error('Ranks must be 1, 2, 3, 4 with no repeats');

    const ssArray = Object.entries(speakerScores).map(([speaker_id, score]) => ({ speaker_id, score: parseFloat(score) }));

    setLoading(true);
    try {
      const payload = { debate_id: debate.id, ...Object.fromEntries(Object.entries(ballotData).map(([k,v]) => [k, Number(v)])), speaker_scores: ssArray };
      if (existingBallot) {
        await api.put(`/tournaments/${tid}/ballots/${existingBallot.id}`, payload);
        toast.success('Ballot updated');
      } else {
        await api.post(`/tournaments/${tid}/ballots`, payload);
        toast.success('Ballot submitted');
      }
      onSaved();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const confirmBallot = async () => {
    if (!existingBallot) return toast.error('Submit ballot first');
    try {
      await api.put(`/tournaments/${tid}/ballots/${existingBallot.id}/confirm`);
      toast.success('Ballot confirmed!');
      onSaved();
    } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
          <h3 className="font-semibold text-slate-100">Enter Ballot</h3>
          <button className="text-slate-400 hover:text-slate-200" onClick={onClose}>✕</button>
        </div>
        <div className="p-6 space-y-5">
          {existingBallot?.confirmed === 1 && (
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg px-4 py-2 text-green-400 text-sm">Ballot confirmed ✓</div>
          )}
          <div className="grid grid-cols-2 gap-4">
            {POSITIONS.map(pos => {
              const team = debate[`${pos.key}_team`];
              if (!team) return null;
              const speakers = team.speakers || [];
              return (
                <div key={pos.key} className="card space-y-3">
                  <div>
                    <span className={`text-xs font-bold uppercase ${pos.color}`}>{pos.label}</span>
                    <p className="font-medium text-slate-100 mt-0.5">{team.name}</p>
                  </div>
                  <div>
                    <label className="label text-xs">Rank (1=1st, 4=4th)</label>
                    <select className="input" value={ballotData[`${pos.key}_rank`]} onChange={e => setBallotData(prev => ({ ...prev, [`${pos.key}_rank`]: e.target.value }))}>
                      <option value="">—</option>
                      {[1,2,3,4].map(r => <option key={r} value={r}>{r}{r === 1 ? 'st' : r === 2 ? 'nd' : r === 3 ? 'rd' : 'th'}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label text-xs">Team Points</label>
                    <input type="number" min="0" max="100" className="input" value={ballotData[`${pos.key}_points`]} onChange={e => setBallotData(prev => ({ ...prev, [`${pos.key}_points`]: e.target.value }))} />
                  </div>
                  {speakers.length > 0 && (
                    <div className="space-y-2">
                      <label className="label text-xs">Speaker Scores (50–100)</label>
                      {speakers.map(s => (
                        <div key={s.id} className="flex items-center gap-2">
                          <span className="text-xs text-slate-300 flex-1 truncate">{s.name}</span>
                          <input type="number" min="50" max="100" step="0.5" className="w-16 bg-slate-700 border border-slate-600 rounded px-2 py-1 text-xs text-slate-100" value={speakerScores[s.id] ?? ''} onChange={e => setSpeakerScores(prev => ({ ...prev, [s.id]: e.target.value }))} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex gap-3 pt-2">
            <button className="btn-secondary flex-1" onClick={onClose}>Cancel</button>
            <button className="btn-primary flex-1" onClick={submit} disabled={loading}>{loading ? 'Saving…' : existingBallot ? 'Update Ballot' : 'Submit Ballot'}</button>
            {existingBallot && !existingBallot.confirmed && (
              <button className="btn-secondary flex-1 bg-green-600/20 text-green-400 hover:bg-green-600/30" onClick={confirmBallot}>Confirm Ballot</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function BallotEntry() {
  const { tid, rid } = useParams();
  const navigate = useNavigate();
  const [round, setRound] = useState(null);
  const [debates, setDebates] = useState([]);
  const [selectedDebate, setSelectedDebate] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    const [rounds, ballots] = await Promise.all([
      api.get(`/tournaments/${tid}/rounds`),
      api.get(`/tournaments/${tid}/rounds/${rid}/ballots`),
    ]);
    setRound(rounds.data.find(x => x.id === rid));
    setDebates(ballots.data);
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, [tid, rid]);

  const markComplete = async () => {
    try {
      await api.put(`/tournaments/${tid}/rounds/${rid}`, { status: 'completed' });
      toast.success('Round marked as completed');
      loadAll();
    } catch (e) { toast.error(e.message); }
  };

  if (loading) return <div className="text-slate-400">Loading…</div>;

  const confirmedCount = debates.reduce((sum, d) => sum + (d.ballots?.some(b => b.confirmed) ? 1 : 0), 0);

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Ballots — {round?.name}</h1>
          <p className="text-slate-400 text-sm mt-1">{confirmedCount}/{debates.length} debates confirmed</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary text-sm" onClick={() => navigate(`/tournaments/${tid}/rounds/${rid}/draw`)}>View Draw</button>
          {round?.status !== 'completed' && confirmedCount === debates.length && debates.length > 0 && (
            <button className="btn-primary text-sm bg-green-600 hover:bg-green-700" onClick={markComplete}>Mark Round Complete</button>
          )}
        </div>
      </div>

      {round?.motion && <div className="card"><p className="text-sm text-slate-300 italic">"{round.motion}"</p></div>}

      <div className="space-y-3">
        {debates.map((d, i) => {
          const confirmed = d.ballots?.some(b => b.confirmed);
          const submitted = d.ballots?.length > 0;
          const chair = d.adjudicators?.find(a => a.role === 'chair');
          return (
            <div key={d.id} className={`card cursor-pointer hover:border-indigo-500/50 transition-colors ${confirmed ? 'border-green-500/30' : submitted ? 'border-yellow-500/30' : ''}`} onClick={() => setSelectedDebate(d)}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <span className="text-slate-500 text-sm font-mono w-6">#{i + 1}</span>
                  <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                    {POSITIONS.map(pos => (
                      <span key={pos.key} className="text-sm">
                        <span className={`text-xs font-bold mr-1 ${pos.color}`}>{pos.key.toUpperCase()}</span>
                        <span className="text-slate-200">{d[`${pos.key}_team`]?.name || '—'}</span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {chair && <span className="text-xs text-slate-400">⚖️ {chair.name}</span>}
                  <span className={`badge ${confirmed ? 'bg-green-500/20 text-green-400' : submitted ? 'bg-yellow-500/20 text-yellow-400' : 'bg-slate-700 text-slate-400'}`}>
                    {confirmed ? 'Confirmed' : submitted ? 'Submitted' : 'Pending'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {selectedDebate && (
        <BallotForm debate={selectedDebate} onSaved={() => { loadAll(); setSelectedDebate(null); }} onClose={() => setSelectedDebate(null)} />
      )}
    </div>
  );
}
