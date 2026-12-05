import { Router } from 'express';
import { db } from '../config/db.js';
import { optionalAuth, requireMember } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

async function approvedProduct(id) {
  const [rows] = await db.query("SELECT id FROM products WHERE id = ? AND status = 'approved'", [id]);
  return !!rows[0];
}

// READ: reviews + average rating for a product
router.get('/products/:id/reviews', optionalAuth, asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) return res.status(400).json({ error: 'Invalid product ID.' });
  const [reviews] = await db.query(
    `SELECT r.id, r.rating, r.body AS text, r.created_at AS createdAt,
            u.username AS author, r.user_id AS authorId
     FROM reviews r JOIN users u ON u.id = r.user_id
     WHERE r.product_id = ? ORDER BY r.created_at DESC`, [pid]);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : null;
  res.json({ average: avg === null ? null : Math.round(avg * 10) / 10, count: reviews.length, reviews });
}));

// CREATE or UPDATE: my review (one per product; posting again edits it)
router.post('/products/:id/reviews', requireMember, asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid || !(await approvedProduct(pid))) return res.status(404).json({ error: 'Product not found.' });
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ error: 'Rating must be 1 to 5.' });
  const body = String(req.body.text || '').trim().slice(0, 500);
  await db.query(
    `INSERT INTO reviews (product_id, user_id, rating, body) VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), body = VALUES(body)`,
    [pid, req.user.id, rating, body]);
  res.status(201).json({ ok: true });
}));

// DELETE: my review
router.delete('/products/:id/reviews', requireMember, asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) return res.status(400).json({ error: 'Invalid product ID.' });
  const [r] = await db.query('DELETE FROM reviews WHERE product_id = ? AND user_id = ?', [pid, req.user.id]);
  if (r.affectedRows === 0) return res.status(404).json({ error: 'You have not reviewed this product.' });
  res.json({ ok: true });
}));

// ---------- MY KIT and WISHLIST ----------
const LISTS = { kit: 'kit', wishlist: 'wishlist' };

for (const [path, table] of Object.entries(LISTS)) {
  // READ
  router.get(`/${path}`, requireMember, asyncHandler(async (req, res) => {
    const [rows] = await db.query(
      `SELECT p.id, p.brand, p.name, p.shade, p.category, p.finish, p.price,
              p.image_url AS imageUrl
       FROM ${table} t JOIN products p ON p.id = t.product_id
       WHERE t.user_id = ? ORDER BY t.created_at DESC`, [req.user.id]);
    res.json(rows);
  }));

  // CREATE
  router.post(`/${path}`, requireMember, asyncHandler(async (req, res) => {
    const pid = toId(req.body.productId);
    if (!pid || !(await approvedProduct(pid))) return res.status(404).json({ error: 'Product not found.' });
    await db.query(`INSERT IGNORE INTO ${table} (user_id, product_id) VALUES (?, ?)`, [req.user.id, pid]);
    res.status(201).json({ ok: true });
  }));

  // DELETE
  router.delete(`/${path}/:productId`, requireMember, asyncHandler(async (req, res) => {
    const pid = toId(req.params.productId);
    if (!pid) return res.status(400).json({ error: 'Invalid product ID.' });
    await db.query(`DELETE FROM ${table} WHERE user_id = ? AND product_id = ?`, [req.user.id, pid]);
    res.json({ ok: true });
  }));
}

// READ: looks I can recreate = looks where I own every product used
router.get('/kit/recreate', requireMember, asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.id, p.title,
            (SELECT url FROM post_images WHERE post_id = p.id ORDER BY position LIMIT 1) AS image,
            COUNT(pp.product_id) AS needed,
            SUM(k.product_id IS NOT NULL) AS owned
     FROM posts p
     JOIN post_products pp ON pp.post_id = p.id
     LEFT JOIN kit k ON k.product_id = pp.product_id AND k.user_id = ?
     WHERE p.hidden = FALSE
     GROUP BY p.id, p.title
     HAVING needed > 0 AND needed = owned`,
    [req.user.id]);
  res.json(rows);
}));

export default router;