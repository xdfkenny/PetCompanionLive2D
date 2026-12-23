# DESIGN.md — Live2D VTuber Companion

## Theme
Dark night palette (the pet floats over the user's wallpaper; scrims keep
text readable). Base navy: #0b0d14 → #26304a radial. Ink: #e8eaf2.

## Color
- Surface scrims: rgba(15,18,28,0.72-0.92) glass pills (functional: isolate
  text from an unknown wallpaper).
- Bubble (reading surface): rgba(255,255,255,0.96), ink #1d2230.
- Accent: single violet-blue gradient (#6d7cff → #9d6dff) reserved for the
  primary action (Send) and fetch buttons only.
- Roleplay text in the bubble: action #6a7382 italic, shout #c0362f bold,
  code monospace on rgba(20,24,36,0.1).
- State colors: hover brighten, focus accent ring rgba(140,160,255,0.65),
  danger #a8323e (close hover).
- Settings studio: accent also tints the active tab and selected provider card;
  success #34d399 for ready status dots and toasts; warning amber #fbbf24 for
  the free-provider-missing notice and validation lines.

## Typography
One family: "Segoe UI", system-ui; monospace (`ui-monospace`, `SF Mono`) only
for model file names, mapping chips and keyboard hints. Bubble 16.5px/1.42;
labels 12.5px semibold; settings body 12.5px. Hierarchy by weight and size
steps ~1.2. Settings heroes and titles use tight -0.02em tracking; section
headers are 12px uppercase 0.1em tracking; hints 10.5-11px muted.

## Components
- Glass pill buttons (44px round) with backdrop blur; hover brighten; danger
  tint on close.
- Primary button: pill, accent gradient, verb label.
- Bubble: white, 18px radius, bottom tail, capped at 30vh with thin scrollbar.
- Settings studio: top brand bar + 3-tab segmented tablist (Characters / AI /
  Style). Characters opens with an active-companion hero (cropped portrait,
  status pills, primary Add your own model + Rescan), then a 4-col grid of
  15px-radius cards with a status dot (green = Live2D ready, grey = portrait
  fallback) and a dashed Add model tile. Grid is 3-col under 430px.
- AI provider cards: 2-col radio cards with icon tile, title and one-line
  description; selected card gets accent border and tint. A status notice row
  explains the selected provider; the credential card appears only for
  OpenAI-compatible / Anthropic.
- Style controls: segmented pill groups for answer length and camera view;
  single-column selects for mood, language and watch mode.
- Import sheet: bottom sheet over a blurred backdrop, 24px radius, Step 1/2
  chip in the header, structured preview (monospace model file, counts, amber
  warnings), mapping chips (mono, mint for motion-matched, muted for base/tap),
  AI opt-in row, wide primary Add character + Cancel.
- Inputs: 11px radius (38px tall), 1px border rgba(255,255,255,0.15), accent
  focus ring; selects share the same style. Toast pill bottom-center for 2.4s.

## Layout
Main window: transparent, character centered (zoom presets), bubble top
center, chat bar bottom center. Settings: full-height app, max 660px column
centered in a 470px Electron window or wider browser, fixed top bar and tabs
with one scrolling panel below. Import opens as a bottom sheet (max 620px,
up to 88vh) with focus trapped inside; Escape and backdrop close it.

## Motion
150-300ms ease-out on opacity/transform only. Bubble hidden = fade + 6px
drop; thinking dots pulse 1.2s; typing caps at ~2.5s. Import sheet rises 22px
and fades in over 280ms cubic-bezier(0.22, 1, 0.36, 1); card hover lifts 1px;
rescan icon spins while refreshing; toast fades in 200ms. prefers-reduced-motion:
sheet animation, toast fade, spinner and card transitions are disabled,
pulse removed.
