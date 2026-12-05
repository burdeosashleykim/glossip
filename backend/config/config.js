import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.join(here, '..');

export const PORT = process.env.PORT || 3001;
export const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
export const SECRET = process.env.JWT_SECRET;
export const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
export const UPLOADS_DIR = path.join(backendRoot, 'uploads');

export const MAX_TAGS_PER_POST = 10;
export const MAX_IMAGES_PER_POST = 4;
export const MIN_VOTES_FOR_SCORE = 3;   
export const REPORTS_TO_AUTOHIDE = 3;  
export const BLOCKED_WORDS = ['fuck', 'shit', 'bitch', 'putangina', 'gago', 'tangina', 'ulol', 'tarantado', 'bobo', 'tanga',
                             'motherfucker', 'inutil', 'die', 'kys', ];
