import { Router } from 'express';
import { db } from '../config/db.js';
import { requireMember } from '../middleware/auth.js';
import { REPORTS_TO_AUTOHIDE } from '../config/config.js';
import { COLLECTIONS, CAN_HIDE, findTarget } from '../utils/reportTargets.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// CREATE: any logged-in user can report. Content auto-hides after enough reports.
router.post('/', requireMember, asyncHandler(async (req, res) => {
  const { targetType, reason } = req.body;
  const targetId = Number(req.body.targetId);

  if (!COLLECTIONS[targetType] || !Number.isInteger(targetId) || targetId < 1)
    return res.status(404).json({ error: 'Nothing to report.' });
  if (!(await findTarget(targetType, targetId)))
    return res.status(404).json({ error: 'Nothing to report.' });

  const why = String(reason || '').trim();
  if (!why) return res.status(400).json({ error: 'Tell us why you are reporting this.' });

  const [existing] = await db.query(
    'SELECT id FROM reports WHERE target_type = ? AND target_id = ? AND reporter_id = ?',
    [targetType, targetId, req.user.id]
  );
  if (existing[0]) return res.status(409).json({ error: 'You already reported this.' });

  await db.query(
    'INSERT INTO reports (target_type, target_id, reporter_id, reason) VALUES (?, ?, ?, ?)',
    [targetType, targetId, req.user.id, why.slice(0, 300)]
  );

  const [[{ n }]] = await db.query(
    "SELECT COUNT(*) AS n FROM reports WHERE target_type = ? AND target_id = ? AND status = 'open'",
    [targetType, targetId]
  );
  if (n >= REPORTS_TO_AUTOHIDE && CAN_HIDE.includes(targetType)) {
    await db.query(`UPDATE ${COLLECTIONS[targetType]} SET hidden = TRUE WHERE id = ?`, [targetId]);
  }

  res.status(201).json({ message: 'Report sent. Thanks for keeping the community safe.' });
}));

export default router;