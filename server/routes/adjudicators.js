const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

const getAdj = (id) => db.prepare('SELECT a.*, i.name as institution_name, i.code as institution_code FROM adjudicators a LEFT JOIN institutions i ON a.institution_id = i.id WHERE a.id = ?').get(id);

router.get('/:tid/adjudicators', ...auth, (req, res) => {
  try {
    res.json(db.prepare('SELECT a.*, i.name as institution_name, i.code as institution_code FROM adjudicators a LEFT JOIN institutions i ON a.institution_id = i.id WHERE a.tournament_id = ? ORDER BY a.base_score DESC').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/adjudicators', ...auth, (req, res) => {
  try {
    const { name, institution_id, base_score = 75, gender, independent = 0, trainee = 0, notes } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO adjudicators (id, tournament_id, name, institution_id, base_score, gender, independent, trainee, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.params.tid, name, institution_id || null, base_score, gender || null, independent ? 1 : 0, trainee ? 1 : 0, notes || null);
    res.status(201).json(getAdj(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/adjudicators/:id', ...auth, (req, res) => {
  try {
    const { name, institution_id, base_score, gender, independent, trainee, notes } = req.body;
    const cur = db.prepare('SELECT * FROM adjudicators WHERE id = ?').get(req.params.id);
    if (!cur) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE adjudicators SET name=?, institution_id=?, base_score=?, gender=?, independent=?, trainee=?, notes=? WHERE id=? AND tournament_id=?')
      .run(
        name ?? cur.name, institution_id !== undefined ? institution_id : cur.institution_id,
        base_score ?? cur.base_score, gender !== undefined ? gender : cur.gender,
        independent !== undefined ? (independent ? 1 : 0) : cur.independent,
        trainee !== undefined ? (trainee ? 1 : 0) : cur.trainee,
        notes !== undefined ? notes : cur.notes,
        req.params.id, req.params.tid
      );
    res.json(getAdj(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/adjudicators/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM adjudicators WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CSV: name,institution_code,score
router.post('/:tid/adjudicators/import', ...auth, (req, res) => {
  try {
    const { csv } = req.body;
    if (!csv) return res.status(400).json({ error: 'CSV required' });
    const lines = csv.trim().split('\n').filter(Boolean);
    const created = [];
    const importAdj = db.transaction((line) => {
      const cols = parseCSVLine(line);
      const [name, instCode, scoreStr] = cols;
      if (!name || !name.trim()) return;
      let instId = null;
      if (instCode && instCode.trim()) {
        let inst = db.prepare('SELECT id FROM institutions WHERE tournament_id = ? AND (code = ? OR name = ?)').get(req.params.tid, instCode.trim(), instCode.trim());
        if (!inst) {
          instId = uuidv4();
          db.prepare('INSERT INTO institutions (id, tournament_id, name, code) VALUES (?, ?, ?, ?)').run(instId, req.params.tid, instCode.trim(), instCode.trim().toUpperCase().slice(0, 5));
        } else instId = inst.id;
      }
      const score = parseFloat(scoreStr) || 75;
      const id = uuidv4();
      db.prepare('INSERT INTO adjudicators (id, tournament_id, name, institution_id, base_score) VALUES (?, ?, ?, ?, ?)').run(id, req.params.tid, name.trim(), instId, score);
      created.push(getAdj(id));
    });
    const header = lines[0].toLowerCase();
    const startIdx = header.includes('name') ? 1 : 0;
    for (let i = startIdx; i < lines.length; i++) importAdj(lines[i]);
    res.status(201).json(created);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// Conflicts
router.get('/:tid/conflicts', ...auth, (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM conflicts WHERE tournament_id = ?').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/conflicts', ...auth, (req, res) => {
  try {
    const { type, adj_id, target_id, target_type } = req.body;
    if (!type || !adj_id || !target_id || !target_type) return res.status(400).json({ error: 'All fields required' });
    const existing = db.prepare('SELECT id FROM conflicts WHERE tournament_id=? AND adj_id=? AND target_id=?').get(req.params.tid, adj_id, target_id);
    if (existing) return res.status(409).json({ error: 'Conflict already exists' });
    const id = uuidv4();
    db.prepare('INSERT INTO conflicts (id, tournament_id, type, adj_id, target_id, target_type) VALUES (?, ?, ?, ?, ?, ?)').run(id, req.params.tid, type, adj_id, target_id, target_type);
    res.status(201).json(db.prepare('SELECT * FROM conflicts WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/conflicts/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM conflicts WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

function parseCSVLine(line) {
  const result = [];
  let cur = '', inQuote = false;
  for (const ch of line) {
    if (ch === '"') { inQuote = !inQuote; continue; }
    if (ch === ',' && !inQuote) { result.push(cur); cur = ''; continue; }
    cur += ch;
  }
  result.push(cur);
  return result;
}

module.exports = router;

