import { db } from '../config/db.js';

export async function notify({ userId, actorId = null, type, postId = null, dupeId = null }) {
  if (!userId || userId === actorId) return;

  const [existing] = await db.query(
    `SELECT id FROM notifications
     WHERE user_id = ? AND type = ? AND is_read = FALSE
       AND post_id <=> ? AND dupe_id <=> ?
     LIMIT 1`,
    [userId, type, postId, dupeId]
  );

  if (existing[0]) {
    await db.query(
      'UPDATE notifications SET count = count + 1, actor_id = ?, updated_at = NOW() WHERE id = ?',
      [actorId, existing[0].id]
    );
  } else {
    await db.query(
      'INSERT INTO notifications (user_id, actor_id, type, post_id, dupe_id) VALUES (?, ?, ?, ?, ?)',
      [userId, actorId, type, postId, dupeId]
    );
  }
}