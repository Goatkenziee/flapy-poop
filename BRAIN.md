# BRAIN.md

## What this app does
BUILD ME A FLAPY BIRD GAME BUT MAKE THE BIRD LOOK LIEK A PIEC EOF POOP

## Current state
**Game fully playable with:**
- Poop-shaped bird (lumpy brown body, beady eye, tiny beak, wing nub)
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
- Difficulty progression system (speed scales with score)
- Mobile touch + keyboard + click input
- Best score persistence
- GitHub repo: https://github.com/Goatkenziee/flapy-poop

## Latest verification
- Game loads, plays, scores, and saves best score
- Touch input works on mobile
- Difficulty ramps up visibly

## What's still pending
- Deploy to Vercel (integration needs reconnecting)

## User preferences detected
- Keep changes focused, modern, and production-ready
- Sound effects wanted ✅ (Web Audio API, no files)
- Mobile support wanted ✅
- Difficulty progression wanted ✅

## Run notes
- Last updated: 2026-07-15T05:20:00.000Z
- Autonomous iteration: 2
