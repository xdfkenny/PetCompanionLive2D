'use strict';
/* Live2D VTuber frontend: model rendering, speech bubble, AI chat, config GUI. */

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const els = {
  canvas: $('#stage'),
  bubble: $('#bubble'),
  bubbleText: $('#bubble-text'),
  chatForm: $('#chat-form'),
  chatInput: $('#chat-input'),
  sendBtn: $('#send-btn'),
  peekBtn: $('#peek-btn'),
  gear: $('#gear'),
  closeApp: $('#close-app'),
  portrait: $('#portrait'),
  portraitImg: $('#portrait-img'),
  portraitName: $('#portrait-name'),
  portraitBadge: $('#portrait-badge-text'),
  portraitHint: $('#portrait-hint'),
  quickPrompts: $('#quick-prompts'),
  historyBtn: $('#history-btn'),
  historyPanel: $('#history-panel'),
  historyBackdrop: $('#history-backdrop'),
  historyList: $('#history-list'),
  historyClear: $('#history-clear'),
  historyClose: $('#history-close'),
};

const DEFAULT_BASES = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com',
  mock: '',
  free: '',
};

/* ---------------- i18n (UI + instructions) ---------------- */

const I18N = {
  en: {
    placeholder: 'Say something…',
    send: 'Send',
    settings: 'AI Settings',
    provider: 'Provider',
    free: 'Free ✨ (default)',
    openai: 'OpenAI-compatible',
    anthropic: 'Anthropic',
    mock: 'Mock (offline test)',
    baseUrl: 'API base URL',
    apiKey: 'API key',
    fetchModels: 'Fetch models',
    model: 'Model',
    modelHint: '(fetched from the API — or type one)',
    character: 'Character',
    mood: 'Mood (extra personality)',
    length: 'Answer length',
    view: 'View',
    language: 'Language',
    watch: 'Watch my screen',
    watchOn: 'On — comments on what you do',
    watchOff: 'Off',
    peekTitle: 'Ask her to look at your screen',
    note: 'Settings are saved in this browser. Expressions are controlled by the character herself.',
    fetching: 'Fetching models…',
    modelsOk: (n) => `✔ ${n} models`,
    close: 'Close',
    gearTitle: 'AI settings',
    dragTitle: 'Drag anywhere to move the window',
    moodNormal: 'Normal', moodHappy: 'Happy', moodSad: 'Sad', moodAngry: 'Angry',
    moodBored: 'Bored', moodHot: 'Hot (in heat)', moodSleepy: 'Sleepy', moodExcited: 'Excited',
    lenShort: 'Short', lenMedium: 'Medium', lenLong: 'Long',
    viewFull: 'Full body', viewHalf: 'Half body', viewBust: 'Bust up', viewFace: 'Face close-up',
    langAuto: 'Auto (match user)', langEn: 'English', langEs: 'Español', langZh: '中文',
    portraitBadge: 'Portrait preview',
    portraitHint: 'Portrait mode — drop her Live2D model into its models folder to wake the full character. Chat works the same.',
    q1: 'How are you?', q2: 'Tell me something cool', q3: 'Cheer me up', q4: 'What are you doing?',
    historyTitle: 'Chat history', historyClear: 'Clear', historyEmpty: 'No messages yet — say hi!',
    historyClose: 'Close history', historyOpen: 'Open chat history', historyCleared: 'Chat history cleared',
  },
  es: {
    placeholder: 'Di algo…',
    send: 'Enviar',
    settings: 'Ajustes de IA',
    provider: 'Proveedor',
    free: 'Gratis ✨ (predeterminado)',
    openai: 'Compatible con OpenAI',
    anthropic: 'Anthropic',
    mock: 'Simulación (sin conexión)',
    baseUrl: 'URL base de la API',
    apiKey: 'Clave API',
    fetchModels: 'Obtener modelos',
    model: 'Modelo',
    modelHint: '(se obtiene de la API — o escribe uno)',
    character: 'Personaje',
    mood: 'Ánimo (personalidad extra)',
    length: 'Longitud de respuesta',
    view: 'Vista',
    language: 'Idioma',
    watch: 'Ver mi pantalla',
    watchOn: 'Activado — comenta lo que haces',
    watchOff: 'Desactivado',
    peekTitle: 'Pídele que mire tu pantalla',
    note: 'Los ajustes se guardan en este navegador. Las expresiones las controla el personaje.',
    fetching: 'Obteniendo modelos…',
    modelsOk: (n) => `✔ ${n} modelos`,
    close: 'Cerrar',
    gearTitle: 'Ajustes de IA',
    dragTitle: 'Arrastra para mover la ventana',
    moodNormal: 'Normal', moodHappy: 'Feliz', moodSad: 'Triste', moodAngry: 'Enfadado',
    moodBored: 'Aburrido', moodHot: 'Caliente (celo)', moodSleepy: 'Somnoliento', moodExcited: 'Emocionado',
    lenShort: 'Corto', lenMedium: 'Medio', lenLong: 'Largo',
    viewFull: 'Cuerpo completo', viewHalf: 'Medio cuerpo', viewBust: 'Busto', viewFace: 'Primer plano de la cara',
    langAuto: 'Automático (según el usuario)', langEn: 'English', langEs: 'Español', langZh: '中文',
    portraitBadge: 'Vista de retrato',
    portraitHint: 'Modo retrato — coloca su modelo Live2D en la carpeta de modelos para despertar al personaje completo. El chat funciona igual.',
    q1: '¿Cómo estás?', q2: 'Cuéntame algo interesante', q3: 'Anímame', q4: '¿Qué haces?',
    historyTitle: 'Historial', historyClear: 'Vaciar', historyEmpty: 'Aún no hay mensajes — ¡saluda!',
    historyClose: 'Cerrar historial', historyOpen: 'Abrir historial de chat', historyCleared: 'Historial borrado',
  },
  zh: {
    placeholder: '说点什么…',
    send: '发送',
    settings: 'AI 设置',
    provider: '提供商',
    free: '免费 ✨（默认）',
    openai: 'OpenAI 兼容',
    anthropic: 'Anthropic',
    mock: '离线测试',
    baseUrl: 'API 地址',
    apiKey: 'API 密钥',
    fetchModels: '获取模型列表',
    model: '模型',
    modelHint: '（从 API 获取——或手动输入）',
    character: '角色',
    mood: '情绪（额外性格）',
    length: '回复长度',
    view: '视角',
    language: '语言',
    watch: '观察我的屏幕',
    watchOn: '开——评论你正在做的事',
    watchOff: '关',
    peekTitle: '让她看看你的屏幕',
    note: '设置保存在此浏览器中。表情由角色自己控制。',
    fetching: '正在获取模型…',
    modelsOk: (n) => `✔ ${n} 个模型`,
    close: '关闭',
    gearTitle: 'AI 设置',
    dragTitle: '拖动任意位置移动窗口',
    moodNormal: '正常', moodHappy: '开心', moodSad: '难过', moodAngry: '生气',
    moodBored: '无聊', moodHot: '发情', moodSleepy: '困倦', moodExcited: '兴奋',
    lenShort: '短', lenMedium: '中', lenLong: '长',
    viewFull: '全身', viewHalf: '半身', viewBust: '胸部以上', viewFace: '脸部特写',
    langAuto: '自动（跟随用户）', langEn: 'English', langEs: 'Español', langZh: '中文',
    portraitBadge: '立绘预览',
    portraitHint: '立绘模式——把 Live2D 模型放进它的 models 文件夹即可唤醒完整角色。聊天照常可用。',
    q1: '你好吗？', q2: '讲点有趣的事', q3: '哄哄我', q4: '你在干嘛？',
    historyTitle: '聊天记录', historyClear: '清空', historyEmpty: '还没有消息——打个招呼吧！',
    historyClose: '关闭聊天记录', historyOpen: '打开聊天记录', historyCleared: '聊天记录已清空',
  },
};

const QUICK_PROMPTS = ['q1', 'q2', 'q3', 'q4'];

function tt(key, ...args) {
  const t = I18N[cfg.lang] || I18N.en;
  const v = t[key] != null ? t[key] : I18N.en[key];
  return typeof v === 'function' ? v(...args) : v;
}

function applyI18n() {
  const t = I18N[cfg.lang] || I18N.en;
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
  els.chatInput.placeholder = tt('placeholder');
  els.sendBtn.textContent = tt('send');
  els.gear.title = tt('gearTitle');
  els.closeApp.title = tt('close');
  els.peekBtn.title = tt('peekTitle');
  if (els.portraitBadge) els.portraitBadge.textContent = tt('portraitBadge');
  if (els.portraitHint) els.portraitHint.textContent = tt('portraitHint');
  if (els.portraitBadge && els.portraitBadge.parentElement) els.portraitBadge.parentElement.title = tt('portraitHint');
  if (els.historyBtn) { els.historyBtn.title = tt('historyOpen'); els.historyBtn.setAttribute('aria-label', tt('historyOpen')); }
  if (els.historyClose) els.historyClose.setAttribute('aria-label', tt('historyClose'));
  renderQuickPrompts();
  if (els.historyPanel && els.historyPanel.classList.contains('open')) renderHistory();
}

/* Extra moods layered on top of the character's base personality. */
const MOODS = {
  normal: null,
  happy: 'happy — noticeably cheerful and upbeat; more energy and optimism than usual, yet still fully in character.',
  sad: 'melancholic and down; low, soft wording; sighs; little energy.',
  angry: 'irritated and short-tempered; snaps a little and has a harsher edge, but never truly insults the user.',
  bored: 'deeply bored and listless; monotone, minimal effort, frequent sighs.',
  hot: 'in heat: flirty, sultry and teasing; slips playful, suggestive remarks and craves the user\'s attention and affection, while staying tasteful and never explicit.',
  sleepy: 'very sleepy; drowsy wording, yawns, trails off mid-sentence.',
  excited: 'super excited and hyped; enthusiastic and energetic; exclamation marks allowed.',
};

/* Answer length presets. */
const LENGTHS = {
  short: { maxTokens: 120, prompt: 'Keep every reply VERY short: 1-2 casual sentences, around 5-25 words. Never write paragraphs, lists, markdown or emoji spam.' },
  medium: { maxTokens: 300, prompt: 'Keep replies compact: 2-4 sentences, around 40-80 words. No lists, no markdown.' },
  long: { maxTokens: 600, prompt: 'Replies may be a short paragraph, around 100-150 words. No lists, no markdown.' },
};

/* Reply-language instructions. */
const LANG_INSTR = {
  auto: 'Reply in the same language the user writes in.',
  en: 'Always reply in English.',
  es: 'Always reply in Spanish (español).',
  zh: 'Always reply in Chinese (中文).',
};

/* Camera presets: hFactor scales the model to the window height; anchor is
   the point on the model (0=top, 1=bottom) placed at targetY of the window. */
const ZOOMS = {
  full: { hFactor: 0.95, anchor: 0.50, targetY: 0.55, capWidth: 0.9 },
  half: { hFactor: 1.75, anchor: 0.34, targetY: 0.62, capWidth: null },
  bust: { hFactor: 2.80, anchor: 0.17, targetY: 0.55, capWidth: null },
  face: { hFactor: 5.20, anchor: 0.085, targetY: 0.40, capWidth: null },
};

const state = {
  characters: [],
  char: null,
  model: null,
  mode: 'model',  // 'model' = Live2D on stage, 'portrait' = bundled fallback card
  origW: 1,
  origH: 1,
  zoom: 'full',
  history: [],   // [{role, content}]
  busy: false,
  thinking: false,
  typeToken: 0,
};

/* Chat history survives reloads, one thread per character (last 24 turns). */
const HKEY = 'live2d-vtuber-chat-history';

function historyStore() {
  try { return JSON.parse(localStorage.getItem(HKEY) || '{}') || {}; } catch { return {}; }
}

function loadHistory(id) {
  const stored = id ? historyStore()[id] : null;
  const list = Array.isArray(stored) ? stored.slice(-24) : [];
  state.history.length = 0;
  state.history.push(...list);
  document.body.classList.toggle('chat-started', state.history.length > 0);
  if (els.historyPanel && els.historyPanel.classList.contains('open')) renderHistory();
}

/* ---------------- chat history drawer ---------------- */

function renderHistory() {
  if (!els.historyList) return;
  els.historyList.textContent = '';
  if (!state.history.length) {
    const empty = document.createElement('p');
    empty.className = 'history-empty';
    empty.textContent = tt('historyEmpty');
    els.historyList.appendChild(empty);
    return;
  }
  state.history.forEach((m) => {
    const row = document.createElement('div');
    if (m.role === 'user') {
      row.className = 'msg user';
      row.textContent = m.content;
    } else {
      row.className = 'msg assistant';
      renderRich(row, parseReply(m.content).text, null);
    }
    els.historyList.appendChild(row);
  });
  els.historyList.scrollTop = els.historyList.scrollHeight;
}

function setHistoryOpen(open) {
  if (!els.historyPanel) return;
  if (open) {
    els.historyPanel.hidden = false;
    if (els.historyBackdrop) els.historyBackdrop.hidden = false;
    renderHistory();
    // next frame so the slide-in transition runs after unhiding
    requestAnimationFrame(() => els.historyPanel.classList.add('open'));
    els.historyBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('history-open');
    if (els.historyClose) els.historyClose.focus();
  } else {
    els.historyPanel.classList.remove('open');
    els.historyBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('history-open');
    setTimeout(() => {
      if (!els.historyPanel.classList.contains('open')) {
        els.historyPanel.hidden = true;
        if (els.historyBackdrop) els.historyBackdrop.hidden = true;
      }
    }, 280);
    if (els.historyBtn) els.historyBtn.focus();
  }
}

function wireHistory() {
  if (!els.historyBtn || !els.historyPanel) return;
  els.historyBtn.addEventListener('click', () => {
    setHistoryOpen(!els.historyPanel.classList.contains('open'));
  });
  if (els.historyClose) els.historyClose.addEventListener('click', () => setHistoryOpen(false));
  if (els.historyBackdrop) els.historyBackdrop.addEventListener('click', () => setHistoryOpen(false));
  if (els.historyClear) els.historyClear.addEventListener('click', () => {
    state.history.length = 0;
    saveHistory();
    document.body.classList.remove('chat-started');
    renderHistory();
    showBubble(tt('historyCleared'), false);
  });
  document.addEventListener('keydown', (ev) => {
    if (!els.historyPanel.classList.contains('open')) return;
    if (ev.key === 'Escape') { setHistoryOpen(false); return; }
    if (ev.key === 'Tab') {
      // keep keyboard focus inside the history dialog while it is open
      const f = Array.prototype.slice
        .call(els.historyPanel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'))
        .filter((n) => !n.disabled && n.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && (document.activeElement === first || !els.historyPanel.contains(document.activeElement))) {
        ev.preventDefault(); last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault(); first.focus();
      }
    }
  });
}

function saveHistory() {
  if (!state.char) return;
  try {
    const all = historyStore();
    all[state.char.id] = state.history.slice(-24);
    localStorage.setItem(HKEY, JSON.stringify(all));
  } catch { /* storage unavailable — chat still works in-memory */ }
}

/* One-tap starter prompts (portrait mode, before the first message). */
function renderQuickPrompts() {
  if (!els.quickPrompts) return;
  els.quickPrompts.textContent = '';
  for (const key of QUICK_PROMPTS) {
    const label = tt(key);
    if (!label) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quick-prompt';
    b.textContent = label;
    b.addEventListener('click', () => {
      if (state.busy) return;
      els.chatInput.value = label;
      send();
    });
    els.quickPrompts.appendChild(b);
  }
}

/* ---------------- settings (owned by the settings window) ---------------- */

const SKEY = 'live2d-vtuber-settings';
const settingsChannel = ('BroadcastChannel' in window) ? new BroadcastChannel('vtuber-settings') : null;

/* Runtime mirror of the settings — edited in the separate settings window
   and listened for here over a BroadcastChannel. */
const cfg = {
  provider: 'free', baseUrl: '', apiKey: '', model: '',
  character: '', mood: 'normal', length: 'short', zoom: 'full',
  lang: 'auto', watch: 'on',
};

function loadCfg() {
  try {
    Object.assign(cfg, JSON.parse(localStorage.getItem(SKEY) || '{}'));
  } catch { /* keep defaults */ }
}
loadCfg();

settingsChannel && settingsChannel.addEventListener('message', async (e) => {
  if (!e.data || e.data.type !== 'settings-updated') return;
  const prevChar = cfg.character;
  const prevLang = cfg.lang;
  loadCfg();
  applyI18n();
  if (cfg.zoom !== state.zoom) setZoom(cfg.zoom);
  if (cfg.character !== prevChar && cfg.character) await loadCharacter(cfg.character);
  else if (cfg.lang !== prevLang && state.char) showBubble(greetingFor(state.char), true);
});

/* ---------------- pixi app ---------------- */

const app = new PIXI.Application({
  view: els.canvas,
  resizeTo: window,
  backgroundAlpha: 0,
  antialias: true,
  preserveDrawingBuffer: true, // lets us snapshot the canvas (debug sheets, future features)
});

window.addEventListener('resize', fitModel);

// Drive the Live2D model update explicitly every frame — the plugin's
// autoUpdate ticker registration is unreliable with UMD builds, which
// leaves the model frozen (no idle, motions or expressions).
app.ticker.add(() => {
  const m = state.model;
  if (m) {
    try { m.update(app.ticker.deltaMS); } catch { /* keep rendering */ }
  }
});

els.canvas.addEventListener('pointermove', (e) => {
  try { state.model && state.model.focus(e.clientX, e.clientY); } catch { /* ignore */ }
});

/* ---------------- model loading ---------------- */

/* Greeting for the current language (falls back to the default greeting). */
function greetingFor(cfg) {
  if (!cfg) return 'Hello!';
  const g = cfg.greetings || {};
  return g[cfg.lang] || g.en || cfg.greeting || 'Hello!';
}

/* Portrait fallback: show the bundled character card when no model binary is
   installed (or when loading fails). Chat, emotions and history still work. */
function enterPortraitMode(cfg) {
  state.mode = 'portrait';
  document.body.classList.add('portrait-mode');
  const src = cfg.portraitUrl || ('/avatars/' + encodeURIComponent(cfg.id) + '.png');
  if (els.portraitImg) {
    els.portraitImg.onerror = () => els.portraitImg.removeAttribute('src');
    els.portraitImg.src = src;
    els.portraitImg.alt = cfg.name || cfg.id || '';
  }
  if (els.portraitName) els.portraitName.textContent = cfg.name || cfg.id || '';
  applyI18n();
}

function exitPortraitMode() {
  state.mode = 'model';
  document.body.classList.remove('portrait-mode');
  if (els.portrait) els.portrait.classList.remove('react');
}

function reactPortrait(tag) {
  if (state.mode !== 'portrait' || !els.portrait) return;
  // colour-code the ring flash from the emotion tag (stable hue per tag)
  const label = String(tag || 'emotion');
  let hash = 0;
  for (let i = 0; i < label.length; i++) hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  const hue = 185 + (hash % 150); // cool blue -> violet -> rose band
  els.portrait.style.setProperty('--react-color', 'hsla(' + hue + ', 92%, 68%, 0.8)');
  els.portrait.classList.remove('react');
  void els.portrait.offsetWidth; // restart the CSS animation
  els.portrait.classList.add('react');
  clearTimeout(reactPortrait.timer);
  reactPortrait.timer = setTimeout(() => els.portrait.classList.remove('react'), 650);
}

async function loadCharacter(id) {
  const cfg = state.characters.find((c) => c.id === id);
  if (!cfg) return;
  state.char = cfg;
  loadHistory(cfg.id);

  els.chatInput.placeholder = tt('placeholder') || `Say something to ${cfg.name}…`;

  if (state.model) {
    app.stage.removeChild(state.model);
    state.model.destroy();
    state.model = null;
  }

  // Fast path: model binary isn't on disk — portrait mode, no error, chat works.
  if (cfg.modelReady === false) {
    enterPortraitMode(cfg);
    showBubble(greetingFor(cfg), true);
    return;
  }

  const fileUrl =
    '/models/' + encodeURIComponent(id) + '/' +
    cfg.modelFile.split('/').map(encodeURIComponent).join('/');

  try {
    const model = await PIXI.live2d.Live2DModel.from(fileUrl, { autoInteract: true });
    state.model = model;
    state.origW = model.width;
    state.origH = model.height;
    model.anchor.set(0.5, 0.5);
    app.stage.addChild(model);
    exitPortraitMode();
    fitModel();
    await enableIdleMotions(model, '/models/' + encodeURIComponent(id));
    await loadExpressionFiles(model, '/models/' + encodeURIComponent(id), cfg);
    // some models ship an artist-credit watermark layer with a built-in
    // expression that hides it (e.g. "shuiyin" sets Paramheadxy=30) — keep
    // it always-on under every emotion expression
    if (cfg.defaultExpression && exprCtl.byName.has(cfg.defaultExpression)) {
      setBaseExpression(cfg.defaultExpression);
    }
    wireDrawableControl(model, cfg);
    showBubble(greetingFor(cfg), true);
    // user-imported models without a preview image get one captured automatically
    if (!cfg.previewImage) capturePreview(cfg).catch((e) => console.warn('preview capture skipped:', e && e.message ? e.message : e));
  } catch (e) {
    console.warn('Live2D model load failed — using portrait mode:', e && e.message ? e.message : e);
    enterPortraitMode(cfg);
    showBubble(greetingFor(cfg), true);
  }
}

/* Snapshot the rendered stage into <modelDir>/preview.png (used by settings cards). */
async function capturePreview(cfg) {
  if (!app || !app.view || typeof app.view.toDataURL !== 'function') return;
  await sleep(900);
  const src = app.view;
  const w = Math.min(320, src.width || 320);
  const h = Math.max(1, Math.round(w * ((src.height || 480) / (src.width || 320))));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  ctx.drawImage(src, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/png');
  const r = await fetch('/api/characters/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: cfg.id, dataUrl }),
  });
  if (!r.ok) throw new Error('preview save HTTP ' + r.status);
  const data = await r.json();
  if (data && data.previewImage) cfg.previewImage = data.previewImage;
}

/* Fit the model to the window according to the selected camera preset. */
function fitModel() {
  const m = state.model;
  if (!m) return;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const z = ZOOMS[state.zoom] || ZOOMS.full;
  let scale = (h * z.hFactor) / state.origH;
  if (z.capWidth) scale = Math.min(scale, (w * z.capWidth) / state.origW);
  m.scale.set(scale);
  m.x = w / 2;
  m.y = h * z.targetY - (z.anchor - 0.5) * state.origH * scale;
}

/* Change camera preset (full body / half body / bust up / face). */
function setZoom(level) {
  if (!ZOOMS[level]) return;
  state.zoom = level;
  fitModel();
}

/*
 * Idle motions: the cubism4 motion manager auto-plays and auto-restarts the
 * group named "Idle" (definitions[groupName]). Models that ship their idle
 * under the unnamed "" group (e.g. Ellen) get that group aliased to "Idle"
 * so the native idle loop picks it up — never overwrite the definitions
 * object itself, the manager indexes it by group name.
 *
 * This plugin version parses Meta.Loop but never applies it, so every idle
 * motion plays once and SNAPS back to neutral on restart (visible twitch,
 * worst for sub-second gestures). So: keep only proper idle loops (>=3s)
 * in the group and force-loop whatever idle motion starts.
 */
async function enableIdleMotions(model, fileUrl) {
  try {
    const settings = model.internalModel.settings;
    const defs = settings.motions || {};
    const native = (defs.Idle || []).length > 0;
    let group = native ? defs.Idle : (defs[''] || []);
    if (!group.length) return;
    if (!native) {
      defs.Idle = group;
      model.internalModel.motionManager.definitions = settings.motions;
    }

    const kept = [];
    for (const def of group) {
      try {
        const url = fileUrl + '/' + String(def.File).split('/').map(encodeURIComponent).join('/');
        const meta = (await (await fetch(url)).json()).Meta || {};
        if ((meta.Duration || 0) >= 3) kept.push(def);
      } catch (e) { /* if the file can't be probed, keep the motion */ kept.push(def); }
    }
    const finalIdle = kept.length ? kept : group;
    if (finalIdle !== group) {
      defs.Idle = finalIdle;
      model.internalModel.motionManager.definitions = settings.motions;
    }

    const mm = model.internalModel.motionManager;
    if (mm) {
      // motionGroups is built from definitions at construction time; a group
      // aliased in later (Ellen's "" → Idle) needs its slot created or
      // startRandomMotion crashes on the missing array.
      if (!mm.motionGroups) mm.motionGroups = {};
      if (!mm.motionGroups.Idle || mm.motionGroups.Idle.length !== defs.Idle.length) {
        // slots must be `undefined` (not loaded) — `null` means "load failed"
        // in this plugin and permanently blocks the motion
        mm.motionGroups.Idle = defs.Idle.map(() => undefined);
      }
      if (!mm.__idleLoopPatch) {
        mm.__idleLoopPatch = true;
        const idleGroup = (mm.groups && mm.groups.idle) || 'Idle';
        const origStart = mm.startMotion.bind(mm);
        mm.startMotion = async function (g, i, p) {
          const ok = await origStart(g, i, p);
          try {
            if (g === idleGroup) {
              for (const e of ((mm.queueManager && mm.queueManager._motions) || [])) {
                if (e && e._motion && e._motion.setIsLoop) e._motion.setIsLoop(true);
              }
            }
          } catch (err) { /* ignore */ }
          return ok;
        };
      }
    }
  } catch (e) {
    console.warn('idle motion setup failed:', e);
  }
}

/* ---------------- expressions & motions ---------------- */

/*
 * Custom expression controller. pixi-live2d-display 0.4.0 parses the
 * Cubism framework expression motions with an empty parameter list, so
 * expressions never reach the model — we fetch the raw .exp3.json files
 * ourselves and apply their parameters every frame via the internal
 * model's "beforeModelUpdate" event (fired right before the core bakes
 * parameters into the drawables).
 */
const exprCtl = {
  byName: new Map(), // name -> { params, fadeIn, fadeOut }
  base: null,        // always-on expression (e.g. watermark hide), applied at full weight
  current: null,
  prev: null,
  switchedAt: 0,
};

async function loadExpressionFiles(model, baseFileUrl, cfg) {
  exprCtl.byName.clear();
  exprCtl.base = null;
  exprCtl.current = null;
  exprCtl.prev = null;
  const defs = model.internalModel.settings.expressions || [];
  for (const def of defs) {
    try {
      const url = baseFileUrl + '/' + def.File.split('/').map(encodeURIComponent).join('/');
      const json = await (await fetch(url)).json();
      const anim = (cfg && cfg.expressionAnimations && cfg.expressionAnimations[def.Name]) || null;
      exprCtl.byName.set(def.Name, {
        params: json.Parameters || [],
        fadeIn: Math.max(0.05, json.FadeInTime ?? 0.5),
        fadeOut: Math.max(0.05, json.FadeOutTime ?? 0.5),
        anim,
      });
    } catch (e) {
      console.warn('expression file failed to load:', def.Name, e);
    }
  }

  const im = model.internalModel;
  const cm = im.coreModel;
  im.off && im.off('beforeModelUpdate', exprCtl.handler);
  exprCtl.handler = () => applyExpressionParams(cm, performance.now());
  im.on && im.on('beforeModelUpdate', exprCtl.handler);
}

function applyExpressionParams(cm, now) {
  // always-on base expression (watermark hide etc.), full weight
  if (exprCtl.base) addExpressionParams(cm, exprCtl.base.params, 1);

  const cur = exprCtl.current;
  const prev = exprCtl.prev;
  const since = (now - exprCtl.switchedAt) / 1000;

  if (prev) {
    const w = Math.max(0, 1 - since / prev.fadeOut);
    if (w > 0) addExpressionParams(cm, prev.params, w);
    else exprCtl.prev = null;
  }
  if (cur) {
    const w = Math.min(1, since / cur.fadeIn);
    if (w > 0) addExpressionParams(cm, cur.params, w);
  }

}

function addExpressionParams(cm, params, w) {
  for (const p of params) {
    const id = p.Id || p.id;
    if (!id) continue;
    const base = cm.getParameterValueById(id);
    const blend = (p.Blend || p.blend || 'Add');
    if (blend === 'Overwrite') {
      cm.setParameterValueById(id, base + (p.Value - base) * w);
    } else if (blend === 'Multiply') {
      cm.setParameterValueById(id, base * (1 + (p.Value - 1) * w));
    } else { // Add
      cm.setParameterValueById(id, base + p.Value * w);
    }
  }
}

function expressionDefs() {
  const s = state.model && state.model.internalModel && state.model.internalModel.settings;
  return (s && s.expressions) || [];
}

function setExpressionByName(name) {
  const e = exprCtl.byName.get(name);
  if (!e) return false;
  if (exprCtl.current && exprCtl.current.def !== name) exprCtl.prev = { ...exprCtl.current };
  else if (!exprCtl.current) exprCtl.prev = null;
  exprCtl.current = { ...e, def: name };
  exprCtl.switchedAt = performance.now();
  return true;
}

function clearExpression() {
  if (exprCtl.current) {
    exprCtl.prev = { ...exprCtl.current };
    exprCtl.current = null;
    exprCtl.switchedAt = performance.now();
  }
}

/* Always-on expression layered under every emotion (e.g. watermark hide). */
function setBaseExpression(name) {
  exprCtl.base = exprCtl.byName.get(name) || null;
}

/*
 * Per-frame drawable control for glitched model meshes, enforced after every
 * model update (right before the renderer draws):
 *  - "hideDrawables" are forced invisible at all times;
 *  - "thinkingDrawables" are hidden at rest but pulse while state.thinking
 *    is true — e.g. 大肥鱼's "loading" icon meshes, which ship glitched
 *    visible-on-the-nose but make a cute thinking indicator when driven.
 */
function wireDrawableControl(model, cfg) {
  const cm = model.internalModel.coreModel;
  const raw = cm.getModel();
  const resolve = (ids) => (Array.isArray(ids) ? ids : [])
    .map((id) => cm.getDrawableIndex(String(id)))
    .filter((i) => i >= 0);
  const hidden = resolve(cfg.hideDrawables);
  const thinking = resolve(cfg.thinkingDrawables);
  if (!hidden.length && !thinking.length) return;
  const origUpdate = cm.update;
  cm.update = function (...args) {
    const out = origUpdate.apply(this, args);
    for (const i of hidden) raw.drawables.opacities[i] = 0;
    if (thinking.length) {
      const o = state.thinking ? 0.55 + 0.45 * Math.sin(performance.now() / 180) : 0;
      for (const i of thinking) raw.drawables.opacities[i] = o;
    }
    return out;
  };
}

function toggleBaseExpression(name) {
  if (exprCtl.base) exprCtl.base = null;
  else setBaseExpression(name);
  return !!exprCtl.base;
}

function playMotionGroup(name) {
  const m = state.model;
  if (!m || !name) return false;
  try {
    const defs = m.internalModel.settings.motions || {};
    const list = defs[name];
    if (!Array.isArray(list) || !list.length) return false;
    m.motion(name, Math.floor(Math.random() * list.length), 3); // 3 = FORCE
    return true;
  } catch (e) {
    console.warn('motion failed:', e);
    return false;
  }
}

function playRandomMotion() {
  const m = state.model;
  if (!m) return;
  try {
    const defs = m.internalModel.settings.motions || {};
    const groups = Object.keys(defs).filter((g) => (defs[g] || []).length);
    if (!groups.length) return;
    const g = groups.includes('Idle') ? 'Idle' : groups[0];
    m.motion(g, Math.floor(Math.random() * defs[g].length), 3); // 3 = FORCE
  } catch (e) {
    console.warn('motion failed:', e);
  }
}

/* Apply a character emotion (from characters/<id>.json).
   Built-in characters drive expressions; imported models may also map a motion
   group per emotion (auto-mapped from the model's Motions). */
function applyEmotion(tag) {
  if (!state.char || !tag) return;
  const e = (state.char.emotions || []).find(
    (x) => String(x.tag).toLowerCase() === String(tag).toLowerCase()
  );
  if (!e) return;
  if (!e.expression || e.expression === 'none') clearExpression();
  else setExpressionByName(e.expression);
  if (!(e.motion && playMotionGroup(e.motion))) playRandomMotion();
  reactPortrait(tag);
}

/* ---------------- interaction: tap reaction & hotkeys ---------------- */

let tapTimer = 0;

/* Clicking/tapping the character plays a short reaction: a random
   "tapExpressions" entry from the character config (falls back to a random
   motion), fading back to neutral after a moment. */
function tapReaction() {
  const list = (state.char && state.char.tapExpressions) || [];
  if (!list.length || !state.model) {
    playRandomMotion();
    return;
  }
  const name = list[Math.floor(Math.random() * list.length)];
  if (setExpressionByName(name)) {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(() => {
      if (exprCtl.current && exprCtl.current.def === name) clearExpression();
    }, 1800);
  } else {
    playRandomMotion();
  }
}

function wireInteraction() {
  // distinguish a click from a window drag: the Electron drag moves the
  // window under a stationary cursor, so screenX/screenY change on drags
  let downAt = null;
  els.canvas.addEventListener('mousedown', (e) => {
    downAt = { x: e.screenX, y: e.screenY };
  });
  els.canvas.addEventListener('click', (e) => {
    if (downAt && Math.hypot(e.screenX - downAt.x, e.screenY - downAt.y) > 6) return;
    tapReaction();
  });
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (!state.char || !state.char.hotkeys) return;
    const name = state.char.hotkeys[e.key];
    if (!name) return;
    if (exprCtl.current && exprCtl.current.def === name) clearExpression();
    else if (!setExpressionByName(name)) console.warn('hotkey expression not found:', name);
  });
}

/* ---------------- speech bubble (roleplay formatting) ---------------- */

/* Parse light roleplay markdown into styled segments:
   *action* -> italic stage direction, **text** -> bold,
   `code` -> monospace (formulas/data), SHOUTING -> raised voice. */
function parseRichText(text) {
  const s = String(text || '');
  const segs = [];
  const pushPlain = (t) => {
    for (const part of t.split(/(\b[A-ZÁÉÍÓÚÜÑ]{2,}\b)/g)) {
      if (!part) continue;
      segs.push({ text: part, style: /^[A-ZÁÉÍÓÚÜÑ]{2,}$/.test(part) ? 'shout' : 'plain' });
    }
  };
  const re = /(\*\*[^*]+\*\*)|(\*[^*]+\*)|(`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    pushPlain(s.slice(last, m.index));
    if (m[1]) segs.push({ text: m[1].slice(2, -2), style: 'bold' });
    else if (m[2]) segs.push({ text: m[2].slice(1, -1), style: 'action' });
    else if (m[3]) segs.push({ text: m[3].slice(1, -1), style: 'code' });
    last = m.index + m[0].length;
  }
  pushPlain(s.slice(last));
  return segs;
}

/* Render segments into the container, revealing only the first
   revealCount characters (or everything when null). Built with DOM APIs —
   model output is untrusted and must never be innerHTML'd. */
function renderRich(container, text, revealCount) {
  container.textContent = '';
  let shown = 0;
  for (const seg of parseRichText(text)) {
    const take = revealCount === null ? seg.text.length : Math.max(0, Math.min(seg.text.length, revealCount - shown));
    shown += seg.text.length;
    if (revealCount !== null && take === 0) continue;
    const span = document.createElement('span');
    if (seg.style !== 'plain') span.className = seg.style;
    span.textContent = revealCount === null ? seg.text : seg.text.slice(0, take);
    container.appendChild(span);
    if (revealCount !== null && shown >= revealCount) break;
  }
}

async function showBubble(text, typed = true) {
  const token = ++state.typeToken;
  els.bubble.classList.remove('hidden');
  els.bubbleText.textContent = '';
  const stick = () => { els.bubbleText.scrollTop = els.bubbleText.scrollHeight; };
  if (!typed) {
    renderRich(els.bubbleText, text, null);
    els.bubbleText.classList.toggle('thinking', String(text).trim() === '…');
    stick();
    return;
  }
  const total = String(text || '').length;
  const step = Math.max(1, Math.ceil(total / 110)); // cap the typewriter at ~2.5s
  for (let i = 0; i <= total; i += step) {
    if (token !== state.typeToken) return;
    renderRich(els.bubbleText, text, i);
    stick();
    await sleep(20);
  }
  els.bubbleText.classList.remove('thinking');
  renderRich(els.bubbleText, text, null);
  stick();
}

/* ---------------- AI system prompt ---------------- */

function buildSystem(char) {
  const emo = (char.emotions || [])
    .filter((e) => e.useForAI !== false && e.tag !== 'neutral')
    .map((e) => `[emotion:${e.tag}] = ${e.desc}`)
    .join('\n');
  const mood = MOODS[cfg.mood] || null;
  const len = LENGTHS[cfg.length] || LENGTHS.short;
  const langInstr = LANG_INSTR[cfg.lang] || LANG_INSTR.auto;

  const lines = [
    `You are ${char.name}${char.nameAlt ? ` (${char.nameAlt})` : ''}, a Live2D VTuber avatar living on the user's desktop. You are ${char.name} herself, NOT an AI assistant — never break character, never mention being an AI.`,
    '',
    'PERSONALITY:',
    char.personality || '',
    '',
    'SPEAKING STYLE:',
    char.speakingStyle || '',
  ];
  if (mood) {
    lines.push('', 'CURRENT EXTRA MOOD (layer this on top of your personality for every reply):', mood);
  }
  lines.push(
    '',
    'REPLY RULES (strict):',
    '1. ' + langInstr,
    '2. ' + len.prompt,
    '3. Always stay fully in character.',
    '3b. Write CLEAN text: never stutter or repeat first letters (no \"s-soy\", \"b-bueno\" style stammering).',
    '3c. Format replies like roleplay chat: put actions, gestures and expressions *between asterisks* (they render in italics), use **bold** for strong emphasis, SHOUT IN CAPS when yelling (sparingly), and `backticks` for formulas, numbers or technical terms when relevant. Plain text is spoken words.',
    '4. Start EVERY reply with exactly one emotion tag chosen from this list:',
    emo,
    '',
    'Output format: [emotion:tag]your reply here',
    'Example: [emotion:deadpan] Mm. You called? Make it quick.',
  );
  return lines.join('\n');
}

/* Parse the [emotion:tag] out of an AI reply (wherever it appears). */
function parseReply(text) {
  const s = String(text || '');
  const m = s.match(/\[\s*emotion\s*:\s*([\w-]+)\s*\]/i);
  if (!m) return { emotion: null, text: s.trim() };
  const rest = (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim();
  return { emotion: m[1].toLowerCase(), text: rest || '…' };
}

/* ---------------- chat ---------------- */

function setBusy(b) {
  state.busy = b;
  els.sendBtn.disabled = b;
}

async function send() {
  const text = els.chatInput.value.trim();
  if (!text || state.busy || !state.char) return;
  els.chatInput.value = '';
  setBusy(true);
  state.thinking = true;
  state.history.push({ role: 'user', content: text });
  document.body.classList.add('chat-started');
  saveHistory();
  showBubble('…', false);

  try {
    const len = LENGTHS[cfg.length] || LENGTHS.short;
    const isFree = cfg.provider === 'free';
    const payload = {
      provider: cfg.provider,
      baseUrl: isFree ? '' : cfg.baseUrl.trim(),
      apiKey: isFree ? '' : cfg.apiKey.trim(),
      model: isFree ? '' : cfg.model.trim(),
      system: buildSystem(state.char),
      messages: state.history.slice(-12),
      maxTokens: len.maxTokens,
      temperature: state.char.temperature ?? 0.9,
    };
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'HTTP ' + r.status);

    const reply = (data.text || '').trim();
    if (!reply) throw new Error('empty reply from model');
    state.thinking = false; // reply arrived — stop the thinking indicator
    state.history.push({ role: 'assistant', content: reply });

    const parsed = parseReply(reply);
    applyEmotion(parsed.emotion);
    await showBubble(parsed.text, true);
  } catch (e) {
    showBubble('⚠ ' + e.message, false);
  } finally {
    saveHistory();
    if (els.historyPanel && els.historyPanel.classList.contains('open')) renderHistory();
    setBusy(false);
    state.thinking = false;
  }
}

els.chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  send();
});

/* ---------------- desktop window (Electron) ---------------- */

/* Drag the window from anywhere on the character: mouse-down is forwarded
   to the main process, which tracks the real cursor and moves the window. */
function wireDesktopWindow() {
  if (!window.vtuberDesktop) return; // browser mode — nothing to drag

  const startDrag = (e) => {
    if (e.button !== 0) return;
    window.vtuberDesktop.dragStart();
  };
  els.canvas.addEventListener('mousedown', startDrag);  window.addEventListener('mouseup', () => window.vtuberDesktop.dragEnd());
  els.closeApp.addEventListener('click', () => window.vtuberDesktop.close());
}

/* Auto-hide: all controls fade out while the cursor is outside the window.
   They stay visible while the chat input is focused or the settings panel
   is open, and come back the moment the cursor re-enters. */
let mouseOutside = false;

function updateUiVisibility() {
  const inputFocused = document.activeElement === els.chatInput;
  document.body.classList.toggle('ui-hidden', mouseOutside && !inputFocused);
}

function wireAutoHide() {
  document.addEventListener('mouseleave', () => {
    mouseOutside = true;
    updateUiVisibility();
  });
  document.addEventListener('mouseenter', () => {
    mouseOutside = false;
    updateUiVisibility();
  });
  els.chatInput.addEventListener('focus', updateUiVisibility);
  els.chatInput.addEventListener('blur', updateUiVisibility);
}


/* ---------------- screen vision (Electron) ---------------- */

const WATCH_INTERVAL_MS = 75000;

function visionPrompt(mode) {
  if (mode === 'peek') {
    return '(The user asks you to look at a live screenshot of their screen.) Look carefully at what the user is doing right now and comment on it IN CHARACTER — something related to what you see, with your usual emotion tag. Always say something; never reply [none].';
  }
  return "(You glance at a live screenshot of the user's screen.) If there is something specific and interesting on it worth reacting to IN CHARACTER (a game, a video, code, an app, something funny or notable), comment on it briefly with your emotion tag. If there is truly nothing worth saying, reply exactly [none] and nothing else.";
}

async function visionTurn(mode) {
  const shot = await window.vtuberDesktop.captureScreen();
  if (!shot) {
    if (mode === 'peek') showBubble('⚠ Could not capture the screen', false);
    return;
  }
  const len = LENGTHS[cfg.length] || LENGTHS.short;
  const payload = {
    provider: cfg.provider,
    baseUrl: cfg.provider === 'free' ? '' : cfg.baseUrl.trim(),
    apiKey: cfg.provider === 'free' ? '' : cfg.apiKey.trim(),
    model: cfg.provider === 'free' ? '' : cfg.model.trim(),
    system: buildSystem(state.char) + "\n\nSCREEN VISION: the last user message includes a live screenshot of the user's screen. Trust what you see in the image over guesses.",
    messages: [...state.history.slice(-6), { role: 'user', content: visionPrompt(mode) }],
    imageUrl: shot,
    maxTokens: Math.max(len.maxTokens, 400),
    temperature: state.char.temperature ?? 0.9,
  };
  const r = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'HTTP ' + r.status);
  const reply = (data.text || '').trim();
  if (!reply) throw new Error('empty reply');

  if (/^\[none\]/i.test(reply)) {
    // the glance found nothing interesting — for a manual peek, say so in character
    if (mode === 'peek') {
      const fallback = '(se encoge de hombros) Nada interesante en tu pantalla ahora mismo.';
      state.history.push({ role: 'user', content: '(the user shares a screenshot of their screen)' });
      state.history.push({ role: 'assistant', content: fallback });
      await showBubble(fallback, true);
    }
    return;
  }

  state.history.push({ role: 'user', content: '(the user shares a screenshot of their screen)' });
  state.history.push({ role: 'assistant', content: reply });

  const parsed = parseReply(reply);
  applyEmotion(parsed.emotion);
  await showBubble(parsed.text, true);
}

/* Manual peek: she always comments on what is on screen. */
async function peekScreen() {
  if (state.busy || !state.char || !window.vtuberDesktop) return;
  setBusy(true);
  showBubble('…', false);
  try {
    await visionTurn('peek');
  } catch (e) {
    showBubble('⚠ ' + e.message, false);
  } finally {
    setBusy(false);
  }
}

/* Auto-watch: every WATCH_INTERVAL_MS she glances at the screen and
   comments only when there is something worth saying. */
let watchInFlight = false;

function startWatcher() {
  if (!window.vtuberDesktop) return;
  setInterval(async () => {
    if (cfg.watch !== 'on' || state.busy || watchInFlight || !state.char) return;
    watchInFlight = true;
    try {
      await visionTurn('watch');
    } catch { /* a failed glance is silent */ }
    finally { watchInFlight = false; }
  }, WATCH_INTERVAL_MS);
}

function openSettings() {
  window.open('/settings.html', 'vtuber-settings', 'width=470,height=780');
}

function wireSettings() {
  // Electron frameless mode: transparent background + window drag/close
  if (navigator.userAgent.includes('Electron')) {
    document.documentElement.classList.add('electron');
    document.body.classList.add('electron');
  }
  wireDesktopWindow();
  wireAutoHide();
  wireInteraction();

  // settings live in their own window now
  els.gear.addEventListener('click', openSettings);
  els.peekBtn.addEventListener('click', () => peekScreen());
}

/* ---------------- init ---------------- */

async function init() {
  try {
    const r = await fetch('/api/characters');
    state.characters = await r.json();
  } catch (e) {
    console.error('failed to load characters:', e);
  }

  loadCfg();
  state.zoom = cfg.zoom;

  const validChar = state.characters.some((c) => c.id === cfg.character);
  if (!validChar) cfg.character = (state.characters[0] && state.characters[0].id) || '';

  applyI18n();
  wireSettings();
  wireHistory();

  if (cfg.character) await loadCharacter(cfg.character);
  else showBubble('⚠ No character configs found in ./characters', false);

  startWatcher();
}

// make sure the plugin uses pixi's shared ticker
try { PIXI.live2d.Live2DModel.registerTicker(PIXI.Ticker); } catch { /* already registered */ }

// small automation hook (debugging and tests)
window.__vtuber = {
  get state() { return state; },
  get mode() { return state.mode; },
  get app() { return app; },
  applyEmotion,
  setExpressionByName,
  clearExpression,
  setBaseExpression,
  setZoom,
  playRandomMotion,
  showBubble,
  buildSystem,
  loadCharacter,
  enterPortraitMode,
};

init();
