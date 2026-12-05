import { Router } from 'express';
import { db } from '../config/db.js';
import { requireMember } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();
router.use(requireMember);

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

async function ownCollection(req, res) {
  const cid = toId(req.params.id);
  if (!cid) { res.status(400).json({ error: 'Invalid collection ID.' }); return null; }
  const [rows] = await db.query('SELECT id, name FROM collections WHERE id = ? AND user_id = ?', [cid, req.user.id]);
  if (!rows[0]) { res.status(404).json({ error: 'Collection not found.' }); return null; }
  return rows[0];
}

// READ: my collections with look counts and a cover (the first look saved into each).
router.get('/', asyncHandler(async (req, res) => {
  const pid = toId(req.query.postId);
  const [rows] = await db.query(
    `SELECT c.id, c.name, COUNT(p.id) AS postCount,
            (SELECT pi.url FROM post_images pi
              WHERE pi.post_id = (
                SELECT cp2.post_id FROM collection_posts cp2
                JOIN posts p2 ON p2.id = cp2.post_id AND p2.hidden = FALSE
                WHERE cp2.collection_id = c.id
                ORDER BY cp2.created_at ASC, cp2.post_id ASC LIMIT 1)
              ORDER BY pi.position LIMIT 1) AS cover,
            ${pid ? 'EXISTS(SELECT 1 FROM collection_posts x WHERE x.collection_id = c.id AND x.post_id = ?)' : 'FALSE'} AS hasPost
     FROM collections c
     LEFT JOIN collection_posts cp ON cp.collection_id = c.id
     LEFT JOIN posts p ON p.id = cp.post_id AND p.hidden = FALSE
     WHERE c.user_id = ? GROUP BY c.id, c.name ORDER BY c.created_at`,
    pid ? [pid, req.user.id] : [req.user.id]
  );
  res.json(rows.map(r => ({ ...r, postCount: Number(r.postCount), hasPost: !!r.hasPost })));
}));

// CREATE: new collection
router.post('/', asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 50);
  if (!name) return res.status(400).json({ error: 'Give your collection a name.' });
  const [dup] = await db.query('SELECT id FROM collections WHERE user_id = ? AND name = ?', [req.user.id, name]);
  if (dup[0]) return res.status(409).json({ error: 'You already have a collection with that name.' });
  const [result] = await db.query('INSERT INTO collections (user_id, name) VALUES (?, ?)', [req.user.id, name]);
  res.status(201).json({ id: result.insertId, name, postCount: 0, cover: null });
}));

// READ: one collection with the looks saved in it
router.get('/:id', asyncHandler(async (req, res) => {
  const c = await ownCollection(req, res);
  if (!c) return;
  const [posts] = await db.query(
    `SELECT p.id, p.title,
            (SELECT url FROM post_images WHERE post_id = p.id ORDER BY position LIMIT 1) AS image
     FROM collection_posts cp JOIN posts p ON p.id = cp.post_id
     WHERE cp.collection_id = ? AND p.hidden = FALSE
     ORDER BY cp.created_at DESC, p.id DESC`,
    [c.id]
  );
  res.json({ ...c, posts });
}));

// UPDATE: rename
router.patch('/:id', asyncHandler(async (req, res) => {
  const c = await ownCollection(req, res);
  if (!c) return;
  const name = String(req.body.name || '').trim().slice(0, 50);
  if (!name) return res.status(400).json({ error: 'Give your collection a name.' });
  try {
    await db.query('UPDATE collections SET name = ? WHERE id = ?', [name, c.id]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'You already have a collection with that name.' });
    throw e;
  }
  res.json({ id: c.id, name });
}));

// DELETE: remove a collection
router.delete('/:id', asyncHandler(async (req, res) => {
  const c = await ownCollection(req, res);
  if (!c) return;
  await db.query('DELETE FROM collections WHERE id = ?', [c.id]);
  res.json({ ok: true });
}));

// CREATE: save a look into a collection
router.post('/:id/posts', asyncHandler(async (req, res) => {
  const c = await ownCollection(req, res);
  if (!c) return;
  const pid = toId(req.body.postId);
  if (!pid) return res.status(400).json({ error: 'Invalid post ID.' });
  const [post] = await db.query('SELECT id FROM posts WHERE id = ? AND hidden = FALSE', [pid]);
  if (!post[0]) return res.status(404).json({ error: 'Post not found.' });
  await db.query('INSERT IGNORE INTO collection_posts (collection_id, post_id) VALUES (?, ?)', [c.id, pid]);
  res.status(201).json({ ok: true });
}));

// DELETE: remove a look from a collection
router.delete('/:id/posts/:postId', asyncHandler(async (req, res) => {
  const c = await ownCollection(req, res);
  if (!c) return;
  const pid = toId(req.params.postId);
  if (!pid) return res.status(400).json({ error: 'Invalid post ID.' });
  await db.query('DELETE FROM collection_posts WHERE collection_id = ? AND post_id = ?', [c.id, pid]);
  res.json({ ok: true });
}));

export default router;