import jwt from 'jsonwebtoken';
import { db } from '../config/db.js';
import { SECRET } from '../config/config.js';

export async function optionalAuth(req, res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try {
      const { id } = jwt.verify(h.slice(7), SECRET);
      const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [id]);
      let user = rows[0] || null;
      if (user && user.status === 'suspended' && user.suspended_until && new Date(user.suspended_until) <= new Date()) {
        await db.query("UPDATE users SET status = 'active', suspended_until = NULL WHERE id = ?", [user.id]);
        user = { ...user, status: 'active', suspended_until: null };
      }
      req.user = user;
    } catch { /* ignore bad token */ }
  }
  next();
}

export function requireAuth(req, res, next) {
  optionalAuth(req, res, () => {
    if (!req.user) return res.status(401).json({ error: 'Please log in first.' });
    if (req.user.status === 'banned') return res.status(403).json({ error: 'This account has been banned. Contact an admin to appeal.' });
    next();
  });
}

// Suspended users can browse but not post, comment, or vote.
export function requireActive(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.status !== 'active') return res.status(403).json({ error: 'Your account is suspended. You can still browse.' });
    next();
  });
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (!['admin', 'moderator'].includes(req.user.role)) return res.status(403).json({ error: 'Admins only.' });
    next();
  });
}

// Members only: staff accounts manage the community, they don't post, comment, or vote.
export function requireMember(req, res, next) {
  requireActive(req, res, () => {
    if (['admin', 'moderator'].includes(req.user.role))
      return res.status(403).json({ error: 'Staff accounts are for managing the community. Use a member account to do this.' });
    next();
  });
}