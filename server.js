'use strict';
/*
 * Live2D VTuber app — zero-dependency Node server (Node >= 18).
 *
 *  - Serves the frontend from ./public
 *  - Serves Live2D model files directly from each character's modelDir
 *    (no copying; see ./characters/*.json)
 *  - Proxies AI requests to OpenAI-compatible / Anthropic APIs
 *    (keeps the browser free of CORS problems)
 *  - Includes a "mock" provider so the app works without any API key
 */

const http = require('http');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const live2dImport = require('./lib/live2d-import');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const CHAR_DIR = path.join(ROOT, 'characters');
const SHOT_DIR = path.join(ROOT, 'docs', 'screenshots');
const PORT = Number(process.env.PORT || process.argv[2] || 8787);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.moc3': 'application/octet-stream',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

/* ---------------- helpers ---------------- */

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function contentTypeOf(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.json') return 'application/json; charset=utf-8';
  return MIME[ext] || 'application/octet-stream';
}

async function serveFile(res, absPath) {
  let stat;
  try {
    stat = await fsp.stat(absPath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  res.writeHead(200, {
    'Content-Type': contentTypeOf(absPath),
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(absPath).pipe(res);
  return true;
}

function isInside(base, target) {
  if (target === base) return true;
  return target.startsWith(base + path.sep);
}

function httpErr(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function extractErr(text, status) {
  try {
    const j = JSON.parse(text);
    return j.error?.message || (typeof j.error === 'string' ? j.error : null) || j.message || `HTTP ${status}`;
  } catch {
    return (text || '').slice(0, 300) || `HTTP ${status}`;
  }
}

/* ---------------- characters ---------------- */

/* Resolve a character's model folder (absolute as-is, relative to the app root). */
function modelBase(cfg) {
  return path.isAbsolute(cfg.modelDir)
    ? path.resolve(cfg.modelDir)
    : path.resolve(ROOT, cfg.modelDir);
}

/* True when the character's Live2D model binary is actually on disk. */
function modelReady(cfg) {
  try {
    const base = modelBase(cfg);
    const abs = path.resolve(base, cfg.modelFile);
    return isInside(base, abs) && fs.existsSync(abs);
  } catch {
    return false;
  }
}

/* Bundled showcase portrait (docs/screenshots/avatar-<id>.png) used as the
   graceful fallback stage when the Live2D binary has not been installed. */
function portraitUrl(cfg) {
  const id = String(cfg.id || '');
  if (!/^[a-z0-9_-]+$/i.test(id)) return null;
  return fs.existsSync(path.join(SHOT_DIR, `avatar-${id}.png`)) ? `/avatars/${id}.png` : null;
}

function enrichCharacter(cfg) {
  const ready = modelReady(cfg);
  return {
    ...cfg,
    modelReady: ready,
    portraitUrl: portraitUrl(cfg),
    previewUrl: ready && cfg.previewImage
      ? `/models/${encodeURIComponent(cfg.id)}/${String(cfg.previewImage).split('/').map(encodeURIComponent).join('/')}`
      : null,
  };
}

async function loadCharacters() {
  const out = [];
  let files = [];
  try {
    files = await fsp.readdir(CHAR_DIR);
  } catch {
    return out;
  }
  for (const f of files.sort()) {
    if (!f.toLowerCase().endsWith('.json')) continue;
    try {
      const cfg = JSON.parse(await fsp.readFile(path.join(CHAR_DIR, f), 'utf8'));
      if (cfg && cfg.id && cfg.modelDir && cfg.modelFile) out.push(cfg);
    } catch (e) {
      console.warn('[characters] skipping bad config', f, '-', e.message);
    }
  }
  return out;
}

/* ---------------- AI providers ---------------- */

const PROVIDER_DEFAULT_BASE = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  mock: '',
};

/*
 * Optional built-in provider configured via environment variables so keys
 * never live in source control or reach the browser.
 */
const FREE_PROVIDER = {
  baseUrl: process.env.FREE_PROVIDER_BASE_URL || 'https://api.openai.com/v1',
  apiKey: process.env.FREE_PROVIDER_API_KEY || '',
  model: process.env.FREE_PROVIDER_MODEL || 'gpt-4o-mini',
};

function normalizeBase(url, provider) {
  let b = (url || '').trim();
  if (!b) b = PROVIDER_DEFAULT_BASE[provider] || '';
  b = b.replace(/\/+$/, '');
  if (provider === 'anthropic') b = b.replace(/\/v1$/, '');
  return b;
}

// OpenAI-compatible endpoints return { data: [{ id }] }; Anthropic the same shape.
function extractModelIds(j) {
  if (Array.isArray(j?.data)) return j.data.map((m) => m.id).filter(Boolean).sort();
  if (Array.isArray(j)) return j.map((m) => (typeof m === 'string' ? m : m.id)).filter(Boolean).sort();
  return [];
}

async function listModels({ provider, baseUrl, apiKey }) {
  if (provider === 'mock') return { models: ['mock-shark-pro', 'mock-shark-mini'] };
  if (provider === 'free') return { models: [FREE_PROVIDER.model] };

  const base = normalizeBase(baseUrl, provider);

  if (provider === 'anthropic') {
    const r = await fetch(`${base}/v1/models?limit=200`, {
      headers: {
        'x-api-key': apiKey || '',
        'anthropic-version': '2023-06-01',
      },
    });
    const t = await r.text();
    if (!r.ok) throw httpErr(r.status, extractErr(t, r.status));
    return { models: extractModelIds(JSON.parse(t)) };
  }

  // openai-compatible
  const r = await fetch(`${base}/models`, {
    headers: { Authorization: `Bearer ${apiKey || ''}` },
  });
  const t = await r.text();
  if (!r.ok) throw httpErr(r.status, extractErr(t, r.status));
  return { models: extractModelIds(JSON.parse(t)) };
}

const MOCK_REPLIES = [
  ['deadpan', 'Mm. You called? ...Fine, I am listening. Make it quick.'],
  ['shock', 'Eh?! That is... actually surprising. Say that again.'],
  ['blush', 'Hah? That was almost smooth. ...Whatever.'],
  ['chew', '*chewing candy* Mm-hm. Uh-huh. I hear you.'],
  ['shy', '...Do not stare like that. It is weird.'],
  ['deadpan', 'That sounds like effort. I will pass... probably.'],
];
let mockIdx = 0;

/* Keyword-aware offline replies so the Mock provider feels alive while testing. */
function mockReplyFor(messages) {
  const list = Array.isArray(messages) ? messages : [];
  let last = '';
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i] && list[i].role === 'user') { last = String(list[i].content || '').toLowerCase(); break; }
  }
  const say = (emo, text) => `[emotion:${emo}]` + text;
  if (/(^|\W)(hi|hello|hey|hola|yo)(\W|$)/.test(last)) {
    return say('blush', 'Hey... you actually showed up. *looks away* ...Hi.');
  }
  if (/how are you|how's it going|como estas|cómo estás/.test(last)) {
    return say('deadpan', 'Alive. Barely. ...You?');
  }
  if (/\bjoke\b|funny|chiste/.test(last)) {
    return say('shock', 'A joke? ...Fine. Why did the snowman get kicked out? He gave everyone the cold shoulder.');
  }
  if (/cheer|sad|an[ií]mame|feel better|bad day/.test(last)) {
    return say('shy', '*sighs* ...You are doing better than you think. Do not make me say it twice.');
  }
  if (/what are you doing|qué haces|que haces/.test(last)) {
    return say('chew', '*chewing candy* Nothing. Resting. ...What does it look like?');
  }
  if (/\b(bye|goodnight|good night|adiós|adios)\b/.test(last)) {
    return say('deadpan', 'Leaving already? ...Go on then. Sleep well or whatever.');
  }
  const [emo, text] = MOCK_REPLIES[mockIdx++ % MOCK_REPLIES.length];
  return `[emotion:${emo}]` + text;
}

// split a data URL into { mediaType, base64 }
function parseDataUrl(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  return m ? { mediaType: m[1], base64: m[2] } : null;
}

async function chatCompletion(opts) {
  let { provider, apiKey, model, baseUrl } = opts;
  const { system, messages, imageUrl, maxTokens = 120, temperature = 0.9 } = opts;
  // vision requests need headroom: reasoning models spend tokens analyzing the image
  const tokenBudget = imageUrl ? Math.max(Number(maxTokens) || 120, 500) : maxTokens;

  // optional server-side provider: credentials resolved from env vars only
  if (provider === 'free') {
    if (!FREE_PROVIDER.apiKey) {
      throw httpErr(503, 'built-in provider is not configured — set FREE_PROVIDER_API_KEY or pick another provider');
    }
    provider = 'openai';
    baseUrl = FREE_PROVIDER.baseUrl;
    apiKey = FREE_PROVIDER.apiKey;
    if (!model || !String(model).trim()) model = FREE_PROVIDER.model;
  }

  if (provider === 'mock') {
    await new Promise((r) => setTimeout(r, 600));
    return mockReplyFor(messages);
  }

  if (!model) throw httpErr(400, 'no model selected — pick one in the settings panel');

  if (provider === 'anthropic') {
    const base = normalizeBase(baseUrl, provider);
    const body = {
      model,
      max_tokens: Math.max(16, Number(tokenBudget) || 120),
      temperature,
      system: system || undefined,
      messages: (messages || [])
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m, i, arr) => {
          if (imageUrl && i === arr.length - 1 && m.role === 'user') {
            const img = parseDataUrl(imageUrl);
            return img ? {
              role: 'user',
              content: [
                { type: 'image', source: { type: 'base64', media_type: img.mediaType, data: img.base64 } },
                { type: 'text', text: String(m.content) },
              ],
            } : m;
          }
          return { role: m.role, content: String(m.content) };
        }),
    };
    const r = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    });
    const t = await r.text();
    if (!r.ok) throw httpErr(r.status, extractErr(t, r.status));
    const j = JSON.parse(t);
    return (j.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();
  }

  // openai-compatible
  const base = normalizeBase(baseUrl, provider);
  const body = {
    model,
    max_tokens: Math.max(16, Number(tokenBudget) || 120),
    temperature,
    messages: [
      { role: 'system', content: system || '' },
      ...(messages || [])
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .map((m, i, arr) => {
          if (imageUrl && i === arr.length - 1 && m.role === 'user') {
            const img = parseDataUrl(imageUrl);
            if (img) {
              return {
                role: 'user',
                content: [
                  { type: 'image_url', image_url: { url: imageUrl } },
                  { type: 'text', text: String(m.content) },
                ],
              };
            }
          }
          return { role: m.role, content: String(m.content) };
        }),
    ],
  };
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      Authorization: `Bearer ${apiKey || ''}`,
    },
    body: JSON.stringify(body),
  });
  const t = await r.text();
  if (!r.ok) throw httpErr(r.status, extractErr(t, r.status));
  const j = JSON.parse(t);
  return (j.choices?.[0]?.message?.content || '').trim();
}

/* ---------------- bring-your-own-model import ---------------- */

function toModelDir(absDir) {
  const rel = path.relative(ROOT, absDir);
  if (!rel) return '.';
  if (path.isAbsolute(rel)) return absDir; // different drive (Windows) — keep absolute
  return rel.split(path.sep).join('/');
}

function publicScan(scan) {
  const out = { ...scan };
  delete out.dir;
  return out;
}

/* ---------------- http server ---------------- */

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://localhost');
    const p = u.pathname;
    if (!p.startsWith('/models/') && !p.startsWith('/vendor/')) console.log('[http]', req.method, req.url);

    // ---- API: health snapshot ----
    if (p === '/api/health' && req.method === 'GET') {
      const chars = await loadCharacters();
      return sendJSON(res, 200, {
        ok: true,
        name: 'PetCompanionLive2D',
        version: require('./package.json').version,
        characters: chars.length,
        modelsReady: chars.filter(modelReady).length,
        portraits: chars.filter((c) => portraitUrl(c)).length,
        freeProvider: !!FREE_PROVIDER.apiKey,
      });
    }

    // ---- API: character list (enriched with model/portrait availability) ----
    if (p === '/api/characters' && req.method === 'GET') {
      const chars = await loadCharacters();
      return sendJSON(res, 200, chars.map(enrichCharacter));
    }

    // ---- bundled fallback portraits: /avatars/<id>.png ----
    const av = p.match(/^\/avatars\/([a-z0-9_-]+)\.png$/i);
    if (av && req.method === 'GET') {
      const id = av[1];
      const abs = path.join(SHOT_DIR, `avatar-${id}.png`);
      if (!isInside(path.resolve(SHOT_DIR), abs)) return sendJSON(res, 403, { error: 'forbidden' });
      if (await serveFile(res, abs)) return;
      return sendJSON(res, 404, { error: 'portrait not found' });
    }

    // ---- API: scan a local Live2D model folder (no files are written) ----
    if (p === '/api/models/scan' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req)); } catch { return sendJSON(res, 400, { error: 'invalid JSON body' }); }
      try {
        const scan = live2dImport.scanModel(body.path, { modelFile: body.modelFile });
        const proposed = live2dImport.buildCharacterManifest(scan, { id: scan.suggestedId, name: scan.name });
        proposed.modelDir = toModelDir(scan.dir);
        return sendJSON(res, 200, { ok: true, scan: publicScan(scan), proposed });
      } catch (e) {
        if (e.extra && e.extra.needPick) {
          return sendJSON(res, 200, { ok: true, needPick: true, candidates: e.extra.candidates });
        }
        return sendJSON(res, e.status || 400, { error: e.message, ...(e.extra || {}) });
      }
    }

    // ---- API: import a local Live2D model as a new character manifest ----
    if (p === '/api/models/import' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req)); } catch { return sendJSON(res, 400, { error: 'invalid JSON body' }); }
      try {
        const scan = live2dImport.scanModel(body.path, { modelFile: body.modelFile });
        const chars = await loadCharacters();
        const ids = new Set(chars.map((c) => c.id));
        let id = live2dImport.slugify(body.id || scan.suggestedId) || 'custom-model';
        if (ids.has(id)) {
          let n = 2;
          while (ids.has(`${id}-${n}`)) n++;
          id = `${id}-${n}`;
        }
        const name = String(body.name || scan.name || 'My Companion').trim().slice(0, 60) || 'My Companion';
        const manifest = live2dImport.buildCharacterManifest(scan, { id, name });
        manifest.modelDir = toModelDir(scan.dir);
        manifest.modelFile = scan.modelFile;
        live2dImport.applyOverrides(manifest, body.overrides);
        await fsp.writeFile(path.join(CHAR_DIR, `${id}.json`), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
        return sendJSON(res, 200, {
          ok: true,
          character: enrichCharacter(manifest),
          summary: { expressions: scan.expressions.length, motionGroups: scan.motionGroups.length, warnings: scan.warnings }
        });
      } catch (e) {
        return sendJSON(res, e.status || 400, { error: e.message, ...(e.extra || {}) });
      }
    }

    // ---- API: remove an imported character (built-ins are protected) ----
    if (p === '/api/characters/remove' && req.method === 'POST') {
      let body;
      try { body = JSON.parse(await readBody(req)); } catch { return sendJSON(res, 400, { error: 'invalid JSON body' }); }
      const id = String(body.id || '');
      if (!/^[a-z0-9_-]+$/i.test(id)) return sendJSON(res, 400, { error: 'invalid character id' });
      const chars = await loadCharacters();
      const cfg = chars.find((c) => c.id === id);
      if (!cfg) return sendJSON(res, 404, { error: `unknown character "${id}"` });
      if (cfg.autoImported !== true) return sendJSON(res, 403, { error: 'built-in characters cannot be removed' });
      const target = path.join(CHAR_DIR, `${id}.json`);
      if (!isInside(path.resolve(CHAR_DIR), path.resolve(target))) return sendJSON(res, 403, { error: 'forbidden' });
      await fsp.unlink(target);
      return sendJSON(res, 200, { ok: true, removed: id });
    }

    // ---- API: fetch model list from provider ----
    if (p === '/api/models' && req.method === 'GET') {
      const provider = u.searchParams.get('provider') || 'openai';
      try {
        const out = await listModels({
          provider,
          baseUrl: u.searchParams.get('baseUrl'),
          apiKey: u.searchParams.get('apiKey'),
        });
        return sendJSON(res, 200, out);
      } catch (e) {
        return sendJSON(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
      }
    }

    // ---- API: chat completion proxy ----
    if (p === '/api/chat' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return sendJSON(res, 400, { error: 'invalid JSON body' });
      }
      try {
        const text = await chatCompletion(body);
        return sendJSON(res, 200, { text });
      } catch (e) {
        return sendJSON(res, e.status && e.status >= 400 ? e.status : 502, { error: e.message });
      }
    }

    // ---- API: save a character preview image (data URL -> preview.png) ----
    if (p === '/api/characters/preview' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch {
        return sendJSON(res, 400, { error: 'invalid JSON body' });
      }
      const id = String(body.id || '');
      const chars = await loadCharacters();
      const cfg = chars.find((c) => c.id === id);
      if (!cfg) return sendJSON(res, 404, { error: `unknown character "${id}"` });
      const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(body.dataUrl || ''));
      if (!m) return sendJSON(res, 400, { error: 'invalid image data URL' });
      const baseDir = path.isAbsolute(cfg.modelDir) ? cfg.modelDir : path.resolve(ROOT, cfg.modelDir);
      const fileName = 'preview.png';
      await fsp.writeFile(path.join(baseDir, fileName), Buffer.from(m[2], 'base64'));
      cfg.previewImage = fileName;
      await fsp.writeFile(path.join(CHAR_DIR, `${id}.json`), JSON.stringify(cfg, null, 2), 'utf8');
      return sendJSON(res, 200, { ok: true, previewImage: fileName });
    }

    // ---- Live2D model files: /models/<charId>/<relative path> ----
    const m = p.match(/^\/models\/([^/]+)(\/.*)?$/);
    if (m) {
      const chars = await loadCharacters();
      const cfg = chars.find((c) => c.id === decodeURIComponent(m[1]));
      if (!cfg) return sendJSON(res, 404, { error: `unknown character "${m[1]}"` });
      const sub = decodeURIComponent((m[2] || '/'));
      // Absolute modelDir is used as-is; a relative one is resolved against the
      // app directory (so configs stay portable and do not depend on CWD).
      const baseAbs = path.isAbsolute(cfg.modelDir)
        ? path.resolve(cfg.modelDir)
        : path.resolve(ROOT, cfg.modelDir);
      const abs = path.resolve(baseAbs, '.' + sub);
      if (!isInside(baseAbs, abs)) return sendJSON(res, 403, { error: 'forbidden' });
      if (await serveFile(res, abs)) return;
      if (res.writableEnded || res.destroyed) return;
      return sendJSON(res, 404, { error: `not found: ${sub}` });
    }

    // ---- static frontend ----
    const rel = p === '/' ? '/index.html' : p;
    const baseAbs = path.resolve(PUBLIC_DIR);
    const abs = path.resolve(baseAbs, '.' + rel);
    if (!isInside(baseAbs, abs)) return sendJSON(res, 403, { error: 'forbidden' });
    if (await serveFile(res, abs)) return;
    if (res.headersSent || res.writableEnded) return;
    return sendJSON(res, 404, { error: 'not found' });
  } catch (e) {
    const stack = String(e.stack || '').split('\n').slice(1, 4).join(' <- ');
    console.error('[server] error on', req.method, req.url, '-', e.message,
      '| headersSent:', res.headersSent, '| stack:', stack);
    if (!res.headersSent) sendJSON(res, 500, { error: e.message });
    else try { res.end(); } catch { /* ignore */ }
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`[server] port ${PORT} already in use — assuming the app is already running`);
    return;
  }
  throw e;
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log('');
    console.log('  ──────────────────────────────────────────────');
    console.log(`   Live2D VTuber app  →  http://localhost:${PORT}`);
    console.log('  ──────────────────────────────────────────────');
    console.log('');
  });
}

module.exports = { server, PORT, PUBLIC_DIR };
