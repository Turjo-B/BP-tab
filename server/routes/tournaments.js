const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const { requireAuth, requireRole, requireAdmin } = require('../middleware/auth');

// ---- Tournament CRUD (auth required) ----

router.get('/', requireAuth, (req, res) => {
  try {
    // Return only tournaments the user has access to
    const rows = db.prepare(`
      SELECT t.* FROM tournaments t
      JOIN tournament_access ta ON ta.tournament_id = t.id
      WHERE ta.user_id = ? AND ta.accepted = 1
      ORDER BY t.created_at DESC
    `).all(req.user.id);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.post('/', requireAuth, (req, res) => {
  try {
    const { name, short_name, format = 'BP', rounds_count = 5, break_size = 8 } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const id = uuidv4();
    db.prepare('INSERT INTO tournaments (id, name, short_name, format, rounds_count, break_size) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, name, short_name || null, format, rounds_count, break_size);
    // auto-create Open break category
    db.prepare('INSERT INTO break_categories (id, tournament_id, name, slug, break_size, rule) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uuidv4(), id, 'Open', 'open', break_size, 'standard');
    // creator gets admin access
    db.prepare('INSERT INTO tournament_access (id, tournament_id, user_id, role, accepted) VALUES (?, ?, ?, ?, 1)')
      .run(uuidv4(), id, req.user.id, 'admin');
    res.status(201).json(db.prepare('SELECT * FROM tournaments WHERE id = ?').get(id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.get('/:id', requireAuth, (req, res) => {
  try {
    const t = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(req.params.id);
    if (!t) return res.status(404).json({ error: 'Not found' });
    // Check access
    const access = db.prepare('SELECT role FROM tournament_access WHERE tournament_id=? AND user_id=? AND accepted=1').get(req.params.id, req.user.id);
    if (!access) return res.status(403).json({ error: 'No access' });
    res.json({ ...t, userRole: access.role });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/:id', requireAuth, requireRole('staff'), (req, res) => {
  try {
    const { name, short_name, format, rounds_count, break_size } = req.body;
    db.prepare('UPDATE tournaments SET name=COALESCE(?,name), short_name=COALESCE(?,short_name), format=COALESCE(?,format), rounds_count=COALESCE(?,rounds_count), break_size=COALESCE(?,break_size) WHERE id=?')
      .run(name || null, short_name || null, format || null, rounds_count || null, break_size || null, req.params.id);
    res.json(db.prepare('SELECT * FROM tournaments WHERE id = ?').get(req.params.id));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

router.delete('/:id', requireAuth, requireRole('admin'), (req, res) => {
  try {
    db.prepare('DELETE FROM tournaments WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---- Staff management ----

// GET /api/tournaments/:tid/staff
router.get('/:tid/staff', requireAuth, requireRole('admin'), (req, res) => {
  try {
    const staff = db.prepare(`
      SELECT ta.id as access_id, ta.role, ta.accepted, ta.invited_at, ta.invite_token, ta.token_expires_at,
             u.id as user_id, u.email, u.name
      FROM tournament_access ta
      LEFT JOIN users u ON ta.user_id = u.id
      WHERE ta.tournament_id = ?
      ORDER BY ta.invited_at
    `).all(req.params.tid);
    res.json(staff);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE /api/tournaments/:tid/staff/:uid
router.delete('/:tid/staff/:uid', requireAuth, requireRole('admin'), (req, res) => {
  try {
    // Can't remove yourself
    if (req.params.uid === req.user.id) return res.status(400).json({ error: "Can't remove yourself" });
    db.prepare('DELETE FROM tournament_access WHERE tournament_id = ? AND user_id = ?').run(req.params.tid, req.params.uid);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/tournaments/:tid/invite â€” generate invite link
router.post('/:tid/invite', requireAuth, requireRole('admin'), (req, res) => {
  try {
    const { role = 'staff' } = req.body;
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO tournament_access (id, tournament_id, role, invite_token, token_expires_at, accepted) VALUES (?, ?, ?, ?, ?, 0)')
      .run(uuidv4(), req.params.tid, role, token, expiresAt);
    const clientUrl = process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`;
    const inviteUrl = `${clientUrl}/invite/${token}`;
    res.json({ invite_url: inviteUrl, token, expires_at: expiresAt });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// DELETE pending invite (before it's accepted)
router.delete('/:tid/invite/:token', requireAuth, requireRole('admin'), (req, res) => {
  try {
    db.prepare('DELETE FROM tournament_access WHERE tournament_id = ? AND invite_token = ?').run(req.params.tid, req.params.token);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---- QR Code ----

// GET /api/tournaments/:tid/qr â€” generate QR for public results URL
router.get('/:tid/qr', requireAuth, requireRole('staff'), async (req, res) => {
  try {
    const clientUrl = process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`;
    const publicUrl = `${clientUrl}/public/${req.params.tid}`;
    const qrDataUrl = await QRCode.toDataURL(publicUrl, { width: 300, margin: 2, color: { dark: '#f1f5f9', light: '#1e293b' } });
    res.json({ qr: qrDataUrl, url: publicUrl });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

