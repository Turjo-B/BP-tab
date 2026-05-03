const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

// ---- helpers ----

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getTeamPoints(teamId, beforeRoundSeq, tid) {
  const rows = db.prepare(`
    SELECT b.og_rank, b.oo_rank, b.cg_rank, b.co_rank,
           d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id
    FROM ballots b
    JOIN debates d ON b.debate_id = d.id
    JOIN rounds r ON d.round_id = r.id
    WHERE r.tournament_id = ? AND r.seq < ? AND b.confirmed = 1
  `).all(tid, beforeRoundSeq);

  let points = 0;
  for (const row of rows) {
    let rank = null;
    if (row.og_team_id === teamId) rank = row.og_rank;
    else if (row.oo_team_id === teamId) rank = row.oo_rank;
    else if (row.cg_team_id === teamId) rank = row.cg_rank;
    else if (row.co_team_id === teamId) rank = row.co_rank;
    if (rank === 1) points += 3;
    else if (rank === 2) points += 2;
    else if (rank === 3) points += 1;
  }
  return points;
}

function getPositionHistory(teamId, beforeRoundSeq, tid) {
  return db.prepare(`
    SELECT d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id
    FROM debates d
    JOIN rounds r ON d.round_id = r.id
    WHERE r.tournament_id = ? AND r.seq < ?
    AND (d.og_team_id=? OR d.oo_team_id=? OR d.cg_team_id=? OR d.co_team_id=?)
  `).all(tid, beforeRoundSeq, teamId, teamId, teamId, teamId);
}

function countPositions(teamId, history) {
  const counts = { og: 0, oo: 0, cg: 0, co: 0 };
  for (const d of history) {
    if (d.og_team_id === teamId) counts.og++;
    else if (d.oo_team_id === teamId) counts.oo++;
    else if (d.cg_team_id === teamId) counts.cg++;
    else if (d.co_team_id === teamId) counts.co++;
  }
  return counts;
}

function getLastNPositions(teamId, n, beforeRoundSeq, tid) {
  const rows = db.prepare(`
    SELECT d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id, r.seq
    FROM debates d
    JOIN rounds r ON d.round_id = r.id
    WHERE r.tournament_id = ? AND r.seq < ?
    AND (d.og_team_id=? OR d.oo_team_id=? OR d.cg_team_id=? OR d.co_team_id=?)
    ORDER BY r.seq DESC LIMIT ?
  `).all(tid, beforeRoundSeq, teamId, teamId, teamId, teamId, n);
  return rows.map(d => {
    if (d.og_team_id === teamId) return 'og';
    if (d.oo_team_id === teamId) return 'oo';
    if (d.cg_team_id === teamId) return 'cg';
    return 'co';
  });
}

function teamsMetBefore(t1, t2, beforeRoundSeq, tid) {
  const row = db.prepare(`
    SELECT COUNT(*) as cnt FROM debates d
    JOIN rounds r ON d.round_id = r.id
    WHERE r.tournament_id = ? AND r.seq < ?
    AND ((d.og_team_id=? OR d.oo_team_id=? OR d.cg_team_id=? OR d.co_team_id=?)
    AND (d.og_team_id=? OR d.oo_team_id=? OR d.cg_team_id=? OR d.co_team_id=?))
  `).get(tid, beforeRoundSeq, t1, t1, t1, t1, t2, t2, t2, t2);
  return row.cnt > 0;
}

function assignPositions(group, tid, roundSeq) {
  const positions = ['og', 'oo', 'cg', 'co'];
  const histories = group.map(t => ({
    id: t.id,
    counts: countPositions(t.id, getPositionHistory(t.id, roundSeq, tid)),
    lastThree: getLastNPositions(t.id, 3, roundSeq, tid)
  }));

  // Build assignment: try to give each team their least-used position
  const assigned = {};
  const usedPositions = new Set();

  // Sort teams by most constrained (fewest available positions due to streak)
  const sorted = [...histories].sort((a, b) => {
    const aBlocked = a.lastThree.length === 3 && a.lastThree.every(p => p === a.lastThree[0]) ? 1 : 0;
    const bBlocked = b.lastThree.length === 3 && b.lastThree.every(p => p === b.lastThree[0]) ? 1 : 0;
    return bBlocked - aBlocked;
  });

  for (const team of sorted) {
    const blocked = team.lastThree.length >= 3 && team.lastThree.every(p => p === team.lastThree[0]) ? team.lastThree[0] : null;
    const available = positions.filter(p => !usedPositions.has(p) && p !== blocked);
    if (!available.length) {
      const fallback = positions.find(p => !usedPositions.has(p));
      assigned[team.id] = fallback || positions[0];
    } else {
      // prefer least used
      available.sort((a, b) => (team.counts[a] || 0) - (team.counts[b] || 0));
      assigned[team.id] = available[0];
    }
    usedPositions.add(assigned[team.id]);
  }

  return {
    og_team_id: group.find(t => assigned[t.id] === 'og')?.id || group[0].id,
    oo_team_id: group.find(t => assigned[t.id] === 'oo')?.id || group[1].id,
    cg_team_id: group.find(t => assigned[t.id] === 'cg')?.id || group[2].id,
    co_team_id: group.find(t => assigned[t.id] === 'co')?.id || group[3].id,
  };
}

// ---- routes ----

router.post('/:tid/rounds/:rid/generate-draw', ...auth, (req, res) => {
  try {
    const round = db.prepare('SELECT * FROM rounds WHERE id = ? AND tournament_id = ?').get(req.params.rid, req.params.tid);
    if (!round) return res.status(404).json({ error: 'Round not found' });

    // clear existing draft draw
    db.prepare('DELETE FROM debates WHERE round_id = ?').run(req.params.rid);

    const teams = db.prepare('SELECT * FROM teams WHERE tournament_id = ?').all(req.params.tid);
    const venues = db.prepare('SELECT * FROM venues WHERE tournament_id = ? ORDER BY priority DESC').all(req.params.tid);
    let venueIdx = 0;

    const debates = [];

    if (round.seq === 1) {
      // Round 1: random draw
      shuffle(teams);
      for (let i = 0; i < Math.floor(teams.length / 4); i++) {
        const group = teams.slice(i * 4, i * 4 + 4);
        const shuffledGroup = shuffle([...group]);
        const venue = venues[venueIdx++ % Math.max(venues.length, 1)];
        const id = uuidv4();
        db.prepare('INSERT INTO debates (id, round_id, venue_id, og_team_id, oo_team_id, cg_team_id, co_team_id, bracket, importance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, req.params.rid, venue?.id || null, shuffledGroup[0].id, shuffledGroup[1].id, shuffledGroup[2].id, shuffledGroup[3].id, 0, 1);
        debates.push(db.prepare('SELECT * FROM debates WHERE id = ?').get(id));
      }
    } else {
      // Power pairing
      const teamPoints = teams.map(t => ({ ...t, points: getTeamPoints(t.id, round.seq, req.params.tid) }));
      teamPoints.sort((a, b) => b.points - a.points);

      // Group into brackets of 4, with pull-ups
      const groups = [];
      let i = 0;
      while (i < teamPoints.length) {
        const bracket = teamPoints[i].points;
        const bracketTeams = [];
        while (i < teamPoints.length && teamPoints[i].points === bracket) {
          bracketTeams.push(teamPoints[i]);
          i++;
        }
        groups.push({ bracket, teams: bracketTeams });
      }

      // Flatten with pull-ups: merge into groups of 4
      const flat = [];
      for (const g of groups) flat.push(...g.teams.map(t => ({ ...t, bracket: g.bracket })));

      // Fix groups of 4 with pull-ups
      const debateGroups = [];
      const pending = [...flat];
      while (pending.length >= 4) {
        const group = pending.splice(0, 4);
        debateGroups.push(group);
      }
      // leftover teams get pulled up into last group or dropped
      if (pending.length > 0 && debateGroups.length > 0) {
        debateGroups[debateGroups.length - 1].push(...pending);
      }

      for (const group of debateGroups) {
        // Avoid repeat matchups: try simple swap if conflict found
        let attempts = 0;
        while (attempts < 10) {
          let hasConflict = false;
          for (let a = 0; a < group.length; a++) {
            for (let b = a + 1; b < group.length; b++) {
              if (teamsMetBefore(group[a].id, group[b].id, round.seq, req.params.tid)) {
                hasConflict = true;
                break;
              }
            }
            if (hasConflict) break;
          }
          if (!hasConflict) break;
          shuffle(group);
          attempts++;
        }

        const pos = assignPositions(group.slice(0, 4), req.params.tid, round.seq);
        const venue = venues[venueIdx++ % Math.max(venues.length, 1)];
        const bracketVal = group[0].bracket || 0;
        const id = uuidv4();
        db.prepare('INSERT INTO debates (id, round_id, venue_id, og_team_id, oo_team_id, cg_team_id, co_team_id, bracket, importance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, req.params.rid, venue?.id || null, pos.og_team_id, pos.oo_team_id, pos.cg_team_id, pos.co_team_id, bracketVal, 1);
        debates.push(db.prepare('SELECT * FROM debates WHERE id = ?').get(id));
      }
    }

    res.json(debates);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

router.get('/:tid/rounds/:rid/draw', (req, res) => {
  try {
    const debates = db.prepare('SELECT * FROM debates WHERE round_id = ? ORDER BY bracket DESC').all(req.params.rid);
    for (const d of debates) {
      d.og_team = d.og_team_id ? db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.id=?').get(d.og_team_id) : null;
      d.oo_team = d.oo_team_id ? db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.id=?').get(d.oo_team_id) : null;
      d.cg_team = d.cg_team_id ? db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.id=?').get(d.cg_team_id) : null;
      d.co_team = d.co_team_id ? db.prepare('SELECT t.*, i.name as institution_name, i.code as institution_code FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.id=?').get(d.co_team_id) : null;
      d.venue = d.venue_id ? db.prepare('SELECT * FROM venues WHERE id=?').get(d.venue_id) : null;
      d.adjudicators = db.prepare('SELECT da.*, a.name, a.base_score, a.trainee, i.name as institution_name FROM debate_adjudicators da JOIN adjudicators a ON da.adj_id=a.id LEFT JOIN institutions i ON a.institution_id=i.id WHERE da.debate_id=?').all(d.id);
    }
    res.json(debates);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:tid/debates/:did', ...auth, (req, res) => {
  try {
    const { og_team_id, oo_team_id, cg_team_id, co_team_id, venue_id } = req.body;
    const cur = db.prepare('SELECT * FROM debates WHERE id = ?').get(req.params.did);
    if (!cur) return res.status(404).json({ error: 'Not found' });
    db.prepare('UPDATE debates SET og_team_id=?, oo_team_id=?, cg_team_id=?, co_team_id=?, venue_id=? WHERE id=?')
      .run(og_team_id ?? cur.og_team_id, oo_team_id ?? cur.oo_team_id, cg_team_id ?? cur.cg_team_id, co_team_id ?? cur.co_team_id, venue_id !== undefined ? venue_id : cur.venue_id, req.params.did);
    res.json(db.prepare('SELECT * FROM debates WHERE id = ?').get(req.params.did));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/rounds/:rid/confirm-draw', ...auth, (req, res) => {
  try {
    db.prepare("UPDATE rounds SET status='confirmed' WHERE id = ? AND tournament_id = ?").run(req.params.rid, req.params.tid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

