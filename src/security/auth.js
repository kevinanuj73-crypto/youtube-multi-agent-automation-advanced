import { timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';

export function requireApiKey(req, res, next) {
  if (!config.apiKey) return res.status(503).json({ error: 'API_KEY is not configured. Set a long random secret.' });
  const raw = req.headers.authorization || '';
  const supplied = raw.startsWith('Bearer ') ? raw.slice(7) : '';
  const a = Buffer.from(supplied); const b = Buffer.from(config.apiKey);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: 'Unauthorized' });
  next();
}
