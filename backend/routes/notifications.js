import { Router } from 'express';
import { db } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireAuth);

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// READ: my notifications, newest first
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT n.id, n.type, n.post_id AS postId, n.dupe_id AS dupeId, n.count,
            n.is_read AS \`read\`, n.updated_at AS createdAt, u.username AS actor
     FROM notifications n LEFT JOIN users u ON u.id = n.actor_id
     WHERE n.user_id = ? ORDER BY n.updated_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json(rows.map(n => ({ ...n, read: !!n.read })));
}));

// READ: unread count (for the bell icon)
router.get('/unread-count', asyncHandler(async (req, res) => {
  const [[row]] = await db.query(
    'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND is_read = FALSE', [req.user.id]);
  res.json({ count: row.n });
}));

// UPDATE: mark all as read
router.post('/read-all', asyncHandler(async (req, res) => {
  await db.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
}));

// UPDATE: mark one as read
router.post('/:id/read', asyncHandler(async (req, res) => {
  const nid = toId(req.params.id);
  if (!nid) return res.status(400).json({ error: 'Invalid ID.' });
  const [result] = await db.query(
    'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?', [nid, req.user.id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'Notification not found.' });
  res.json({ ok: true });
}));

export default router;