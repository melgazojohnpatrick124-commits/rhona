// Vercel: reads a photographed test paper with Claude (see _core.js). Nothing is stored or logged.
import { readCore } from './_core.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '?').split(',')[0].trim();
  const out = await readCore({ method: req.method, headers: req.headers, ip, body: req.body, env: process.env });
  res.status(out.status).json(out.json);
}
