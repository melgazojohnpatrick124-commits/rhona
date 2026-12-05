/* Rhona on Vercel: stands in for the parts claude.ai provides inside an artifact.
   - "sample"    → reading photos with Claude, through this site's /api/read (your Anthropic key stays on the server)
   - "mcp"       → sending score emails from the teacher's own Gmail, after they sign in with Google
   - "downloads" → normal browser downloads
   - "user"      → not available; the teacher types their name in Rhona instead
   No outside libraries except Google's own sign-in script, loaded only when an email is sent. */
(() => {
  'use strict';
  let cfgP = null;
  // Vercel answers api/config; on GitHub Pages (no server) the settings come from rhona-config.json
  const getJson = u => fetch(u, { cache: 'no-store' }).then(r => r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null).catch(() => null);
  const config = () => cfgP || (cfgP = getJson('api/config').then(c => c || getJson('rhona-config.json')).then(c => c || {}));

  /* ---------- school passcode (optional; stops strangers using your Claude credit) ---------- */
  const PK = 'rhona-passcode';
  const getPass = () => { try { return localStorage.getItem(PK) || ''; } catch (e) { return ''; } };
  const setPass = v => { try { v ? localStorage.setItem(PK, v) : localStorage.removeItem(PK); } catch (e) {} };
  function askPass(again) {
    return new Promise(resolve => {
      const z = document.createElement('div');
      z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-labelledby', 'rvT');
      z.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.45);display:grid;place-items:center;padding:16px';
      z.innerHTML = `<form style="background:Canvas;color:CanvasText;border-radius:16px;padding:20px;max-width:360px;width:100%;display:grid;gap:10px;font:16px system-ui,sans-serif">
        <h2 id="rvT" style="margin:0;font-size:20px">School passcode</h2>
        <p style="margin:0;font-size:14px;opacity:.8">${again ? 'That passcode didn’t work. ' : ''}Enter the passcode from whoever set up Rhona for your school. You only need to do this once on this device.</p>
        <input type="password" autocomplete="current-password" maxlength="100" aria-label="Passcode" style="font:inherit;padding:10px;border-radius:10px;border:1px solid #999;min-height:44px">
        <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-x style="font:inherit;min-height:44px;padding:8px 14px;border-radius:10px;border:1px solid #999;background:none;color:inherit">Cancel</button><button style="font:inherit;font-weight:700;min-height:44px;padding:8px 14px;border-radius:10px;border:0;background:#d4241b;color:#fff">Continue</button></div></form>`;
      const done = v => { z.remove(); resolve(v); };
      z.querySelector('[data-x]').onclick = () => done('');
      z.querySelector('form').onsubmit = e => { e.preventDefault(); done(z.querySelector('input').value.trim()); };
      document.body.append(z); z.querySelector('input').focus();
    });
  }

  /* ---------- reading photos with Claude ---------- */
  const MAX_BODY = 3.6e6; // Vercel accepts request bodies up to about 4.5 MB
  const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  async function shrink(blob, max, q) {
    const bmp = await createImageBitmap(blob), s = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close && bmp.close();
    return new Promise(r => c.toBlob(b => r(b || blob), 'image/jpeg', q));
  }
  async function pack(images) {
    let list = images.filter(Boolean).slice(0, 16);
    for (const [max, q] of [[0, 0], [1800, .85], [1400, .8], [1100, .75], [900, .7]]) {
      if (max) list = await Promise.all(list.map(b => shrink(b, max, q)));
      const total = list.reduce((a, b) => a + b.size, 0) * 1.37;
      if (total < MAX_BODY) break;
    }
    return Promise.all(list.map(async b => ({ type: /png/.test(b.type) ? 'image/png' : 'image/jpeg', data: await b64(b) })));
  }
  const sample = {
    limits: async () => ({ images: true }),
    async json(prompt, opts = {}) {
      const cfg = await config();
      if (!cfg.reading) throw { code: 'no_sample' };
      const images = await pack(opts.images || []);
      let pass = getPass();
      if (cfg.passcode && !pass) { pass = await askPass(false); if (!pass) throw { code: 'passcode' }; setPass(pass); }
      for (let attempt = 0; attempt < 2; attempt++) {
        let r;
        try {
          r = await fetch('api/read', {
            method: 'POST', signal: opts.signal,
            headers: { 'Content-Type': 'application/json', 'X-Rhona-Passcode': pass },
            body: JSON.stringify({ prompt: String(prompt), images, tier: opts.modelTier === 'complex' ? 'complex' : 'fast' })
          });
        } catch (e) { if (opts.signal && opts.signal.aborted) throw { code: 'timeout' }; throw { code: 'network', message: String(e && e.message || e) }; }
        const j = await r.json().catch(() => ({}));
        if (r.ok) return j.result;
        if (j.code === 'bad_passcode' && attempt === 0) { setPass(''); pass = await askPass(true); if (!pass) throw { code: 'passcode' }; setPass(pass); continue; }
        throw { code: j.code || (r.status === 429 ? 'rate_limited' : r.status === 413 ? 'too_big' : r.status === 504 ? 'timeout' : 'server'), message: j.message || '' };
      }
      throw { code: 'passcode' };
    }
  };

  /* ---------- sending email with the teacher's own Gmail ---------- */
  let gisP = null, token = null, tokenExp = 0, tokenClient = null;
  const loadGis = () => gisP || (gisP = new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.oauth2) return res();
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej({ code: 'offline' }); }; document.head.append(s);
  }));
  async function getToken(force) {
    if (!force && token && Date.now() < tokenExp - 60e3) return token;
    const cfg = await config();
    if (!cfg.googleClientId) throw { code: 'no_mcp' };
    await loadGis();
    return new Promise((res, rej) => {
      tokenClient = google.accounts.oauth2.initTokenClient({
        client_id: cfg.googleClientId,
        scope: 'https://www.googleapis.com/auth/gmail.send',
        callback: t => {
          if (!t || t.error || !t.access_token) return rej({ code: 'approval_required' });
          if (google.accounts.oauth2.hasGrantedAllScopes && !google.accounts.oauth2.hasGrantedAllScopes(t, 'https://www.googleapis.com/auth/gmail.send')) return rej({ code: 'approval_required' });
          token = t.access_token; tokenExp = Date.now() + (Number(t.expires_in) || 3600) * 1000; res(token);
        },
        error_callback: () => rej({ code: 'approval_required' })
      });
      tokenClient.requestAccessToken({ prompt: token ? '' : 'select_account' });
    });
  }
  const enc = s => btoa(unescape(encodeURIComponent(s)));
  const b64url = s => enc(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function mime(to, subject, body) {
    const clean = v => String(v).replace(/[\r\n]+/g, ' ').trim();
    return b64url([
      'To: ' + clean(to),
      'Subject: =?UTF-8?B?' + enc(clean(subject)) + '?=',
      'MIME-Version: 1.0',
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      enc(String(body)).replace(/.{76}/g, '$&\r\n')
    ].join('\r\n'));
  }
  async function gmailCall(tool, input) {
    const to = (Array.isArray(input.to) ? input.to : [input.to])[0];
    const raw = mime(to, input.subject || '', input.body || '');
    // "send only" permission: Google rates it sensitive, not restricted, so no paid security review is needed
    const url = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send', payload = { raw };
    for (let attempt = 0; attempt < 2; attempt++) {
      const t = await getToken(attempt > 0);
      let r;
      try { r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }); }
      catch (e) { throw { code: 'network' }; }
      if (r.status === 401 && attempt === 0) { token = null; continue; }
      if (r.ok) return { payload: await r.json().catch(() => ({})) };
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) throw { code: 'needs_reauth' };
      throw { code: 'tool_error', message: (j.error && j.error.message) || ('HTTP ' + r.status) };
    }
  }
  const mcp = { callTool: async (server, tool, input) => {
    if (server !== 'Gmail' || tool !== 'send_message') throw { code: 'not_in_manifest' };
    return gmailCall(tool, input || {});
  } };

  /* ---------- downloads ---------- */
  const downloads = { save: async ({ filename, data }) => {
    const u = URL.createObjectURL(data), a = document.createElement('a');
    a.href = u; a.download = String(filename || 'download').replace(/[\\/:*?"<>|]/g, ' '); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30e3);
    return { ok: true };
  } };

  window.claude = { use: async n => n === 'sample' ? sample : n === 'mcp' ? mcp : n === 'downloads' ? downloads : null };
})();
