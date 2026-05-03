const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/rounds/:rid/ballots', ...auth, (req, res) => {
  try {
    const debates = db.prepare('SELECT * FROM debates WHERE round_id = ?').all(req.params.rid);
    for (const d of debates) {
      d.og_team = d.og_team_id ? db.prepare('SELECT id, name FROM teams WHERE id=?').get(d.og_team_id) : null;
      d.oo_team = d.oo_team_id ? db.prepare('SELECT id, name FROM teams WHERE id=?').get(d.oo_team_id) : null;
      d.cg_team = d.cg_team_id ? db.prepare('SELECT id, name FROM teams WHERE id=?').get(d.cg_team_id) : null;
      d.co_team = d.co_team_id ? db.prepare('SELECT id, name FROM teams WHERE id=?').get(d.co_team_id) : null;
      d.venue = d.venue_id ? db.prepare('SELECT name FROM venues WHERE id=?').get(d.venue_id) : null;
      d.ballots = db.prepare('SELECT * FROM ballots WHERE debate_id = ?').all(d.id);
      d.adjudicators = db.prepare('SELECT da.*, a.name FROM debate_adjudicators da JOIN adjudicators a ON da.adj_id=a.id WHERE da.debate_id=?').all(d.id);
    }
    res.json(debates);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:tid/debates/:did/ballots', ...auth, (req, res) => {
  try {
    const ballots = db.prepare('SELECT * FROM ballots WHERE debate_id = ?').all(req.params.did);
    for (const b of ballots) {
      b.speaker_scores = db.prepare('SELECT ss.*, s.name as speaker_name FROM speaker_scores ss JOIN speakers s ON ss.speaker_id=s.id WHERE ss.ballot_id=?').all(b.id);
    }
    res.json(ballots);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/ballots', ...auth, (req, res) => {
  try {
    const { debate_id, adj_id, og_rank, oo_rank, cg_rank, co_rank, og_points, oo_points, cg_points, co_points, speaker_scores = [] } = req.body;
    if (!debate_id) return res.status(400).json({ error: 'debate_id required' });

    // Validate ranks
    const ranks = [og_rank, oo_rank, cg_rank, co_rank].filter(r => r != null);
    if (ranks.length === 4) {
      const rankSet = new Set(ranks.map(Number));
      if (rankSet.size !== 4 || ![1,2,3,4].every(r => rankSet.has(r))) {
        return res.status(400).json({ error: 'Ranks must be unique values 1-4' });
      }
    }

    const id = uuidv4();
    db.prepare('INSERT INTO ballots (id, debate_id, adj_id, og_rank, oo_rank, cg_rank, co_rank, og_points, oo_points, cg_points, co_points) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, debate_id, adj_id || null, og_rank ?? null, oo_rank ?? null, cg_rank ?? null, co_rank ?? null, og_points ?? null, oo_points ?? null, cg_points ?? null, co_points ?? null);

    // Insert speaker scores
    for (const ss of speaker_scores) {
      if (ss.speaker_id && ss.score != null) {
        db.prepare('INSERT INTO speaker_scores (id, ballot_id, speaker_id, position, score) VALUES (?, ?, ?, ?, ?)').run(uuidv4(), id, ss.speaker_id, ss.position ?? null, ss.score);
      }
    }

    const ballot = db.prepare('SELECT * FROM ballots WHERE id = ?').get(id);
    ballot.speaker_scores = db.prepare('SELECT * FROM speaker_scores WHERE ballot_id = ?').all(id);
    res.status(201).json(ballot);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/ballots/:id', ...auth, (req, res) => {
  try {
    const { og_rank, oo_rank, cg_rank, co_rank, og_points, oo_points, cg_points, co_points, speaker_scores } = req.body;
    const cur = db.prepare('SELECT * FROM ballots WHERE id = ?').get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE ballots SET og_rank=?, oo_rank=?, cg_rank=?, co_rank=?, og_points=?, oo_points=?, cg_points=?, co_points=? WHERE id=?')
      .run(og_rank ?? cur.og_rank, oo_rank ?? cur.oo_rank, cg_rank ?? cur.cg_rank, co_rank ?? cur.co_rank,
           og_points ?? cur.og_points, oo_points ?? cur.oo_points, cg_points ?? cur.cg_points, co_points ?? cur.co_points, req.params.id);
    if (speaker_scores) {
      db.prepare('DELETE FROM speaker_scores WHERE ballot_id = ?').run(req.params.id);
      for (const ss of speaker_scores) {
        if (ss.speaker_id && ss.score != null) {
          db.prepare('INSERT INTO speaker_scores (id, ballot_id, speaker_id, position, score) VALUES (?, ?, ?, ?, ?)').run(uuidv4(), req.params.id, ss.speaker_id, ss.position ?? null, ss.score);
        }
      }
    }
    const ballot = db.prepare('SELECT * FROM ballots WHERE id = ?').get(req.params.id);
    ballot.speaker_scores = db.prepare('SELECT * FROM speaker_scores WHERE ballot_id = ?').all(req.params.id);
    res.json(ballot);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/ballots/:id/confirm', ...auth, (req, res) => {
  try {
    db.prepare('UPDATE ballots SET confirmed = 1 WHERE id = ?').run(req.params.id);
    // mark round completed if all debates have confirmed ballots
    const ballot = db.prepare('SELECT * FROM ballots WHERE id = ?').get(req.params.id);
    res.json(db.prepare('SELECT * FROM ballots WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/ballots/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM ballots WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

