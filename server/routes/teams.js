const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

const getTeam = (id) => {
  const team = db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id = i.id WHERE t.id = ?').get(id);
  if (team) team.speakers = db.prepare('SELECT * FROM speakers WHERE team_id = ?').all(id);
  return team;
};

router.get('/:tid/teams', ...auth, (req, res) => {
  try {
    const teams = db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id = i.id WHERE t.tournament_id = ? ORDER BY t.name').all(req.params.tid);
    for (const t of teams) t.speakers = db.prepare('SELECT * FROM speakers WHERE team_id = ?').all(t.id);
    res.json(teams);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/teams', ...auth, (req, res) => {
  try {
    const { name, institution_id, break_category = 'open', emoji, notes } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const id = uuidv4();
    db.prepare('INSERT INTO teams (id, tournament_id, name, institution_id, break_category, emoji, notes) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, req.params.tid, name, institution_id || null, break_category, emoji || null, notes || null);
    res.status(201).json(getTeam(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/teams/:id', ...auth, (req, res) => {
  try {
    const { name, institution_id, break_category, emoji, notes } = req.body;
    db.prepare('UPDATE teams SET name=COALESCE(?,name), institution_id=?, break_category=COALESCE(?,break_category), emoji=?, notes=? WHERE id=? AND tournament_id=?')
      .run(name || null, institution_id !== undefined ? institution_id : db.prepare('SELECT institution_id FROM teams WHERE id=?').get(req.params.id)?.institution_id, break_category || null, emoji !== undefined ? emoji : null, notes !== undefined ? notes : null, req.params.id, req.params.tid);
    res.json(getTeam(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:tid/teams/:id', ...auth, (req, res) => {
  try {
    db.prepare('DELETE FROM teams WHERE id = ? AND tournament_id = ?').run(req.params.id, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// CSV import: team_name,institution_code,speaker1,speaker2
router.post('/:tid/teams/import', ...auth, (req, res) => {
  try {
    const { csv } = req.body;
    if (!csv) return res.status(400).json({ error: 'CSV data required' });
    const lines = csv.trim().split('\n').filter(Boolean);
    const created = [];
    const importTeam = db.transaction((line) => {
      const cols = parseCSVLine(line);
      const [teamName, instCode, spk1, spk2] = cols;
      if (!teamName) return;
      let instId = null;
      if (instCode) {
        let inst = db.prepare('SELECT id FROM institutions WHERE tournament_id = ? AND (code = ? OR name = ?)').get(req.params.tid, instCode, instCode);
        if (!inst) {
          instId = uuidv4();
          db.prepare('INSERT INTO institutions (id, tournament_id, name, code) VALUES (?, ?, ?, ?)').run(instId, req.params.tid, instCode, instCode.toUpperCase().slice(0, 5));
        } else instId = inst.id;
      }
      const teamId = uuidv4();
      db.prepare('INSERT INTO teams (id, tournament_id, name, institution_id) VALUES (?, ?, ?, ?)').run(teamId, req.params.tid, teamName.trim(), instId);
      if (spk1 && spk1.trim()) db.prepare('INSERT INTO speakers (id, tournament_id, team_id, name) VALUES (?, ?, ?, ?)').run(uuidv4(), req.params.tid, teamId, spk1.trim());
      if (spk2 && spk2.trim()) db.prepare('INSERT INTO speakers (id, tournament_id, team_id, name) VALUES (?, ?, ?, ?)').run(uuidv4(), req.params.tid, teamId, spk2.trim());
      created.push(getTeam(teamId));
    });
    const header = lines[0].toLowerCase();
    const startIdx = header.includes('team') ? 1 : 0;
    for (let i = startIdx; i < lines.length; i++) importTeam(lines[i]);
    res.status(201).json(created);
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

