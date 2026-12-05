import { db } from '../config/db.js';

export const COLLECTIONS = { post: 'posts', comment: 'comments', dupe: 'dupes', product: 'products' };

export const CAN_HIDE = ['post', 'comment', 'dupe'];

export async function findTarget(type, targetId) {
  const table = COLLECTIONS[type];
  if (!table) return null;
  const [rows] = await db.query(`SELECT id FROM ${table} WHERE id = ?`, [targetId]);
  return rows[0] || null;
}