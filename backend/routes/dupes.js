import { Router } from 'express';
import { db } from '../config/db.js';
import { optionalAuth, requireMember } from '../middleware/auth.js';
import { MIN_VOTES_FOR_SCORE } from '../config/config.js';
import { fetchDupes } from '../utils/dupes.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

const router = Router();

const toId = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

// READ: list dupes (optionally for one product: GET /api/dupes?productId=3)
router.get('/', optionalAuth, asyncHandler(async (req, res) => {
  const pid = req.query.productId ? toId(req.query.productId) : null;
  if (req.query.productId && !pid) return res.status(400).json({ error: 'Invalid product ID.' });
  const filter = pid
    ? { where: 'AND (d.product_id = ? OR d.dupe_id = ?)', params: [pid, pid] }
    : {};
  res.json(await fetchDupes(filter, req.user?.id));
}));

// CREATE: submit a dupe pair
router.post('/', requireMember, asyncHandler(async (req, res) => {
  const productId = toId(req.body.productId);
  const dupeId = toId(req.body.dupeId);
  const notes = String(req.body.notes || '').trim().slice(0, 300);

  if (!productId || !dupeId || productId === dupeId)
    return res.status(400).json({ error: 'Pick two different products.' });

  const [ok] = await db.query(
    "SELECT id FROM products WHERE id IN (?, ?) AND status = 'approved'", [productId, dupeId]);
  if (ok.length !== 2) return res.status(400).json({ error: 'Unknown product.' });

  const [existing] = await db.query(
    'SELECT id FROM dupes WHERE product_id = ? AND dupe_id = ?', [productId, dupeId]);
  if (existing[0])
    return res.status(409).json({ error: 'This dupe was already submitted. Go vote on it!' });

  await db.query(
    'INSERT INTO dupes (product_id, dupe_id, author_id, notes) VALUES (?, ?, ?, ?)',
    [productId, dupeId, req.user.id, notes]
  );
  res.status(201).json({ ok: true });
}));

// UPDATE: vote on a dupe (1 = good match, -1 = not a match). Voting again changes your vote.
router.post('/:id/vote', requireMember, asyncHandler(async (req, res) => {
  const did = toId(req.params.id);
  if (!did) return res.status(400).json({ error: 'Invalid dupe ID.' });

  const [rows] = await db.query('SELECT author_id FROM dupes WHERE id = ?', [did]);
  if (!rows[0]) return res.status(404).json({ error: 'Dupe not found.' });
  if (rows[0].author_id === req.user.id)
    return res.status(403).json({ error: 'You cannot vote on your own dupe.' });

  const value = Number(req.body.value);
  if (![1, -1].includes(value)) return res.status(400).json({ error: 'Invalid vote.' });

  await db.query(
    `INSERT INTO dupe_votes (dupe_id, user_id, vote) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE vote = VALUES(vote)`,
    [did, req.user.id, value]
  );

  const [[tally]] = await db.query(
    'SELECT COUNT(*) AS total, COALESCE(SUM(vote = 1), 0) AS yes FROM dupe_votes WHERE dupe_id = ?', [did]);
  if (tally.total >= MIN_VOTES_FOR_SCORE * 2 && tally.yes / tally.total < 0.25) {
    await db.query('UPDATE dupes SET hidden = TRUE WHERE id = ?', [did]);
  }

  // tell the dupe's author someone voted (grouped while unread)
  await notify({ userId: rows[0].author_id, actorId: req.user.id, type: 'dupe_vote', dupeId: did });

  const [dupe] = await fetchDupes(
    { where: 'AND d.id = ?', params: [did], includeHidden: true }, req.user.id);
  res.json(dupe);
}));

export default router;