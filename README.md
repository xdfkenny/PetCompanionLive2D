# PetCompanionLive2D

<p align="center">
  <a href="https://github.com/xdfkenny/PetCompanionLive2D/actions/workflows/ci.yml"><img src="https://github.com/xdfkenny/PetCompanionLive2D/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-18+-339933.svg" alt="Node.js 18+" /></a>
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-33-47848F.svg" alt="Electron 33" /></a>
  <a href="https://www.live2d.com/"><img src="https://img.shields.io/badge/Live2D-Cubism%204-ff69b4.svg" alt="Live2D Cubism 4" /></a>
</p>

> Frameless, transparent Live2D desktop companion powered by OpenAI-compatible and Anthropic AI agents.

**PetCompanionLive2D** floats a Live2D Cubism 4 character directly over your desktop (or in a browser tab). A zero-dependency Node.js server serves local Live2D models, proxies chat and model-list requests to OpenAI-compatible or Anthropic endpoints, and drives expressions and motions from AI-emitted `[emotion:<tag>]` markers.

---

## Features

- **Frameless transparent desktop shell** — Electron 33 always-on-top window with click-through chrome, drag-anywhere movement, auto-fading controls, and a separate live-synced settings window.
- **Multi-provider AI proxy** — supports any **OpenAI-compatible** endpoint (OpenAI, DeepSeek, Moonshot, Ollama, one-api), **Anthropic**, an optional server-side `free` provider configured via environment variables, and a built-in **Mock** provider for offline testing.
- **Emotion-driven Live2D controller** — parses `[emotion:<tag>]` tags from assistant replies and drives raw `.exp3.json` parameters per frame via `beforeModelUpdate` (working around `pixi-live2d-display`'s Cubism 4 expression bug), with an optional `defaultExpression` base layer for model watermark toggles.
- **Screen vision (desktop mode)** — on-demand screen glance button and optional periodic screen watching (every 75 s) using multimodal models with an expanded token budget.
- **Character & mood system** — JSON character manifests (`characters/*.json`) with portrait grids, automatic `preview.png` snapshot capture, mood overlays, reply length caps, camera zoom presets, and trilingual UI/reply support (English, Español, 中文).
- **Zero-dependency HTTP server** — `server.js` runs on bare Node.js 18+ with strict path-traversal containment on both `/models/<id>/` and static assets.

---

## Architecture

```mermaid
graph LR
  subgraph Electron ["Electron 33 Desktop Shell (or Browser)"]
    UI[public/main.js · PixiJS + Cubism 4]
    SET[public/settings.js · Settings Window]
  end
  subgraph Server ["server.js · Node.js :8787"]
    API[/api/characters · /api/models · /api/chat]
    MOD[/models/:id/* · static Live2D assets]
  end
  AI[OpenAI-compatible / Anthropic / Mock]
  DISK[(../models/* + characters/*.json)]

  UI <-->|HTTP / JSON| API
  SET <-->|BroadcastChannel + HTTP| API
  UI -->|model3 / moc3 / exp3| MOD
  MOD --- DISK
  API -->|server-side proxy| AI
```

---

## Repository layout

```text
electron/
  main.js                 Electron shell: transparent always-on-top window, IPC drag/close, single-instance lock
  preload.js              contextBridge API for window drag, close, and screen capture
server.js                 zero-dependency Node server: static UI, /models/<id>/*, /api/chat, /api/models
characters/*.json         character manifests (personality, speaking style, emotions, relative modelDir)
public/
  index.html / style.css / main.js        main companion canvas, bubble, chat bar, expression controller
  settings.html / settings.js             separate settings window with character portrait grid
  vendor/                                 vendored pixi.js, pixi-live2d-display (cubism4), Cubism Core
test/
  server.test.js          automated HTTP integration tests for characters, mock/OpenAI/Anthropic proxy, security
  stub-provider.js        standalone local fake OpenAI + Anthropic server on :9991
DESIGN.md                 visual tokens, typography, and motion specification
PRODUCT.md                product framing and UX constraints
run.bat / start.bat / start-browser.bat   Windows launchers
```

---

## Getting started

### Prerequisites

| Tool | Version | Used for |
|---|---|---|
| Node.js | 18+ (tested on 22) | HTTP server (`server.js`) and integration tests |
| Electron | 33 (`npm install`) | desktop transparent window mode (optional for browser mode) |
| Live2D Cubism 4 models | user-supplied | placed in `../models/<ModelFolder>/` (not committed in repo) |

### Run locally

```bash
git clone https://github.com/xdfkenny/PetCompanionLive2D.git && cd PetCompanionLive2D

# Browser mode (zero dependencies)
npm start               # serves http://localhost:8787

# Desktop mode (frameless transparent overlay)
npm install
npm run app             # or run.bat on Windows
```

> [!TIP]
> To enable the optional server-side `free` provider without exposing keys to the browser, set `FREE_PROVIDER_API_KEY` (and optionally `FREE_PROVIDER_BASE_URL` / `FREE_PROVIDER_MODEL`) in your environment before starting the server. Otherwise select **OpenAI-compatible**, **Anthropic**, or **Mock** in Settings.

### Adding a Live2D model

1. Drop your Cubism 4 model folder into `../models/<FolderName>/` alongside this directory.
2. Copy any manifest in `characters/` (e.g., `characters/ellen.json`), set `id`, `modelDir`, `modelFile`, `personality`, and `emotions`, and reload — no server restart required.

---

## Development

| Area | Command |
|---|---|
| API integration tests | `npm test` (`node --test test/server.test.js`) |
| Syntax check | `node --check server.js && node --check electron/main.js && node --check electron/preload.js` |
| Manual stub provider | `node test/stub-provider.js` (listens on `http://localhost:9991`) |

---

## Documentation

- [`DESIGN.md`](DESIGN.md) — color palette, scrims, typography, and motion tokens.
- [`PRODUCT.md`](PRODUCT.md) — interaction model and companion behavior rules.

---

<p align="center">
  <sub>PetCompanionLive2D · Transparent Live2D desktop companion with AI-driven expressions.</sub>
</p>
