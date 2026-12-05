import { Router } from 'express';
import { db } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// READ: trending tags = most used on looks posted in the past 7 days
router.get('/trending', asyncHandler(async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.id, t.name, COUNT(*) AS uses
     FROM post_tags pt
     JOIN tags t ON t.id = pt.tag_id
     JOIN posts p ON p.id = pt.post_id
     WHERE p.hidden = FALSE AND p.created_at >= NOW() - INTERVAL 7 DAY
     GROUP BY t.id, t.name
     ORDER BY uses DESC, t.name
     LIMIT 10`
  );
  res.json(rows);
}));

// READ: GET /api/tags
router.get('/', asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const limit = q ? 8 : 200;

  const [tags] = q
    ? await db.query(
        `SELECT id, name, group_name AS \`group\`, premade, uses
         FROM tags WHERE name LIKE ? ORDER BY uses DESC LIMIT ?`,
        [`%${q}%`, limit]
      )
    : await db.query(
        `SELECT id, name, group_name AS \`group\`, premade, uses
         FROM tags ORDER BY uses DESC LIMIT ?`,
        [limit]
      );

  res.json(tags.map(t => ({ ...t, premade: !!t.premade })));
}));

export default router;