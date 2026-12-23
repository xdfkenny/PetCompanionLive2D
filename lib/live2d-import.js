'use strict';
/*
 * Live2D model importer — scans a Cubism 4 model folder and derives a
 * character manifest deterministically (no AI required):
 *   expressions -> emotions + hotkeys (1..9, 0) + tap reactions
 *   watermark / hide expressions -> always-on defaultExpression
 *   motion groups -> matched to emotions when their names agree
 *   no expressions at all -> emotions synthesized from non-idle motion groups
 * Optional `overrides` (from the settings UI's AI enrichment) only replace
 * personality / speakingStyle / emotion descriptions and tags.
 */

const fs = require('fs');
const path = require('path');

function importError(status, message, extra) {
  const e = new Error(message);
  e.status = status;
  if (extra) e.extra = extra;
  return e;
}

function isInside(base, target) {
  return target === base || target.startsWith(base + path.sep);
}

function safeResolve(base, rel) {
  if (typeof rel !== 'string' || !rel.trim() || rel.includes('\0')) return null;
  const clean = rel.replace(/\\/g, path.sep);
  if (path.isAbsolute(clean)) return null;
  const abs = path.resolve(base, clean);
  return isInside(base, abs) ? abs : null;
}

function slugify(s) {
  return String(s || '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
}

function norm(s) {
  return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
}

function humanName(s) {
  const t = String(s || '').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : 'My Model';
}

/* ---------------- expression classification ---------------- */

const EMOTION_RULES = [
  { tag: 'happy',     desc: 'happy, smiling and cheerful',            words: ['happy', 'smile', 'smiling', 'joy', 'joyful', 'grin', 'laugh', 'cheerful', '开心', '笑', 'feliz', 'alegre'] },
  { tag: 'excited',   desc: 'excited and hyped',                      words: ['excited', 'hype', 'hyped', 'eager', '兴奋', 'emocionado'] },
  { tag: 'sad',       desc: 'sad, down or tearful',                   words: ['sad', 'cry', 'crying', 'tear', 'tears', 'upset', 'sorrow', 'triste', '难过', '哭'] },
  { tag: 'angry',     desc: 'angry or annoyed',                       words: ['angry', 'mad', 'rage', 'annoyed', 'irritated', 'enojado', '生气'] },
  { tag: 'surprised', desc: 'surprised or shocked',                   words: ['surprise', 'surprised', 'shock', 'shocked', 'amazed', 'sorpresa', 'sorprendido', '惊讶'] },
  { tag: 'shy',       desc: 'shy, blushing or flustered',             words: ['shy', 'blush', 'blushing', 'embarrass', 'embarrassed', 'fluster', 'flustered', '害羞', '脸红'] },
  { tag: 'wink',      desc: 'playful wink',                           words: ['wink', 'winking'] },
  { tag: 'sleepy',    desc: 'sleepy, drowsy or tired',                words: ['sleep', 'sleepy', 'tired', 'yawn', 'drowsy', '困', '睡'] },
  { tag: 'love',      desc: 'loving and affectionate',                words: ['love', 'heart', 'affection', 'aww', '爱'] },
  { tag: 'confused',  desc: 'confused or puzzled',                    words: ['confus', 'puzzl', 'doubt', '疑惑'] },
  { tag: 'cool',      desc: 'cool, confident or serious',             words: ['cool', 'confident', 'smug', 'serious'] },
  { tag: 'scared',    desc: 'scared or fearful',                      words: ['scare', 'fear', 'afraid', 'panic'] },
  { tag: 'bored',     desc: 'bored or unimpressed',                   words: ['bored', 'dull', '无聊'] },
  { tag: 'thinking',  desc: 'thinking or pondering',                  words: ['think', 'thinking', 'ponder'] },
  { tag: 'disgusted', desc: 'disgusted or grossed out',               words: ['disgust', 'sick'] },
  { tag: 'smirk',     desc: 'smirking or teasing',                    words: ['smirk', 'tease'] },
  { tag: 'pout',      desc: 'pouting',                                words: ['pout'] }
];
const NEUTRAL_WORDS = ['neutral', 'normal', 'default', 'base', 'rest', 'idle'];
const BASE_RE = /shuiyin|watermark|去水印|水印|(^|_)(logo|credit|hide|hidden)(_|$)/;

function isBaseExpression(name, file) {
  return BASE_RE.test(norm(name) + '_' + norm(file));
}

function keywordsFor(tag) {
  const r = EMOTION_RULES.find((x) => x.tag === tag);
  return r ? r.words.map(norm) : [];
}

function classifyExpression(name, file) {
  const n = norm(name) || norm(file);
  if (isBaseExpression(name, file)) return { base: true };
  if (NEUTRAL_WORDS.some((w) => n === w || n.startsWith(w + '_') || n.endsWith('_' + w))) {
    return { tag: 'neutral', desc: 'neutral / resting face', neutral: true, useForAI: false };
  }
  for (const rule of EMOTION_RULES) {
    if (rule.words.some((w) => n.includes(norm(w)))) return { tag: rule.tag, desc: rule.desc };
  }
  const slug = slugify(n).replace(/-/g, '_') || 'emotion';
  return { tag: slug, desc: `expression "${name}"` };
}

function findMotionGroup(tag, motionGroups) {
  const wanted = [norm(tag), ...keywordsFor(tag)].filter((w) => w && w.length >= 3);
  for (const g of motionGroups) {
    const gn = norm(g.name);
    if (!gn || /^(idle|tap|tapbody|tap_body)$/.test(gn)) continue;
    if (wanted.some((w) => gn.includes(w) || (gn.length >= 3 && w.includes(gn)))) return g.name;
  }
  return null;
}

/* ---------------- scanning ---------------- */

function findModelCandidates(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  const direct = entries.filter((d) => d.isFile() && d.name.toLowerCase().endsWith('.model3.json')).map((d) => d.name).sort();
  if (direct.length) return direct;
  const out = [];
  (function walk(current, depth, rel) {
    if (depth > 3 || out.length >= 20) return;
    let list;
    try { list = fs.readdirSync(current, { withFileTypes: true }); } catch { return; }
    for (const d of list.sort((a, b) => a.name.localeCompare(b.name))) {
      if (d.name.startsWith('.') || d.name === 'node_modules') continue;
      if (d.isDirectory()) walk(path.join(current, d.name), depth + 1, rel + d.name + '/');
      else if (d.isFile() && d.name.toLowerCase().endsWith('.model3.json')) out.push(rel + d.name);
    }
  })(dir, 0, '');
  return out;
}

function findPreviewImage(dir, baseName) {
  const folder = path.basename(dir);
  const names = ['preview.png', 'preview.jpg', 'preview.jpeg', 'preview.webp', 'icon.png', 'icon.jpg', 'avatar.png',
    `${baseName}.png`, `${baseName}.jpg`, `${baseName}.webp`, `${folder}.png`, `${folder}.jpg`, `${folder}.webp`];
  const seen = new Set();
  for (const n of names) {
    if (seen.has(n.toLowerCase())) continue;
    seen.add(n.toLowerCase());
    const abs = safeResolve(dir, n);
    if (abs && fs.existsSync(abs) && fs.statSync(abs).isFile()) return n;
  }
  return null;
}

function scanModel(inputPath, opts = {}) {
  const raw = String(inputPath || '').trim();
  if (!raw) throw importError(400, 'path is required');
  const abs = path.resolve(raw);
  let stat;
  try { stat = fs.statSync(abs); } catch { throw importError(400, `path not found: ${abs}`); }

  let dir;
  let requestedFile = '';
  if (stat.isFile()) {
    if (!abs.toLowerCase().endsWith('.model3.json')) throw importError(400, 'the file must be a *.model3.json');
    dir = path.dirname(abs);
    requestedFile = path.basename(abs);
  } else if (stat.isDirectory()) {
    dir = abs;
  } else {
    throw importError(400, 'path must be a folder or a *.model3.json file');
  }

  const candidates = findModelCandidates(dir);
  if (!candidates.length) throw importError(400, 'no *.model3.json found in this folder');

  let modelFile = requestedFile || (opts.modelFile ? String(opts.modelFile).replace(/\\/g, '/') : '');
  if (!modelFile) {
    if (candidates.length === 1) modelFile = candidates[0];
    else throw importError(409, `found ${candidates.length} models in this folder — pick one`, { needPick: true, candidates });
  }
  if (!candidates.includes(modelFile)) throw importError(400, `model file not found: ${modelFile}`);

  const modelAbs = safeResolve(dir, modelFile);
  if (!modelAbs || !fs.existsSync(modelAbs)) throw importError(400, `model file not found: ${modelFile}`);
  let model3;
  try { model3 = JSON.parse(fs.readFileSync(modelAbs, 'utf8')); } catch (e) {
    throw importError(400, `could not parse ${modelFile}: ${e.message}`);
  }
  const refs = (model3 && typeof model3.FileReferences === 'object' && model3.FileReferences) || {};
  const warnings = [];

  // .moc3 is required for the model to load at all
  const moc = typeof refs.Moc === 'string' ? refs.Moc : '';
  const mocAbs = moc ? safeResolve(dir, moc) : null;
  if (!mocAbs || !fs.existsSync(mocAbs)) {
    throw importError(400, `the .moc3 referenced by ${modelFile} was not found (${moc || 'missing FileReferences.Moc'})`);
  }

  const textures = Array.isArray(refs.Textures) ? refs.Textures.filter((t) => typeof t === 'string') : [];
  for (const t of textures) {
    const ta = safeResolve(dir, t);
    if (!ta || !fs.existsSync(ta)) warnings.push(`texture not found: ${t}`);
  }

  // expressions (.exp3.json)
  const expressions = [];
  const rawExprs = Array.isArray(refs.Expressions) ? refs.Expressions : [];
  for (const ex of rawExprs) {
    if (!ex || typeof ex.File !== 'string') continue;
    const fileBase = path.basename(ex.File).replace(/\.exp3\.json$/i, '');
    const name = String(ex.Name || fileBase || 'expression').trim().slice(0, 48) || 'expression';
    let params = 0;
    const absEx = safeResolve(dir, ex.File);
    if (absEx && fs.existsSync(absEx)) {
      try {
        const j = JSON.parse(fs.readFileSync(absEx, 'utf8'));
        params = Array.isArray(j.Parameters) ? j.Parameters.length : 0;
      } catch { warnings.push(`expression file unreadable: ${ex.File}`); }
    } else warnings.push(`expression file missing: ${ex.File}`);
    expressions.push({ name, file: ex.File, params });
  }

  // motion groups (.motion3.json)
  const motionGroups = [];
  const rawMotions = (refs.Motions && typeof refs.Motions === 'object') ? refs.Motions : {};
  for (const [gname, list] of Object.entries(rawMotions)) {
    const items = Array.isArray(list) ? list : [];
    let loopable = 0;
    for (const it of items) {
      if (!it || typeof it.File !== 'string') continue;
      const a = safeResolve(dir, it.File);
      if (!a || !fs.existsSync(a)) { warnings.push(`motion missing: ${it.File}`); continue; }
      try {
        const j = JSON.parse(fs.readFileSync(a, 'utf8'));
        if (j && j.Meta && Number(j.Meta.Duration) >= 3) loopable++;
      } catch { warnings.push(`motion unreadable: ${it.File}`); }
    }
    motionGroups.push({ name: gname || 'Motions', count: items.length, loopable });
  }

  // optional .cdi3.json for the parameter count
  let parameterCount = null;
  if (typeof refs.DisplayInfo === 'string') {
    const cdiAbs = safeResolve(dir, refs.DisplayInfo);
    if (cdiAbs && fs.existsSync(cdiAbs)) {
      try {
        const j = JSON.parse(fs.readFileSync(cdiAbs, 'utf8'));
        if (Array.isArray(j.Parameters)) parameterCount = j.Parameters.length;
      } catch { /* display info only feeds the count — not critical */ }
    }
  }

  const baseName = path.basename(modelFile).replace(/\.model3\.json$/i, '');
  const folderName = path.basename(dir);
  const pick = (baseName && !/^(model|index)$/i.test(baseName)) ? baseName : folderName;
  const suggestedId = slugify(pick) || 'custom-model';
  const previewImage = findPreviewImage(dir, baseName);

  const physicsAbs = typeof refs.Physics === 'string' ? safeResolve(dir, refs.Physics) : null;
  const poseAbs = typeof refs.Pose === 'string' ? safeResolve(dir, refs.Pose) : null;
  return {
    dir,
    modelFile,
    name: humanName(pick),
    suggestedId,
    expressions,
    motionGroups,
    textures: textures.length,
    hasPhysics: !!(physicsAbs && fs.existsSync(physicsAbs)),
    hasPose: !!(poseAbs && fs.existsSync(poseAbs)),
    parameterCount,
    previewImage,
    warnings: [...new Set(warnings)].slice(0, 12)
  };
}

/* ---------------- manifest builder ---------------- */

function uniqueTag(base, used) {
  let tag = base || 'emotion';
  let n = 2;
  while (used.has(tag)) tag = `${base}_${n++}`;
  used.add(tag);
  return tag;
}

function buildCharacterManifest(scan, opts = {}) {
  const id = opts.id || scan.suggestedId || 'custom-model';
  const name = String(opts.name || scan.name || 'My Companion').trim().slice(0, 60) || 'My Companion';
  const expressions = Array.isArray(scan.expressions) ? scan.expressions : [];
  const motionGroups = Array.isArray(scan.motionGroups) ? scan.motionGroups : [];
  const usedTags = new Set();
  const candidates = [];
  let baseExpression = null;

  for (const expr of expressions) {
    const cls = classifyExpression(expr.name, expr.file);
    if (cls.base) { if (!baseExpression) baseExpression = expr.name; continue; }
    const tag = uniqueTag(cls.tag, usedTags);
    const motion = cls.neutral ? null : findMotionGroup(tag, motionGroups);
    const item = { tag, expression: expr.name, desc: cls.desc };
    if (cls.useForAI === false) item.useForAI = false;
    if (cls.neutral) item.neutral = true;
    if (motion) item.motion = motion;
    candidates.push(item);
  }

  // No usable expressions: synthesize emotions from the non-idle motion groups.
  if (!candidates.length && motionGroups.length) {
    for (const g of motionGroups) {
      const gn = norm(g.name);
      if (!gn || /^(idle|tap|tapbody|tap_body)$/.test(gn)) continue;
      const cls = classifyExpression(g.name, '');
      if (cls.base) continue;
      const tag = uniqueTag(cls.tag, usedTags);
      candidates.push({ tag, expression: null, motion: g.name, desc: cls.desc });
    }
  }

  const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  const hotkeys = {};
  candidates.filter((c) => c.expression).slice(0, HOTKEYS.length).forEach((c, i) => { hotkeys[HOTKEYS[i]] = c.expression; });

  let tapPool = candidates.filter((c) => !c.neutral && c.expression).map((c) => c.expression);
  if (!tapPool.length) tapPool = candidates.filter((c) => c.expression).map((c) => c.expression);
  const tapExpressions = tapPool.slice(0, 4);

  const greetings = {
    en: `Hi! I'm ${name}. Nice to meet you~`,
    es: `¡Hola! Soy ${name}. Encantado de conocerte~`,
    zh: `嗨～我是${name}，很高兴认识你！`
  };
  const manifest = {
    id,
    name,
    role: 'custom Live2D companion',
    modelDir: scan.dir,
    modelFile: scan.modelFile,
    greeting: greetings.en,
    greetings,
    maxTokens: 120,
    temperature: 0.9,
    personality: `${name} is a friendly Live2D companion who lives on the user's desktop. Warm, curious and a little playful; enjoys chatting about everyday life, reacts to what happens on screen and always stays in character.`,
    speakingStyle: 'Short, natural, conversational replies (one to three sentences). Playful and expressive, in character; use *actions in asterisks* sparingly.',
    emotions: candidates,
    hotkeys,
    tapExpressions,
    autoImported: true,
    importedAt: new Date().toISOString(),
    autoMap: {
      expressions: expressions.length,
      motionGroups: motionGroups.length,
      baseExpression
    }
  };
  if (baseExpression) manifest.defaultExpression = baseExpression;
  if (scan.previewImage) manifest.previewImage = scan.previewImage;
  return manifest;
}

/* ---------------- optional AI overrides (validated at the boundary) ---------------- */

function applyOverrides(manifest, ov) {
  if (!ov || typeof ov !== 'object' || Array.isArray(ov)) return manifest;
  if (typeof ov.personality === 'string' && ov.personality.trim()) manifest.personality = ov.personality.trim().slice(0, 2000);
  if (typeof ov.speakingStyle === 'string' && ov.speakingStyle.trim()) manifest.speakingStyle = ov.speakingStyle.trim().slice(0, 2000);
  if (ov.emotions && typeof ov.emotions === 'object' && !Array.isArray(ov.emotions)) {
    const byExpression = new Map(manifest.emotions.filter((e) => e.expression).map((e) => [e.expression, e]));
    const used = new Set(manifest.emotions.map((e) => e.tag));
    for (const [exprName, patch] of Object.entries(ov.emotions)) {
      const target = byExpression.get(exprName);
      if (!target || !patch || typeof patch !== 'object') continue;
      if (typeof patch.desc === 'string' && patch.desc.trim()) target.desc = patch.desc.trim().slice(0, 300);
      if (typeof patch.tag === 'string') {
        const clean = slugify(patch.tag).replace(/-/g, '_').slice(0, 32);
        if (clean && clean !== target.tag) {
          used.delete(target.tag);
          target.tag = uniqueTag(clean, used);
        }
      }
    }
  }
  return manifest;
}

module.exports = {
  importError,
  slugify,
  classifyExpression,
  findMotionGroup,
  findModelCandidates,
  scanModel,
  buildCharacterManifest,
  applyOverrides
};
