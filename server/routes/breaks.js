const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const { requireAuth, requireRole } = require('../middleware/auth');
const auth = [requireAuth, requireRole('staff')];

router.get('/:tid/breaks', (req, res) => {
  try {
    const categories = db.prepare('SELECT * FROM break_categories WHERE tournament_id=?').all(req.params.tid);
    for (const cat of categories) {
      cat.teams = db.prepare(`
        SELECT bt.*, t.name as team_name, t.institution_id, i.name as institution_name
        FROM break_teams bt JOIN teams t ON bt.team_id=t.id LEFT JOIN institutions i ON t.institution_id=i.id
        WHERE bt.category_id=? ORDER BY bt.rank
      `).all(cat.id);
    }
    res.json(categories);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:tid/breaks/categories', (req, res) => {
  try {
    res.json(db.prepare('SELECT * FROM break_categories WHERE tournament_id=?').all(req.params.tid));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/breaks/categories', ...auth, (req, res) => {
  try {
    const { name, slug, break_size = 8, rule = 'standard' } = req.body;
    const id = uuidv4();
    db.prepare('INSERT INTO break_categories (id, tournament_id, name, slug, break_size, rule) VALUES (?, ?, ?, ?, ?, ?)').run(id, req.params.tid, name, slug, break_size, rule);
    res.status(201).json(db.prepare('SELECT * FROM break_categories WHERE id=?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/breaks/generate', ...auth, (req, res) => {
  try {
    const { category_id } = req.body;
    const category = category_id
      ? db.prepare('SELECT * FROM break_categories WHERE id=? AND tournament_id=?').get(category_id, req.params.tid)
      : db.prepare("SELECT * FROM break_categories WHERE tournament_id=? AND slug='open'").get(req.params.tid);

    if (!category) return res.status(404).json({ error: 'Break category not found' });

    // Get team standings
    const teams = db.prepare('SELECT t.*, i.name as institution_name FROM teams t LEFT JOIN institutions i ON t.institution_id=i.id WHERE t.tournament_id=?').all(req.params.tid);
    const confirmedBallots = db.prepare(`
      SELECT b.*, d.og_team_id, d.oo_team_id, d.cg_team_id, d.co_team_id
      FROM ballots b JOIN debates d ON b.debate_id=d.id JOIN rounds r ON d.round_id=r.id
      WHERE r.tournament_id=? AND b.confirmed=1
    `).all(req.params.tid);

    const teamStats = teams.map(team => {
      let total_points = 0, wins = 0, total_speaks = 0, rounds = 0;
      for (const b of confirmedBallots) {
        let rank = null;
        if (b.og_team_id === team.id) rank = b.og_rank;
        else if (b.oo_team_id === team.id) rank = b.oo_rank;
        else if (b.cg_team_id === team.id) rank = b.cg_rank;
        else if (b.co_team_id === team.id) rank = b.co_rank;
        else continue;
        if (rank === 1) total_points += 3;
        else if (rank === 2) total_points += 2;
        else if (rank === 3) total_points += 1;
        if (rank <= 2) wins++;
        const teamSpkIds = db.prepare('SELECT id FROM speakers WHERE team_id=?').all(team.id).map(s => s.id);
        if (teamSpkIds.length) {
          const ph = teamSpkIds.map(() => '?').join(',');
          const sc = db.prepare(`SELECT COALESCE(SUM(score),0) as s FROM speaker_scores WHERE ballot_id=? AND speaker_id IN (${ph})`).get(b.id, ...teamSpkIds);
          total_speaks += sc?.s || 0;
        }
        rounds++;
      }
      return { ...team, total_points, wins, total_speaks, avg_speaks: rounds > 0 ? total_speaks / rounds : 0 };
    });

    teamStats.sort((a, b) => {
      if (b.total_points !== a.total_points) return b.total_points - a.total_points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.total_speaks !== a.total_speaks) return b.total_speaks - a.total_speaks;
      return b.avg_speaks - a.avg_speaks;
    });

    // Clear existing break for this category
    db.prepare('DELETE FROM break_teams WHERE category_id=?').run(category.id);

    const breakTeams = [];
    const instCount = {};
    let rank = 1;

    for (const team of teamStats) {
      if (breakTeams.filter(bt => bt.remark === 'none').length >= category.break_size) break;

      let remark = 'none';
      if (category.rule === 'aida') {
        const instId = team.institution_id;
        if (instId && (instCount[instId] || 0) >= 2) {
          remark = 'capped';
        }
      }

      const id = uuidv4();
      db.prepare('INSERT INTO break_teams (id, category_id, team_id, rank, remark) VALUES (?, ?, ?, ?, ?)').run(id, category.id, team.id, rank, remark);
      if (remark === 'none' && team.institution_id) {
        instCount[team.institution_id] = (instCount[team.institution_id] || 0) + 1;
      }
      breakTeams.push({ id, category_id: category.id, team_id: team.id, rank, remark, team_name: team.name, institution_name: team.institution_name });
      rank++;
    }

    res.json(breakTeams);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

router.put('/:tid/break-teams/:id', ...auth, (req, res) => {
  try {
    const { remark } = req.body;
    db.prepare('UPDATE break_teams SET remark=? WHERE id=?').run(remark, req.params.id);
    res.json(db.prepare('SELECT * FROM break_teams WHERE id=?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/:tid/rounds/:rid/generate-elimination-draw', ...auth, (req, res) => {
  try {
    const { category_id } = req.body;
    const category = category_id
      ? db.prepare('SELECT * FROM break_categories WHERE id=? AND tournament_id=?').get(category_id, req.params.tid)
      : db.prepare("SELECT * FROM break_categories WHERE tournament_id=? AND slug='open'").get(req.params.tid);
    if (!category) return res.status(404).json({ error: 'Category not found' });

    const breakTeams = db.prepare("SELECT bt.*, t.name as team_name FROM break_teams bt JOIN teams t ON bt.team_id=t.id WHERE bt.category_id=? AND bt.remark='none' ORDER BY bt.rank").all(category.id);
    if (breakTeams.length < 4) return res.status(400).json({ error: 'Need at least 4 breaking teams' });

    // Clear existing draw for this round
    db.prepare('DELETE FROM debates WHERE round_id=?').run(req.params.rid);

    const venues = db.prepare('SELECT * FROM venues WHERE tournament_id=? ORDER BY priority DESC').all(req.params.tid);
    let venueIdx = 0;
    const debates = [];

    const n = breakTeams.length;

    if (n >= 8) {
      // Octo: 4 debates, BP seeding
      // Debate 1: seed1(OG), seed8(OO), seed5(CG), seed4(CO)
      // Debate 2: seed2(OG), seed7(OO), seed6(CG), seed3(CO)
      // Debate 3: seed3 already used... standard BP octo:
      // Actually for BP octo (8 teams, 4 debates of 4):
      // D1: 1(OG), 8(OO), 4(CG), 5(CO)  â†’ top vs bottom
      // D2: 2(OG), 7(OO), 3(CG), 6(CO)
      const pairings = [
        [0, 7, 3, 4], // seeds 1,8,4,5
        [1, 6, 2, 5], // seeds 2,7,3,6
      ];
      for (const [og,oo,cg,co] of pairings) {
        if (!breakTeams[og] || !breakTeams[oo] || !breakTeams[cg] || !breakTeams[co]) continue;
        const venue = venues[venueIdx++ % Math.max(venues.length, 1)];
        const id = uuidv4();
        db.prepare('INSERT INTO debates (id, round_id, venue_id, og_team_id, oo_team_id, cg_team_id, co_team_id, bracket, importance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, req.params.rid, venue?.id || null, breakTeams[og].team_id, breakTeams[oo].team_id, breakTeams[cg].team_id, breakTeams[co].team_id, 1, 2);
        debates.push(db.prepare('SELECT * FROM debates WHERE id=?').get(id));
      }
    } else {
      // Quarters (4 teams, 1 debate) or Semis (4 teams BP = 1 debate)
      for (let i = 0; i < Math.floor(breakTeams.length / 4); i++) {
        const group = breakTeams.slice(i * 4, i * 4 + 4);
        const venue = venues[venueIdx++ % Math.max(venues.length, 1)];
        const id = uuidv4();
        db.prepare('INSERT INTO debates (id, round_id, venue_id, og_team_id, oo_team_id, cg_team_id, co_team_id, bracket, importance) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(id, req.params.rid, venue?.id || null, group[0].team_id, group[3]?.team_id, group[1].team_id, group[2]?.team_id, 2, 3);
        debates.push(db.prepare('SELECT * FROM debates WHERE id=?').get(id));
      }
    }

    db.prepare("UPDATE rounds SET status='confirmed' WHERE id=?").run(req.params.rid);
    res.json(debates);
  } catch (e) { console.error(e); res.status(500).json({ error: e.message }); }
});

module.exports = router;

