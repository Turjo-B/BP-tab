const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/institutions', ...auth, (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM institutions WHERE tournament_id = ? ORDER BY name').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/institutions', ...auth, (req, res) => {
  try {
    const { name, code } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO institutions (id, tournament_id, name, code) VALUES (?, ?, ?, ?)').run(id, req.params.tid, name, code || null);
    res.status(201).json(db.prepare('SELECT * FROM institutions WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/institutions/:id', ...auth, (req, res) => {
  try {
    const { name, code } = req.body;
    db.prepare('UPDATE institutions SET name=COALESCE(?,name), code=COALESCE(?,code) WHERE id=? AND tournament_id=?').run(name || null, code || null, req.params.id, req.params.tid);
    res.json(db.prepare('SELECT * FROM institutions WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/institutions/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM institutions WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

