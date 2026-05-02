const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');

router.get('/', (req, res) => {
  try {
    const rows = db.prepare('SELECT * FROM tournaments ORDER BY created_at DESC').all();
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', (req, res) => {
  try {
    const { name, short_name, format = 'BP', rounds_count = 5, break_size = 8 } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const id = uuidv4();
    db.prepare('INSERT INTO tournaments (id, name, short_name, format, rounds_count, break_size) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, name, short_name || null, format, rounds_count, break_size);
    // auto-create Open break category
    db.prepare('INSERT INTO break_categories (id, tournament_id, name, slug, break_size, rule) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'Open', 'open', break_size, 'standard');
    res.status(201).json(db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', (req, res) => {
  try {
    const t = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(req.params.id);
    if (!t) return res.status(404).json({ error: 'Not found' });
    res.json(t);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', (req, res) => {
  try {
    const { name, short_name, format, rounds_count, break_size } = req.body;
    db.prepare('UPDATE tournaments SET name=COALESCE(?,name), short_name=COALESCE(?,short_name), format=COALESCE(?,format), rounds_count=COALESCE(?,rounds_count), break_size=COALESCE(?,break_size) WHERE id=?')
      .run(name || null, short_name || null, format || null, rounds_count || null, break_size || null, req.params.id);
    res.json(db.prepare('SELECT * FROM tournaments WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM tournaments WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;
