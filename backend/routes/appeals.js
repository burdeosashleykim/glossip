import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { db } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const TABLES = { post: 'posts', comment: 'comments', dupe: 'dupes' };

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const bad = (res, msg, status = 400) => res.status(status).json({ error: msg });

function messageError(raw) {
  const m = String(raw || '').trim();
  if (m.length < 10) return 'Please explain in at least 10 characters.';
  if (m.length > 500) return 'Keep your appeal under 500 characters.';
  return '';
}

const banLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please try again later.' },
});

// READ: my account status, my hidden content, and my appeal history
router.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  const uid = req.user.id;
  const [posts] = await db.query('SELECT id, title FROM posts WHERE author_id = ? AND hidden = TRUE', [uid]);
  const [comments] = await db.query('SELECT id, body AS title FROM comments WHERE author_id = ? AND hidden = TRUE', [uid]);
  const [dupes] = await db.query(
    `SELECT d.id, CONCAT(a.name, ' / ', b.name) AS title
     FROM dupes d JOIN products a ON a.id = d.product_id JOIN products b ON b.id = d.dupe_id
     WHERE d.author_id = ? AND d.hidden = TRUE`, [uid]);
  const [appeals] = await db.query(
    `SELECT id, target_type AS targetType, target_id AS targetId, message, status, created_at AS createdAt
     FROM appeals WHERE user_id = ? ORDER BY created_at DESC`, [uid]);

  const open = new Set(appeals.filter(a => a.status === 'open').map(a => `${a.targetType}:${a.targetId}`));
  const tag = (rows, type) => rows.map(r => ({
    targetType: type, targetId: r.id, title: String(r.title).slice(0, 80), appealed: open.has(`${type}:${r.id}`),
  }));

  res.json({
    status: req.user.status,
    suspendedUntil: req.user.suspended_until || null,
    accountAppealed: open.has('account:null'),
    items: [...tag(posts, 'post'), ...tag(comments, 'comment'), ...tag(dupes, 'dupe')],
    appeals,
  });
}));

// CREATE: appeal a suspension or hidden content (must be logged in)
router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const { targetType } = req.body;
  const problem = messageError(req.body.message);
  if (problem) return bad(res, problem);
  const message = String(req.body.message).trim();

  let targetId = null;
  if (targetType === 'account') {
    if (req.user.status !== 'suspended') return bad(res, 'Only suspended accounts can be appealed here.');
  } else {
    const table = TABLES[targetType];
    targetId = toId(req.body.targetId);
    if (!table || !targetId) return bad(res, 'Nothing to appeal.');
    const [rows] = await db.query(`SELECT author_id, hidden FROM ${table} WHERE id = ?`, [targetId]);
    if (!rows[0]) return bad(res, 'Content not found.', 404);
    if (rows[0].author_id !== req.user.id) return bad(res, 'You can only appeal your own content.', 403);
    if (!rows[0].hidden) return bad(res, 'That content is not hidden.');
  }

  const [existing] = await db.query(
    "SELECT id FROM appeals WHERE user_id = ? AND target_type = ? AND target_id <=> ? AND status = 'open'",
    [req.user.id, targetType, targetId]);
  if (existing[0]) return bad(res, 'You already have an open appeal for this.', 409);

  await db.query('INSERT INTO appeals (user_id, target_type, target_id, message) VALUES (?, ?, ?, ?)',
    [req.user.id, targetType, targetId, message]);
  res.status(201).json({ message: 'Appeal sent. A moderator will review it.' });
}));

// CREATE: appeal a ban (banned users cannot log in, so they prove who they are here)
router.post('/ban', banLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const problem = messageError(req.body.message);
  if (problem) return bad(res, problem);

  const [rows] = await db.query('SELECT * FROM users WHERE username = ? OR email = ?', [username || '', username || '']);
  const u = rows[0];
  if (!u || !bcrypt.compareSync(password || '', u.password_hash))
    return bad(res, 'Wrong username or password.', 401);
  if (u.status !== 'banned') return bad(res, 'This account is not banned.');

  const [existing] = await db.query(
    "SELECT id FROM appeals WHERE user_id = ? AND target_type = 'account' AND status = 'open'", [u.id]);
  if (existing[0]) return bad(res, 'You already have an open appeal.', 409);

  await db.query("INSERT INTO appeals (user_id, target_type, target_id, message) VALUES (?, 'account', NULL, ?)",
    [u.id, String(req.body.message).trim()]);
  res.status(201).json({ message: 'Appeal sent. A moderator will review it.' });
}));

export default router;