const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/:tid/standings/teams', (req, res) => {
  try {
    const teams = db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.tournament_id=?').all(req.params.tid);

    const confirmedBallots = db.prepare(`
      SELECT b.*, d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id, r.seq as round_seq
      FROM ballots b
      JOIN debates d ON b.debate_id=d.id
      JOIN rounds r ON d.round_id=r.id
      WHERE r.tournament_id=? AND b.confirmed=1
    `).all(req.params.tid);

    const standings = teams.map(team => {
      let total_points = 0, wins = 0, total_speaks = 0, rounds_counted = 0;
      const round_results = [];

      for (const ballot of confirmedBallots) {
        let pos = null, rank = null, pts = null;
        if (ballot.og_team_id === team.id) { pos = 'OG'; rank = ballot.og_rank; pts = ballot.og_points; }
        else if (ballot.oo_team_id === team.id) { pos = 'OO'; rank = ballot.oo_rank; pts = ballot.oo_points; }
        else if (ballot.cg_team_id === team.id) { pos = 'CG'; rank = ballot.cg_rank; pts = ballot.cg_points; }
        else if (ballot.co_team_id === team.id) { pos = 'CO'; rank = ballot.co_rank; pts = ballot.co_points; }
        else continue;

        let bp_points = 0;
        if (rank === 1) bp_points = 3;
        else if (rank === 2) bp_points = 2;
        else if (rank === 3) bp_points = 1;

        total_points += bp_points;
        if (rank <= 2) wins++;
        rounds_counted++;

        // speaker scores for this team in this ballot
        const teamSpeakerIds = db.prepare('SELECT id FROM speakers WHERE team_id=?').all(team.id).map(s => s.id);
        let speak_total = 0;
        if (teamSpeakerIds.length > 0) {
          const ph = teamSpeakerIds.map(() => '?').join(',');
          const scores = db.prepare(`SELECT COALESCE(SUM(score),0) as total FROM speaker_scores WHERE ballot_id=? AND speaker_id IN (${ph})`).get(ballot.id, ...teamSpeakerIds);
          speak_total = scores?.total || 0;
        }
        total_speaks += speak_total;

        round_results.push({ round_seq: ballot.round_seq, position: pos, rank, bp_points, speaks: speak_total });
      }

      return {
        ...team,
        total_points,
        wins,
        total_speaks,
        avg_speaks: rounds_counted > 0 ? total_speaks / rounds_counted : 0,
        rounds_counted,
        round_results
      };
    });

    // Sort: points â†’ wins â†’ total_speaks â†’ avg_speaks
    standings.sort((a, b) => {
      if (b.total_points !== a.total_points) return b.total_points - a.total_points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.total_speaks !== a.total_speaks) return b.total_speaks - a.total_speaks;
      return b.avg_speaks - a.avg_speaks;
    });

    standings.forEach((s, i) => s.rank = i + 1);
    res.json(standings);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

router.get('/:tid/standings/speakers', (req, res) => {
  try {
    const speakers = db.prepare(`
      SELECT s.*, t.name as team_name, i.name as institution_name
      FROM speakers s JOIN teams t ON s.team_id=t.id LEFT JOIN institutions i ON t.institution_id=i.id
      WHERE s.tournament_id=?
    `).all(req.params.tid);

    const standings = speakers.map(spk => {
      const scores = db.prepare(`
        SELECT ss.score, r.seq as round_seq
        FROM speaker_scores ss
        JOIN ballots b ON ss.ballot_id=b.id
        JOIN debates d ON b.debate_id=d.id
        JOIN rounds r ON d.round_id=r.id
        WHERE ss.speaker_id=? AND b.confirmed=1 AND r.tournament_id=?
      `).all(spk.id, req.params.tid);

      const total_score = scores.reduce((s, r) => s + (r.score || 0), 0);
      const rounds = scores.length;

      return {
        ...spk,
        total_score,
        avg_score: rounds > 0 ? total_score / rounds : 0,
        rounds_spoken: rounds
      };
    });

    standings.sort((a, b) => {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      return b.avg_score - a.avg_score;
    });

    standings.forEach((s, i) => s.rank = i + 1);
    res.json(standings);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

