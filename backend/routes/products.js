import { Router } from 'express';
import { db } from '../config/db.js';
import { optionalAuth, requireMember } from '../middleware/auth.js';
import { fetchDupes } from '../utils/dupes.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

const COLUMNS = `id, brand, name, shade, category, finish, price,
  DATE_FORMAT(price_updated, '%Y-%m-%d') AS priceUpdated, status,
  requested_by AS requestedBy, image_url AS imageUrl`;

// READ: list with filters
router.get('/', asyncHandler(async (req, res) => {
  const { q = '', brand, category, finish, maxPrice } = req.query;
  const where = ["status = 'approved'"];
  const params = [];

  if (q) {
    where.push("CONCAT_WS(' ', brand, name, shade) LIKE ?");
    params.push(`%${q}%`);
  }
  if (brand) { where.push('brand = ?'); params.push(brand); }
  if (category) { where.push('category = ?'); params.push(category); }
  if (finish) { where.push('finish = ?'); params.push(finish); }
  if (maxPrice !== undefined && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    where.push('price <= ?');
    params.push(Number(maxPrice));
  }

  const [rows] = await db.query(
    `SELECT ${COLUMNS} FROM products WHERE ${where.join(' AND ')} ORDER BY brand, name`,
    params
  );
  res.json(rows);
}));

// READ: values for the filter dropdowns
router.get('/filters', asyncHandler(async (req, res) => {
  const values = async (col) => {
    const [rows] = await db.query(
      `SELECT DISTINCT ${col} AS v FROM products
       WHERE status = 'approved' AND ${col} IS NOT NULL AND ${col} <> ''
       ORDER BY ${col}`
    );
    return rows.map(r => r.v);
  };
  res.json({
    brands: await values('brand'),
    categories: await values('category'),
    finishes: await values('finish'),
  });
}));

// CREATE: users ask for a missing product; an admin approves it
router.post('/request', requireMember, asyncHandler(async (req, res) => {
  const { brand, name, shade = '', category, finish = '', price } = req.body;
  if (!brand || !name || !category || price === undefined || price === '' || !(Number(price) >= 0)) {
    return res.status(400).json({ error: 'Brand, name, category, and price are required.' });
  }
  await db.query(
    `INSERT INTO products (brand, name, shade, category, finish, price, price_updated, status, requested_by)
     VALUES (?, ?, ?, ?, ?, ?, CURDATE(), 'pending', ?)`,
    [String(brand).trim(), String(name).trim(), shade, category, finish, Number(price), req.user.id]
  );
  res.status(201).json({ message: 'Thanks! An admin will review your product.' });
}));

// READ: product page = details + similar + dupes + looks that used it + rating
router.get('/:id', optionalAuth, asyncHandler(async (req, res) => {
  const pid = Number(req.params.id);
  if (!Number.isInteger(pid) || pid < 1) return res.status(400).json({ error: 'Invalid product ID.' });

  const [rows] = await db.query(
    `SELECT ${COLUMNS} FROM products WHERE id = ? AND status = 'approved'`,
    [pid]
  );
  const product = rows[0];
  if (!product) return res.status(404).json({ error: 'Product not found.' });

  const [similar] = await db.query(
    `SELECT ${COLUMNS} FROM products
     WHERE status = 'approved' AND id <> ? AND category = ? AND finish <=> ?
       AND price BETWEEN ? AND ?`,
    [product.id, product.category, product.finish, product.price * 0.5, product.price * 1.5]
  );

  const dupes = await fetchDupes(
    { where: 'AND (d.product_id = ? OR d.dupe_id = ?)', params: [product.id, product.id] },
    req.user?.id
  );

  const [looks] = await db.query(
    `SELECT p.id, p.title,
            (SELECT url FROM post_images WHERE post_id = p.id ORDER BY position LIMIT 1) AS image
     FROM posts p JOIN post_products pp ON pp.post_id = p.id
     WHERE pp.product_id = ? AND p.hidden = FALSE`,
    [product.id]
  );

  const [[rating]] = await db.query(
    'SELECT ROUND(AVG(rating), 1) AS average, COUNT(*) AS count FROM reviews WHERE product_id = ?',
    [product.id]
  );

  res.json({ product, similar, dupes, looks, rating });
}));

export default router;