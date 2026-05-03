const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { requireAuth, JWT_SECRET } = require('../middleware/auth');

const BCRYPT_ROUNDS = 12;

function makeToken(user) {
  return jwt.sign({ id: user.id, email: user.email, name: user.name }, JWT_SECRET, { expiresIn: '24h' });
}

// Rate limiter for login
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again in 15 minutes.' },
});

// POST /api/auth/register â€” first-run admin setup only
router.post('/register', async (req, res) => {
  try {
    const existing = db.prepare('SELECT id FROM users LIMIT 1').get();
    if (existing) return res.status(403).json({ error: 'Admin already exists. Use invite links to add staff.' });

    const { email, name, password } = req.body;
    if (!email || !name || !password) return res.status(400).json({ error: 'email, name, password required' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const id = uuidv4();
    db.prepare('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)').run(id, email.toLowerCase().trim(), name.trim(), password_hash);

    const user = db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(id);
    res.status(201).json({ token: makeToken(user), user: { id: user.id, email: user.email, name: user.name, role: 'admin' } });
  } catch (e) {
    if (e.message?.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: e.message });
  }
});

// POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    res.json({ token: makeToken(user), user: { id: user.id, email: user.email, name: user.name } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  try {
    const user = db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/auth/needs-setup â€” check if admin exists
router.get('/needs-setup', (req, res) => {
  try {
    const existing = db.prepare('SELECT id FROM users LIMIT 1').get();
    res.json({ needsSetup: !existing });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/invite/accept/:token â€” accept an invite link (public)
router.post('/accept/:token', async (req, res) => {
  try {
    const invite = db.prepare('SELECT * FROM tournament_access WHERE invite_token = ? AND accepted = 0').get(req.params.token);
    if (!invite) return res.status(404).json({ error: 'Invite not found or already used' });
    if (invite.token_expires_at && new Date(invite.token_expires_at) < new Date()) {
      return res.status(410).json({ error: 'Invite link has expired' });
    }

    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'name, email, password required' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });

    const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
    if (existingUser) return res.status(409).json({ error: 'Email already registered. Log in instead.' });

    const password_hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const userId = uuidv4();
    db.prepare('INSERT INTO users (id, email, name, password_hash) VALUES (?, ?, ?, ?)').run(userId, email.toLowerCase().trim(), name.trim(), password_hash);

    // Mark invite accepted and link user
    db.prepare('UPDATE tournament_access SET user_id = ?, accepted = 1, invite_token = NULL WHERE id = ?').run(userId, invite.id);

    const user = db.prepare('SELECT id, email, name FROM users WHERE id = ?').get(userId);
    res.status(201).json({ token: makeToken(user), user: { id: user.id, email: user.email, name: user.name, role: invite.role }, tournament_id: invite.tournament_id });
  } catch (e) {
    if (e.message?.includes('UNIQUE')) return res.status(409).json({ error: 'Email already registered' });
    res.status(500).json({ error: e.message });
  }
});

// GET /api/invite/info/:token â€” get invite info without accepting (public)
router.get('/info/:token', (req, res) => {
  try {
    const invite = db.prepare(`
      SELECT ta.*, t.name as tournament_name
      FROM tournament_access ta JOIN tournaments t ON ta.tournament_id = t.id
      WHERE ta.invite_token = ? AND ta.accepted = 0
    `).get(req.params.token);
    if (!invite) return res.status(404).json({ error: 'Invite not found or already used' });
    if (invite.token_expires_at && new Date(invite.token_expires_at) < new Date()) {
      return res.status(410).json({ error: 'Invite link has expired' });
    }
    res.json({ tournament_name: invite.tournament_name, role: invite.role });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

module.exports = router;

