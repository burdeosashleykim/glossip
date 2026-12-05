import { db } from '../config/db.js';
import { MIN_VOTES_FOR_SCORE } from '../config/config.js';

const PRODUCT_COLS = `id, brand, name, shade, category, finish, price,
  image_url AS imageUrl,
  DATE_FORMAT(price_updated, '%Y-%m-%d') AS priceUpdated`;

export async function fetchDupes({ where = '', params = [], includeHidden = false } = {}, viewerId) {
  const [rows] = await db.query(
    `SELECT d.id, d.product_id AS productId, d.dupe_id AS dupeId, d.notes,
            d.author_id AS authorId, u.username AS author, d.created_at AS createdAt
     FROM dupes d JOIN users u ON u.id = d.author_id
     WHERE ${includeHidden ? 'TRUE' : 'd.hidden = FALSE'} ${where}
     ORDER BY d.created_at DESC`,
    params
  );
  if (!rows.length) return [];

  const ids = rows.map(r => r.id);
  const [votes] = await db.query('SELECT dupe_id, user_id, vote FROM dupe_votes WHERE dupe_id IN (?)', [ids]);
  const productIds = [...new Set(rows.flatMap(r => [r.productId, r.dupeId]))];
  const [products] = await db.query(`SELECT ${PRODUCT_COLS} FROM products WHERE id IN (?)`, [productIds]);
  const byId = new Map(products.map(p => [p.id, p]));

  return rows.map(d => {
    const mine = votes.filter(v => v.dupe_id === d.id);
    const yes = mine.filter(v => v.vote === 1).length;
    const a = byId.get(d.productId);
    const b = byId.get(d.dupeId);
    return {
      id: d.id, productId: d.productId, dupeId: d.dupeId, notes: d.notes,
      author: d.author, createdAt: d.createdAt,
      mine: viewerId === d.authorId,
      myVote: mine.find(v => v.user_id === viewerId)?.vote || 0,
      voteCount: mine.length,
      score: mine.length >= MIN_VOTES_FOR_SCORE ? Math.round((yes / mine.length) * 100) : null,
      saving: a && b ? Math.max(0, a.price - b.price) : 0,
      original: a, dupe: b,
    };
  });
}