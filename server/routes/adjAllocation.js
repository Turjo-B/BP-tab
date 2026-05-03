const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.post('/:tid/rounds/:rid/auto-allocate', ...auth, (req, res) => {
  try {
    const round = db.prepare('SELECT * FROM rounds WHERE id = ? AND tournament_id = ?').get(req.params.rid, req.params.tid);
    if (!round) return res.status(404).json({ error: 'Round not found' });

    const debates = db.prepare('SELECT * FROM debates WHERE round_id = ? ORDER BY bracket DESC, importance DESC').all(req.params.rid);
    const adjs = db.prepare('SELECT a.*, i.id as inst_id FROM adjudicators a LEFT JOIN institutions i ON a.institution_id=i.id WHERE a.tournament_id = ?').all(req.params.tid);
    const conflicts = db.prepare('SELECT * FROM conflicts WHERE tournament_id = ?').all(req.params.tid);

    // clear previous allocation for this round
    const debateIds = debates.map(d => d.id);
    if (debateIds.length > 0) {
      const placeholders = debateIds.map(() => '?').join(',');
      db.prepare(`DELETE FROM debate_adjudicators WHERE debate_id IN (${placeholders})`).run(...debateIds);
    }

    const available = new Set(adjs.map(a => a.id));
    const conflictMap = buildConflictMap(conflicts);

    // Get which teams' institutions each adj conflicts with
    const teamInstMap = {};
    for (const d of debates) {
      for (const pos of ['og_team_id', 'oo_team_id', 'cg_team_id', 'co_team_id']) {
        const tid2 = d[pos];
        if (tid2 && !teamInstMap[tid2]) {
          const t = db.prepare('SELECT institution_id FROM teams WHERE id=?').get(tid2);
          teamInstMap[tid2] = t?.institution_id || null;
        }
      }
    }

    // adj â†’ which debates they've judged before (soft conflict)
    const adjPastTeams = {};
    for (const adj of adjs) {
      const rows = db.prepare(`
        SELECT d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id
        FROM debate_adjudicators da
        JOIN debates d ON da.debate_id=d.id
        JOIN rounds r ON d.round_id=r.id
        WHERE r.tournament_id=? AND da.adj_id=? AND r.seq < ?
      `).all(req.params.tid, adj.id, round.seq);
      adjPastTeams[adj.id] = new Set(rows.flatMap(r => [r.og_team_id, r.oo_team_id, r.cg_team_id, r.co_team_id].filter(Boolean)));
    }

    const newAllocations = [];

    for (const debate of debates) {
      const debateTeams = [debate.og_team_id, debate.oo_team_id, debate.cg_team_id, debate.co_team_id].filter(Boolean);
      const debateTeamInsts = debateTeams.map(tid2 => teamInstMap[tid2]).filter(Boolean);

      // score each available adj
      const scored = [];
      for (const adj of adjs) {
        if (!available.has(adj.id)) continue;
        if (adj.trainee) continue; // handle trainees separately

        let score = adj.base_score;
        let hardConflict = false;

        // hard: personal conflict with any team
        for (const tid2 of debateTeams) {
          if (conflictMap[adj.id]?.has(tid2)) { hardConflict = true; break; }
        }
        if (hardConflict) continue;

        // hard: institutional conflict (adj shares institution with any team)
        if (adj.institution_id && debateTeamInsts.includes(adj.institution_id)) { continue; }

        // soft: adj has judged one of these teams before
        let softPenalty = 0;
        for (const tid2 of debateTeams) {
          if (adjPastTeams[adj.id]?.has(tid2)) softPenalty += 10;
        }
        score -= softPenalty;

        scored.push({ adj, score });
      }

      scored.sort((a, b) => b.score - a.score);

      // assign chair
      if (scored.length > 0) {
        const chair = scored.shift().adj;
        available.delete(chair.id);
        const id = uuidv4();
        db.prepare('INSERT INTO debate_adjudicators (id, debate_id, adj_id, role) VALUES (?, ?, ?, ?)').run(id, debate.id, chair.id, 'chair');
        newAllocations.push({ debate_id: debate.id, adj_id: chair.id, role: 'chair' });
      }

      // assign panelists for high-bracket debates (bracket > 0 means not the lowest)
      if (debate.bracket > 0 && scored.length >= 2) {
        for (let p = 0; p < 2; p++) {
          if (scored.length === 0) break;
          const panelist = scored.shift().adj;
          available.delete(panelist.id);
          const id = uuidv4();
          db.prepare('INSERT INTO debate_adjudicators (id, debate_id, adj_id, role) VALUES (?, ?, ?, ?)').run(id, debate.id, panelist.id, 'panelist');
          newAllocations.push({ debate_id: debate.id, adj_id: panelist.id, role: 'panelist' });
        }
      }
    }

    // assign trainees to top debates
    const trainees = adjs.filter(a => a.trainee && available.has(a.id));
    const topDebates = debates.slice(0, trainees.length);
    for (let i = 0; i < trainees.length && i < topDebates.length; i++) {
      const id = uuidv4();
      db.prepare('INSERT INTO debate_adjudicators (id, debate_id, adj_id, role) VALUES (?, ?, ?, ?)').run(id, topDebates[i].id, trainees[i].id, 'trainee');
      newAllocations.push({ debate_id: topDebates[i].id, adj_id: trainees[i].id, role: 'trainee' });
    }

    res.json(newAllocations);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

router.get('/:tid/rounds/:rid/allocation', ...auth, (req, res) => {
  try {
    const debates = db.prepare('SELECT * FROM debates WHERE round_id = ?').all(req.params.rid);
    for (const d of debates) {
      d.adjudicators = db.prepare('SELECT da.*, a.name, a.base_score, a.trainee, a.institution_id, i.name as institution_name FROM debate_adjudicators da JOIN adjudicators a ON da.adj_id=a.id LEFT JOIN institutions i ON a.institution_id=i.id WHERE da.debate_id=?').all(d.id);
    }
    res.json(debates);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/debates/:did/adjudicators', ...auth, (req, res) => {
  try {
    const { adjudicators } = req.body; // [{adj_id, role}]
    db.prepare('DELETE FROM debate_adjudicators WHERE debate_id = ?').run(req.params.did);
    for (const { adj_id, role } of adjudicators) {
      db.prepare('INSERT INTO debate_adjudicators (id, debate_id, adj_id, role) VALUES (?, ?, ?, ?)').run(uuidv4(), req.params.did, adj_id, role || 'chair');
    }
    res.json(db.prepare('SELECT da.*, a.name, a.base_score, a.trainee FROM debate_adjudicators da JOIN adjudicators a ON da.adj_id=a.id WHERE da.debate_id=?').all(req.params.did));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

function buildConflictMap(conflicts) {
  const map = {};
  for (const c of conflicts) {
    if (!map[c.adj_id]) map[c.adj_id] = new Set();
    map[c.adj_id].add(c.target_id);
  }
  return map;
}

module.exports = router;

