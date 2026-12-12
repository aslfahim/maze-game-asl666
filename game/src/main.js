// Midnight Library — game loop and rules.
// Collect every lost page to unchain the reading-room EXIT. Shifting shelves
// roll shut on timers; dust-mote dead ends eat your candle wax.
import { LEVELS, TUNING } from './config.js';
import { buildLevel, findPath, gateIsOpen, gatePhase, isSolid } from './world.js';
import { createInput } from './input.js';
import { drawGame, tileMetrics } from './render.js';
import { applyShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  levelIndex: shot === 'tool' ? 2 : shot === 'finish' ? 5 : shot === 'cover' ? 1 : 0,
  world: null,
  player: { x: 1.5, y: 1.5 },
  facing: 1,
  moving: false,
  time: 0,
  elapsed: 0,
  steps: 0,
  pagesGot: 0,
  totalPages: 0,
  wax: 100,
  unlocked: false,
  finished: false,
  paused: false,
  banner: null,
  bannerUntil: 0,
  toasts: [],
  path: null,
  candleRadius: TUNING.candleBase,
  shotMode: null,
  lastCell: '1,1',
  lowWaxWarned: false,
};

function loadLevel(index, keepRun) {
  state.levelIndex = index;
  state.world = buildLevel(LEVELS[index], index);
  state.player = { x: state.world.start.x + 0.5, y: state.world.start.y + 0.5 };
  state.pagesGot = 0;
  state.unlocked = false;
  state.path = null;
  state.lastCell = `${state.world.start.x},${state.world.start.y}`;
  if (!keepRun) { state.elapsed = 0; state.steps = 0; state.totalPages = 0; state.wax = 100; }
  state.wax = Math.min(100, state.wax + 18); // fresh candle stub each wing
  state.banner = `📚 Level ${index + 1} — ${LEVELS[index].name}`;
  state.bannerUntil = state.time + 3.2;
  explore();
}

function explore() {
  const { world, player } = state;
  const r = TUNING.exploreRadius;
  for (let ty = 0; ty < world.H; ty++) for (let tx = 0; tx < world.W; tx++) {
    if (Math.hypot(tx + 0.5 - player.x, ty + 0.5 - player.y) <= r) {
      world.explored[ty * world.W + tx] = 1;
    }
  }
}

function toast(text, x, y, color = '#ffd977') {
  state.toasts.push({ text, x, y, born: state.time, color });
}

function collides(x, y) {
  const r = TUNING.playerRadius;
  for (const [cx, cy] of [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]]) {
    if (isSolid(state.world, Math.floor(cx), Math.floor(cy), state.time)) return true;
  }
  return false;
}

function tryMove(dx, dy, dt) {
  const speed = TUNING.playerSpeed * (state.wax <= 1 ? 0.62 : 1);
  const nx = state.player.x + dx * speed * dt;
  const ny = state.player.y + dy * speed * dt;
  let moved = false;
  if (!collides(nx, state.player.y)) { state.player.x = nx; moved = true; }
  if (!collides(state.player.x, ny)) { state.player.y = ny; moved = true; }
  if (dx !== 0) state.facing = dx > 0 ? 1 : -1;
  return moved;
}

function onEnterCell(cx, cy) {
  state.steps += 1;
  if (state.steps % 2 === 0) sfx.step();
  explore();
  const { world } = state;
  for (const page of world.pages) {
    if (!page.taken && page.x === cx && page.y === cy) {
      page.taken = true;
      state.pagesGot += 1;
      state.totalPages += 1;
      state.wax = Math.min(100, state.wax + TUNING.waxPerPage);
      sfx.page();
      toast(`📄 Lost page! ${state.pagesGot}/${world.pages.length}  +${TUNING.waxPerPage} wax`, cx + 0.5, cy - 0.3);
      if (state.pagesGot >= world.pages.length && !state.unlocked) {
        state.unlocked = true;
        sfx.unlocked();
        state.banner = '🔓 The EXIT door is unchained — run for the green glow!';
        state.bannerUntil = state.time + 3.4;
      }
    }
  }
  for (const dust of world.dust) {
    if (!dust.spent && dust.x === cx && dust.y === cy) {
      dust.spent = true;
      state.wax = Math.max(0, state.wax - TUNING.waxPerDust);
      sfx.dust();
      toast(`≋ Dust motes! −${TUNING.waxPerDust} wax`, cx + 0.5, cy - 0.3, '#e5e0d0');
    }
  }
  if (cx === world.exit.x && cy === world.exit.y) {
    if (state.unlocked) {
      if (state.levelIndex >= LEVELS.length - 1) {
        state.finished = true;
        sfx.win();
      } else {
        sfx.levelClear();
        loadLevel(state.levelIndex + 1, true);
      }
    } else if (!state.lockedToastAt || state.time - state.lockedToastAt > 2.5) {
      state.lockedToastAt = state.time;
      sfx.locked();
      toast(`🔒 Chained — ${world.pages.length - state.pagesGot} page(s) still lost`, cx + 0.5, cy - 0.6, '#ffb4a2');
    }
  }
}

const input = createInput(canvas, {
  onManual() { state.path = null; sfx.unlockAudio(); },
  onPause() { if (!state.finished) state.paused = !state.paused; },
  onRestart() { state.finished = false; state.paused = false; loadLevel(0, false); },
  onMute() { toast(sfx.toggleMute() ? '🔇 muted' : '🔊 sound on', state.player.x, state.player.y - 1); },
  onConfirm() {
    sfx.unlockAudio();
    if (state.finished) { state.finished = false; loadLevel(0, false); }
  },
  onClick(x, y) {
    sfx.unlockAudio();
    if (state.finished) { state.finished = false; loadLevel(0, false); return; }
    const m = tileMetrics(state.world);
    const tx = Math.floor((x - m.ox) / m.size);
    const ty = Math.floor((y - m.oy) / m.size);
    const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
    const path = findPath(state.world, from, { x: tx, y: ty });
    if (path && path.length > 1) {
      state.path = path.slice(1);
      toast('➜', tx + 0.5, ty - 0.2, '#7ee2a0');
    }
  },
});

function update(dt) {
  if (state.shotMode) return; // screenshot staging holds its pose
  state.time += dt;
  // Gate shelves slide toward their phase; rumble as they start to move.
  for (const gate of state.world.gates) {
    const target = gateIsOpen(gate, state.time) ? 1 : 0;
    const before = gate.slide;
    gate.slide += Math.sign(target - gate.slide) * Math.min(Math.abs(target - gate.slide), dt * 2.6);
    if (before === target && gate.slide !== target) sfx.shelfShift();
    void gatePhase;
  }
  if (state.banner && state.time > state.bannerUntil && !state.shotMode) state.banner = null;
  state.toasts = state.toasts.filter((t) => state.time - t.born < 1.9);
  state.candleRadius = 110 + (TUNING.candleBase - 110) * (state.wax / 100) + Math.sin(state.time * 9) * 5;
  if (state.paused || state.finished || state.shotMode) { state.moving = false; return; }

  state.elapsed += dt;
  state.wax = Math.max(0, state.wax - TUNING.waxDrainPerSec * dt);
  if (state.wax < 25 && !state.lowWaxWarned) {
    state.lowWaxWarned = true;
    sfx.candleLow();
    state.banner = '🕯 The candle gutters — find a page to feed the flame!';
    state.bannerUntil = state.time + 3;
  }
  if (state.wax > 40) state.lowWaxWarned = false;

  const axis = input.axis();
  state.moving = false;
  if (axis.active) {
    state.moving = tryMove(axis.x, axis.y, dt);
  } else if (state.path && state.path.length) {
    const next = state.path[0];
    const tx = next.x + 0.5, ty = next.y + 0.5;
    const dx = tx - state.player.x, dy = ty - state.player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.08) state.path.shift();
    else state.moving = tryMove(dx / dist, dy / dist, dt);
    if (!state.path.length) state.path = null;
  }

  const cx = Math.floor(state.player.x), cy = Math.floor(state.player.y);
  const cellKey = `${cx},${cy}`;
  if (cellKey !== state.lastCell) {
    state.lastCell = cellKey;
    onEnterCell(cx, cy);
  }
}

loadLevel(state.levelIndex, false);
if (shot) {
  state.time = 2.4;
  state.banner = null;
  applyShot(state, shot, explore);
  if (shot !== 'tool') state.banner = null;
  state.candleRadius = 110 + (TUNING.candleBase - 110) * (state.wax / 100);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
