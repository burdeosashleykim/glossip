import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from '../config/db.js';

const [rows] = await db.query("SELECT id FROM users WHERE username = 'admin'");
if (rows.length) {
  console.log('Admin already exists.');
} else {
  await db.query(
    `INSERT INTO users (username, email, password_hash, role, verified)
     VALUES ('admin', 'admin@glossip.local', ?, 'admin', TRUE)`,
    [bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10)]
  );
  console.log('Admin created.');
}
process.exit();