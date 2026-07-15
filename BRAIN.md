# BRAIN.md

## What this app does
BUILD ME A FLAPY BIRD GAME BUT MAKE THE BIRD LOOK LIEK A PIEC EOF POOP

## Current state
**Game fully playable with:**
- **Yellow poop bird** (corn-colored lumpy body with beady eye, orange beak, wing nub)
- **Bird rotation physics** — tilts up on flap, tilts down on fall, face-plants on death
- **Particle trail** — yellow particles burst on each flap
- **Scrolling ground** — ground stripes scroll with pipe speed for parallax feel
- **Snappier jump** — instant upward nudge on tap for responsive feel
- Web Audio sound effects (jump, score, die)
- Smooth physics with gravity and flap
- Pipe generation with collision detection
- Score tracking with persistent best score (localStorage)
- **Difficulty progression** — pipes speed up as score increases (+0.06 per point, capped at +3.0)
- **Mobile touch support** — ontouchstart handler with touch-action:none
- **Keyboard support** — Space/ArrowUp to flap
- Speed indicator showing current difficulty level
- Start screen with best score, game over overlay with retry

## Tech stack and why
- Next.js 14 + React — standard framework
- Canvas 2D — direct pixel control for fast game rendering
- Web Audio API — no audio files needed, procedural sound effects
- localStorage — persistent high score across sessions

## What has been built
- Complete Flappy Bird clone with poop-themed bird
- Yellow corn-poop bird design (changed from brown)
- Rotation physics (angle follows velocity)
- Flap particle effects
- Scrolling ground with parallax
- Snappier jump response
- Difficulty progression system (speed scales with score)
- Mobile touch + keyboard + click input
- Best score persistence
- GitHub repo: https://github.com/Goatkenziee/flapy-poop

## Latest verification
- Build compiles successfully (✓ Compiled successfully)
- Preview is serving at https://3000-i779mt6a9f5asi80c3shc.e2b.app
- Game loads, plays, scores, and saves best score
- Touch input works on mobile
- Difficulty ramps up visibly

## What's still pending
- Deploy to Vercel (integration needs reconnecting — 401 token expired)

## User preferences detected
- Keep changes focused, modern, and production-ready
- Sound effects wanted ✅ (Web Audio API, no files)
- Mobile support wanted ✅
- Difficulty progression wanted ✅
- Yellow poop bird ✅ (changed from brown to yellow corn-poop)

## Run notes
- Last updated: 2026-07-15T05:22:39.644Z
- Autonomous iteration: 3
