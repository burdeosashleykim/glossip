import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import rateLimit from 'express-rate-limit';
import { db } from '../config/db.js';
import { SECRET, PORT, CLIENT_URL, UPLOADS_DIR } from '../config/config.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { publicUser } from '../utils/users.js';

const router = Router();

const limiter = (windowMs, limit, error) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { error } });

const loginLimiter = limiter(15 * 60 * 1000, 10, 'Too many attempts. Please try again in 15 minutes.');
const registerLimiter = limiter(60 * 60 * 1000, 20, 'Too many sign-ups from this connection. Please try again later.');
const forgotLimiter = limiter(60 * 60 * 1000, 5, 'Too many reset requests. Please try again in an hour.');
const resetLimiter = limiter(15 * 60 * 1000, 10, 'Too many attempts. Please try again in 15 minutes.');

const sign = (u) => jwt.sign({ id: u.id }, SECRET, { expiresIn: '7d' });
const fail = (res, msg, status = 400) => res.status(status).json({ error: msg });
const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

// ---------- PROFILE PICTURE UPLOAD ----------
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (req, f, cb) => cb(null, `avatar-${req.user.id}-${Date.now()}${path.extname(f.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (req, f, cb) =>
    /^image\/(jpeg|png|webp)$/.test(f.mimetype) ? cb(null, true) : cb(new Error('Only JPG, PNG, or WEBP images are allowed.')),
});
const uploadAvatar = (req, res, next) =>
  avatarUpload.single('avatar')(req, res, (err) => {
    if (!err) return next();
    res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'That photo is over 2 MB.' : err.message });
  });
const removeFile = (url) => { if (url) fs.unlink(path.join(UPLOADS_DIR, path.basename(url)), () => {}); };

// CREATE: register
router.post('/register', registerLimiter, asyncHandler(async (req, res) => {
  const { username, email, password, agreedToTerms, confirmedAge } = req.body;
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username || '')) return fail(res, 'Username must be 3-20 letters, numbers, or underscores.');
  if (!/^\S+@\S+\.\S+$/.test(email || '')) return fail(res, 'Enter a valid email address.');
  if ((password || '').length < 8) return fail(res, 'Password must be at least 8 characters.');
  if (!agreedToTerms) return fail(res, 'You need to accept the community rules and privacy notice.');
  if (!confirmedAge) return fail(res, 'You must confirm you meet the minimum age (13+).');

  const [taken] = await db.query(
    'SELECT username, email FROM users WHERE username = ? OR email = ?',
    [username, email]
  );
  if (taken.some(u => u.username.toLowerCase() === username.toLowerCase()))
    return fail(res, 'That username is taken.');
  if (taken.length) return fail(res, 'That email is already registered.');

  const verifyToken = crypto.randomUUID();
  await db.query(
    `INSERT INTO users (username, email, password_hash, verify_token, consent_at)
     VALUES (?, ?, ?, ?, NOW())`,
    [username, email, bcrypt.hashSync(password, 10), verifyToken]
  );

  const link = `${process.env.API_URL || `http://localhost:${PORT}`}/api/auth/verify?token=${verifyToken}`;
  console.log(`\n[VERIFY EMAIL] ${email}\n${link}\n`);
  res.status(201).json({ message: 'Account created. Check your email to verify it.' });
}));

// UPDATE: verify email
router.get('/verify', asyncHandler(async (req, res) => {
  const token = req.query.token;
  if (!token) return res.status(400).send('Invalid or expired verification link.');
  const [result] = await db.query(
    'UPDATE users SET verified = TRUE, verify_token = NULL WHERE verify_token = ?',
    [token]
  );
  if (result.affectedRows === 0) return res.status(400).send('Invalid or expired verification link.');
  res.send('<h2>Email verified!</h2><p>You can close this tab and log in.</p>');
}));

// READ: login
router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  const [rows] = await db.query(
    'SELECT * FROM users WHERE username = ? OR email = ?',
    [username || '', username || '']
  );
  const u = rows[0];
  if (!u || !bcrypt.compareSync(password || '', u.password_hash))
    return fail(res, 'Wrong username or password.', 401);
  if (!u.verified) return fail(res, 'Verify your email before logging in.', 403);
  if (u.status === 'banned') return fail(res, 'This account has been banned.', 403);
  res.json({ token: sign(u), user: publicUser(u, u) });
}));

// CREATE: forgot password.
router.post('/forgot', forgotLimiter, asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return fail(res, 'Enter a valid email address.');

  const [rows] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
  if (rows[0]) {
    const token = crypto.randomBytes(32).toString('hex');
    await db.query('UPDATE password_resets SET used = TRUE WHERE user_id = ? AND used = FALSE', [rows[0].id]);
    await db.query(
      'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))',
      [rows[0].id, hashToken(token)]
    );
    console.log(`\n[PASSWORD RESET] ${email}\n${CLIENT_URL}/reset-password?token=${token}\n`);
  }
  res.json({ message: 'If that email is registered, a reset link is on its way. (Dev mode: the link is printed in the server console.)' });
}));

// UPDATE: set a new password with the emailed token
router.post('/reset', resetLimiter, asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  if (typeof token !== 'string' || token.length < 20)
    return fail(res, 'This reset link is invalid or has expired. Please request a new one.');
  if ((password || '').length < 8) return fail(res, 'Password must be at least 8 characters.');

  const [rows] = await db.query(
    'SELECT user_id FROM password_resets WHERE token_hash = ? AND used = FALSE AND expires_at > NOW()',
    [hashToken(token)]
  );
  if (!rows[0]) return fail(res, 'This reset link is invalid or has expired. Please request a new one.');

  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [bcrypt.hashSync(password, 10), rows[0].user_id]);
  await db.query('UPDATE password_resets SET used = TRUE WHERE user_id = ?', [rows[0].user_id]);
  res.json({ message: 'Password changed. You can log in now.' });
}));

// READ: my profile
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user, req.user) });
});

// UPDATE: my profile (bio and skin settings)
router.patch('/me', requireAuth, asyncHandler(async (req, res) => {
  const u = req.user;
  const { bio, skin, showSkin } = req.body;

  const newBio = typeof bio === 'string' ? bio.slice(0, 200) : u.bio;
  const tone = skin ? String(skin.tone || '').slice(0, 30) : u.skin_tone;
  const undertone = skin ? String(skin.undertone || '').slice(0, 30) : u.skin_undertone;
  const type = skin ? String(skin.type || '').slice(0, 30) : u.skin_type;
  const show = typeof showSkin === 'boolean' ? showSkin : !!u.show_skin;

  await db.query(
    `UPDATE users
     SET bio = ?, skin_tone = ?, skin_undertone = ?, skin_type = ?, show_skin = ?
     WHERE id = ?`,
    [newBio, tone, undertone, type, show, u.id]
  );

  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [u.id]);
  res.json({ user: publicUser(rows[0], rows[0]) });
}));

// UPDATE: upload or replace my profile picture
router.post('/me/avatar', requireAuth, uploadAvatar, asyncHandler(async (req, res) => {
  if (!req.file) return fail(res, 'Choose a photo first.');
  const url = '/uploads/' + req.file.filename;
  await db.query('UPDATE users SET avatar_url = ? WHERE id = ?', [url, req.user.id]);
  removeFile(req.user.avatar_url);
  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: publicUser(rows[0], rows[0]) });
}));

// DELETE: remove my profile picture
router.delete('/me/avatar', requireAuth, asyncHandler(async (req, res) => {
  await db.query('UPDATE users SET avatar_url = NULL WHERE id = ?', [req.user.id]);
  removeFile(req.user.avatar_url);
  const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ user: publicUser(rows[0], rows[0]) });
}));

// DELETE: my account (right to erasure, RA 10173)
router.delete('/me', requireAuth, asyncHandler(async (req, res) => {
  await db.query('DELETE FROM users WHERE id = ?', [req.user.id]);
  removeFile(req.user.avatar_url);
  res.json({ ok: true });
}));

export default router;