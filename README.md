# 🕯 Midnight Library

[![make.fun bounty](https://img.shields.io/badge/make.fun-best--maze--game--20261212--1200-e8b64c)](https://make.fun/c/best-maze-game-20261212-1200)
[![repo](https://img.shields.io/badge/github-aslfahim%2Fmaze--game--asl666-274156)](https://github.com/aslfahim/maze-game-asl666)
[![license](https://img.shields.io/badge/license-MIT-2e7d4f)](LICENSE)

A candlelit maze game. You are the night librarian: the lost pages of the
Midnight Library are scattered through six wings of bookshelf maze, and the
reading-room **EXIT** stays chained until every page is found.

- 📄 **Lost pages** hide in far dead ends — each one feeds your candle wax and
  brings the door closer to unchaining.
- ⇄ **Shifting shelves** roll shut on a timer (watch the brass timer bar);
  time your dash or find another loop.
- ≋ **Dust-mote dead ends** cost candle wax. As wax burns down, your light
  shrinks and your steps slow.
- 🗺 The **parchment map** inks itself in as you explore — pages, gates, the
  EXIT and you.
- ⏱ Every run is timed and counted: time, steps, pages, wax, level.

## Play

```sh
node serve.ts            # http://localhost:8217
```

Or open `game/index.html` from any static server. No build step, no network,
no assets — every shelf, page and sound is drawn/synthesized in code
(Canvas 2D + WebAudio).

**Controls:** WASD / arrow keys to walk · click a corridor to walk there ·
P pause · R restart · M mute · Enter to read it again after dawn.

## Structure

| File | Job |
| --- | --- |
| `game/src/config.js` | level table (6 wings) and tuning |
| `game/src/random.js` | seeded RNG so each wing is stable |
| `game/src/world.js` | maze carving, pages, gates, dust, pathfinding |
| `game/src/input.js` | keyboard + mouse |
| `game/src/render.js` | shelves, candle light, parchment map, HUD |
| `game/src/audio.js` | synthesized page / candle / win sounds |
| `game/src/shots.js` | honest screenshot staging (`?shot=cover\|tool\|finish`) |
| `game/src/main.js` | game loop and rules |
| `main.ts` | hands `game/` + `screenshots/` in with a dossier |
