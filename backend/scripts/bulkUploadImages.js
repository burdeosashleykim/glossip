import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import { v2 as cloudinary } from 'cloudinary';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.join(here, '..');
const UPLOADS_DIR = path.join(backendRoot, 'uploads');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const envIdx = args.indexOf('--env');
const envFile = envIdx >= 0 ? args[envIdx + 1] : null;
if (!envFile) {
  console.error('Missing --env. Example: node scripts/bulkUploadImages.js --env .env.live');
  process.exit(1);
}
const envPath = path.resolve(backendRoot, envFile);
if (!fs.existsSync(envPath)) {
  console.error(`Cannot find ${envPath}`);
  process.exit(1);
}
dotenv.config({ path: envPath, override: true });

const need = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
const missing = need.filter(k => !process.env[k]);
if (missing.length) {
  console.error('Missing in ' + envFile + ': ' + missing.join(', '));
  process.exit(1);
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const db = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : undefined,
});

console.log(`\nDatabase: ${process.env.DB_HOST} / ${process.env.DB_NAME}`);
console.log(APPLY ? 'Mode: APPLY (uploads and updates)\n' : 'Mode: DRY RUN (no changes)\n');

const TARGETS = [
  ['post_images', 'url', 'glossip/posts'],
  ['products', 'image_url', 'glossip/products'],
  ['users', 'avatar_url', 'glossip/avatars'],
];

const uploadedCache = new Map(); 
const totals = { rows: 0, uploaded: 0, updated: 0, missingFile: 0, failed: 0 };

async function uploadFile(file, folder) {
  if (uploadedCache.has(file)) return uploadedCache.get(file);
  const full = path.join(UPLOADS_DIR, file);
  const res = await cloudinary.uploader.upload(full, {
    folder,
    public_id: path.parse(file).name,
    overwrite: true,
    unique_filename: false,
    resource_type: 'image',
  });
  uploadedCache.set(file, res.secure_url);
  totals.uploaded++;
  return res.secure_url;
}

for (const [table, col, folder] of TARGETS) {
  const [rows] = await db.query(
    `SELECT DISTINCT \`${col}\` AS url FROM \`${table}\` WHERE \`${col}\` LIKE '/uploads/%'`
  );
  console.log(`${table}.${col}: ${rows.length} old image(s)`);

  for (const { url } of rows) {
    totals.rows++;
    const file = path.basename(url);
    const full = path.join(UPLOADS_DIR, file);

    if (!fs.existsSync(full)) {
      console.log(`  MISSING FILE  ${file}  (left unchanged)`);
      totals.missingFile++;
      continue;
    }
    if (!APPLY) { console.log(`  would upload  ${file}`); continue; }

    try {
      const newUrl = await uploadFile(file, folder);
      const [r] = await db.query(`UPDATE \`${table}\` SET \`${col}\` = ? WHERE \`${col}\` = ?`, [newUrl, url]);
      totals.updated += r.affectedRows;
      console.log(`  ok            ${file}  (${r.affectedRows} row(s))`);
    } catch (e) {
      totals.failed++;
      console.log(`  FAILED        ${file}  ${e.message}`);
    }
  }
}

const [cols] = await db.query(
  `SELECT table_name AS t, column_name AS c FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND data_type IN ('varchar','text','tinytext','mediumtext','longtext')`
);
const leftovers = [];
for (const { t, c } of cols) {
  const [[r]] = await db.query(`SELECT COUNT(*) AS n FROM \`${t}\` WHERE \`${c}\` LIKE '/uploads/%'`);
  if (Number(r.n) > 0) leftovers.push(`${t}.${c}: ${r.n} row(s)`);
}

console.log('\n----- Summary -----');
console.log(`Distinct old images found: ${totals.rows}`);
if (APPLY) {
  console.log(`Uploaded to Cloudinary:    ${totals.uploaded}`);
  console.log(`Database rows updated:     ${totals.updated}`);
}
console.log(`Files missing on disk:     ${totals.missingFile}`);
console.log(`Failed:                    ${totals.failed}`);
console.log(leftovers.length
  ? '\nStill containing /uploads/ paths:\n  ' + leftovers.join('\n  ')
  : '\nNo /uploads/ paths left in the database.');

await db.end();