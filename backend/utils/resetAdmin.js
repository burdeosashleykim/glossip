import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { db } from '../config/db.js';

const [result] = await db.query(
  "UPDATE users SET password_hash = ?, verified = TRUE, status = 'active' WHERE username = 'admin'",
  [bcrypt.hashSync(process.env.ADMIN_PASSWORD, 10)]
);
console.log(result.affectedRows ? 'Admin password reset.' : 'No admin user found.');
process.exit();