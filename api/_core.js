// Rhona: reads a photographed test paper with Claude. Shared by Vercel (api/read.js) and Netlify (netlify/functions/read.mjs).
// Your Anthropic API key stays on the server, in the ANTHROPIC_API_KEY environment variable.
// Nothing from the paper is stored or logged.
import { createHash, timingSafeEqual } from 'node:crypto';

const hits = new Map(); // best effort: counts reset when Vercel starts a fresh instance

function sameSecret(a, b) {
  const h = s => createHash('sha256').update(String(s)).digest();
  return timingSafeEqual(h(a), h(b));
}
function limited(ip, PER_10_MIN) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 600e3);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < 600e3)) hits.delete(k);
  return list.length > PER_10_MIN;
}
const fail = (status, code, message = '') => ({ status, json: { code, message } });

export async function readCore({ method, headers, ip, body, env }) {
  const MODEL = env.RHONA_MODEL || 'claude-sonnet-5-5', PER_10_MIN = Number(env.RHONA_RATE_LIMIT || 40);
  if (method !== 'POST') return fail(405, 'method');
  const key = env.ANTHROPIC_API_KEY;
  if (!key) return fail(503, 'no_sample', 'Reading with Claude is not set up on this site.');

  const pass = env.RHONA_PASSCODE;
  if (pass && !sameSecret(headers['x-rhona-passcode'] || '', pass)) return fail(401, 'bad_passcode');

  if (limited(String(ip || '?'), PER_10_MIN)) return fail(429, 'rate_limited');

  const b = body && typeof body === 'object' ? body : {};
  const prompt = typeof b.prompt === 'string' ? b.prompt : '';
  const images = Array.isArray(b.images) ? b.images : [];
  if (!prompt || prompt.length > 60000) return fail(400, 'bad_request', 'Missing or too long prompt.');
  if (images.length > 16) return fail(400, 'bad_request', 'Too many images.');
  for (const im of images) {
    if (!im || !['image/jpeg', 'image/png'].includes(im.type) || typeof im.data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(im.data)) return fail(400, 'bad_request', 'Bad image.');
  }

  const content = [
    ...images.map(im => ({ type: 'image', source: { type: 'base64', media_type: im.type, data: im.data } })),
    { type: 'text', text: prompt }
  ];
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 55000);
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST', signal: ac.signal,
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: MODEL, max_tokens: 6000,
        system: 'You help a teacher check photographed test papers. Follow the instructions exactly and reply with a single JSON object only, no other text.',
        messages: [{ role: 'user', content }]
      })
    });
  } catch (e) {
    return fail(504, ac.signal.aborted ? 'timeout' : 'server');
  } finally { clearTimeout(timer); }

  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const s = r.status, m = (j.error && j.error.message) || '';
    if (s === 429 || s === 529) return fail(429, 'rate_limited');
    if (s === 401 || s === 403) return fail(503, 'server_config', 'The Anthropic API key was refused.');
    if (s === 413 || /too large|image/i.test(m)) return fail(413, 'too_big');
    return fail(502, 'server', m.slice(0, 200));
  }
  const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
  const m = text.match(/\{[\s\S]*\}/);
  let result = text;
  if (m) { try { result = JSON.parse(m[0]); } catch (e) { /* the page retries a loose parse */ } }
  return { status: 200, json: { result } };
}
