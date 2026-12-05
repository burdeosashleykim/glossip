import { Router } from 'express';
import { db } from '../config/db.js';
import { requireActive, requireMember } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

// Mounted at /api/posts/:id/comments (mergeParams gives access to :id)
const router = Router({ mergeParams: true });
const AREAS = ['eyes', 'lips', 'base', 'blush', 'brows', 'overall'];

const fail = (res, msg, status = 400) => res.status(status).json({ error: msg });
const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// Same field names as before: text, postId, parentId, authorId, createdAt
const COMMENT_SELECT = `
  SELECT c.id, c.post_id AS postId, c.parent_id AS parentId, c.author_id AS authorId,
         u.username AS author, c.type, c.area, c.body AS text, c.helpful,
         c.created_at AS createdAt, c.edited_at AS editedAt
  FROM comments c JOIN users u ON u.id = c.author_id`;

async function getComment(commentId) {
  const [rows] = await db.query(`${COMMENT_SELECT} WHERE c.id = ?`, [commentId]);
  return rows[0] ? { ...rows[0], helpful: !!rows[0].helpful } : null;
}

// CREATE: comment or reply, labeled compliment or tip
router.post('/', requireMember, asyncHandler(async (req, res) => {
  const postId = toId(req.params.id);
  if (!postId) return fail(res, 'Invalid post ID.');

  const [posts] = await db.query(
    'SELECT id, author_id, feedback_mode FROM posts WHERE id = ? AND hidden = FALSE', [postId]);
  const post = posts[0];
  if (!post) return fail(res, 'Post not found.', 404);

  const text = String(req.body.text || '').trim();
  const type = req.body.type === 'tip' ? 'tip' : 'compliment';
  if (!text) return fail(res, 'Write something first.');
  if (type === 'tip' && post.feedback_mode === 'compliments')
    return fail(res, 'This creator only wants compliments on this look.', 403);

  const area = type === 'tip' && AREAS.includes(req.body.area) ? req.body.area : null;

  let parentId = null;
  if (req.body.parentId !== undefined && req.body.parentId !== null) {
    parentId = toId(req.body.parentId);
    if (!parentId) return fail(res, 'Invalid parent comment.');
    const [parents] = await db.query(
      'SELECT id FROM comments WHERE id = ? AND post_id = ? AND hidden = FALSE', [parentId, postId]);
    if (!parents[0]) return fail(res, 'The comment you are replying to was not found.', 404);
  }

  const [result] = await db.query(
    'INSERT INTO comments (post_id, author_id, parent_id, type, area, body) VALUES (?, ?, ?, ?, ?, ?)',
    [postId, req.user.id, parentId, type, area, text.slice(0, 400)]
  );

  // notify the post owner (grouped; never notifies you about your own comment)
  await notify({
    userId: post.author_id,
    actorId: req.user.id,
    type: type === 'tip' ? 'tip' : 'comment',
    postId,
  });

  res.status(201).json(await getComment(result.insertId));
}));

// UPDATE: edit my own comment
router.patch('/:cid', requireActive, asyncHandler(async (req, res) => {
  const cid = toId(req.params.cid);
  const postId = toId(req.params.id);
  if (!cid || !postId) return fail(res, 'Invalid ID.');

  const [rows] = await db.query('SELECT author_id FROM comments WHERE id = ? AND post_id = ?', [cid, postId]);
  if (!rows[0]) return fail(res, 'Comment not found.', 404);
  if (rows[0].author_id !== req.user.id) return fail(res, 'You can only edit your own comments.', 403);

  const text = String(req.body.text || '').trim();
  if (!text) return fail(res, 'Write something first.');

  await db.query('UPDATE comments SET body = ?, edited_at = NOW() WHERE id = ?', [text.slice(0, 400), cid]);
  res.json(await getComment(cid));
}));

// DELETE: comment author, post owner, or admin/moderator
router.delete('/:cid', requireActive, asyncHandler(async (req, res) => {
  const cid = toId(req.params.cid);
  const postId = toId(req.params.id);
  if (!cid || !postId) return fail(res, 'Invalid ID.');

  const [rows] = await db.query(
    `SELECT c.author_id AS commentAuthor, p.author_id AS postOwner
     FROM comments c JOIN posts p ON p.id = c.post_id
     WHERE c.id = ? AND c.post_id = ?`,
    [cid, postId]
  );
  const c = rows[0];
  if (!c) return fail(res, 'Comment not found.', 404);
  if (c.commentAuthor !== req.user.id && c.postOwner !== req.user.id && req.user.role === 'member')
    return fail(res, 'Not allowed.', 403);

  await db.query('DELETE FROM comments WHERE id = ?', [cid]); // replies go too (CASCADE)
  res.json({ ok: true });
}));

// UPDATE: post owner marks a tip as helpful (toggle)
router.post('/:cid/helpful', requireActive, asyncHandler(async (req, res) => {
  const cid = toId(req.params.cid);
  const postId = toId(req.params.id);
  if (!cid || !postId) return fail(res, 'Invalid ID.');

  const [rows] = await db.query(
    `SELECT c.type, c.helpful, c.author_id AS tipAuthor, p.author_id AS postOwner
     FROM comments c JOIN posts p ON p.id = c.post_id
     WHERE c.id = ? AND c.post_id = ?`,
    [cid, postId]
  );
  const c = rows[0];
  if (!c) return fail(res, 'Comment not found.', 404);
  if (c.postOwner !== req.user.id) return fail(res, 'Only the post owner can mark a tip as helpful.', 403);
  if (c.type !== 'tip') return fail(res, 'Only tips can be marked helpful.');

  const next = !c.helpful;
  await db.query('UPDATE comments SET helpful = ? WHERE id = ?', [next, cid]);

  // tell the tip's author their tip was helpful
  if (next) {
    await notify({ userId: c.tipAuthor, actorId: req.user.id, type: 'helpful', postId });
  }
  res.json({ helpful: next });
}));

// CREATE/DELETE: heart a comment (toggle)
router.post('/:cid/like', requireMember, asyncHandler(async (req, res) => {
  const cid = toId(req.params.cid);
  const postId = toId(req.params.id);
  if (!cid || !postId) return fail(res, 'Invalid ID.');

  const [rows] = await db.query(
    'SELECT id FROM comments WHERE id = ? AND post_id = ? AND hidden = FALSE', [cid, postId]);
  if (!rows[0]) return fail(res, 'Comment not found.', 404);

  const [removed] = await db.query(
    'DELETE FROM comment_likes WHERE comment_id = ? AND user_id = ?', [cid, req.user.id]);
  const liked = removed.affectedRows === 0;
  if (liked) await db.query('INSERT INTO comment_likes (comment_id, user_id) VALUES (?, ?)', [cid, req.user.id]);

  const [[{ n }]] = await db.query('SELECT COUNT(*) AS n FROM comment_likes WHERE comment_id = ?', [cid]);
  res.json({ liked, likeCount: n });
}));

export default router;