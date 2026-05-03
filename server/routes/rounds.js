const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/rounds', ...auth, (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM rounds WHERE tournament_id = ? ORDER BY seq').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/rounds', ...auth, (req, res) => {
  try {
    const { name, stage = 'preliminary', motion, info_slide } = req.body;
    const maxSeq = db.prepare('SELECT COALESCE(MAX(seq),0) as m FROM rounds WHERE tournament_id = ?').get(req.params.tid).m;
    const seq = maxSeq + 1;
    const id = uuidv4();
    const roundName = name || `Round ${seq}`;
    db.prepare('INSERT INTO rounds (id, tournament_id, seq, name, stage, motion, info_slide) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.params.tid, seq, roundName, stage, motion || null, info_slide || null);
    res.status(201).json(db.prepare('SELECT * FROM rounds WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/rounds/:id', ...auth, (req, res) => {
  try {
    const { name, status, motion, info_slide, stage, started_at } = req.body;
    const cur = db.prepare('SELECT * FROM rounds WHERE id = ?').get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE rounds SET name=?, status=?, motion=?, info_slide=?, stage=?, started_at=? WHERE id=? AND tournament_id=?')
      .run(name ?? cur.name, status ?? cur.status, motion !== undefined ? motion : cur.motion, info_slide !== undefined ? info_slide : cur.info_slide, stage ?? cur.stage, started_at !== undefined ? started_at : cur.started_at, req.params.id, req.params.tid);
    res.json(db.prepare('SELECT * FROM rounds WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/rounds/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM rounds WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

