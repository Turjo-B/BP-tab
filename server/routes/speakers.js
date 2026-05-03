const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/speakers', ...auth, (req, res) => {
  try {
    const rows = db.prepare(`
      SELECT s.*, t.name as team_name, i.name as institution_name, i.code as institution_code
      FROM speakers s
      JOIN teams t ON s.team_id = t.id
      LEFT JOIN institutions i ON t.institution_id = i.id
      WHERE s.tournament_id = ?
      ORDER BY t.name, s.name
    `).all(req.params.tid);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/speakers', ...auth, (req, res) => {
  try {
    const { team_id, name, email, gender, language_status = 'native' } = req.body;
    if (!team_id || !name) return res.status(400).json({ error: 'team_id and name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO speakers (id, tournament_id, team_id, name, email, gender, language_status) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.params.tid, team_id, name, email || null, gender || null, language_status);
    res.status(201).json(db.prepare('SELECT * FROM speakers WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/speakers/:id', ...auth, (req, res) => {
  try {
    const { name, email, gender, language_status } = req.body;
    db.prepare('UPDATE speakers SET name=COALESCE(?,name), email=COALESCE(?,email), gender=COALESCE(?,gender), language_status=COALESCE(?,language_status) WHERE id=? AND tournament_id=?')
      .run(name || null, email || null, gender || null, language_status || null, req.params.id, req.params.tid);
    res.json(db.prepare('SELECT * FROM speakers WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/speakers/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM speakers WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

