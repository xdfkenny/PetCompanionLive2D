'use strict';
/* Settings window: edits the shared settings and broadcasts every change
   to the companion window over a BroadcastChannel. */

const SKEY = 'live2d-vtuber-settings';
let settings = (() => {
  try { return JSON.parse(localStorage.getItem(SKEY) || '{}'); } catch { return {}; }
})();

const channel = ('BroadcastChannel' in window) ? new BroadcastChannel('vtuber-settings') : null;

function save() {
  settings = {
    provider: $('#provider').value,
    baseUrl: $('#base-url').value,
    apiKey: $('#api-key').value,
    model: $('#model').value,
    character: window.__selectedCharacter || settings.character,
    mood: $('#mood').value,
    length: $('#length').value,
    zoom: $('#zoom').value,
    lang: $('#lang').value,
    watch: $('#watch').value,
  };
  localStorage.setItem(SKEY, JSON.stringify(settings));
  if (channel) channel.postMessage({ type: 'settings-updated' });
}

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------- i18n (settings labels) ---------------- */

const I18N = {
  en: {
    settings: 'AI Settings', provider: 'Provider', free: 'Free ✨ (default)',
    openai: 'OpenAI-compatible', anthropic: 'Anthropic', mock: 'Mock (offline test)',
    baseUrl: 'API base URL', apiKey: 'API key', fetchModels: 'Fetch models',
    model: 'Model', modelHint: '(fetched from the API — or type one)',
    character: 'Character', mood: 'Mood (extra personality)', length: 'Answer length',
    view: 'View', language: 'Language',
    moodNormal: 'Normal', moodHappy: 'Happy', moodSad: 'Sad', moodAngry: 'Angry',
    moodBored: 'Bored', moodHot: 'Hot (in heat)', moodSleepy: 'Sleepy', moodExcited: 'Excited',
    lenShort: 'Short', lenMedium: 'Medium', lenLong: 'Long',
    viewFull: 'Full body', viewHalf: 'Half body', viewBust: 'Bust up', viewFace: 'Face close-up',
    langAuto: 'Auto (match user)', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: 'Watch my screen', watchOn: 'On — comments on what you do', watchOff: 'Off',
    noteLive: 'Changes apply instantly in the companion window.',
    fetching: 'Fetching models…',
    portrait: 'Portrait',
    charSummary: (ready, total) => `${ready} of ${total} Live2D models installed — the rest open in portrait mode.`,
    importTitle: 'Add your own Live2D model', importTag: 'optional',
    importHelp: 'Point to a folder with a Cubism 4 *.model3.json (plus its .moc3, textures, expressions and motions). Expressions, hotkeys and emotions are mapped automatically.',
    importPh: '/path/to/your-model-folder', importBrowse: 'Browse…', importScan: 'Scan', importName: 'Character name',
    importAdd: 'Add character', importCancel: 'Cancel',
    importAi: 'Use my AI settings above (same API key/model) to write personality + emotion descriptions',
    importScanning: 'Scanning model…', importNotFound: 'Path is required',
    importPick: (n) => `Found ${n} models in this folder — pick one:`,
    importInvalid: 'Scan failed: ', importSummary: (e, m, x) => `${e} expressions · ${m} motion groups · ${x} textures`,
    importNoExpressions: 'No expressions found — emotions will be derived from motion groups.',
    importBase: (name) => `Always-on base: ${name}`, importTap: (n) => `${n} tap reactions`,
    importAdding: 'Adding…', importAdded: 'Added and selected — open the companion window to meet them:',
    importErr: 'Import failed: ',
    importAiWorking: 'Asking your AI for personality + descriptions…',
    importAiSkipped: (msg) => `AI enrichment skipped (${msg}) — using the local mapping.`,
    importBrowseOnly: 'Folder picker is only available in the desktop app — paste the path instead.',
  },
  es: {
    settings: 'Ajustes de IA', provider: 'Proveedor', free: 'Gratis ✨ (predeterminado)',
    openai: 'Compatible con OpenAI', anthropic: 'Anthropic', mock: 'Simulación (sin conexión)',
    baseUrl: 'URL base de la API', apiKey: 'Clave API', fetchModels: 'Obtener modelos',
    model: 'Modelo', modelHint: '(se obtiene de la API — o escribe uno)',
    character: 'Personaje', mood: 'Ánimo (personalidad extra)', length: 'Longitud de respuesta',
    view: 'Vista', language: 'Idioma',
    moodNormal: 'Normal', moodHappy: 'Feliz', moodSad: 'Triste', moodAngry: 'Enfadado',
    moodBored: 'Aburrido', moodHot: 'Caliente (celo)', moodSleepy: 'Somnoliento', moodExcited: 'Emocionado',
    lenShort: 'Corto', lenMedium: 'Medio', lenLong: 'Largo',
    viewFull: 'Cuerpo completo', viewHalf: 'Medio cuerpo', viewBust: 'Busto', viewFace: 'Primer plano de la cara',
    langAuto: 'Automático (según el usuario)', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: 'Ver mi pantalla', watchOn: 'Activado — comenta lo que haces', watchOff: 'Desactivado',
    noteLive: 'Los cambios se aplican al instante en la ventana compañera.',
    fetching: 'Obteniendo modelos…',
    portrait: 'Retrato',
    charSummary: (ready, total) => `${ready} de ${total} modelos Live2D instalados — el resto se abre en modo retrato.`,
    importTitle: 'Añade tu propio modelo Live2D', importTag: 'opcional',
    importHelp: 'Elige una carpeta con un *.model3.json de Cubism 4 (con su .moc3, texturas, expresiones y movimientos). Las expresiones, teclas rápidas y emociones se asignan automáticamente.',
    importPh: '/ruta/a/tu-carpeta-de-modelo', importBrowse: 'Examinar…', importScan: 'Escanear', importName: 'Nombre del personaje',
    importAdd: 'Añadir personaje', importCancel: 'Cancelar',
    importAi: 'Usar mis ajustes de IA de arriba (misma clave API/modelo) para escribir personalidad + descripciones de emociones',
    importScanning: 'Escaneando modelo…', importNotFound: 'Falta la ruta',
    importPick: (n) => `Se encontraron ${n} modelos en la carpeta — elige uno:`,
    importInvalid: 'Error al escanear: ', importSummary: (e, m, x) => `${e} expresiones · ${m} grupos de movimiento · ${x} texturas`,
    importNoExpressions: 'No hay expresiones — las emociones saldrán de los grupos de movimiento.',
    importBase: (name) => `Base siempre activa: ${name}`, importTap: (n) => `${n} reacciones al tocar`,
    importAdding: 'Añadiendo…', importAdded: 'Añadido y seleccionado — abre la ventana compañera para conocerle:',
    importErr: 'Error al importar: ',
    importAiWorking: 'Pidiendo a tu IA personalidad + descripciones…',
    importAiSkipped: (msg) => `Mejora con IA omitida (${msg}) — usando el mapeo local.`,
    importBrowseOnly: 'El selector de carpetas solo está en la app de escritorio — pega la ruta.',
  },
  zh: {
    settings: 'AI 设置', provider: '提供商', free: '免费 ✨（默认）',
    openai: 'OpenAI 兼容', anthropic: 'Anthropic', mock: '离线测试',
    baseUrl: 'API 地址', apiKey: 'API 密钥', fetchModels: '获取模型列表',
    model: '模型', modelHint: '（从 API 获取——或手动输入）',
    character: '角色', mood: '情绪（额外性格）', length: '回复长度',
    view: '视角', language: '语言',
    moodNormal: '正常', moodHappy: '开心', moodSad: '难过', moodAngry: '生气',
    moodBored: '无聊', moodHot: '发情', moodSleepy: '困倦', moodExcited: '兴奋',
    lenShort: '短', lenMedium: '中', lenLong: '长',
    viewFull: '全身', viewHalf: '半身', viewBust: '胸部以上', viewFace: '脸部特写',
    langAuto: '自动（跟随用户）', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: '观察我的屏幕', watchOn: '开——评论你正在做的事', watchOff: '关',
    noteLive: '更改会立即应用到同伴窗口。',
    fetching: '正在获取模型…',
    portrait: '立绘',
    charSummary: (ready, total) => `已安装 ${ready}/${total} 个 Live2D 模型——其余以立绘模式打开。`,
    importTitle: '添加你自己的 Live2D 模型', importTag: '可选',
    importHelp: '选择包含 Cubism 4 *.model3.json 的文件夹（连同 .moc3、贴图、表情和动作）。表情、快捷键和情绪会自动映射。',
    importPh: '/你的模型文件夹路径', importBrowse: '浏览…', importScan: '扫描', importName: '角色名称',
    importAdd: '添加角色', importCancel: '取消',
    importAi: '使用上方 AI 设置（同一 API 密钥/模型）生成性格和情绪描述',
    importScanning: '正在扫描模型…', importNotFound: '需要路径',
    importPick: (n) => `找到 ${n} 个模型——请选择：`,
    importInvalid: '扫描失败：', importSummary: (e, m, x) => `${e} 个表情 · ${m} 个动作组 · ${x} 张贴图`,
    importNoExpressions: '未找到表情——情绪将根据动作组生成。',
    importBase: (name) => `常驻基础表情：${name}`, importTap: (n) => `${n} 个点击反应`,
    importAdding: '正在添加…', importAdded: '已添加并选中——打开同伴窗口看看吧：',
    importErr: '导入失败：',
    importAiWorking: '正在请求 AI 生成性格与描述…',
    importAiSkipped: (msg) => `已跳过 AI 增强（${msg}）——使用本地映射。`,
    importBrowseOnly: '文件夹选择器仅在桌面应用中可用——请直接粘贴路径。',
  },
};

function tt(key, ...args) {
  const t = I18N[settings.lang] || I18N.en;
  const v = t[key] != null ? t[key] : I18N.en[key];
  return typeof v === 'function' ? v(...args) : v;
}

function applyI18n() {
  const t = I18N[settings.lang] || I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    const v = t[k] != null ? t[k] : I18N.en[k];
    if (typeof v !== 'function' && v != null) el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
    const k = el.getAttribute('data-i18n-ph');
    const v = t[k] != null ? t[k] : I18N.en[k];
    if (typeof v !== 'function' && v != null) el.placeholder = v;
  });
}

/* ---------------- character image grid ---------------- */

async function buildCharGrid() {
  const grid = $('#char-grid');
  grid.innerHTML = '';
  let chars = [];
  try {
    chars = await (await fetch('/api/characters')).json();
  } catch { /* leave empty */ }
  const readyCount = chars.filter((c) => c.modelReady).length;
  const summary = $('#char-summary');
  if (summary && chars.length) summary.textContent = tt('charSummary', readyCount, chars.length);
  for (const c of chars) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'char-card' + (settings.character === c.id ? ' active' : '');
    card.dataset.id = c.id;
    const img = document.createElement('img');
    img.src = c.previewUrl || c.portraitUrl || ('/avatars/' + encodeURIComponent(c.id) + '.png');
    img.alt = c.name || c.id;
    img.loading = 'lazy';
    img.onerror = () => {
      // preview.png missing from the model folder → fall back to the bundled portrait
      if (c.portraitUrl && !img.src.endsWith(c.portraitUrl)) img.src = c.portraitUrl;
      else img.style.visibility = 'hidden';
    };
    const badge = document.createElement('span');
    badge.className = 'char-badge' + (c.modelReady ? ' ready' : '');
    badge.textContent = c.modelReady ? 'Live2D' : tt('portrait');
    const thumb = document.createElement('div');
    thumb.className = 'char-thumb';
    thumb.appendChild(img);
    const name = document.createElement('span');
    name.textContent = c.name || c.id;
    card.appendChild(thumb);
    card.appendChild(badge);
    card.appendChild(name);
    card.addEventListener('click', () => {
      settings.character = c.id;
      window.__selectedCharacter = c.id;
      localStorage.setItem(SKEY, JSON.stringify(settings));
      grid.querySelectorAll('.char-card').forEach((el) => el.classList.remove('active'));
      card.classList.add('active');
      if (channel) channel.postMessage({ type: 'settings-updated' });
    });
    grid.appendChild(card);
  }
}

/* ---------------- bring your own Live2D model ---------------- */

let importState = null; // { path, modelFile, scan, proposed }

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined && text !== null) n.textContent = text;
  return n;
}

function setImportStatus(text, kind) {
  const s = $('#import-status');
  if (!s) return;
  s.textContent = text || '';
  s.className = 'import-status' + (kind ? ' ' + kind : '');
}

function resetImport(keepPath) {
  importState = null;
  const res = $('#import-result');
  if (res) res.hidden = true;
  const cand = $('#import-candidates');
  if (cand) { cand.hidden = true; cand.textContent = ''; }
  if (!keepPath) { const p = $('#import-path'); if (p) p.value = ''; }
}

function renderCandidates(candidates, path) {
  const box = $('#import-candidates');
  box.textContent = '';
  box.hidden = false;
  const sel = el('select');
  sel.id = 'import-candidate';
  sel.setAttribute('aria-label', 'Model file');
  for (const c of candidates) {
    const o = el('option', '', c);
    o.value = c;
    sel.appendChild(o);
  }
  const btn = el('button', 'import-btn primary', tt('importScan'));
  btn.type = 'button';
  btn.addEventListener('click', () => scanImport(path, sel.value));
  box.appendChild(sel);
  box.appendChild(btn);
}

async function scanImport(pathOverride, modelFile) {
  const input = $('#import-path');
  const p = String(pathOverride !== undefined && pathOverride !== null ? pathOverride : (input.value || '')).trim();
  if (p) input.value = p;
  if (!p) { setImportStatus(tt('importNotFound'), 'err'); return; }
  setImportStatus(tt('importScanning'));
  const btn = $('#import-scan');
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/api/models/scan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: p, modelFile: modelFile || undefined }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      resetImport(true);
      setImportStatus(tt('importInvalid') + (data.error || ('HTTP ' + r.status)), 'err');
      return;
    }
    if (data.needPick) {
      importState = null;
      $('#import-result').hidden = true;
      renderCandidates(data.candidates || [], p);
      setImportStatus(tt('importPick', (data.candidates || []).length));
      return;
    }
    $('#import-candidates').hidden = true;
    importState = { path: p, modelFile: data.scan.modelFile, scan: data.scan, proposed: data.proposed };
    renderImportPreview();
    setImportStatus('');
  } catch (e) {
    resetImport(true);
    setImportStatus(tt('importInvalid') + e.message, 'err');
  } finally {
    if (btn) btn.disabled = false;
  }
}

function renderImportPreview() {
  if (!importState) return;
  const { scan, proposed } = importState;
  const meta = $('#import-meta');
  meta.textContent = '';
  meta.appendChild(el('div', '', scan.modelFile));
  meta.appendChild(el('div', '', tt('importSummary', scan.expressions.length, scan.motionGroups.length, scan.textures)));
  if (scan.warnings && scan.warnings.length) meta.appendChild(el('div', 'import-warn', scan.warnings.slice(0, 4).join(' · ')));

  $('#import-name').value = proposed.name || '';

  const map = $('#import-mapping');
  map.textContent = '';
  const emotions = proposed.emotions || [];
  if (!emotions.length) map.appendChild(el('span', 'import-warn', tt('importNoExpressions')));
  const hotkeys = proposed.hotkeys || {};
  for (const e of emotions) {
    const key = Object.keys(hotkeys).find((k) => hotkeys[k] === e.expression);
    const chip = el('span', 'map-chip' + (e.motion ? ' motion' : ''));
    chip.appendChild(el('b', '', e.tag));
    chip.appendChild(document.createTextNode(' ' + (e.expression || e.motion || '')));
    if (key) chip.appendChild(document.createTextNode(' [' + key + ']'));
    if (e.motion) chip.appendChild(document.createTextNode(' ▸ ' + e.motion));
    chip.title = e.desc || '';
    map.appendChild(chip);
  }
  if (proposed.defaultExpression) map.appendChild(el('span', 'map-chip base', tt('importBase', proposed.defaultExpression)));
  if (proposed.tapExpressions && proposed.tapExpressions.length) map.appendChild(el('span', 'map-chip', tt('importTap', proposed.tapExpressions.length)));

  $('#import-result').hidden = false;
}

function parseAIJson(text) {
  const s = String(text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('AI reply was not JSON');
  return JSON.parse(s.slice(a, b + 1));
}

/* Optional AI enrichment: reuses the provider / API key / model configured above.
   Only expression names and deterministic tags are sent; nothing else leaves the app. */
async function aiEnrich(proposed) {
  const provider = $('#provider').value;
  if (provider === 'mock') throw new Error('Mock provider cannot write descriptions');
  const exprEmotions = (proposed.emotions || []).filter((e) => e.expression);
  if (!exprEmotions.length) throw new Error('no expressions to describe');
  const names = exprEmotions.map((e) => e.expression);
  const system = 'You write metadata for a Live2D desktop companion. Reply with ONLY minified JSON (no markdown, no prose). ' +
    'Schema: {"personality":"1-3 sentences","speakingStyle":"1-2 sentences","emotions":{"<expressionName>":{"tag":"short_snake_case_tag","desc":"short English description for an AI to act out"}}}. ' +
    'Use exactly these expressionName keys: ' + JSON.stringify(names) + '. ' +
    'Existing deterministic tags (you may improve them): ' + JSON.stringify(Object.fromEntries(exprEmotions.map((e) => [e.expression, e.tag]))) + '. ' +
    'Tags must be unique lowercase snake_case. Do not add or remove expression keys.';
  const isFree = provider === 'free';
  const payload = {
    provider,
    baseUrl: isFree ? '' : $('#base-url').value.trim(),
    apiKey: isFree ? '' : $('#api-key').value.trim(),
    model: isFree ? '' : $('#model').value.trim(),
    system,
    messages: [{ role: 'user', content: 'Character name: ' + (proposed.name || 'Companion') + '. Write the JSON now.' }],
    maxTokens: 700,
    temperature: 0.4,
  };
  const r = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
  const j = parseAIJson(data.text);
  const ov = {};
  if (typeof j.personality === 'string' && j.personality.trim()) ov.personality = j.personality.trim();
  if (typeof j.speakingStyle === 'string' && j.speakingStyle.trim()) ov.speakingStyle = j.speakingStyle.trim();
  if (j.emotions && typeof j.emotions === 'object' && !Array.isArray(j.emotions)) {
    const map = {};
    for (const e of exprEmotions) {
      const patch = j.emotions[e.expression];
      if (!patch || typeof patch !== 'object') continue;
      const p = {};
      if (typeof patch.tag === 'string' && patch.tag.trim()) p.tag = patch.tag.trim();
      if (typeof patch.desc === 'string' && patch.desc.trim()) p.desc = patch.desc.trim();
      if (Object.keys(p).length) map[e.expression] = p;
    }
    if (Object.keys(map).length) ov.emotions = map;
  }
  if (!ov.personality && !ov.speakingStyle && !ov.emotions) throw new Error('AI reply had no usable fields');
  return ov;
}

async function addImportedCharacter() {
  if (!importState) return;
  const addBtn = $('#import-add');
  addBtn.disabled = true;
  try {
    let overrides;
    if ($('#import-ai').checked) {
      setImportStatus(tt('importAiWorking'));
      try { overrides = await aiEnrich(importState.proposed); }
      catch (e) { setImportStatus(tt('importAiSkipped', e.message)); }
    }
    if (!overrides) setImportStatus(tt('importAdding'));
    const name = ($('#import-name').value || '').trim();
    const r = await fetch('/api/models/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: importState.path, modelFile: importState.modelFile,
        id: importState.proposed.id, name: name || undefined, overrides,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
    const ch = data.character;
    settings.character = ch.id;
    window.__selectedCharacter = ch.id;
    localStorage.setItem(SKEY, JSON.stringify(settings));
    if (channel) channel.postMessage({ type: 'settings-updated' });
    resetImport(true);
    await buildCharGrid();
    setImportStatus(tt('importAdded') + ' ' + (ch.name || ch.id), 'ok');
    const grid = $('#char-grid');
    grid.querySelectorAll('.char-card').forEach((c) => c.classList.toggle('active', c.dataset.id === ch.id));
    const card = Array.from(grid.querySelectorAll('.char-card')).find((c) => c.dataset.id === ch.id);
    if (card && card.scrollIntoView) card.scrollIntoView({ block: 'nearest' });
  } catch (e) {
    setImportStatus(tt('importErr') + e.message, 'err');
  } finally {
    if (addBtn) addBtn.disabled = false;
  }
}

async function browseImport() {
  if (!window.vtuberDesktop || !window.vtuberDesktop.pickModelFolder) {
    setImportStatus(tt('importBrowseOnly'), 'err');
    return;
  }
  const p = await window.vtuberDesktop.pickModelFolder();
  if (!p) return;
  $('#import-path').value = p;
  await scanImport(p);
}

function wireImport() {
  const browse = $('#import-browse');
  const scan = $('#import-scan');
  const add = $('#import-add');
  const cancel = $('#import-cancel');
  if (browse) browse.addEventListener('click', browseImport);
  if (scan) scan.addEventListener('click', () => scanImport());
  if (add) add.addEventListener('click', addImportedCharacter);
  if (cancel) cancel.addEventListener('click', () => { resetImport(true); setImportStatus(''); });
  const pathInput = $('#import-path');
  if (pathInput) pathInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); scanImport(); }
  });
}

/* ---------------- providers / model list ---------------- */

const DEFAULT_BASES = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  mock: '',
  free: '',
};

function updateProviderFields() {
  const p = $('#provider').value;
  $('#provider-fields').style.display = (p === 'free' || p === 'mock') ? 'none' : '';
}

async function fetchModels() {
  const btn = $('#fetch-models');
  const status = $('#api-status');
  btn.disabled = true;
  status.textContent = tt('fetching');
  try {
    const q = new URLSearchParams({
      provider: $('#provider').value,
      baseUrl: $('#base-url').value.trim(),
      apiKey: $('#api-key').value.trim(),
    });
    const r = await fetch('/api/models?' + q.toString());
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'HTTP ' + r.status);
    const list = $('#model-list');
    list.innerHTML = '';
    for (const id of data.models || []) {
      const o = document.createElement('option');
      o.value = id;
      list.appendChild(o);
    }
    const input = $('#model');
    if ((data.models || []).length && !input.value.trim()) input.value = data.models[0];
    status.textContent = '✔ ' + (data.models || []).length;
  } catch (e) {
    status.textContent = '✖ ' + e.message;
  } finally {
    btn.disabled = false;
    save();
  }
}

/* ---------------- init ---------------- */

function init() {
  if (navigator.userAgent.includes('Electron')) {
    document.documentElement.classList.add('electron');
    document.body.classList.add('electron');
  }
  $('#provider').value = settings.provider || 'free';
  if ($('#provider').selectedIndex < 0) $('#provider').value = 'free';
  $('#base-url').value = settings.baseUrl ?? DEFAULT_BASES[$('#provider').value] ?? '';
  $('#api-key').value = settings.apiKey || '';
  $('#model').value = settings.model || '';
  $('#mood').value = settings.mood || 'normal';
  if ($('#mood').selectedIndex < 0) $('#mood').value = 'normal';
  $('#length').value = settings.length || 'short';
  if ($('#length').selectedIndex < 0) $('#length').value = 'short';
  $('#zoom').value = settings.zoom || 'full';
  if ($('#zoom').selectedIndex < 0) $('#zoom').value = 'full';
  $('#lang').value = settings.lang || 'auto';
  if ($('#lang').selectedIndex < 0) $('#lang').value = 'auto';
  $('#watch').value = settings.watch || 'on';
  if ($('#watch').selectedIndex < 0) $('#watch').value = 'on';

  window.__selectedCharacter = settings.character;

  applyI18n();
  updateProviderFields();

  for (const id of ['provider', 'base-url', 'api-key', 'model', 'mood', 'length', 'zoom', 'lang', 'watch']) {
    $('#' + id).addEventListener('change', save);
  }
  $('#provider').addEventListener('change', () => {
    const known = Object.values(DEFAULT_BASES);
    if (!$('#base-url').value.trim() || known.includes($('#base-url').value.trim())) {
      $('#base-url').value = DEFAULT_BASES[$('#provider').value] || '';
    }
    updateProviderFields();
    save();
  });
  $('#fetch-models').addEventListener('click', fetchModels);
  wireImport();

  buildCharGrid();
}

init();
