import { Router } from 'express';
import { db } from '../config/db.js';
import { requireAdmin } from '../middleware/auth.js';
import { COLLECTIONS, CAN_HIDE } from '../utils/reportTargets.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { UPLOADS_DIR } from '../config/config.js';
import { notify } from '../utils/notify.js';

const router = Router();
router.use(requireAdmin);

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
const bad = (res, msg, status = 400) => res.status(status).json({ error: msg });

// ---------- STATS ----------
router.get('/stats', asyncHandler(async (req, res) => {
  const [[s]] = await db.query(`
    SELECT (SELECT COUNT(*) FROM users) AS users,
           (SELECT COUNT(*) FROM posts) AS posts,
           (SELECT COUNT(*) FROM comments) AS comments,
           (SELECT COUNT(*) FROM dupes) AS dupes,
           (SELECT COUNT(*) FROM reports WHERE status = 'open') AS openReports,
           (SELECT COUNT(*) FROM products WHERE status = 'pending') AS pendingProducts,
           (SELECT COUNT(*) FROM appeals WHERE status = 'open') AS openAppeals`);
  const [top] = await db.query('SELECT name, uses FROM tags ORDER BY uses DESC LIMIT 5');
  res.json({ ...s, topTags: top.map(t => `${t.name} (${t.uses})`) });
}));

// ---------- REPORT QUEUE ----------
// Where staff can open the reported item to judge it (null if it was deleted)
const reportLink = (r) => {
  if (r.missing) return null;
  if (r.targetType === 'post') return `/post/${r.targetId}`;
  if (r.targetType === 'comment') return r.commentPostId ? `/post/${r.commentPostId}?comment=${r.targetId}` : null;
  if (r.targetType === 'dupe') return r.dupeProductId ? `/products/${r.dupeProductId}` : null;
  if (r.targetType === 'product') return `/products/${r.targetId}`;
  return null;
};

router.get('/reports', asyncHandler(async (req, res) => {
  const [rows] = await db.query(`
    SELECT r.id, r.target_type AS targetType, r.target_id AS targetId, r.reporter_id AS reporterId,
           r.reason, r.status, r.created_at AS createdAt,
           c.post_id AS commentPostId, d.product_id AS dupeProductId,
           COALESCE(p.title, c.body, d.notes, pr.name) AS preview,
           COALESCE(p.hidden, c.hidden, d.hidden, FALSE) AS hidden,
           (p.id IS NULL AND c.id IS NULL AND d.id IS NULL AND pr.id IS NULL) AS missing
    FROM reports r
    LEFT JOIN posts p     ON r.target_type = 'post'    AND p.id  = r.target_id
    LEFT JOIN comments c  ON r.target_type = 'comment' AND c.id  = r.target_id
    LEFT JOIN dupes d     ON r.target_type = 'dupe'    AND d.id  = r.target_id
    LEFT JOIN products pr ON r.target_type = 'product' AND pr.id = r.target_id
    WHERE r.status = 'open' ORDER BY r.created_at`);
  res.json(rows.map(r => ({
    ...r, preview: r.missing ? '(deleted)' : r.preview || '', hidden: !!r.hidden,
    link: reportLink(r), missing: undefined, commentPostId: undefined, dupeProductId: undefined,
  })));
}));

router.post('/reports/:id', asyncHandler(async (req, res) => {
  const rid = toId(req.params.id);
  const { action } = req.body;
  if (!rid) return bad(res, 'Invalid report ID.');
  if (!['hide', 'restore', 'dismiss'].includes(action)) return bad(res, 'Invalid action.');

  const [rows] = await db.query('SELECT target_type, target_id FROM reports WHERE id = ?', [rid]);
  const r = rows[0];
  if (!r) return bad(res, 'Report not found.', 404);

if (CAN_HIDE.includes(r.target_type)) {
  let postToNotify = null;
  if (action === 'hide' && r.target_type === 'post') {
    const [[p]] = await db.query('SELECT author_id, hidden FROM posts WHERE id = ?', [r.target_id]);
    if (p && !p.hidden) postToNotify = p;
  }
  await db.query(`UPDATE ${COLLECTIONS[r.target_type]} SET hidden = ? WHERE id = ?`,
    [action === 'hide', r.target_id]);
  if (postToNotify) await notify({ userId: postToNotify.author_id, type: 'takedown', postId: r.target_id });
}

  await db.query(
    "UPDATE reports SET status = ? WHERE target_type = ? AND target_id = ? AND status = 'open'",
    [action === 'hide' ? 'actioned' : 'dismissed', r.target_type, r.target_id]);
  res.json({ ok: true });
}));

// ---------- PRODUCT APPROVAL ----------
router.get('/products/pending', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id, brand, name, shade, category, finish, price,
            price_updated AS priceUpdated, status, requested_by AS requestedBy
     FROM products WHERE status = 'pending' ORDER BY id`);
  res.json(rows);
}));

router.post('/products/:id', asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) return bad(res, 'Invalid product ID.');
  const [rows] = await db.query("SELECT id FROM products WHERE id = ? AND status = 'pending'", [pid]);
  if (!rows[0]) return bad(res, 'Product not found.', 404);

  if (req.body.action === 'approve') {
    await db.query("UPDATE products SET status = 'approved', price_updated = CURDATE() WHERE id = ?", [pid]);
  } else {
    await db.query('DELETE FROM products WHERE id = ?', [pid]); // reject
  }
  res.json({ ok: true });
}));

// ---------- USERS ----------
router.get('/users', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    'SELECT id, username, email, role, status, suspended_until AS suspendedUntil, avatar_url AS avatarUrl FROM users ORDER BY id');
  res.json(rows);
}));

async function findManageableUser(res, rawId) {
  const uid = toId(rawId);
  if (!uid) { bad(res, 'Invalid user ID.'); return null; }
  const [rows] = await db.query('SELECT id, role FROM users WHERE id = ?', [uid]);
  if (!rows[0] || rows[0].role === 'admin') { bad(res, 'Cannot change this user.'); return null; }
  return rows[0];
}

router.post('/users/:id/status', asyncHandler(async (req, res) => {
  const u = await findManageableUser(res, req.params.id);
  if (!u) return;
  const { status, reason = '' } = req.body;
  if (!['active', 'suspended', 'banned'].includes(status)) return bad(res, 'Invalid status.');

  if (status === 'suspended') {
    const days = Number(req.body.days ?? 7);
    if (!Number.isInteger(days) || days < 1 || days > 365) return bad(res, 'Days must be 1 to 365.');
    await db.query("UPDATE users SET status = 'suspended', suspended_until = NOW() + INTERVAL ? DAY WHERE id = ?", [days, u.id]);
  } else {
    await db.query('UPDATE users SET status = ?, suspended_until = NULL WHERE id = ?', [status, u.id]);
  }
  const action = status === 'active' ? 'restore' : status === 'suspended' ? 'suspension' : 'ban';
  await db.query('INSERT INTO moderation_actions (user_id, moderator_id, action, reason) VALUES (?, ?, ?, ?)',
    [u.id, req.user.id, action, String(reason).slice(0, 300)]);
  res.json({ ok: true });
}));

router.post('/users/:id/warn', asyncHandler(async (req, res) => {
  const u = await findManageableUser(res, req.params.id);
  if (!u) return;
  const reason = String(req.body.reason || '').trim();
  if (!reason) return bad(res, 'Give a reason for the warning.');
  await db.query('INSERT INTO moderation_actions (user_id, moderator_id, action, reason) VALUES (?, ?, ?, ?)',
    [u.id, req.user.id, 'warning', reason.slice(0, 300)]);
  res.json({ ok: true });
}));

// ---------- APPEALS ----------
router.get('/appeals', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT a.id, a.user_id AS userId, u.username, a.target_type AS targetType,
            a.target_id AS targetId, a.message, a.status, a.created_at AS createdAt
     FROM appeals a JOIN users u ON u.id = a.user_id
     WHERE a.status = 'open' ORDER BY a.created_at`);
  res.json(rows);
}));

router.post('/appeals/:id', asyncHandler(async (req, res) => {
  const aid = toId(req.params.id);
  if (!aid) return bad(res, 'Invalid appeal ID.');
  if (!['approve', 'reject'].includes(req.body.action)) return bad(res, 'Invalid action.');

  const [rows] = await db.query("SELECT * FROM appeals WHERE id = ? AND status = 'open'", [aid]);
  const a = rows[0];
  if (!a) return bad(res, 'Appeal not found.', 404);

  if (req.body.action === 'approve') {
    if (a.target_type === 'account') {
      await db.query("UPDATE users SET status = 'active', suspended_until = NULL WHERE id = ?", [a.user_id]);
    } else if (a.target_id) {
      await db.query(`UPDATE ${COLLECTIONS[a.target_type]} SET hidden = FALSE WHERE id = ?`, [a.target_id]);
    }
  }
  await db.query('UPDATE appeals SET status = ? WHERE id = ?',
    [req.body.action === 'approve' ? 'approved' : 'rejected', aid]);
  res.json({ ok: true });
}));

// ---------- TAGS ----------
router.get('/tags', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    'SELECT id, name, group_name AS `group`, premade, uses FROM tags ORDER BY premade, uses DESC');
  res.json(rows.map(t => ({ ...t, premade: !!t.premade })));
}));

router.post('/tags/:id/promote', asyncHandler(async (req, res) => {
  const tid = toId(req.params.id);
  if (!tid) return bad(res, 'Invalid tag ID.');
  const group = ['Occasion', 'Style', 'Finish', 'Difficulty'].includes(req.body.group) ? req.body.group : 'Style';
  const [result] = await db.query('UPDATE tags SET premade = TRUE, group_name = ? WHERE id = ?', [group, tid]);
  if (result.affectedRows === 0) return bad(res, 'Tag not found.', 404);
  res.json({ ok: true });
}));

router.post('/tags/:id/merge', asyncHandler(async (req, res) => {
  const from = toId(req.params.id);
  const into = toId(req.body.intoId);
  if (!from || !into || from === into) return bad(res, 'Pick two different tags.');

  const [found] = await db.query('SELECT id FROM tags WHERE id IN (?, ?)', [from, into]);
  if (found.length !== 2) return bad(res, 'Tag not found.', 404);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'INSERT IGNORE INTO post_tags (post_id, tag_id) SELECT post_id, ? FROM post_tags WHERE tag_id = ?', [into, from]);
    await conn.query('DELETE FROM tags WHERE id = ?', [from]); // cascade removes its post_tags rows
    await conn.query(
      'UPDATE tags SET uses = (SELECT COUNT(*) FROM post_tags WHERE tag_id = ?) WHERE id = ?', [into, into]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  res.json({ ok: true });
}));

// ---------- CATALOG: add, edit, delete products and photos ----------
const productPhoto = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, f, cb) => cb(null, `product-${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(f.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, f, cb) =>
    /^image\/(jpeg|png|webp)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('Only JPG, PNG, or WEBP images are allowed.')),
});
const uploadProductPhoto = (req, res, next) =>
  productPhoto.single('image')(req, res, (err) => {
    if (!err) return next();
    res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That photo is over 5 MB.' : err.message });
  });
const removeFile = (url) => { if (url) fs.unlink(path.join(UPLOADS_DIR, path.basename(url)), () => {}); };

// Cleans and checks the product form. Returns { error } or the clean values.
function readProductFields(body) {
  const text = (v, max) => String(v || '').trim().slice(0, max);
  const v = {
    brand: text(body.brand, 80),
    name: text(body.name, 150),
    category: text(body.category, 40),
    finish: text(body.finish, 30),
    shade: text(body.shade, 80),
  };
  const priceRaw = String(body.price ?? '').trim();
  const price = Number(priceRaw);
  if (!v.brand || !v.name || !v.category) return { error: 'Brand, product name, and category are required.' };
  if (!priceRaw || !Number.isFinite(price) || price < 0) return { error: 'Enter a valid price (0 or more).' };
  return { ...v, price };
}

// READ: every approved product
router.get('/products', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id, brand, name, shade, category, finish, price, image_url AS imageUrl
     FROM products WHERE status = 'approved' ORDER BY brand, name`);
  res.json(rows);
}));

// CREATE: add a product straight into the catalog (approved), with an optional photo
router.post('/products', uploadProductPhoto, asyncHandler(async (req, res) => {
  const photo = req.file ? '/uploads/' + req.file.filename : null;
  const undo = () => removeFile(photo);
  try {
    const v = readProductFields(req.body);
    if (v.error) { undo(); return bad(res, v.error); }

    const [dupe] = await db.query(
      "SELECT id FROM products WHERE brand = ? AND name = ? AND COALESCE(shade, '') = ?", [v.brand, v.name, v.shade]);
    if (dupe[0]) { undo(); return bad(res, 'That product (same brand, name, and shade) is already in the catalog.', 409); }

    const [result] = await db.query(
      `INSERT INTO products (brand, name, shade, category, finish, price, price_updated, status, image_url)
       VALUES (?, ?, ?, ?, ?, ?, CURDATE(), 'approved', ?)`,
      [v.brand, v.name, v.shade, v.category, v.finish, v.price, photo]);
    res.status(201).json({ id: result.insertId, message: 'Product added.' });
  } catch (e) { undo(); throw e; }
}));

// UPDATE: edit a product. Optional new photo in "image", or removeImage=1 to take the photo off.
router.put('/products/:id', uploadProductPhoto, asyncHandler(async (req, res) => {
  const newPhoto = req.file ? '/uploads/' + req.file.filename : null;
  const undo = () => removeFile(newPhoto);
  try {
    const pid = toId(req.params.id);
    if (!pid) { undo(); return bad(res, 'Invalid product ID.'); }

    const [rows] = await db.query(
      "SELECT image_url, price FROM products WHERE id = ? AND status = 'approved'", [pid]);
    const old = rows[0];
    if (!old) { undo(); return bad(res, 'Product not found.', 404); }

    const v = readProductFields(req.body);
    if (v.error) { undo(); return bad(res, v.error); }

    const [dupe] = await db.query(
      "SELECT id FROM products WHERE brand = ? AND name = ? AND COALESCE(shade, '') = ? AND id <> ?",
      [v.brand, v.name, v.shade, pid]);
    if (dupe[0]) { undo(); return bad(res, 'Another product with the same brand, name, and shade is already in the catalog.', 409); }

    let image = old.image_url;
    if (newPhoto) image = newPhoto;
    else if (req.body.removeImage === '1') image = null;

    const priceChanged = Number(old.price) !== v.price;
    await db.query(
      `UPDATE products
       SET brand = ?, name = ?, shade = ?, category = ?, finish = ?, price = ?, image_url = ?
           ${priceChanged ? ', price_updated = CURDATE()' : ''}
       WHERE id = ?`,
      [v.brand, v.name, v.shade, v.category, v.finish, v.price, image, pid]);

    if (old.image_url && image !== old.image_url) removeFile(old.image_url);
    res.json({ ok: true, imageUrl: image });
  } catch (e) { undo(); throw e; }
}));

// DELETE: remove a product from the catalog (and its photo file)
router.delete('/products/:id', asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) return bad(res, 'Invalid product ID.');
  const [rows] = await db.query("SELECT image_url FROM products WHERE id = ? AND status = 'approved'", [pid]);
  if (!rows[0]) return bad(res, 'Product not found.', 404);

  try {
    await db.query('DELETE FROM products WHERE id = ?', [pid]);
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') {
      return bad(res, 'This product is still used by a look, dupe, kit, or review, so it can’t be deleted yet.', 409);
    }
    throw e;
  }
  removeFile(rows[0].image_url);
  res.json({ ok: true });
}));

// UPDATE: upload or replace a product photo
router.post('/products/:id/image', uploadProductPhoto, asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) { if (req.file) removeFile(req.file.filename); return bad(res, 'Invalid product ID.'); }
  if (!req.file) return bad(res, 'Choose a photo first.');
  const [rows] = await db.query('SELECT image_url FROM products WHERE id = ?', [pid]);
  if (!rows[0]) { removeFile(req.file.filename); return bad(res, 'Product not found.', 404); }
  const url = '/uploads/' + req.file.filename;
  await db.query('UPDATE products SET image_url = ? WHERE id = ?', [url, pid]);
  removeFile(rows[0].image_url);
  res.json({ imageUrl: url });
}));

// DELETE: remove a product photo
router.delete('/products/:id/image', asyncHandler(async (req, res) => {
  const pid = toId(req.params.id);
  if (!pid) return bad(res, 'Invalid product ID.');
  const [rows] = await db.query('SELECT image_url FROM products WHERE id = ?', [pid]);
  if (!rows[0]) return bad(res, 'Product not found.', 404);
  await db.query('UPDATE products SET image_url = NULL WHERE id = ?', [pid]);
  removeFile(rows[0].image_url);
  res.json({ ok: true });
}));

export default router;