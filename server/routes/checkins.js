const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/rounds/:rid/checkins', ...auth, (req, res) => {
  try {
    const teams = db.prepare('SELECT t.*, i.name as institution_name FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.tournament_id=?').all(req.params.tid);
    const adjs = db.prepare('SELECT a.*, i.name as institution_name FROM adjudicators a LEFT JOIN institutions i ON a.institution_id=i.id WHERE a.tournament_id=?').all(req.params.tid);

    const checkinMap = {};
    const rows = db.prepare('SELECT * FROM checkins WHERE tournament_id=? AND round_id=?').all(req.params.tid, req.params.rid);
    for (const r of rows) checkinMap[`${r.entity_type}:${r.entity_id}`] = r.checked_in;

    const teamData = teams.map(t => ({ ...t, entity_type: 'team', checked_in: checkinMap[`team:${t.id}`] ?? 0 }));
    const adjData = adjs.map(a => ({ ...a, entity_type: 'adjudicator', checked_in: checkinMap[`adjudicator:${a.id}`] ?? 0 }));

    res.json({ teams: teamData, adjudicators: adjData });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/checkins', ...auth, (req, res) => {
  try {
    const { round_id, entity_id, entity_type, checked_in } = req.body;
    if (!entity_id || !entity_type) return res.status(400).json({ error: 'entity_id and entity_type required' });

    // upsert: delete existing then insert
    db.prepare('DELETE FROM checkins WHERE tournament_id=? AND round_id=? AND entity_id=? AND entity_type=?').run(req.params.tid, round_id || null, entity_id, entity_type);
    const id = uuidv4();
    db.prepare('INSERT INTO checkins (id, tournament_id, round_id, entity_id, entity_type, checked_in) VALUES (?, ?, ?, ?, ?, ?)').run(id, req.params.tid, round_id || null, entity_id, entity_type, checked_in ? 1 : 0);
    res.json(db.prepare('SELECT * FROM checkins WHERE id=?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:tid/checkins/availability', ...auth, (req, res) => {
  try {
    const { round_id } = req.query;
    const rows = db.prepare('SELECT * FROM checkins WHERE tournament_id=? AND round_id=? AND checked_in=1').all(req.params.tid, round_id || null);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

