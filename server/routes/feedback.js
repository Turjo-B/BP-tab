const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/feedback', ...auth, (req, res) => {
  try {
    const { adj_id, round_id } = req.query;
    let query = `
      SELECT f.*,
        sa.name as source_adj_name,
        ta.name as target_adj_name,
        r.seq as round_seq, r.name as round_name
      FROM feedback f
      JOIN debates d ON f.debate_id=d.id
      JOIN rounds r ON d.round_id=r.id
      LEFT JOIN adjudicators sa ON f.source_adj_id=sa.id
      JOIN adjudicators ta ON f.target_adj_id=ta.id
      WHERE r.tournament_id=?
    `;
    const params = [req.params.tid];
    if (adj_id) { query += ' AND f.target_adj_id=?'; params.push(adj_id); }
    if (round_id) { query += ' AND d.round_id=?'; params.push(round_id); }
    query += ' ORDER BY f.submitted_at DESC';
    res.json(db.prepare(query).all(...params));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/feedback', ...auth, (req, res) => {
  try {
    const { debate_id, source_adj_id, target_adj_id, score, comments } = req.body;
    if (!debate_id || !target_adj_id || !score) return res.status(400).json({ error: 'debate_id, target_adj_id, score required' });
    if (score < 1 || score > 5) return res.status(400).json({ error: 'Score must be 1-5' });
    const id = uuidv4();
    db.prepare('INSERT INTO feedback (id, debate_id, source_adj_id, target_adj_id, score, comments) VALUES (?, ?, ?, ?, ?, ?)').run(id, debate_id, source_adj_id || null, target_adj_id, score, comments || null);
    res.status(201).json(db.prepare('SELECT * FROM feedback WHERE id=?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:tid/adjudicators/:aid/feedback-score', ...auth, (req, res) => {
  try {
    const row = db.prepare(`
      SELECT AVG(f.score) as avg_score, COUNT(f.id) as count
      FROM feedback f
      JOIN debates d ON f.debate_id=d.id
      JOIN rounds r ON d.round_id=r.id
      WHERE r.tournament_id=? AND f.target_adj_id=?
    `).get(req.params.tid, req.params.aid);
    res.json({ avg_score: row.avg_score || null, count: row.count });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/feedback/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM feedback WHERE id=?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

