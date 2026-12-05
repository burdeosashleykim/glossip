import fs from 'fs';
import app from './server.js';
import { PORT, UPLOADS_DIR } from './config/config.js';

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));