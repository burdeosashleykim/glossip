import { Router } from 'express';
import { db } from '../config/db.js';
import { optionalAuth, requireActive } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { publicUser } from '../utils/users.js';
import { notify } from '../utils/notify.js';

const router = Router();

// READ: public profile + follower counts
router.get('/:username', optionalAuth, asyncHandler(async (req, res) => {
  const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [req.params.username]);
  const u = rows[0];
  if (!u) return res.status(404).json({ error: 'User not found.' });

  const [[counts]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM follows WHERE following_id = ?) AS followers,
            (SELECT COUNT(*) FROM follows WHERE follower_id = ?) AS following,
            (SELECT COUNT(*) FROM posts WHERE author_id = ? AND hidden = FALSE) AS posts`,
    [u.id, u.id, u.id]
  );
  let isFollowing = false;
  if (req.user) {
    const [f] = await db.query(
      'SELECT 1 FROM follows WHERE follower_id = ? AND following_id = ?', [req.user.id, u.id]);
    isFollowing = f.length > 0;
  }
  res.json({ user: publicUser(u, req.user), ...counts, isFollowing });
}));

// CREATE/DELETE: follow or unfollow (toggle)
router.post('/:username/follow', requireActive, asyncHandler(async (req, res) => {
  const [rows] = await db.query('SELECT id FROM users WHERE username = ?', [req.params.username]);
  if (!rows[0]) return res.status(404).json({ error: 'User not found.' });
  const target = rows[0].id;
  if (target === req.user.id) return res.status(400).json({ error: 'You cannot follow yourself.' });

  const [removed] = await db.query(
    'DELETE FROM follows WHERE follower_id = ? AND following_id = ?', [req.user.id, target]);
  if (removed.affectedRows === 0) {
    await db.query('INSERT INTO follows (follower_id, following_id) VALUES (?, ?)', [req.user.id, target]);
    await notify({ userId: target, actorId: req.user.id, type: 'follow' });
  }
  res.json({ following: removed.affectedRows === 0 });
}));

export default router;