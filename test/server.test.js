'use strict';
const assert = require('node:assert/strict');
const { describe, it, before, after } = require('node:test');
const http = require('node:http');
const { server } = require('../server');

let baseUrl = '';
let stubServer = null;
let stubUrl = '';

function startStub() {
  return new Promise((resolve) => {
    const s = http.createServer((req, res) => {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const body = Buffer.concat(chunks).toString('utf8');
        const route = req.url.split('?')[0];
        if (route === '/v1/models' || route === '/models') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ data: [{ id: 'stub-b' }, { id: 'stub-a' }] }));
        }
        if (route === '/v1/chat/completions') {
          const parsed = JSON.parse(body || '{}');
          const last = parsed.messages?.[parsed.messages.length - 1]?.content || '';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            choices: [{ message: { role: 'assistant', content: `[emotion:shock]OpenAI:${last}` } }],
          }));
        }
        if (route === '/v1/messages') {
          const parsed = JSON.parse(body || '{}');
          const last = parsed.messages?.[parsed.messages.length - 1]?.content || '';
          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({
            content: [{ type: 'text', text: `[emotion:blush]Anthropic:${last}` }],
          }));
        }
        res.writeHead(404);
        res.end();
      });
    });
    s.listen(0, '127.0.0.1', () => {
      const addr = s.address();
      stubServer = s;
      stubUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
}

describe('Live2D VTuber server API', () => {
  before(async () => {
    await startStub();
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((r) => server.close(r));
    await new Promise((r) => stubServer.close(r));
  });

  it('serves the character list', async () => {
    const res = await fetch(`${baseUrl}/api/characters`);
    assert.equal(res.status, 200);
    const chars = await res.json();
    assert.ok(Array.isArray(chars) && chars.length > 0);
    assert.ok(chars.every((c) => c.id && c.modelDir && c.modelFile));
  });

  it('returns mock models and mock chat responses', async () => {
    const modelsRes = await fetch(`${baseUrl}/api/models?provider=mock`);
    assert.equal(modelsRes.status, 200);
    const { models } = await modelsRes.json();
    assert.ok(models.includes('mock-shark-pro'));

    const chatRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'mock', messages: [{ role: 'user', content: 'hi' }] }),
    });
    assert.equal(chatRes.status, 200);
    const { text } = await chatRes.json();
    assert.match(text, /^\[emotion:[a-z]+\]/);
  });

  it('proxies OpenAI-compatible and Anthropic providers', async () => {
    const listRes = await fetch(`${baseUrl}/api/models?provider=openai&baseUrl=${encodeURIComponent(`${stubUrl}/v1`)}`);
    assert.equal(listRes.status, 200);
    assert.deepEqual(await listRes.json(), { models: ['stub-a', 'stub-b'] });

    const oaiRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'openai',
        baseUrl: `${stubUrl}/v1`,
        model: 'stub-a',
        messages: [{ role: 'user', content: 'hello' }],
      }),
    });
    assert.equal(oaiRes.status, 200);
    assert.deepEqual(await oaiRes.json(), { text: '[emotion:shock]OpenAI:hello' });

    const antRes = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'anthropic',
        baseUrl: stubUrl,
        model: 'stub-a',
        messages: [{ role: 'user', content: 'yo' }],
      }),
    });
    assert.equal(antRes.status, 200);
    assert.deepEqual(await antRes.json(), { text: '[emotion:blush]Anthropic:yo' });
  });

  it('rejects unconfigured free provider cleanly', async () => {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'free', messages: [{ role: 'user', content: 'test' }] }),
    });
    assert.equal(res.status, 503);
  });

  it('blocks path traversal on static routes', async () => {
    const res = await fetch(`${baseUrl}/..%2fpackage.json`);
    assert.ok(res.status === 403 || res.status === 404);
  });

  it('enriches characters with model + portrait availability', async () => {
    const res = await fetch(`${baseUrl}/api/characters`);
    assert.equal(res.status, 200);
    const chars = await res.json();
    assert.ok(chars.length > 0);
    for (const c of chars) {
      assert.equal(typeof c.modelReady, 'boolean');
      assert.ok(c.portraitUrl === null || /^\/avatars\/[a-z0-9_-]+\.png$/i.test(c.portraitUrl));
      assert.ok(c.previewUrl === null || c.previewUrl.startsWith(`/models/${encodeURIComponent(c.id)}/`));
    }
    // the bundled showcase portraits ship with the repo
    assert.ok(chars.some((c) => c.portraitUrl));
  });

  it('serves bundled fallback portraits and 404s the rest', async () => {
    const okRes = await fetch(`${baseUrl}/avatars/ellen.png`);
    assert.equal(okRes.status, 200);
    assert.match(okRes.headers.get('content-type') || '', /^image\/png/);
    const body = Buffer.from(await okRes.arrayBuffer());
    assert.ok(body.length > 1000 && body[0] === 0x89 && body[1] === 0x50); // PNG magic

    const missing = await fetch(`${baseUrl}/avatars/nobody.png`);
    assert.equal(missing.status, 404);

    const traversal = await fetch(`${baseUrl}/avatars/..%2f..%2fpackage.png`);
    assert.ok(traversal.status === 403 || traversal.status === 404);
  });

  it('mock provider answers conversation keywords in character', async () => {
    const ask = async (content) => {
      const res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: 'mock', messages: [{ role: 'user', content }] }),
      });
      assert.equal(res.status, 200);
      return (await res.json()).text;
    };
    const joke = await ask('tell me a joke');
    assert.match(joke, /^\[emotion:shock\]/);
    assert.match(joke, /cold shoulder/i);
    const hi = await ask('hello there');
    assert.match(hi, /^\[emotion:blush\]/);
    assert.match(hi, /showed up/i);
    const loop = await ask('random observation with no keyword');
    assert.match(loop, /^\[emotion:[a-z]+\]/);
  });

  it('reports a health snapshot', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const h = await res.json();
    assert.equal(h.ok, true);
    assert.ok(h.characters > 0);
    assert.equal(typeof h.modelsReady, 'number');
    assert.equal(typeof h.portraits, 'number');
    assert.ok(h.portraits > 0);
  });
});
