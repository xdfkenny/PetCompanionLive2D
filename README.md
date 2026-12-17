# Live2D VTuber App

A simple desktop VTuber app: a Live2D character lives in your browser, chats
with you through an AI agent (OpenAI-compatible **or** Anthropic APIs), shows
her replies in a speech bubble, and plays her own Live2D expressions and
motions based on the emotion she picks.

Characters: **Ellen Joe (艾莲·乔)** (Zenless Zone Zero), **大肥鱼** (the DeepSeek
whale-girl persona) and **神宫白子** — model folders live in `../models/`, served
directly from there (no files copied).

---

## Quick start

**Desktop app (recommended)** — frameless, transparent, always-on-top window;
the character floats directly on your desktop:

```bat
run.bat        (or start.bat — same thing)
```

or `npm run app` (Electron 33 — already installed in `node_modules`).

The window has no taskbar chrome: **drag the character or name tag** to move
it, ✕ (bottom bar) closes, ⚙ opens the AI settings. It stays above other
windows. The greeting message follows the selected UI language.

**Browser mode** (also works fine):

```bat
start-browser.bat
```

Then open **http://localhost:8787**. Requires Node.js 18+ (tested on 22).
No npm install needed for browser mode — zero dependencies; only the desktop
mode uses the bundled Electron.

## Configuration (⚙ button — opens its own settings window)

The ⚙ button opens settings in a **separate window** so you can manage them
while watching the character. Changes apply instantly over a live channel:
switching character swaps the model immediately.

The **Character selector is an image grid** — every model shows its portrait
(the artist's preview image when the folder has one, otherwise a snapshot is
generated automatically and saved as `preview.png` in the model folder).

| Field | What it does |
|---|---|
| Provider | **`Free ✨`** (default — built-in free AI, zero setup, works out of the box), `OpenAI-compatible` (api.openai.com, DeepSeek, Moonshot, one-api, Ollama, …), `Anthropic`, or `Mock` (offline test) |
| API base URL / key / Model | Only shown for non-free providers. OpenAI-style URLs include `/v1`; Anthropic style is the bare host (a trailing `/v1` is handled too). Keys are stored in your browser's localStorage and proxied server-side. "Fetch models" pulls the model list through the local server. |
| Character | Switches the Live2D model + personality (see below). |
| Mood | Extra personality layer on top of the character's base mood: Normal / Happy / Sad / Angry / Bored / Hot (in heat) / Sleepy / Excited — changes how she replies while staying in character. |
| Answer length | Short (1–2 sentences, ~25 words), Medium (2–4 sentences), Long (a short paragraph). Caps `max_tokens` accordingly. |
| View | Camera preset like a VTuber: Full body / Half body / Bust up / Face close-up. |
| Language | UI language **and** the character's reply language: Auto (match what you write), English, Español, 中文. |

Settings are saved automatically. All UI text switches language instantly.

## Chat & behavior

- Type in the bar at the bottom and press Enter / Send. All controls
  (input, buttons, name tag) fade away when the cursor leaves the window and
  come back when it enters.
- The AI is instructed (system prompt) to stay in character, follow the
  selected mood + length + language, and to **tag every reply with one
  emotion** from the character's list, e.g. `[emotion:shock] Eh?! Say that again.`
- The app parses the tag, plays the matching Live2D **expression** plus a
  random **motion**, and the rest of the reply is typed into the speech bubble.
- **Expressions are controlled by the character only** — the user cannot
  trigger them by hand; they fire from the AI's emotion tags.
- Drag anywhere on the character to move the window.
- Recent chat history (last 12 messages) is sent for context.

### About the watermark

This model ships with an always-visible anti-theft watermark. The artist
built a switch for it: the `shuiyin` expression (sets `Paramheadxy = 30`).
The app applies that expression as an **always-on base layer** under every
emotion, so the watermark stays hidden while expressions still work. Set
`"defaultExpression"` in the character config to enable this for other models
(omit it for models without a watermark).

### Screen vision (desktop app only)

She can **see your screen** and comment on what you are doing:

- **👀 button** (bottom bar) — asks her to look at the screen right now and
  react in character to whatever is on it (games, videos, code, tabs…).
- **Watch my screen** (settings, on by default) — every 75 s she glances at a
  screenshot and speaks up *only* when there is something worth commenting on.
- Vision replies use the same character/mood/emotion system (the emotion tag
  still drives her expression). Requires a vision-capable model — the built-in
  free provider supports it; other providers need a multimodal model
  (gpt-4o, claude, gemini…). Vision requests use a larger token budget
  (reasoning models think before answering, ~20-50 s).

## Adding a new character (e.g. 大肥鱼 later)

1. Drop the model folder into `../models/` next to this app (e.g. `../models/DaFeiYu/`).
2. Copy `characters/ellen.json` to `characters/dafeiyu.json` and edit:

```jsonc
{
  "id": "dafeiyu",                       // unique, used in the UI + model URLs
  "name": "大肥鱼",
  "nameAlt": "",
  "role": "...",                          // who she is
  "modelDir": "../models/DaFeiYu",        // relative to this app folder (or absolute)
  "modelFile": "model.model3.json",       // relative to modelDir
  "greeting": "...",                      // shown in the bubble on load
  "maxTokens": 120,                       // reply length cap
  "temperature": 0.9,
  "defaultExpression": null,              // e.g. "shuiyin" if the model has a watermark switch
  "personality": "...",                   // mood & how she should behave — goes into the system prompt
  "speakingStyle": "...",                 // sentence length, quirks, language habits
  "emotions": [                           // what the AI can pick from
    { "tag": "neutral",  "expression": null,   "desc": "calm resting face", "useForAI": false },
    { "tag": "happy",    "expression": "smile", "desc": "happy, pleased" }
    // tag: the id the AI writes; expression: the .exp3.json Name from the model3.json
  ]
}
```

3. Refresh the page — the character appears in the dropdown. No restart needed.

Tip: to find out what each expression looks like, use the number keys while
watching the model, then write the descriptions in `emotions` accordingly —
the AI relies on those descriptions to pick the right mood.

## Project layout

```
vtuber-app/
├── electron/main.js         Electron shell: frameless transparent always-on-top window
│                           (runs server.js in-process; IPC window dragging; single instance)
├── electron/preload.js      Secure bridge for drag/close from the page
├── server.js               Zero-dependency Node server:
│                           - serves public/ (the app)
│                           - serves each character's Live2D files at /models/<id>/…
│                           - proxies /api/chat + /api/models to OpenAI/Anthropic
│                           - built-in FREE provider (credentials stay server-side)
│                           - "mock" provider for offline testing
├── characters/*.json       One config per character (personality + emotions + paths)
├── public/
│   ├── index.html / style.css / main.js   (trilingual UI: EN / ES / ZH)
│   └── vendor/             pixi.js 6.5.10 + pixi-live2d-display (cubism4) + Cubism Core
├── test/stub-provider.js   Local fake OpenAI/Anthropic server for testing the proxy
├── run.bat                 Launch the desktop app (Windows) — start.bat is identical
└── start-browser.bat       Launch browser mode (Windows)
```

### Notes on the Live2D runtime

- Model rendering uses `pixi-live2d-display` 0.4.0 (Cubism 4 build) + the
  official Cubism Core — all vendored locally, no CDN needed at runtime.
- That plugin has a bug where Cubism-4 expression files are parsed with an
  empty parameter list (expressions never actually reach the model). `main.js`
  works around it with a small custom expression controller that loads the raw
  `.exp3.json` files and applies their parameters every frame via the
  internal model's `beforeModelUpdate` event. It also layers the
  `defaultExpression` (watermark hide) under the active emotion.
- Idle motions kept in an unnamed motion group (like this model's
  `Motions: { "" }`) are aliased to the `Idle` group so they loop automatically.
- The page exposes a `window.__vtuber` hook (`applyEmotion`, `showBubble`, …) for automation.

## Testing without an API key

1. Provider → **Mock (offline test, no key)** → Fetch models → pick one.
2. Chat — the mock replies with rotating emotion-tagged lines so you can see
   expressions, motions and the bubble working.

For proxy testing without touching real APIs:

```bat
node test\stub-provider.js   &:: fake provider on http://localhost:9991
```

Then set base URL to `http://localhost:9991/v1` (OpenAI-compatible) or
`http://localhost:9991` (Anthropic) with any key.

## Roadmap (as agreed)

- [x] Chat-driven replies, expressions, motions, speech bubble
- [x] OpenAI-compatible + Anthropic providers, model list by request
- [x] Ellen Joe character with ZZZ personality
- [ ] Voice recognition (speech → text input)
- [ ] 大肥鱼 (DeepSeek) character
