import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { db } from '../config/db.js';
import { optionalAuth, requireActive, requireMember } from '../middleware/auth.js';
import { resolveTags, commitTags } from '../utils/tags.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { UPLOADS_DIR, MAX_IMAGES_PER_POST } from '../config/config.js';
import { notify } from '../utils/notify.js';

const router = Router();
const FEEDBACK_MODES = ['compliments', 'tips', 'critique'];
const AREAS = ['eyes', 'lips', 'base', 'blush', 'brows', 'overall'];

const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });
const parseId = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw fail('Invalid ID.');
  return n;
};
const parseJson = (text) => {
  try { return JSON.parse(text || '[]'); }
  catch { throw fail('Invalid data format.'); }
};

// ---------- IMAGE UPLOAD  ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, f, cb) => cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(f.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_IMAGES_PER_POST },
  fileFilter: (req, f, cb) => /^image\/(jpeg|png|webp)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('Only JPG, PNG, or WEBP images are allowed.')),
});

const uploadImages = (req, res, next) =>
  upload.array('images', MAX_IMAGES_PER_POST)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });

const POST_SELECT = `
  SELECT p.id, p.title, p.description, p.feedback_mode AS feedbackMode,
         p.created_at AS createdAt, p.author_id AS authorId, u.username AS authorName,
         u.avatar_url AS authorAvatar
  FROM posts p JOIN users u ON u.id = p.author_id`;

async function hydrate(posts, me) {
  if (!posts.length) return [];
  const ids = posts.map(p => p.id);

  const [images] = await db.query('SELECT post_id, url FROM post_images WHERE post_id IN (?) ORDER BY position', [ids]);
  const [tags] = await db.query(
    'SELECT pt.post_id, t.name FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.post_id IN (?)', [ids]);
  const [prods] = await db.query(
    `SELECT pp.post_id, pp.area, p.id, p.brand, p.name, p.shade, p.category, p.finish, p.price, p.image_url AS imageUrl,
          DATE_FORMAT(p.price_updated, '%Y-%m-%d') AS priceUpdated
          FROM post_products pp JOIN products p ON p.id = pp.product_id WHERE pp.post_id IN (?)`, [ids]);
  const [likes] = await db.query('SELECT post_id, COUNT(*) AS n FROM likes WHERE post_id IN (?) GROUP BY post_id', [ids]);
  const [comments] = await db.query(
    'SELECT post_id, COUNT(*) AS n FROM comments WHERE post_id IN (?) AND hidden = FALSE GROUP BY post_id', [ids]);
  const [mine] = me
    ? await db.query('SELECT post_id FROM likes WHERE user_id = ? AND post_id IN (?)', [me.id, ids])
    : [[]];

  const count = (rows, id) => Number(rows.find(r => r.post_id === id)?.n || 0);
  const likedSet = new Set(mine.map(r => r.post_id));

  return posts.map(p => {
    const products = prods.filter(x => x.post_id === p.id).map(x => ({
      productId: x.id,
      area: x.area,
      product: { id: x.id, brand: x.brand, name: x.name, shade: x.shade, category: x.category,
                finish: x.finish, price: x.price, imageUrl: x.imageUrl, priceUpdated: x.priceUpdated },
    }));
    return {
      id: p.id, title: p.title, description: p.description,
      images: images.filter(i => i.post_id === p.id).map(i => i.url),
      tags: tags.filter(t => t.post_id === p.id).map(t => t.name),
      feedbackMode: p.feedbackMode, createdAt: p.createdAt,
      author: { id: p.authorId, username: p.authorName, avatarUrl: p.authorAvatar },
      likeCount: count(likes, p.id),
      liked: likedSet.has(p.id),
      commentCount: count(comments, p.id),
      products,
      totalCost: products.reduce((s, x) => s + Number(x.product.price), 0),
      pricesUpdated: products.map(x => x.product.priceUpdated).sort().pop() || null,
    };
  });
}

// includeHidden is only turned on for staff, so they can open a reported post to judge it
async function fetchPosts({ where = '', params = [], order = 'ORDER BY p.created_at DESC', limit = 100, includeHidden = false }, me) {
  const [rows] = await db.query(
    `${POST_SELECT} WHERE ${includeHidden ? 'TRUE' : 'p.hidden = FALSE'} ${where} ${order} LIMIT ?`,
    [...params, limit]
  );
  return hydrate(rows, me);
}

// ---------- READ: list ----------
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const { tag, q, author } = req.query;
  const where = [];
  const params = [];
  if (tag) {
    where.push(`AND EXISTS (SELECT 1 FROM post_tags pt JOIN tags t ON t.id = pt.tag_id
                            WHERE pt.post_id = p.id AND t.name = ?)`);
    params.push(String(tag));
  }
  if (author) { where.push('AND u.username = ?'); params.push(String(author)); }
  if (q) { where.push("AND CONCAT(p.title, ' ', p.description) LIKE ?"); params.push(`%${q}%`); }

  res.json(await fetchPosts({ where: where.join(' '), params }, req.user));
}));

// ---------- READ: trending = most liked in the past 7 days ----------
router.get('/trending', optionalAuth, asyncHandler(async (req, res) => {
  const order = `ORDER BY (SELECT COUNT(*) FROM likes l
                           WHERE l.post_id = p.id AND l.created_at >= NOW() - INTERVAL 7 DAY) DESC,
                          p.created_at DESC`;
  res.json(await fetchPosts({ order, limit: 20 }, req.user));
}));

// ---------- READ: feed = looks from people I follow ----------
router.get('/feed', requireActive, asyncHandler(async (req, res) => {
  res.json(await fetchPosts({
    where: 'AND p.author_id IN (SELECT following_id FROM follows WHERE follower_id = ?)',
    params: [req.user.id],
  }, req.user));
}));

// ---------- READ: one post with comments ----------
router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const pid = parseId(req.params.id);
  const isStaff = ['admin', 'moderator'].includes(req.user?.role);
  const [post] = await fetchPosts({ where: 'AND p.id = ?', params: [pid], limit: 1, includeHidden: isStaff }, req.user);
  if (!post) return res.status(404).json({ error: 'Post not found.' });

  const [comments] = await db.query(
    `SELECT c.id, c.post_id AS postId, c.parent_id AS parentId, c.author_id AS authorId,
            u.username AS author, u.avatar_url AS authorAvatar, c.type, c.area, c.body AS text, c.helpful,
            c.created_at AS createdAt, c.edited_at AS editedAt,
            (SELECT COUNT(*) FROM comment_likes cl WHERE cl.comment_id = c.id) AS likeCount,
            EXISTS(SELECT 1 FROM comment_likes cl WHERE cl.comment_id = c.id AND cl.user_id = ?) AS liked
     FROM comments c JOIN users u ON u.id = c.author_id
     WHERE c.post_id = ? AND (c.hidden = FALSE OR ?) ORDER BY c.created_at`,
    [req.user?.id ?? 0, pid, isStaff ? 1 : 0]
  );
  res.json({
    ...post,
    comments: comments.map(c => ({
      ...c,
      helpful: !!c.helpful,
      liked: !!c.liked,
      likeCount: Number(c.likeCount),
    })),
  });
}));

// ---------- CREATE ----------
router.post('/', requireMember, uploadImages, asyncHandler(async (req, res) => {
  const files = req.files || [];
  const cleanup = () => files.forEach(f => fs.unlink(f.path, () => {}));
  const conn = await db.getConnection();
  try {
    const title = String(req.body.title || '').trim();
    if (!title) throw fail('Give your look a title.');
    if (files.length === 0) throw fail('Add at least one photo.');
    const feedbackMode = FEEDBACK_MODES.includes(req.body.feedbackMode) ? req.body.feedbackMode : 'compliments';
    const tags = resolveTags(parseJson(req.body.tags));

    const areaOf = new Map();
    for (const x of parseJson(req.body.products)) {
      areaOf.set(Number(x.productId), AREAS.includes(x.area) ? x.area : 'overall');
    }
    const wanted = [...areaOf.keys()].filter(Number.isInteger);
    let productIds = [];
    if (wanted.length) {
      const [ok] = await db.query("SELECT id FROM products WHERE id IN (?) AND status = 'approved'", [wanted]);
      productIds = ok.map(r => r.id);
    }

    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO posts (author_id, title, description, feedback_mode) VALUES (?, ?, ?, ?)',
      [req.user.id, title.slice(0, 80), String(req.body.description || '').slice(0, 500), feedbackMode]
    );
    const postId = result.insertId;

    await conn.query('INSERT INTO post_images (post_id, url, position) VALUES ?',
      [files.map((f, i) => [postId, '/uploads/' + f.filename, i])]);

    const tagIds = await commitTags(tags, conn);
    await conn.query('INSERT INTO post_tags (post_id, tag_id) VALUES ?', [tagIds.map(t => [postId, t])]);

    if (productIds.length) {
      await conn.query('INSERT INTO post_products (post_id, product_id, area) VALUES ?',
        [productIds.map(pid => [postId, pid, areaOf.get(pid)])]);
    }
    await conn.commit();

    const [post] = await fetchPosts({ where: 'AND p.id = ?', params: [postId], limit: 1 }, req.user);
    res.status(201).json(post);
  } catch (e) {
    await conn.rollback();
    cleanup();
    throw e;
  } finally {
    conn.release();
  }
}));

// ---------- UPDATE: edit my post ----------
router.patch('/:id', requireActive, asyncHandler(async (req, res) => {
  const pid = parseId(req.params.id);
  const [rows] = await db.query('SELECT * FROM posts WHERE id = ?', [pid]);
  const post = rows[0];
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  if (post.author_id !== req.user.id) return res.status(403).json({ error: 'You can only edit your own posts.' });

  const { title, description, feedbackMode, tags, products } = req.body;
  const newTitle = typeof title === 'string' ? title.trim().slice(0, 80) : post.title;
  if (!newTitle) return res.status(400).json({ error: 'Give your look a title.' });
  const newDesc = typeof description === 'string' ? description.slice(0, 500) : post.description;
  const newMode = FEEDBACK_MODES.includes(feedbackMode) ? feedbackMode : post.feedback_mode;
  const cleanTags = Array.isArray(tags) ? resolveTags(tags) : null;

  // products: a list of product ids (or { productId }). Only approved products, no duplicates.
  let productIds = null;
  if (Array.isArray(products)) {
    const wanted = [...new Set(
      products
        .map(x => Number(x && typeof x === 'object' ? x.productId : x))
        .filter(n => Number.isInteger(n) && n > 0)
    )];
    if (wanted.length > 20) throw fail('You can list up to 20 products.');
    if (wanted.length) {
      const [ok] = await db.query("SELECT id FROM products WHERE id IN (?) AND status = 'approved'", [wanted]);
      productIds = ok.map(r => r.id);
    } else {
      productIds = [];
    }
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'UPDATE posts SET title = ?, description = ?, feedback_mode = ? WHERE id = ?',
      [newTitle, newDesc, newMode, pid]
    );
    if (cleanTags) {
      await conn.query('DELETE FROM post_tags WHERE post_id = ?', [pid]);
      const tagIds = await commitTags(cleanTags, conn);
      await conn.query('INSERT INTO post_tags (post_id, tag_id) VALUES ?', [tagIds.map(t => [pid, t])]);
    }
    if (productIds) {
      await conn.query('DELETE FROM post_products WHERE post_id = ?', [pid]);
      if (productIds.length) {
        await conn.query('INSERT INTO post_products (post_id, product_id) VALUES ?', [productIds.map(p => [pid, p])]);
      }
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  const [updated] = await fetchPosts({ where: 'AND p.id = ?', params: [pid], limit: 1 }, req.user);
  res.json(updated);
}));

// ---------- DELETE ----------
router.delete('/:id', requireActive, asyncHandler(async (req, res) => {
  const pid = parseId(req.params.id);
  const [rows] = await db.query('SELECT author_id FROM posts WHERE id = ?', [pid]);
  if (!rows[0]) return res.status(404).json({ error: 'Post not found.' });
  if (rows[0].author_id !== req.user.id && req.user.role === 'member')
    return res.status(403).json({ error: 'You can only delete your own posts.' });

  const [images] = await db.query('SELECT url FROM post_images WHERE post_id = ?', [pid]);
  await db.query('DELETE FROM posts WHERE id = ?', [pid]); // cascade removes images, tags, products, likes, comments
  images.forEach(i => fs.unlink(path.join(UPLOADS_DIR, path.basename(i.url)), () => {}));
  res.json({ ok: true });
}));

// ---------- LIKE AND UNLIKE ----------
router.post('/:id/like', requireMember, asyncHandler(async (req, res) => {
  const pid = parseId(req.params.id);
  const [rows] = await db.query('SELECT id, author_id FROM posts WHERE id = ? AND hidden = FALSE', [pid]);
  if (!rows[0]) return res.status(404).json({ error: 'Post not found.' });

  const [removed] = await db.query('DELETE FROM likes WHERE post_id = ? AND user_id = ?', [pid, req.user.id]);
  if (removed.affectedRows === 0) {
  await db.query('INSERT INTO likes (post_id, user_id) VALUES (?, ?)', [pid, req.user.id]);
  await notify({ userId: rows[0].author_id, actorId: req.user.id, type: 'like', postId: pid });
}
  const [post] = await fetchPosts({ where: 'AND p.id = ?', params: [pid], limit: 1 }, req.user);
  res.json(post);
}));

export default router;