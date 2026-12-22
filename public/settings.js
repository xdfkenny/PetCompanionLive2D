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
      localStorage.setItem(SKEY, JSON.stringify(settings));
      grid.querySelectorAll('.char-card').forEach((el) => el.classList.remove('active'));
      card.classList.add('active');
      if (channel) channel.postMessage({ type: 'settings-updated' });
    });
    grid.appendChild(card);
  }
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

  buildCharGrid();
}

init();
