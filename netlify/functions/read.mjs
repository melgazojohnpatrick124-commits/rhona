// Netlify: reads a photographed test paper with Claude (see api/_core.js). Nothing is stored or logged.
import { readCore } from '../../api/_core.js';

const env = () => ({
  ANTHROPIC_API_KEY: Netlify.env.get('ANTHROPIC_API_KEY'),
  RHONA_PASSCODE: Netlify.env.get('RHONA_PASSCODE'),
  RHONA_MODEL: Netlify.env.get('RHONA_MODEL'),
  RHONA_RATE_LIMIT: Netlify.env.get('RHONA_RATE_LIMIT')
});

export default async (req, context) => {
  let body = {};
  try { body = await req.json(); } catch (e) {}
  const headers = { 'x-rhona-passcode': req.headers.get('x-rhona-passcode') || '' };
  const out = await readCore({ method: req.method, headers, ip: context.ip, body, env: env() });
  return Response.json(out.json, { status: out.status, headers: { 'Cache-Control': 'no-store' } });
};

export const config = { path: '/api/read' };
