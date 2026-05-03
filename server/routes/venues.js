const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/venues', ...auth, (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM venues WHERE tournament_id = ? ORDER BY priority DESC, name').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/venues', ...auth, (req, res) => {
  try {
    const { name, priority = 1, notes } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO venues (id, tournament_id, name, priority, notes) VALUES (?, ?, ?, ?, ?)').run(id, req.params.tid, name, priority, notes || null);
    res.status(201).json(db.prepare('SELECT * FROM venues WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/venues/:id', ...auth, (req, res) => {
  try {
    const { name, priority, notes } = req.body;
    const cur = db.prepare('SELECT * FROM venues WHERE id = ?').get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE venues SET name=?, priority=?, notes=? WHERE id=? AND tournament_id=?')
      .run(name ?? cur.name, priority ?? cur.priority, notes !== undefined ? notes : cur.notes, req.params.id, req.params.tid);
    res.json(db.prepare('SELECT * FROM venues WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/venues/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM venues WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

