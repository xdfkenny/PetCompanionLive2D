<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/pet-wordmark-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="public/brand/pet-wordmark-light.svg" />
    <img src="public/brand/pet-wordmark-dark.svg" width="540" alt="PetCompanionLive2D" />
  </picture>
</p>

<p align="center">
  <a href="https://github.com/xdfkenny/PetCompanionLive2D/actions/workflows/ci.yml"><img src="https://github.com/xdfkenny/PetCompanionLive2D/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT%20(app%20code)-blue.svg" alt="License: MIT" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-18%2B-339933.svg" alt="Node.js 18+" /></a>
  <a href="https://www.electronjs.org/"><img src="https://img.shields.io/badge/Electron-33-47848F.svg" alt="Electron 33" /></a>
  <a href="https://www.live2d.com/"><img src="https://img.shields.io/badge/Live2D-Cubism%204-ff69b4.svg" alt="Live2D Cubism 4" /></a>
</p>

> Frameless, transparent Live2D desktop companion powered by OpenAI-compatible and Anthropic AI agents.

**PetCompanionLive2D** floats a Live2D Cubism 4 character directly over your desktop (or in a browser tab). A zero-dependency Node.js server serves local Live2D models, proxies chat and model-list requests to OpenAI-compatible or Anthropic endpoints, and drives expressions and motions from AI-emitted `[emotion:<tag>]` markers.

<p align="center">
  <img src="docs/screenshots/desktop-hero.png" width="920" alt="PetCompanionLive2D floating transparently over a desktop" />
</p>

---

## Avatar showcase

All twelve character manifests in [`characters/`](characters/) rendered live in PetCompanionLive2D (Live2D model binaries are **not** bundled in this repository; see [Avatar credits & licenses](#avatar-credits--licenses)):

| Ellen Joe (`ellen`) | 藿藿 / Huohuo (`huohuo`) | 大肥鱼 / DeepSeek (`deepseek`) | Retrynow Miku (`miku`) |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/avatar-ellen.png" width="210" alt="Ellen Joe" /> | <img src="docs/screenshots/avatar-huohuo.png" width="210" alt="Huohuo" /> | <img src="docs/screenshots/avatar-deepseek.png" width="210" alt="DeepSeek Da Fei Yu" /> | <img src="docs/screenshots/avatar-miku.png" width="210" alt="Retrynow Miku" /> |

| 神宫白子 / Shirako (`shirako`) | 11月椿 / Tsubaki (`tsubaki`) | 薇薇安 / Vivian (`vivian`) | 八千代辉夜姬 / Yachiyo (`yachiyo`) |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/avatar-shirako.png" width="210" alt="Jingu Shirako" /> | <img src="docs/screenshots/avatar-tsubaki.png" width="210" alt="Tsubaki" /> | <img src="docs/screenshots/avatar-vivian.png" width="210" alt="Vivian" /> | <img src="docs/screenshots/avatar-yachiyo.png" width="210" alt="Tsukimi Yachiyo" /> |

| Narielle (`narielle`) | Allium (`allium`) | 魔女 / SnowBear Witch (`witch`) | ellot (`ellot`) |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/avatar-narielle.png" width="210" alt="Narielle" /> | <img src="docs/screenshots/avatar-allium.png" width="210" alt="Allium" /> | <img src="docs/screenshots/avatar-witch.png" width="210" alt="SnowBear Witch" /> | <img src="docs/screenshots/avatar-ellot.png" width="210" alt="ellot" /> |

---

## Features

- **Frameless transparent desktop shell** — Electron 33 always-on-top window with click-through chrome, drag-anywhere movement, auto-fading controls, and a separate live-synced tabbed settings window.
- **Multi-provider AI proxy** — supports any **OpenAI-compatible** endpoint (OpenAI, DeepSeek, Moonshot, Ollama, one-api), **Anthropic**, an optional server-side `free` provider configured via environment variables, and a built-in **Mock** provider for offline testing.
- **Emotion-driven Live2D controller** — parses `[emotion:<tag>]` tags from assistant replies and drives raw `.exp3.json` parameters per frame via `beforeModelUpdate` (working around `pixi-live2d-display`'s Cubism 4 expression bug), with an optional `defaultExpression` base layer for model watermark toggles.
- **Screen vision (desktop mode)** — on-demand screen glance button and optional periodic screen watching (every 75 s) using multimodal models with an expanded token budget.
- **Character & mood system** — JSON character manifests (`characters/*.json`) with portrait grids, automatic `preview.png` snapshot capture, mood overlays, reply length caps, camera zoom presets, and trilingual UI/reply support (English, Español, 中文).
- **Bring your own Live2D model** — Settings → **Characters** → **Add your own model** opens a bottom sheet that takes a folder with a Cubism 4 `*.model3.json` (Browse… in the desktop app, or paste the path) and auto-maps it: expressions → emotions, hotkeys `1..9,0`, tap reactions, watermark/hide expression → always-on base, motion groups matched by name (or emotions synthesized from motions when there are none), plus name/id/preview. Optional AI enrichment (unchecked by default) reuses the chat provider / API key / model already configured to write personality + emotion descriptions, falling back to the local mapping if it fails.
- **Portrait fallback mode** — when a Live2D binary is not installed (or fails to load), the companion opens as a bundled portrait card (`docs/screenshots/avatar-<id>.png`) instead of an error. Chat, starter prompts, emotion reactions and history all keep working, so a fresh clone is usable with zero model files (with the Mock provider it works fully offline).
- **Persistent chat + history drawer** — conversations survive reloads per character (localStorage, last 24 turns) and can be reviewed or cleared in the slide-in history drawer (☰ button, Esc closes).
- **Zero-dependency HTTP server** — `server.js` runs on bare Node.js 18+ with strict path-traversal containment on `/models/<id>/`, `/avatars/<id>.png` and static assets; `/api/health` reports how many models/portraits are available.

---

## Architecture

```mermaid
graph LR
  subgraph Electron ["Electron 33 Desktop Shell (or Browser)"]
    UI["public/main.js · PixiJS + Cubism 4"]
    SET["public/settings.js · Settings Window"]
  end
  subgraph Server ["server.js · Node.js :8787"]
    API["/api/characters · /api/models · /api/chat"]
    MOD["/models/:id/* · static Live2D assets"]
  end
  AI["OpenAI-compatible / Anthropic / Mock"]
  DISK[("../models/* + characters/*.json")]

  UI <-->|"HTTP / JSON"| API
  SET <-->|"BroadcastChannel + HTTP"| API
  UI -->|"model3 / moc3 / exp3"| MOD
  MOD --- DISK
  API -->|"server-side proxy"| AI
```

---

## Repository layout

```text
electron/
  main.js                 Electron shell: transparent always-on-top window, tray/dock icons, IPC drag/close, single-instance lock
  preload.js              contextBridge API for window drag, close, and screen capture
  icons/                  rasterized app icon and tray icons (generated from public/brand/)
server.js                 zero-dependency Node server: static UI, /models/<id>/*, /api/chat, /api/models,
                          /api/models/scan, /api/models/import, /api/characters/remove, /api/characters/preview
lib/live2d-import.js      model3/exp3/motion3/cdi3 scanner + deterministic expression→emotion/hotkey/motion mapping
characters/*.json         character manifests (built-ins + user-imported autoImported ones)
public/
  index.html / style.css / main.js        main companion canvas, bubble, chat bar, expression controller
  settings.html / settings.js             tabbed studio: Characters (hero, grid, import sheet), AI provider, Style
  brand/                                  SVG logo kit (dark/light icons, mono mark, favicon, dark/light wordmarks)
  vendor/                                 vendored pixi.js, pixi-live2d-display (cubism4), Cubism Core
docs/screenshots/         desktop hero and per-avatar Live2D showcase captures
test/
  server.test.js          HTTP integration tests for characters, mock/OpenAI/Anthropic proxy, security, imports
  import.test.js          scanner / mapping / overrides / import-remove API tests
  fixtures/live2d-demo/   synthetic Cubism 4 model for tests (fake moc3, exp3/motion3/cdi3 JSON, preview)
  fixtures/live2d-multi/  two-model folder for the "pick a model" flow
  stub-provider.js        standalone local fake OpenAI + Anthropic server on :9991
DESIGN.md                 visual tokens, typography, and motion specification
PRODUCT.md                product framing and UX constraints
LICENSE                   MIT License for application source code (third-party notices below)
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

### Portrait mode (no model binaries needed)

Live2D model binaries are not redistributed, so a fresh clone has none of them. On load, `/api/characters` tells the frontend which characters have their model on disk (`modelReady`) and which have a bundled portrait (`portraitUrl` → `/avatars/<id>.png`). Characters without a model run in **portrait mode**:

- the bundled character card is shown (cropped above the baked capture chrome) with a "Portrait preview" badge;
- chat, quick starter prompts and `[emotion:tag]` reactions still work (the ring flashes with an emotion-derived colour);
- selecting a provider such as **Mock (offline test)** gives a fully offline conversation;
- the settings window shows the active companion in a hero card (Live2D / Portrait fallback badge, emotion and hotkey counts) and marks each grid card with a status dot plus an accessible label.

Drop the real model folder in place and reload — the Live2D stage replaces the portrait automatically.

> [!TIP]
> To enable the optional server-side `free` provider without exposing keys to the browser, set `FREE_PROVIDER_API_KEY` (and optionally `FREE_PROVIDER_BASE_URL` / `FREE_PROVIDER_MODEL`) in your environment before starting the server. Otherwise select **OpenAI-compatible**, **Anthropic**, or **Mock** in Settings.

### Bring your own Live2D model (Settings → auto-mapped)

The settings window is split into three tabs: **Characters** (active companion hero, character grid, import sheet), **AI** (provider cards, base URL / key / model) and **Style** (mood, answer length, camera view, language).

1. Download any Cubism 4 model folder (it must contain `*.model3.json`, its `.moc3`, textures, and optionally expressions/motions).
2. Open the settings window → **Characters** → **Add your own model** in the hero (or the **+ Add model** tile). Step 1 of the bottom sheet asks for the folder.
3. In the desktop app press **Browse…** (native folder picker) or paste the folder path (or a `*.model3.json` file path) and press **Scan**.
   - A folder with several `*.model3.json` files shows a picker first.
4. Step 2 of the sheet shows the review: model file, expression / motion-group / texture counts, warnings, suggested name and the auto-mapped chips, e.g. `happy smile [1] ▸ Happy` (tag, expression, hotkey, matched motion group), `Always-on base: shuiyin`, tap reactions.
5. Optionally tick **Write personality and emotion descriptions with my AI** to send just the expression names (+ current deterministic tags) to the chat provider / key / model from the **AI** tab and fill personality, speaking style, emotion tags and descriptions. It is unchecked by default; if the call fails or uses the Mock provider the local mapping is used instead.
6. Press **Add character**. The sheet closes, a toast confirms, and the new card is selected, scrolled into view and shown in the hero with a **Yours** pill. The manifest is written to `characters/<id>.json` (`autoImported: true`) and the settings window broadcasts the change so the companion loads it immediately. Imported characters can be removed again via `POST /api/characters/remove { "id": ... }` (built-ins are refused with 403).

How the deterministic mapping works (`lib/live2d-import.js`, no API key needed):

| Source | Mapping |
|---|---|
| `FileReferences.Expressions[].Name` / file name | keyword lexicon (EN/ES/ZH: happy, sad, angry, surprised, shy/blush, wink, sleepy, love, confused, cool, scared, bored, thinking, …) → `tag` + English `desc`; unknown names become a slug tag `special_move` with `desc: expression "…"`; collisions get `_2` |
| watermark/hide names (`shuiyin`, `watermark`, `logo`, `hide`, `去水印`, …) | not an emotion — becomes `defaultExpression` (always-on base expression, e.g. watermark hide) |
| `neutral` / `normal` / `default` / `rest` names | `tag: "neutral"`, `useForAI: false` |
| non-base expressions in order | `hotkeys` `1..9,0` → expression names; up to 4 in `tapExpressions` (click reactions; neutral expressions excluded) |
| `FileReferences.Motions` group names | matched to an emotion by tag/keywords (e.g. `happy` ↔ `Happy`), stored as `emotion.motion` and played by `applyEmotion()`; `Idle`/`TapBody` skipped |
| no expressions, but motion groups | emotions synthesized from non-idle motion groups (`expression: null`, `motion: group`) |
| `preview.png` / `icon.png` / `<model>.png` … in the folder | used as the settings card preview; otherwise the companion captures the rendered stage after load and saves `preview.png` automatically |

API: `POST /api/models/scan { path, modelFile? }` (read-only scan + proposed manifest), `POST /api/models/import { path, modelFile?, id?, name?, overrides? }` (validates overrides, writes the manifest), `POST /api/characters/remove { id }`, and Electron IPC `pickModelFolder`. The importer never writes to the model folder; it only reads it and adds `characters/<id>.json`.

### Adding a Live2D model manually

1. Drop your Cubism 4 model folder into `../models/<FolderName>/` alongside this directory.
2. Copy any manifest in `characters/` (e.g., `characters/ellen.json`), set `id`, `modelDir`, `modelFile`, `personality`, and `emotions`, and reload — no server restart required.

---

## Development

| Area | Command |
|---|---|
| API + import tests | `npm test` (`node --test test/server.test.js test/import.test.js`) |
| Syntax check | `node --check server.js && node --check electron/main.js && node --check electron/preload.js` |
| Manual stub provider | `node test/stub-provider.js` (listens on `http://localhost:9991`) |

---

## Avatar credits & licenses

> [!IMPORTANT]
> **No Live2D model binaries are redistributed in this repository.** Only JSON character configuration manifests (`characters/*.json`) and preview screenshots are included. Download each model directly from its original creator's official distribution channel and follow their terms of use.

| Avatar (`id`) | Character IP | Model Art & Rig Credits | License / Terms of Use |
|---|---|---|---|
| **Ellen Joe / 艾莲·乔** (`ellen`) | *Zenless Zone Zero* — © miHoYo / HoYoverse | Art & Rig: **神宫凉子** (Bilibili UID `13737731`) | Free fan-made release. Strictly non-commercial entertainment only; no resale, no modification, no secondary distribution, no monetized streaming. Subject to miHoYo fan-creation guidelines. |
| **藿藿 / Huohuo** (`huohuo`) | *Honkai: Star Rail* — © miHoYo / HoYoverse | Art: **伊白EX** · Rig & Showcase: **白狸Baily** (`@Baily_ovo`, [Bilibili](https://space.bilibili.com/27421812)) | Free fan-made release. Non-commercial use only; no monetized streaming, no secondary distribution, no political use. Subject to miHoYo fan-creation guidelines. |
| **神宫白子 / Jingu Shirako** (`shirako`) | Original persona by **神宫凉子** | Art & Rig: **神宫凉子** (Bilibili UID `13737731`) | Free community release. Personal non-commercial use only; no resale or redistribution. |
| **大肥鱼 / Da Fei Yu** (`deepseek`) | DeepSeek community whale-girl persona | Art & Rig: **神宫凉子** (Bilibili UID `13737731`) | Free community release. Personal non-commercial use only; no resale or redistribution. |
| **Retrynow Miku / いますぐミク** (`miku`) | *Hatsune Miku* — © Crypton Future Media, INC. | Community fan-made VTube Studio Live2D model ("Retry Now" meme) | Fan-made non-commercial release. Subject to Crypton Future Media / [Piapro Character License (PCL)](https://piapro.jp/license/pcl/summary). |
| **11月椿 / Tsubaki** (`tsubaki`) | Original community model (`11月椿`) | Community free Live2D release | Free release (*免费模型、免费发布，禁止转手、倒卖*). Strictly non-commercial; no resale or redistribution. |
| **薇薇安 / Vivian** (`vivian`) | *Zenless Zone Zero* — © miHoYo / HoYoverse | Community fan-made Live2D model | Free fan-made release. Non-commercial personal use only; subject to miHoYo fan-creation guidelines. |
| **八千代辉夜姬 / Tsukimi Yachiyo** (`yachiyo`) | *超時空輝耀姬!* — **雪熊企划** (Snow Bear Project) | **雪熊企划** (Snow Bear Project) | Free community release. Personal non-commercial use only; no resale or redistribution. |
| **Narielle / ナリエル** (`narielle`) | Original narwhal VTuber model — **momomizuvt** | **momomizuvt** ([BOOTH #6918227](https://booth.pm/en/items/6918227)) | Free BOOTH release. Personal & streaming use permitted; no file redistribution or resale. |
| **Allium / アリウム** (`allium`) | Original model — **早坂幽里** (`Bilibili@Yuri幽里_official`) | Shop: **ヤドミ** ([BOOTH #5879420](https://booth.pm/en/items/5879420)) · Art: **早坂幽里** | Free BOOTH release. Personal & streaming use permitted; no R18, no defamation/violence, no resale or redistribution; artist retains attribution rights. |
| **魔女 / SnowBear Witch** (`witch`) | Original witch model — **SnowBear Project** | **SnowBear Project / 雪熊企划** ([BOOTH #6499774](https://booth.pm/en/items/6499774)) | Free BOOTH release for single-user use. No modification of original art/model, no merchandise sales, no transfer/redistribution/resale. |
| **ellot / エロット** (`ellot`) | Original male model — **pat-cha** | Illust: **CB (`@__ceeb__`)** · Rig: **patcha (`@pat__cha`)** ([BOOTH #4862237](https://booth.pm/en/items/4862237)) | Free BOOTH release. Strictly non-commercial personal/streaming use only; credit required (illustrator, rigger, SNS handles); no modifying existing art/rig, no merch or redistribution. |

---

## Runtime & third-party licenses

- **Application source code** (`server.js`, `electron/`, `public/main.js`, `public/settings.js`, `characters/*.json`, `test/`): [MIT License](LICENSE).
- **[PixiJS](https://pixijs.com/)** (`public/vendor/pixi.min.js`): MIT License.
- **[pixi-live2d-display](https://github.com/guansss/pixi-live2d-display)** (`public/vendor/pixi-live2d-display-cubism4.min.js`): MIT License.
- **[Live2D Cubism SDK Core](https://www.live2d.com/en/sdk/license/)** (`public/vendor/live2dcubismcore.min.js`): © Live2D Inc. — subject to the Live2D Proprietary Software License Agreement.
- **[Electron](https://www.electronjs.org/)**: MIT License.

---

## Documentation

- [`DESIGN.md`](DESIGN.md) — color palette, scrims, typography, and motion tokens.
- [`PRODUCT.md`](PRODUCT.md) — interaction model and companion behavior rules.

---

<p align="center">
  <sub>PetCompanionLive2D · Transparent Live2D desktop companion with AI-driven expressions.</sub>
</p>
