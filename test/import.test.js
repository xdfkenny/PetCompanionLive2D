'use strict';
/* Tests for bring-your-own Live2D model scanning, auto-mapping and the import API. */
const assert = require('node:assert/strict');
const { describe, it, before, after } = require('node:test');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const imp = require('../lib/live2d-import');
const { server } = require('../server');

const FIXTURE = path.join(__dirname, 'fixtures', 'live2d-demo');
const MULTI = path.join(__dirname, 'fixtures', 'live2d-multi');
const CHAR_DIR = path.join(__dirname, '..', 'characters');

function post(baseUrl, route, body) {
  return fetch(baseUrl + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Live2D import — scanner and deterministic mapping', () => {
  it('scans a Cubism 4 model folder and reads expressions / motions / preview', () => {
    const scan = imp.scanModel(FIXTURE);
    assert.equal(scan.modelFile, 'demo-fox.model3.json');
    assert.equal(scan.suggestedId, 'demo-fox');
    assert.equal(scan.name, 'Demo fox');
    assert.equal(scan.expressions.length, 5);
    assert.deepEqual(scan.expressions.map((e) => e.name), ['smile', 'angry', 'shy', 'shuiyin', 'special move']);
    assert.equal(scan.expressions[0].params, 1);
    assert.equal(scan.motionGroups.length, 3);
    assert.equal(scan.previewImage, 'preview.png');
    assert.equal(scan.textures, 1);
    assert.equal(scan.parameterCount, 2);
    assert.deepEqual(scan.warnings, []);
  });

  it('maps expressions to emotions, hotkeys, tap reactions, base expression and motions', () => {
    const scan = imp.scanModel(FIXTURE);
    const m = imp.buildCharacterManifest(scan, { id: 'demo-fox', name: 'Demo Fox' });
    assert.equal(m.id, 'demo-fox');
    assert.equal(m.name, 'Demo Fox');
    assert.equal(m.autoImported, true);
    assert.equal(m.defaultExpression, 'shuiyin');
    assert.equal(m.modelFile, 'demo-fox.model3.json');
    assert.equal(m.previewImage, 'preview.png');
    assert.deepEqual(m.emotions.map((e) => e.tag), ['happy', 'angry', 'shy', 'special_move']);
    assert.ok(m.emotions.every((e) => e.expression !== 'shuiyin'), 'base expression is not an emotion');
    const happy = m.emotions.find((e) => e.tag === 'happy');
    assert.equal(happy.expression, 'smile');
    assert.equal(happy.motion, 'Happy');
    assert.equal(happy.desc, 'happy, smiling and cheerful');
    const angry = m.emotions.find((e) => e.tag === 'angry');
    assert.equal(angry.expression, 'angry');
    assert.equal(angry.motion, undefined);
    assert.deepEqual(m.hotkeys, { '1': 'smile', '2': 'angry', '3': 'shy', '4': 'special move' });
    assert.deepEqual(m.tapExpressions, ['smile', 'angry', 'shy', 'special move']);
    assert.match(m.greetings.en, /Demo Fox/);
    assert.ok(m.personality.length > 40 && m.speakingStyle.length > 20);
  });

  it('synthesizes emotions from motion groups when there are no expressions', () => {
    const m = imp.buildCharacterManifest({
      dir: '/tmp/x', modelFile: 'x.model3.json', name: 'X',
      expressions: [],
      motionGroups: [{ name: 'Idle', count: 1 }, { name: 'Wave', count: 2 }, { name: 'Shy', count: 1 }, { name: 'TapBody', count: 1 }]
    }, { id: 'x', name: 'X' });
    assert.deepEqual(m.emotions.map((e) => e.tag), ['wave', 'shy']);
    assert.deepEqual(m.emotions.map((e) => e.expression), [null, null]);
    assert.deepEqual(m.emotions.map((e) => e.motion), ['Wave', 'Shy']);
    assert.deepEqual(m.hotkeys, {});
    assert.deepEqual(m.tapExpressions, []);
  });

  it('classifies common expression names and ignores watermark expressions', () => {
    assert.equal(imp.classifyExpression('Smile_01').tag, 'happy');
    assert.equal(imp.classifyExpression('angry face').tag, 'angry');
    assert.equal(imp.classifyExpression('blush').tag, 'shy');
    assert.equal(imp.classifyExpression('neutral').useForAI, false);
    assert.equal(imp.classifyExpression('shuiyin').base, true);
    assert.equal(imp.classifyExpression('hide', 'expressions/hide_watermark.exp3.json').base, true);
    assert.deepEqual(imp.classifyExpression('Mystery Pose'), { tag: 'mystery_pose', desc: 'expression "Mystery Pose"' });
  });

  it('validates AI overrides at the boundary', () => {
    const scan = imp.scanModel(FIXTURE);
    const m = imp.buildCharacterManifest(scan, { id: 'demo-fox' });
    imp.applyOverrides(m, {
      personality: 'AI personality text',
      speakingStyle: 'AI style',
      emotions: {
        smile: { tag: 'joy', desc: 'AI happy description' },
        angry: { tag: 'joy', desc: 'duplicate tag should be deduped' },
        nope: { tag: 'xxx', desc: 'unknown expression ignored' }
      }
    });
    assert.equal(m.personality, 'AI personality text');
    assert.equal(m.speakingStyle, 'AI style');
    const joy = m.emotions.find((e) => e.expression === 'smile');
    assert.equal(joy.tag, 'joy');
    assert.equal(joy.desc, 'AI happy description');
    const second = m.emotions.find((e) => e.expression === 'angry');
    assert.equal(second.tag, 'joy_2');
    assert.ok(!m.emotions.some((e) => e.tag === 'xxx'));
    assert.equal(m.emotions.length, 4);
  });

  it('reports useful errors for missing paths, missing moc3 and multi-model folders', () => {
    assert.throws(() => imp.scanModel('/definitely/not/here'), /path not found/);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'l2d-missing-'));
    try {
      fs.writeFileSync(path.join(dir, 'broken.model3.json'), JSON.stringify({ FileReferences: { Moc: 'nope.moc3', Textures: [], Expressions: [], Motions: {} } }));
      assert.throws(() => imp.scanModel(dir), /moc3/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
    assert.throws(() => imp.scanModel(MULTI), (e) => e.status === 409 && e.extra.needPick === true && e.extra.candidates.length === 2);
    const picked = imp.scanModel(MULTI, { modelFile: 'b.model3.json' });
    assert.equal(picked.modelFile, 'b.model3.json');
    const byFile = imp.scanModel(path.join(FIXTURE, 'demo-fox.model3.json'));
    assert.equal(byFile.modelFile, 'demo-fox.model3.json');
  });
});

describe('Live2D import — HTTP API', () => {
  let baseUrl = '';
  const TEST_ID = 'zz-import-demo';

  before(async () => {
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((r) => server.close(r));
    try { fs.unlinkSync(path.join(CHAR_DIR, `${TEST_ID}.json`)); } catch { /* already removed by the test */ }
  });

  it('scans, imports (with overrides), serves the model files and removes an imported character', async () => {
    // scan
    const scanRes = await post(baseUrl, '/api/models/scan', { path: FIXTURE });
    assert.equal(scanRes.status, 200);
    const scanData = await scanRes.json();
    assert.equal(scanData.ok, true);
    assert.equal(scanData.scan.modelFile, 'demo-fox.model3.json');
    assert.equal(scanData.scan.dir, undefined, 'absolute dir is not exposed in the scan payload');
    assert.equal(scanData.proposed.id, 'demo-fox');
    assert.equal(scanData.proposed.defaultExpression, 'shuiyin');
    assert.equal(scanData.proposed.emotions.length, 4);

    // scan multi-model folder → needs a pick
    const multiRes = await post(baseUrl, '/api/models/scan', { path: MULTI });
    assert.equal(multiRes.status, 200);
    const multiData = await multiRes.json();
    assert.equal(multiData.needPick, true);
    assert.deepEqual(multiData.candidates, ['a.model3.json', 'b.model3.json']);

    // bad path → 400 with a readable error
    const badRes = await post(baseUrl, '/api/models/scan', { path: '/nope/nope' });
    assert.equal(badRes.status, 400);
    assert.match((await badRes.json()).error, /path not found/);

    // import with id + name + AI overrides
    const impRes = await post(baseUrl, '/api/models/import', {
      path: FIXTURE, id: TEST_ID, name: 'Imported Demo',
      overrides: { personality: 'AI made personality', emotions: { smile: { tag: 'joy', desc: 'AI joy' } } }
    });
    assert.equal(impRes.status, 200);
    const impData = await impRes.json();
    assert.equal(impData.ok, true);
    assert.equal(impData.character.id, TEST_ID);
    assert.equal(impData.character.name, 'Imported Demo');
    assert.equal(impData.character.autoImported, true);
    assert.equal(impData.character.modelReady, true);
    assert.equal(impData.character.previewUrl, `/models/${TEST_ID}/preview.png`);
    assert.equal(impData.character.personality, 'AI made personality');
    assert.equal(impData.character.emotions[0].tag, 'joy');

    // it is on disk + listed + model files are served
    assert.ok(fs.existsSync(path.join(CHAR_DIR, `${TEST_ID}.json`)));
    const list = await (await fetch(`${baseUrl}/api/characters`)).json();
    assert.ok(list.some((c) => c.id === TEST_ID && c.autoImported && c.modelReady));
    const png = await fetch(`${baseUrl}/models/${TEST_ID}/preview.png`);
    assert.equal(png.status, 200);
    assert.match(png.headers.get('content-type') || '', /^image\/png/);
    const moc = await fetch(`${baseUrl}/models/${TEST_ID}/demo-fox.moc3`);
    assert.equal(moc.status, 200);

    // built-in characters cannot be removed
    const deny = await post(baseUrl, '/api/characters/remove', { id: 'ellen' });
    assert.equal(deny.status, 403);

    // imported characters can be removed
    const remove = await post(baseUrl, '/api/characters/remove', { id: TEST_ID });
    assert.equal(remove.status, 200);
    assert.equal(fs.existsSync(path.join(CHAR_DIR, `${TEST_ID}.json`)), false);
    const again = await post(baseUrl, '/api/characters/remove', { id: TEST_ID });
    assert.equal(again.status, 404);
  });

  it('gives a second import the same id a unique suffix', async () => {
    const first = await post(baseUrl, '/api/models/import', { path: FIXTURE, id: TEST_ID, name: 'First' });
    assert.equal(first.status, 200);
    const second = await post(baseUrl, '/api/models/import', { path: FIXTURE, id: TEST_ID, name: 'Second' });
    assert.equal(second.status, 200);
    const firstId = (await first.json()).character.id;
    const secondId = (await second.json()).character.id;
    assert.equal(firstId, TEST_ID);
    assert.equal(secondId, `${TEST_ID}-2`);
    await post(baseUrl, '/api/characters/remove', { id: firstId });
    await post(baseUrl, '/api/characters/remove', { id: secondId });
  });
});
