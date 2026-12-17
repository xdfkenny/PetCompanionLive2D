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

## Typography
One family: "Segoe UI", system-ui. Bubble 16.5px/1.42; labels 12.5px semibold;
settings body 13.5px. Hierarchy by weight and size steps ~1.2.

## Components
- Glass pill buttons (44px round) with backdrop blur; hover brighten; danger
  tint on close.
- Primary button: pill, accent gradient, verb label.
- Bubble: white, 18px radius, bottom tail, capped at 30vh with thin scrollbar.
- Character grid: 3-col cards, 12px radius, portrait 3:4, active = accent
  border, no glow.
- Inputs: 10px radius, 1px border rgba(255,255,255,0.14), accent focus ring.

## Layout
Main window: transparent, character centered (zoom presets), bubble top
center, chat bar bottom center. Settings: single 420px column, character
grid on top.

## Motion
150-300ms ease-out on opacity/transform only. Bubble hidden = fade + 6px
drop; thinking dots pulse 1.2s; typing caps at ~2.5s. prefers-reduced-motion:
transitions collapse to near-instant, pulse removed.
