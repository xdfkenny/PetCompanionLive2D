'use strict';
/*
 * Local stub for testing the app's AI proxy paths without real API keys.
 *   node test/stub-provider.js          (port 9991)
 *
 * OpenAI-compatible:  POST /v1/chat/completions, GET /v1/models
 * Anthropic:          POST /v1/messages,        GET /v1/models
 */
const http = require('http');

const PORT = Number(process.env.PORT || 9991);

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

const server = http.createServer(async (req, res) => {
  const body = await readBody(req);
  const route = req.url.split('?')[0];
  console.log(`[stub] ${req.method} ${req.url} auth=${req.headers.authorization || req.headers['x-api-key'] || '-'}`);

  if (route === '/v1/models' || route === '/models') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ data: [{ id: 'stub-model-a' }, { id: 'stub-model-b' }] }));
    return;
  }

  if (route === '/v1/chat/completions') {
    const parsed = JSON.parse(body || '{}');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: `[emotion:shock]OpenAI stub heard: ${parsed.messages?.slice(-1)[0]?.content || ''}` } }],
    }));
    return;
  }

  if (route === '/v1/messages') {
    const parsed = JSON.parse(body || '{}');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      content: [{ type: 'text', text: `[emotion:blush]Anthropic stub heard: ${(parsed.messages || []).slice(-1)[0]?.content || ''}` }],
    }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: { message: 'stub: unknown route ' + req.url } }));
});

server.listen(PORT, () => console.log(`[stub] provider stub on http://localhost:${PORT}`));
