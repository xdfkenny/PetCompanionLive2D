'use strict';
/* Settings window: a tabbed studio (Characters / AI / Style) that edits the
   shared settings and broadcasts every change to the companion window over a
   BroadcastChannel. The import sheet maps a user's own Live2D model. */

const SKEY = 'live2d-vtuber-settings';
const TABKEY = 'live2d-vtuber-settings-tab';
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

let settings = (() => {
  try { return JSON.parse(localStorage.getItem(SKEY) || '{}') || {}; } catch {
    // Corrupt or blocked storage: start from defaults instead of crashing the window.
    return {};
  }
})();

const channel = ('BroadcastChannel' in window) ? new BroadcastChannel('vtuber-settings') : null;

let chars = [];
let loadError = '';
let freeReady = null; // null = unknown (health not checked yet), true/false from /api/health

/* ---------------- i18n (settings window) ---------------- */

const I18N = {
  en: {
    appTitle: 'Companion settings', statusLive: 'Applies live',
    tabsAria: 'Settings sections', tabCharacters: 'Characters', tabAi: 'AI', tabStyle: 'Style',
    activeCompanion: 'Active companion', importOpen: 'Add your own model', refresh: 'Rescan models',
    character: 'Characters',
    charSummary: (ready, total) => `${ready} of ${total} Live2D models installed`,
    charSummaryEmpty: 'No characters yet', loadFailed: 'Could not load characters.', retry: 'Retry',
    badgeReady: 'Live2D', badgePortrait: 'Portrait fallback', badgeYours: 'Yours',
    badgeEmotions: (n) => `${n} emotion${n === 1 ? '' : 's'}`,
    badgeHotkeys: (n) => `${n} hotkey${n === 1 ? '' : 's'}`,
    toastSelected: (name) => `${name} selected`,
    toastRescanned: (total, ready) => `Rescanned: ${total} characters, ${ready} Live2D ready`,
    toastImported: (name) => `${name} added and selected`,
    addTile: 'Add model', addTileSub: 'model3.json folder',
    provider: 'AI provider', providerSub: 'Where replies come from', providerAria: 'AI provider',
    free: 'Free', provFreeDesc: 'Built-in server key. No setup, rate limited.',
    openai: 'OpenAI-compatible', provOpenaiDesc: 'OpenAI, DeepSeek, Ollama, one-api…',
    anthropic: 'Anthropic', provAnthropicDesc: 'Claude models with your own key.',
    mock: 'Mock', provMockDesc: 'Offline canned replies for testing.',
    noteFreeOkTitle: 'Free provider ready', noteFreeOkDesc: 'A server-side key is configured. Nothing else to set up.',
    noteFreeOffTitle: 'Free provider needs a server key', noteFreeOffDesc: 'Set OPENAI_API_KEY (or FREE_PROVIDER) on the server, or pick another provider.',
    noteOpenaiTitle: 'OpenAI-compatible', noteOpenaiDesc: 'Works with OpenAI, DeepSeek, Ollama, one-api and most /v1 chat endpoints. Stored in this browser only.',
    noteAnthropicTitle: 'Anthropic', noteAnthropicDesc: 'Uses the Messages API with your own key. Stored in this browser only.',
    noteMockTitle: 'Mock provider', noteMockDesc: 'Canned replies, no key and no network. Handy for offline testing.',
    baseUrl: 'API base URL', apiKey: 'API key', showKey: 'Show', hideKey: 'Hide',
    model: 'Model', modelHint: '(fetched from the API, or type one)', fetchModels: 'Fetch models',
    fetching: 'Fetching models…',
    fetchOk: (n) => `✔ ${n} model${n === 1 ? '' : 's'}`,
    fetchFail: (m) => `✖ ${m}`,
    personalityHead: 'Personality', personalitySub: 'How she feels and answers',
    mood: 'Mood (extra personality)',
    moodNormal: 'Normal', moodHappy: 'Happy', moodSad: 'Sad', moodAngry: 'Angry',
    moodBored: 'Bored', moodHot: 'Hot (in heat)', moodSleepy: 'Sleepy', moodExcited: 'Excited',
    length: 'Answer length', lenShort: 'Short', lenMedium: 'Medium', lenLong: 'Long',
    presentationHead: 'Presentation', presentationSub: 'Camera and language',
    view: 'View', viewFull: 'Full body', viewHalf: 'Half body', viewBust: 'Bust up', viewFace: 'Face close-up',
    language: 'Language', langAuto: 'Auto (match user)', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: 'Watch my screen', watchOn: 'On — comments on what you do', watchOff: 'Off',
    noteLive: 'Changes save automatically and apply instantly in the companion window.',
    importTitle: 'Add your own Live2D model',
    importHelp: 'Pick a folder that has a Cubism 4 *.model3.json with its .moc3 and textures. Expressions, hotkeys and emotions are mapped for you.',
    importStep1: 'Step 1 of 2', importStep2: 'Step 2 of 2', importClose: 'Close',
    importFolder: 'Model folder', importPh: '/path/to/your-model-folder', importModelFile: 'Model file',
    importBrowse: 'Browse…', importScan: 'Scan', importUse: 'Use this model',
    importHelpShort: 'Needs a *.model3.json; a folder with several models lets you pick one.',
    importName: 'Character name', importMapping: 'Auto-mapping',
    importAiTitle: 'Write personality and emotion descriptions with my AI',
    importAiDesc: 'Uses the provider, key and model from the AI tab. Sends expression names only; falls back to the local mapping if it fails.',
    importAdd: 'Add character', importCancel: 'Cancel',
    importScanning: 'Scanning model…', importNotFound: 'Path is required',
    importPick: (n) => `Found ${n} models in this folder — pick one:`,
    importInvalid: 'Scan failed: ',
    importSummary: (e, m, x) => `${e} expressions · ${m} motion groups · ${x} textures`,
    importNoExpressions: 'No expressions found — emotions will be derived from motion groups.',
    importBase: (name) => `Always-on base: ${name}`, importTap: (n) => `${n} tap reactions`,
    importAdding: 'Adding…', importAdded: 'Added and selected — open the companion window to meet them:',
    importErr: 'Import failed: ',
    importAiWorking: 'Asking your AI for personality + descriptions…',
    importAiSkipped: (msg) => `AI enrichment skipped (${msg}) — using the local mapping.`,
    importBrowseOnly: 'Folder picker is only available in the desktop app — paste the path instead.',
  },
  es: {
    appTitle: 'Ajustes del compañero', statusLive: 'Se aplica en vivo',
    tabsAria: 'Secciones de ajustes', tabCharacters: 'Personajes', tabAi: 'IA', tabStyle: 'Estilo',
    activeCompanion: 'Compañero activo', importOpen: 'Añadir tu propio modelo', refresh: 'Reescanear modelos',
    character: 'Personajes',
    charSummary: (ready, total) => `${ready} de ${total} modelos Live2D instalados`,
    charSummaryEmpty: 'Aún no hay personajes', loadFailed: 'No se pudieron cargar los personajes.', retry: 'Reintentar',
    badgeReady: 'Live2D', badgePortrait: 'Modo retrato', badgeYours: 'Tuyo',
    badgeEmotions: (n) => `${n} ${n === 1 ? 'emoción' : 'emociones'}`,
    badgeHotkeys: (n) => `${n} ${n === 1 ? 'atajo' : 'atajos'}`,
    toastSelected: (name) => `${name} seleccionado`,
    toastRescanned: (total, ready) => `Reescaneado: ${total} personajes, ${ready} Live2D listos`,
    toastImported: (name) => `${name} añadido y seleccionado`,
    addTile: 'Añadir modelo', addTileSub: 'carpeta model3.json',
    provider: 'Proveedor de IA', providerSub: 'De dónde vienen las respuestas', providerAria: 'Proveedor de IA',
    free: 'Gratis', provFreeDesc: 'Clave integrada del servidor. Sin configurar, con límite de uso.',
    openai: 'Compatible con OpenAI', provOpenaiDesc: 'OpenAI, DeepSeek, Ollama, one-api…',
    anthropic: 'Anthropic', provAnthropicDesc: 'Modelos Claude con tu propia clave.',
    mock: 'Simulación', provMockDesc: 'Respuestas predefinidas sin conexión para probar.',
    noteFreeOkTitle: 'Proveedor gratuito listo', noteFreeOkDesc: 'Hay una clave configurada en el servidor. No hace falta nada más.',
    noteFreeOffTitle: 'Falta la clave del servidor para el proveedor gratuito', noteFreeOffDesc: 'Configura OPENAI_API_KEY (o FREE_PROVIDER) en el servidor o elige otro proveedor.',
    noteOpenaiTitle: 'Compatible con OpenAI', noteOpenaiDesc: 'Funciona con OpenAI, DeepSeek, Ollama, one-api y casi cualquier endpoint /v1. Se guarda solo en este navegador.',
    noteAnthropicTitle: 'Anthropic', noteAnthropicDesc: 'Usa la API de Messages con tu propia clave. Se guarda solo en este navegador.',
    noteMockTitle: 'Proveedor de simulación', noteMockDesc: 'Respuestas predefinidas, sin clave ni red. Ideal para probar sin conexión.',
    baseUrl: 'URL base de la API', apiKey: 'Clave API', showKey: 'Mostrar', hideKey: 'Ocultar',
    model: 'Modelo', modelHint: '(se obtiene de la API o escribe uno)', fetchModels: 'Obtener modelos',
    fetching: 'Obteniendo modelos…',
    fetchOk: (n) => `✔ ${n} ${n === 1 ? 'modelo' : 'modelos'}`,
    fetchFail: (m) => `✖ ${m}`,
    personalityHead: 'Personalidad', personalitySub: 'Cómo se siente y responde',
    mood: 'Ánimo (personalidad extra)',
    moodNormal: 'Normal', moodHappy: 'Feliz', moodSad: 'Triste', moodAngry: 'Enfadado',
    moodBored: 'Aburrido', moodHot: 'Caliente (celo)', moodSleepy: 'Somnoliento', moodExcited: 'Emocionado',
    length: 'Longitud de respuesta', lenShort: 'Corto', lenMedium: 'Medio', lenLong: 'Largo',
    presentationHead: 'Presentación', presentationSub: 'Cámara e idioma',
    view: 'Vista', viewFull: 'Cuerpo entero', viewHalf: 'Medio cuerpo', viewBust: 'Busto', viewFace: 'Primer plano',
    language: 'Idioma', langAuto: 'Automático (según el usuario)', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: 'Ver mi pantalla', watchOn: 'Activado — comenta lo que haces', watchOff: 'Desactivado',
    noteLive: 'Los cambios se guardan solos y se aplican al instante en la ventana compañera.',
    importTitle: 'Añade tu propio modelo Live2D',
    importHelp: 'Elige una carpeta con un *.model3.json de Cubism 4 y su .moc3 y texturas. Las expresiones, atajos y emociones se asignan solos.',
    importStep1: 'Paso 1 de 2', importStep2: 'Paso 2 de 2', importClose: 'Cerrar',
    importFolder: 'Carpeta del modelo', importPh: '/ruta/a/tu-carpeta-de-modelo', importModelFile: 'Archivo de modelo',
    importBrowse: 'Examinar…', importScan: 'Escanear', importUse: 'Usar este modelo',
    importHelpShort: 'Necesita un *.model3.json; si la carpeta tiene varios, podrás elegir uno.',
    importName: 'Nombre del personaje', importMapping: 'Mapeo automático',
    importAiTitle: 'Escribir personalidad y descripciones de emociones con mi IA',
    importAiDesc: 'Usa el proveedor, la clave y el modelo de la pestaña IA. Solo envía los nombres de las expresiones; si falla, usa el mapeo local.',
    importAdd: 'Añadir personaje', importCancel: 'Cancelar',
    importScanning: 'Escaneando modelo…', importNotFound: 'Falta la ruta',
    importPick: (n) => `Se encontraron ${n} modelos en la carpeta — elige uno:`,
    importInvalid: 'Error al escanear: ',
    importSummary: (e, m, x) => `${e} expresiones · ${m} grupos de movimiento · ${x} texturas`,
    importNoExpressions: 'No hay expresiones — las emociones saldrán de los grupos de movimiento.',
    importBase: (name) => `Base siempre activa: ${name}`, importTap: (n) => `${n} reacciones al tocar`,
    importAdding: 'Añadiendo…', importAdded: 'Añadido y seleccionado — abre la ventana compañera para conocerle:',
    importErr: 'Error al importar: ',
    importAiWorking: 'Pidiendo a tu IA personalidad + descripciones…',
    importAiSkipped: (msg) => `Mejora con IA omitida (${msg}) — usando el mapeo local.`,
    importBrowseOnly: 'El selector de carpetas solo está en la app de escritorio — pega la ruta.',
  },
  zh: {
    appTitle: '同伴设置', statusLive: '即时生效',
    tabsAria: '设置分区', tabCharacters: '角色', tabAi: 'AI', tabStyle: '样式',
    activeCompanion: '当前同伴', importOpen: '添加自己的模型', refresh: '重新扫描模型',
    character: '角色',
    charSummary: (ready, total) => `已安装 ${ready}/${total} 个 Live2D 模型`,
    charSummaryEmpty: '还没有角色', loadFailed: '加载角色失败。', retry: '重试',
    badgeReady: 'Live2D', badgePortrait: '立绘模式', badgeYours: '自定义',
    badgeEmotions: (n) => `${n} 个情绪`, badgeHotkeys: (n) => `${n} 个快捷键`,
    toastSelected: (name) => `已选择 ${name}`,
    toastRescanned: (total, ready) => `已重新扫描：${total} 个角色，${ready} 个 Live2D 就绪`,
    toastImported: (name) => `已添加并选择 ${name}`,
    addTile: '添加模型', addTileSub: 'model3.json 文件夹',
    provider: 'AI 提供商', providerSub: '回复来自哪里', providerAria: 'AI 提供商',
    free: '免费', provFreeDesc: '内置服务器密钥，无需配置，有频率限制。',
    openai: 'OpenAI 兼容', provOpenaiDesc: 'OpenAI、DeepSeek、Ollama、one-api…',
    anthropic: 'Anthropic', provAnthropicDesc: '使用自己的密钥调用 Claude 模型。',
    mock: '模拟', provMockDesc: '离线预设回复，用于测试。',
    noteFreeOkTitle: '免费提供商已就绪', noteFreeOkDesc: '服务器端密钥已配置，无需其他设置。',
    noteFreeOffTitle: '免费提供商缺少服务器密钥', noteFreeOffDesc: '请在服务器设置 OPENAI_API_KEY（或 FREE_PROVIDER），或选择其他提供商。',
    noteOpenaiTitle: 'OpenAI 兼容', noteOpenaiDesc: '适用于 OpenAI、DeepSeek、Ollama、one-api 及大多数 /v1 对话接口。仅保存在此浏览器中。',
    noteAnthropicTitle: 'Anthropic', noteAnthropicDesc: '使用自己的密钥调用 Messages API。仅保存在此浏览器中。',
    noteMockTitle: '模拟提供商', noteMockDesc: '预设回复，无需密钥和网络，适合离线测试。',
    baseUrl: 'API 地址', apiKey: 'API 密钥', showKey: '显示', hideKey: '隐藏',
    model: '模型', modelHint: '（从 API 获取——或手动输入）', fetchModels: '获取模型列表',
    fetching: '正在获取模型…',
    fetchOk: (n) => `✔ ${n} 个模型`,
    fetchFail: (m) => `✖ ${m}`,
    personalityHead: '性格', personalitySub: '她的情绪与回答方式',
    mood: '情绪（额外性格）',
    moodNormal: '正常', moodHappy: '开心', moodSad: '难过', moodAngry: '生气',
    moodBored: '无聊', moodHot: '发情', moodSleepy: '困倦', moodExcited: '兴奋',
    length: '回复长度', lenShort: '短', lenMedium: '中', lenLong: '长',
    presentationHead: '呈现', presentationSub: '镜头与语言',
    view: '视角', viewFull: '全身', viewHalf: '半身', viewBust: '胸部以上', viewFace: '脸部特写',
    language: '语言', langAuto: '自动（跟随用户）', langEn: 'English', langEs: 'Español', langZh: '中文',
    watch: '观察我的屏幕', watchOn: '开——评论你正在做的事', watchOff: '关',
    noteLive: '更改会自动保存并立即应用到同伴窗口。',
    importTitle: '添加你自己的 Live2D 模型',
    importHelp: '选择包含 Cubism 4 *.model3.json 的文件夹（连同 .moc3 和贴图）。表情、快捷键和情绪会自动映射。',
    importStep1: '第 1 步 / 共 2 步', importStep2: '第 2 步 / 共 2 步', importClose: '关闭',
    importFolder: '模型文件夹', importPh: '/你的模型文件夹路径', importModelFile: '模型文件',
    importBrowse: '浏览…', importScan: '扫描', importUse: '使用此模型',
    importHelpShort: '需要 *.model3.json；如果文件夹里有多个模型，可以再选一个。',
    importName: '角色名称', importMapping: '自动映射',
    importAiTitle: '用我的 AI 生成性格和情绪描述',
    importAiDesc: '使用 AI 标签页中的提供商、密钥和模型。只发送表情名称；失败时回退到本地映射。',
    importAdd: '添加角色', importCancel: '取消',
    importScanning: '正在扫描模型…', importNotFound: '需要路径',
    importPick: (n) => `找到 ${n} 个模型——请选择：`,
    importInvalid: '扫描失败：',
    importSummary: (e, m, x) => `${e} 个表情 · ${m} 个动作组 · ${x} 张贴图`,
    importNoExpressions: '未找到表情——情绪将根据动作组生成。',
    importBase: (name) => `常驻基础表情：${name}`, importTap: (n) => `${n} 个点击反应`,
    importAdding: '正在添加…', importAdded: '已添加并选中——打开同伴窗口看看吧：',
    importErr: '导入失败：',
    importAiWorking: '正在请求 AI 生成性格与描述…',
    importAiSkipped: (msg) => `已跳过 AI 增强（${msg}）——使用本地映射。`,
    importBrowseOnly: '文件夹选择器仅在桌面应用中可用——请直接粘贴路径。',
  },
};

function uiLang() {
  const raw = String(settings.lang || 'auto');
  if (raw !== 'auto' && I18N[raw]) return raw;
  const nav = String((typeof navigator !== 'undefined' && navigator.language) || 'en').slice(0, 2).toLowerCase();
  return I18N[nav] ? nav : 'en';
}

function tt(key, ...args) {
  const dict = I18N[uiLang()] || I18N.en;
  const v = dict[key] != null ? dict[key] : I18N.en[key];
  if (typeof v === 'function') return v(...args);
  return v != null ? v : key;
}

function applyI18n() {
  const lang = uiLang();
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach((el) => {
    const k = el.getAttribute('data-i18n');
    const dict = I18N[lang] || I18N.en;
    const v = dict[k] != null ? dict[k] : I18N.en[k];
    if (typeof v !== 'function' && v != null) el.textContent = v;
  });
  $$('[data-i18n-ph]').forEach((el) => {
    const k = el.getAttribute('data-i18n-ph');
    const dict = I18N[lang] || I18N.en;
    const v = dict[k] != null ? dict[k] : I18N.en[k];
    if (typeof v !== 'function' && v != null) el.placeholder = v;
  });
  $$('[data-i18n-aria]').forEach((el) => {
    const k = el.getAttribute('data-i18n-aria');
    const dict = I18N[lang] || I18N.en;
    const v = dict[k] != null ? dict[k] : I18N.en[k];
    if (typeof v !== 'function' && v != null) el.setAttribute('aria-label', v);
  });
}

/* ---------------- settings persistence ---------------- */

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
  try { localStorage.setItem(SKEY, JSON.stringify(settings)); } catch (e) {
    console.warn('Could not persist settings:', e && e.message ? e.message : e);
  }
  if (channel) channel.postMessage({ type: 'settings-updated' });
}

/* ---------------- toast ---------------- */

let toastTimer = null;
function toast(msg) {
  const t = $('#app-toast');
  if (!t) return;
  t.hidden = false;
  t.textContent = msg;
  t.classList.remove('on');
  void t.offsetWidth; // restart the fade-in transition on rapid back-to-back toasts
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('on'); }, 2400);
}

/* ---------------- character grid + hero ---------------- */

function currentChar() {
  return chars.find((c) => c.id === window.__selectedCharacter) || null;
}

function applyCharImage(box, img, c) {
  const list = [c.previewUrl, c.portraitUrl, '/avatars/' + encodeURIComponent(c.id) + '.png'].filter(Boolean);
  const urls = list.filter((u, i) => list.indexOf(u) === i);
  const label = String(c.name || c.id || '?').trim();
  box.dataset.initial = label.charAt(0).toUpperCase() || '?';
  box.classList.remove('noimg');
  img.style.display = '';
  let i = 0;
  img.onerror = () => {
    i += 1;
    if (i < urls.length) { img.src = urls[i]; return; }
    img.onerror = null;
    img.style.display = 'none';
    box.classList.add('noimg');
  };
  img.onload = () => {
    box.classList.remove('noimg');
    img.style.display = '';
  };
  img.src = urls[0] || '';
}

async function loadCharacters() {
  try {
    const r = await fetch('/api/characters');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const list = await r.json();
    if (!Array.isArray(list)) throw new Error('Unexpected character list');
    chars = list;
    loadError = '';
  } catch (e) {
    loadError = (e && e.message) ? e.message : String(e);
    chars = [];
    console.warn('Could not load characters:', loadError);
  }
  if (chars.length && !chars.some((c) => c.id === window.__selectedCharacter)) {
    window.__selectedCharacter = chars[0].id;
    settings.character = chars[0].id;
    save();
  }
}

function renderSummary() {
  const summary = $('#char-summary');
  if (!summary) return;
  if (loadError) { summary.textContent = tt('loadFailed'); return; }
  const ready = chars.filter((c) => c.modelReady).length;
  summary.textContent = chars.length ? tt('charSummary', ready, chars.length) : tt('charSummaryEmpty');
}

function renderHero() {
  const c = currentChar();
  const art = document.querySelector('.s-hero-art');
  const img = $('#hero-img');
  const name = $('#hero-name');
  const badges = $('#hero-badges');
  if (!art || !img || !name || !badges) return;
  badges.textContent = '';
  if (!c) {
    name.textContent = '—';
    img.removeAttribute('src');
    art.dataset.initial = '?';
    art.classList.add('noimg');
    return;
  }
  name.textContent = c.name || c.id;
  img.alt = c.name || c.id;
  applyCharImage(art, img, c);
  const pill = (text, cls) => {
    const n = document.createElement('span');
    n.className = 's-pill' + (cls ? ' ' + cls : '');
    n.textContent = text;
    return n;
  };
  badges.appendChild(pill(c.modelReady ? tt('badgeReady') : tt('badgePortrait'), c.modelReady ? 'acc' : ''));
  const nEmo = Array.isArray(c.emotions) ? c.emotions.length : 0;
  if (nEmo) badges.appendChild(pill(tt('badgeEmotions', nEmo)));
  const nKeys = (c.hotkeys && typeof c.hotkeys === 'object') ? Object.keys(c.hotkeys).length : 0;
  if (nKeys) badges.appendChild(pill(tt('badgeHotkeys', nKeys)));
  if (c.autoImported) badges.appendChild(pill(tt('badgeYours'), 'yours'));
}

function charCard(c) {
  const active = c.id === window.__selectedCharacter;
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'char-card' + (active ? ' active' : '');
  card.dataset.id = c.id;
  card.setAttribute('aria-pressed', String(active));
  const statusLabel = c.modelReady ? tt('badgeReady') : tt('badgePortrait');
  card.setAttribute('aria-label', `${c.name || c.id} — ${statusLabel}${c.autoImported ? ' · ' + tt('badgeYours') : ''}`);

  const thumb = document.createElement('div');
  thumb.className = 'char-thumb';
  const img = document.createElement('img');
  img.alt = '';
  img.loading = 'lazy';
  img.draggable = false;
  applyCharImage(thumb, img, c);
  thumb.appendChild(img);

  const badge = document.createElement('span');
  badge.className = 'char-badge' + (c.modelReady ? ' ready' : '');
  badge.setAttribute('aria-hidden', 'true');

  const name = document.createElement('span');
  name.className = 'char-name';
  name.textContent = c.name || c.id;

  card.append(thumb, badge, name);
  card.addEventListener('click', () => selectCharacter(c.id));
  return card;
}

function renderCharGrid(scrollToActive) {
  const grid = $('#char-grid');
  if (!grid) return;
  grid.textContent = '';
  renderSummary();
  renderHero();
  if (loadError) {
    const box = document.createElement('div');
    box.className = 'char-empty';
    box.appendChild(document.createElement('p')).textContent = tt('loadFailed');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 's-btn sm';
    retry.textContent = tt('retry');
    retry.addEventListener('click', () => { retry.disabled = true; refreshCharacters(false); });
    box.appendChild(retry);
    grid.appendChild(box);
    return;
  }
  for (const c of chars) grid.appendChild(charCard(c));
  if (!chars.length) {
    const empty = document.createElement('div');
    empty.className = 'char-empty';
    empty.textContent = tt('charSummaryEmpty');
    grid.appendChild(empty);
  }
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'char-add';
  add.id = 'add-char-tile';
  const plus = document.createElement('span');
  plus.className = 'char-add-plus';
  plus.setAttribute('aria-hidden', 'true');
  plus.textContent = '+';
  const b = document.createElement('b');
  b.textContent = tt('addTile');
  const small = document.createElement('small');
  small.textContent = tt('addTileSub');
  add.append(plus, b, small);
  add.addEventListener('click', () => openImport());
  grid.appendChild(add);

  if (scrollToActive) {
    requestAnimationFrame(() => {
      const active = grid.querySelector('.char-card.active');
      if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
    });
  }
}

async function refreshCharacters(showToast) {
  const btn = $('#refresh-chars');
  if (btn) { btn.disabled = true; btn.classList.add('spinning'); }
  await loadCharacters();
  renderCharGrid(false);
  if (btn) { btn.disabled = false; btn.classList.remove('spinning'); }
  if (showToast) {
    if (loadError) toast(tt('loadFailed'));
    else toast(tt('toastRescanned', chars.length, chars.filter((c) => c.modelReady).length));
  }
}

function selectCharacter(id) {
  window.__selectedCharacter = id;
  save();
  $$('#char-grid .char-card').forEach((card) => {
    const on = card.dataset.id === id;
    card.classList.toggle('active', on);
    card.setAttribute('aria-pressed', String(on));
  });
  renderHero();
}

/* ---------------- tabs ---------------- */

const TAB_NAMES = ['characters', 'ai', 'style'];
let currentTab = 'characters';

function setTab(name, focusTab) {
  if (!TAB_NAMES.includes(name)) name = 'characters';
  currentTab = name;
  for (const tab of $$('.s-tab')) {
    const on = tab.dataset.tab === name;
    tab.classList.toggle('active', on);
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    if (on && focusTab) tab.focus();
  }
  for (const n of TAB_NAMES) {
    const panel = document.getElementById('panel-' + n);
    if (panel) panel.hidden = n !== name;
  }
  try { localStorage.setItem(TABKEY, name); } catch { /* storage blocked: tab still switches for this session */ }
}

function wireTabs() {
  const bar = $('.s-tabs');
  if (!bar) return;
  bar.addEventListener('click', (e) => {
    const tab = e.target.closest('.s-tab');
    if (tab) setTab(tab.dataset.tab, false);
  });
  bar.addEventListener('keydown', (e) => {
    const tabs = $$('.s-tab');
    let idx = tabs.findIndex((t) => t.dataset.tab === currentTab);
    if (idx < 0) idx = 0;
    if (e.key === 'ArrowRight') idx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') idx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = tabs.length - 1;
    else return;
    e.preventDefault();
    setTab(tabs[idx].dataset.tab, true);
  });
  let saved = null;
  try { saved = localStorage.getItem(TABKEY); } catch { /* storage blocked: fall back to the first tab */ }
  setTab(saved && TAB_NAMES.includes(saved) ? saved : 'characters', false);
}

/* ---------------- providers / key / models ---------------- */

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

function renderProviderNote() {
  const p = $('#provider').value;
  const note = $('#provider-note');
  const ic = $('#provider-note-ic');
  const title = $('#provider-note-title');
  const desc = $('#provider-note-desc');
  if (!note || !ic || !title || !desc) return;
  let tone = '';
  let icon = '✦';
  let tKey = 'noteFreeOkTitle';
  let dKey = 'noteFreeOkDesc';
  if (p === 'free') {
    if (freeReady === false) { tone = 'warn'; icon = '!'; tKey = 'noteFreeOffTitle'; dKey = 'noteFreeOffDesc'; }
  } else if (p === 'openai') {
    icon = '◎'; tKey = 'noteOpenaiTitle'; dKey = 'noteOpenaiDesc';
  } else if (p === 'anthropic') {
    icon = 'A'; tKey = 'noteAnthropicTitle'; dKey = 'noteAnthropicDesc';
  } else if (p === 'mock') {
    icon = '▢'; tKey = 'noteMockTitle'; dKey = 'noteMockDesc';
  }
  ic.textContent = icon;
  title.textContent = tt(tKey);
  desc.textContent = tt(dKey);
  note.className = 's-notice' + (tone ? ' ' + tone : '');
}

function syncProviderUI() {
  const p = $('#provider').value;
  $$('#providerCards .s-prov').forEach((b) => {
    const on = b.dataset.provider === p;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  renderProviderNote();
}

function selectProvider(p) {
  const sel = $('#provider');
  if (!sel || !Object.prototype.hasOwnProperty.call(DEFAULT_BASES, p)) return;
  const prev = sel.value;
  sel.value = p;
  if (prev !== p) {
    const base = $('#base-url');
    const known = Object.values(DEFAULT_BASES);
    if (!base.value.trim() || known.includes(base.value.trim())) base.value = DEFAULT_BASES[p] || '';
    const status = $('#api-status');
    if (status) status.textContent = '';
  }
  updateProviderFields();
  syncProviderUI();
  if (prev !== p) save();
}

function wireProviders() {
  const cards = $('#providerCards');
  if (!cards) return;
  cards.addEventListener('click', (e) => {
    const btn = e.target.closest('.s-prov');
    if (btn) selectProvider(btn.dataset.provider);
  });
  cards.addEventListener('keydown', (e) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in step) && e.key !== 'Home' && e.key !== 'End') return;
    const buttons = $$('#providerCards .s-prov');
    if (!buttons.length) return;
    let idx = buttons.findIndex((b) => b.dataset.provider === $('#provider').value);
    if (idx < 0) idx = 0;
    if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = buttons.length - 1;
    else idx = (idx + step[e.key] + buttons.length) % buttons.length;
    e.preventDefault();
    selectProvider(buttons[idx].dataset.provider);
    buttons[idx].focus();
  });
  $('#provider').addEventListener('change', () => selectProvider($('#provider').value));
}

function wireKeyToggle() {
  const btn = $('#toggle-key');
  const input = $('#api-key');
  if (!btn || !input) return;
  btn.addEventListener('click', () => {
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(reveal));
    const key = reveal ? 'hideKey' : 'showKey';
    btn.setAttribute('data-i18n', key);
    btn.textContent = tt(key);
  });
}

async function fetchModels() {
  const btn = $('#fetch-models');
  const status = $('#api-status');
  if (!btn || !status) return;
  btn.disabled = true;
  status.textContent = tt('fetching');
  try {
    const q = new URLSearchParams({
      provider: $('#provider').value,
      baseUrl: $('#base-url').value.trim(),
      apiKey: $('#api-key').value.trim(),
    });
    const r = await fetch('/api/models?' + q.toString());
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
    const list = $('#model-list');
    list.textContent = '';
    for (const id of data.models || []) {
      const o = document.createElement('option');
      o.value = id;
      list.appendChild(o);
    }
    const models = data.models || [];
    const input = $('#model');
    if (models.length && !input.value.trim()) input.value = models[0];
    status.textContent = tt('fetchOk', models.length);
  } catch (e) {
    status.textContent = tt('fetchFail', (e && e.message) ? e.message : String(e));
  } finally {
    btn.disabled = false;
    save();
  }
}

async function checkHealth() {
  try {
    const r = await fetch('/api/health');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const h = await r.json();
    freeReady = !!h.freeProvider;
    renderProviderNote();
  } catch (e) {
    // Unknown health keeps the neutral "ready" note; chat requests still surface real errors.
    console.warn('Health check failed:', e && e.message ? e.message : e);
  }
}

/* ---------------- segmented controls ---------------- */

function syncSeg(name) {
  const sel = document.getElementById(name);
  const seg = document.querySelector(`.s-seg[data-seg="${name}"]`);
  if (!sel || !seg) return;
  seg.querySelectorAll('button[data-value]').forEach((b) => {
    const on = b.dataset.value === sel.value;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  });
}

function wireSegs() {
  for (const seg of $$('.s-seg[data-seg]')) {
    const name = seg.dataset.seg;
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-value]');
      if (!b) return;
      const sel = document.getElementById(name);
      if (sel) sel.value = b.dataset.value;
      syncSeg(name);
      save();
    });
    seg.addEventListener('keydown', (e) => {
      const isNext = e.key === 'ArrowRight' || e.key === 'ArrowDown';
      const isPrev = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
      if (!isNext && !isPrev && e.key !== 'Home' && e.key !== 'End') return;
      const buttons = Array.from(seg.querySelectorAll('button[data-value]'));
      const current = buttons.indexOf(document.activeElement);
      if (current < 0) return;
      let idx = current;
      if (e.key === 'Home') idx = 0;
      else if (e.key === 'End') idx = buttons.length - 1;
      else idx = (current + (isNext ? 1 : -1) + buttons.length) % buttons.length;
      e.preventDefault();
      const sel = document.getElementById(name);
      if (sel) sel.value = buttons[idx].dataset.value;
      syncSeg(name);
      save();
      buttons[idx].focus();
    });
  }
}

/* ---------------- bring your own Live2D model ---------------- */

let importState = null; // { path, modelFile, scan, proposed }
let importBusy = false;
let importFocusBefore = null;
let importToken = 0; // bumped on reset/close/scan so stale responses never paint into a newer sheet
let scanInFlight = false;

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

function setImportStep(n) {
  const step = $('#import-step');
  if (!step) return;
  const key = n === 2 ? 'importStep2' : 'importStep1';
  step.setAttribute('data-i18n', key);
  step.textContent = tt(key);
}

function resetImport(keepPath) {
  importToken += 1;
  scanInFlight = false;
  importState = null;
  const scanBtn = $('#import-scan');
  if (scanBtn) scanBtn.disabled = false;
  const res = $('#import-result');
  if (res) res.hidden = true;
  const cand = $('#import-candidates');
  if (cand) { cand.hidden = true; cand.textContent = ''; }
  const meta = $('#import-meta');
  if (meta) meta.textContent = '';
  const map = $('#import-mapping');
  if (map) map.textContent = '';
  const name = $('#import-name');
  if (name) name.value = '';
  if (!keepPath) {
    const p = $('#import-path');
    if (p) p.value = '';
  }
}

function openImport() {
  const layer = $('#import-layer');
  if (!layer) return;
  importFocusBefore = document.activeElement;
  resetImport(false);
  setImportStep(1);
  setImportStatus('');
  const ai = $('#import-ai');
  if (ai) ai.checked = false;
  layer.hidden = false;
  document.body.classList.add('sheet-open');
  const input = $('#import-path');
  requestAnimationFrame(() => {
    if (input) {
      try { input.focus({ preventScroll: true }); } catch { input.focus(); }
    }
  });
}

function closeImport(force) {
  if (importBusy && !force) return;
  const layer = $('#import-layer');
  if (!layer || layer.hidden) return;
  layer.hidden = true;
  document.body.classList.remove('sheet-open');
  resetImport(false);
  setImportStep(1);
  setImportStatus('');
  const prev = importFocusBefore;
  importFocusBefore = null;
  // The opener can be a grid tile that was replaced after an import; fall back to the hero button.
  const target = (prev && typeof prev.focus === 'function' && document.contains(prev)) ? prev : $('#open-import');
  if (target && typeof target.focus === 'function') {
    try { target.focus({ preventScroll: true }); } catch { /* focus may be unavailable while the window is hidden */ }
  }
}

function trapSheetFocus(e) {
  const sheet = document.querySelector('#import-layer .s-sheet');
  if (!sheet) return;
  const focusables = Array.from(sheet.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((n) => !n.disabled && !n.hidden && n.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (!sheet.contains(active)) { e.preventDefault(); first.focus(); return; }
  if (e.shiftKey && active === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus(); }
}

function renderCandidates(candidates, path) {
  const box = $('#import-candidates');
  if (!box) return;
  box.textContent = '';
  box.hidden = false;
  const sel = el('select', 's-inp');
  sel.id = 'import-candidate';
  sel.setAttribute('aria-label', tt('importModelFile'));
  for (const c of candidates) {
    const o = el('option', '', c);
    o.value = c;
    sel.appendChild(o);
  }
  const btn = el('button', 's-btn pri', tt('importUse'));
  btn.type = 'button';
  btn.addEventListener('click', () => scanImport(path, sel.value));
  box.append(sel, btn);
}

async function scanImport(pathOverride, modelFile) {
  const input = $('#import-path');
  const p = String(pathOverride !== undefined && pathOverride !== null ? pathOverride : (input.value || '')).trim();
  if (p && input) input.value = p;
  if (!p) {
    setImportStatus(tt('importNotFound'), 'err');
    if (input) input.focus();
    return;
  }
  if (scanInFlight) return;
  scanInFlight = true;
  const token = ++importToken;
  setImportStatus(tt('importScanning'));
  const btn = $('#import-scan');
  if (btn) btn.disabled = true;
  try {
    const r = await fetch('/api/models/scan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: p, modelFile: modelFile || undefined }),
    });
    const data = await r.json().catch(() => ({}));
    if (token !== importToken) return; // sheet closed/reset or a newer scan started
    if (!r.ok) {
      resetImport(true);
      setImportStatus(tt('importInvalid') + (data.error || ('HTTP ' + r.status)), 'err');
      return;
    }
    if (data.needPick) {
      resetImport(true);
      setImportStep(1);
      renderCandidates(data.candidates || [], p);
      setImportStatus(tt('importPick', (data.candidates || []).length));
      return;
    }
    const cand = $('#import-candidates');
    if (cand) { cand.hidden = true; cand.textContent = ''; }
    importState = { path: p, modelFile: data.scan.modelFile, scan: data.scan, proposed: data.proposed };
    renderImportPreview();
    setImportStep(2);
    setImportStatus('');
  } catch (e) {
    if (token === importToken) {
      resetImport(true);
      setImportStatus(tt('importInvalid') + ((e && e.message) ? e.message : String(e)), 'err');
    }
  } finally {
    if (token === importToken) {
      scanInFlight = false;
      if (btn) btn.disabled = false;
    }
  }
}

function renderImportPreview() {
  if (!importState) return;
  const { scan, proposed } = importState;
  const meta = $('#import-meta');
  if (!meta || !$('#import-mapping') || !$('#import-name')) return;
  meta.textContent = '';
  meta.appendChild(el('div', 'import-file', scan.modelFile));
  meta.appendChild(el('div', 'import-counts', tt('importSummary', scan.expressions.length, scan.motionGroups.length, scan.textures)));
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
  if (proposed.tapExpressions && proposed.tapExpressions.length) {
    map.appendChild(el('span', 'map-chip', tt('importTap', proposed.tapExpressions.length)));
  }
  const result = $('#import-result');
  if (result) result.hidden = false;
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
      const out = {};
      if (typeof patch.tag === 'string' && patch.tag.trim()) out.tag = patch.tag.trim();
      if (typeof patch.desc === 'string' && patch.desc.trim()) out.desc = patch.desc.trim();
      if (Object.keys(out).length) map[e.expression] = out;
    }
    if (Object.keys(map).length) ov.emotions = map;
  }
  if (!ov.personality && !ov.speakingStyle && !ov.emotions) throw new Error('AI reply had no usable fields');
  return ov;
}

async function addImportedCharacter() {
  if (!importState || importBusy) return;
  importBusy = true;
  const addBtn = $('#import-add');
  const cancelBtn = $('#import-cancel');
  const closeBtn = $('#import-close');
  if (addBtn) addBtn.disabled = true;
  if (cancelBtn) cancelBtn.disabled = true;
  if (closeBtn) closeBtn.disabled = true;
  try {
    let overrides;
    if ($('#import-ai').checked) {
      setImportStatus(tt('importAiWorking'));
      try { overrides = await aiEnrich(importState.proposed); }
      catch (e) { setImportStatus(tt('importAiSkipped', (e && e.message) ? e.message : String(e))); }
    }
    if (!overrides) setImportStatus(tt('importAdding'));
    const name = ($('#import-name').value || '').trim();
    const r = await fetch('/api/models/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: importState.path,
        modelFile: importState.modelFile,
        id: importState.proposed.id,
        name: name || undefined,
        overrides,
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || ('HTTP ' + r.status));
    const ch = data.character;
    window.__selectedCharacter = ch.id;
    settings.character = ch.id;
    save();
    await loadCharacters();
    renderCharGrid(true);
    const label = ch.name || ch.id;
    closeImport(true);
    // Keep the confirmation text in the DOM for screen readers / tests even though the sheet closed.
    setImportStatus(tt('importAdded') + ' ' + label, 'ok');
    toast(tt('toastImported', label));
  } catch (e) {
    setImportStatus(tt('importErr') + ((e && e.message) ? e.message : String(e)), 'err');
  } finally {
    importBusy = false;
    if (addBtn) addBtn.disabled = false;
    if (cancelBtn) cancelBtn.disabled = false;
    if (closeBtn) closeBtn.disabled = false;
  }
}

async function browseImport() {
  if (!window.vtuberDesktop || !window.vtuberDesktop.pickModelFolder) {
    setImportStatus(tt('importBrowseOnly'), 'err');
    return;
  }
  try {
    const p = await window.vtuberDesktop.pickModelFolder();
    if (!p) return; // native dialog cancelled
    const input = $('#import-path');
    if (input) input.value = p;
    await scanImport(p);
  } catch (e) {
    setImportStatus(tt('importInvalid') + ((e && e.message) ? e.message : String(e)), 'err');
  }
}

function wireImport() {
  const layer = $('#import-layer');
  if (!layer) return;
  const openBtn = $('#open-import');
  if (openBtn) openBtn.addEventListener('click', () => openImport());
  const refreshBtn = $('#refresh-chars');
  if (refreshBtn) refreshBtn.addEventListener('click', () => refreshCharacters(true));
  const browse = $('#import-browse');
  if (browse) browse.addEventListener('click', browseImport);
  const scan = $('#import-scan');
  if (scan) scan.addEventListener('click', () => scanImport());
  const add = $('#import-add');
  if (add) add.addEventListener('click', addImportedCharacter);
  const cancel = $('#import-cancel');
  if (cancel) cancel.addEventListener('click', () => closeImport());
  const close = $('#import-close');
  if (close) close.addEventListener('click', () => closeImport());
  const backdrop = $('#import-backdrop');
  if (backdrop) backdrop.addEventListener('click', () => closeImport());
  const pathInput = $('#import-path');
  if (pathInput) pathInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); scanImport(); }
  });
  document.addEventListener('keydown', (e) => {
    if (layer.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeImport(); return; }
    if (e.key === 'Tab') trapSheetFocus(e);
  });
}

/* ---------------- wiring + init ---------------- */

function wireBasics() {
  for (const id of ['base-url', 'api-key', 'model', 'mood', 'lang', 'watch']) {
    const node = document.getElementById(id);
    if (!node) continue;
    node.addEventListener('change', () => {
      save();
      if (id === 'lang') {
        applyI18n();
        renderProviderNote();
        renderCharGrid(false);
        const status = $('#api-status');
        if (status) status.textContent = '';
      }
    });
  }
  for (const id of ['length', 'zoom']) {
    const node = document.getElementById(id);
    if (!node) continue;
    node.addEventListener('change', () => { syncSeg(id); save(); });
  }
  const fetchBtn = $('#fetch-models');
  if (fetchBtn) fetchBtn.addEventListener('click', fetchModels);
}

function init() {
  if (navigator.userAgent.includes('Electron')) {
    document.documentElement.classList.add('electron');
    document.body.classList.add('electron');
  }
  const sel = $('#provider');
  sel.value = settings.provider || 'free';
  if (sel.selectedIndex < 0) sel.value = 'free';
  $('#base-url').value = settings.baseUrl ?? DEFAULT_BASES[sel.value] ?? '';
  $('#api-key').value = settings.apiKey || '';
  $('#model').value = settings.model || '';
  const setVal = (id, value) => {
    const node = document.getElementById(id);
    if (!node) return;
    node.value = value;
    if (node.selectedIndex < 0) node.value = node.options[0].value;
  };
  setVal('mood', settings.mood || 'normal');
  setVal('length', settings.length || 'short');
  setVal('zoom', settings.zoom || 'full');
  setVal('lang', settings.lang || 'auto');
  setVal('watch', settings.watch || 'on');

  window.__selectedCharacter = settings.character;

  applyI18n();
  updateProviderFields();
  syncProviderUI();
  syncSeg('length');
  syncSeg('zoom');

  wireTabs();
  wireProviders();
  wireKeyToggle();
  wireSegs();
  wireBasics();
  wireImport();
  checkHealth();

  loadCharacters().then(() => renderCharGrid(false));
}

init();
