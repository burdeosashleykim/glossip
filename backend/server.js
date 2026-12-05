import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import { db } from './config/db.js';
import { PORT, UPLOADS_DIR, CLIENT_URL } from './config/config.js';
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import commentRoutes from './routes/comments.js';
import tagRoutes from './routes/tags.js';
import productRoutes from './routes/products.js';
import dupeRoutes from './routes/dupes.js';
import reportRoutes from './routes/reports.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';
import userRoutes from './routes/users.js';
import collectionRoutes from './routes/collections.js';
import reviewRoutes from './routes/reviews.js';
import appealRoutes from './routes/appeals.js';

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const app = express();
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json());
app.use('/uploads', express.static(UPLOADS_DIR));
app.use('/api/notifications', notificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api', reviewRoutes);
app.use('/api/appeals', appealRoutes);

// HEALTH CHEKS
app.get('/api/health', async (req, res) => {
  try {
    await db.query('SELECT 1');
    res.json({ message: 'API and database are running' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Database connection failed' });
  }
});

// FEATURE TOUTS
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/posts/:id/comments', commentRoutes);
app.use('/api/tags', tagRoutes);
app.use('/api/products', productRoutes);
app.use('/api/dupes', dupeRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/admin', adminRoutes);

// ERR HANDLING
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error.' });
});

app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));