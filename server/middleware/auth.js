const jwt = require('jsonwebtoken');
const db = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret_change_in_production';

function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(role) {
  return (req, res, next) => {
    const tid = req.params.tid || req.params.tournamentId || req.params.id;
    if (!tid) return res.status(400).json({ error: 'Tournament ID required' });
    const access = db.prepare(
      'SELECT role FROM tournament_access WHERE tournament_id = ? AND user_id = ? AND accepted = 1'
    ).get(tid, req.user.id);
    if (!access) return res.status(403).json({ error: 'No access to this tournament' });
    if (role === 'admin' && access.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }
    req.userRole = access.role;
    next();
  };
}

// Convenience: auth + staff role
function requireStaff(req, res, next) {
  requireAuth(req, res, () => requireRole('staff')(req, res, next));
}

// Convenience: auth + admin role
function requireAdmin(req, res, next) {
  requireAuth(req, res, () => requireRole('admin')(req, res, next));
}

module.exports = { requireAuth, requireRole, requireStaff, requireAdmin, JWT_SECRET };
