import { db } from '../config/db.js';
import { BLOCKED_WORDS, MAX_TAGS_PER_POST } from '../config/config.js';

export function normalizeTag(raw) {
  return String(raw || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
}

export const isBlocked = (tag) => BLOCKED_WORDS.some(w => tag.includes(w));

const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });

export function resolveTags(names) {
  const clean = [...new Set((names || []).map(normalizeTag).filter(Boolean))];
  if (clean.length === 0) throw fail('Add at least one tag.');
  if (clean.length > MAX_TAGS_PER_POST) throw fail(`You can add up to ${MAX_TAGS_PER_POST} tags.`);
  const bad = clean.find(isBlocked);
  if (bad) throw fail(`The tag "${bad}" is not allowed.`);
  return clean;
}

export async function commitTags(names, conn = db) {
  if (!names.length) return [];

  for (const name of names) {
    await conn.query(
      `INSERT INTO tags (name, group_name, premade, uses)
       VALUES (?, 'Custom', FALSE, 1)
       ON DUPLICATE KEY UPDATE uses = uses + 1`,
      [name]
    );
  }

  const [rows] = await conn.query('SELECT id FROM tags WHERE name IN (?)', [names]);
  return rows.map(r => r.id);
}