// Screenshot staging (?shot=cover|tool|finish): honest mid-game states of the
// real simulation — same maze, same rules, just a librarian already deep in.
import { bfsDistances, findPath, gatePhase } from './world.js';

// Walk the player along a real path so the parchment map fills truthfully.
function walkAlong(state, target, explore) {
  const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  const path = findPath(state.world, from, target);
  if (!path) return;
  for (const step of path) {
    state.player.x = step.x + 0.5;
    state.player.y = step.y + 0.5;
    explore(state);
    state.steps += 1;
  }
}

export function applyShot(state, shot, explore) {
  if (!shot) return false;
  const { world } = state;
  state.shotMode = shot;

  if (shot === 'cover') {
    // Deep in wing 2: two pages found, map half-charted, exit still chained.
    const targets = world.pages.slice(0, 2);
    for (const page of targets) {
      walkAlong(state, { x: page.x, y: page.y }, explore);
      page.taken = true;
      state.pagesGot += 1;
      state.totalPages += 1;
    }
    // Wander toward the middle so shelves, pages and EXIT share the frame.
    const mid = { x: Math.floor(world.W * 0.52) | 1, y: Math.floor(world.H * 0.55) | 1 };
    walkAlong(state, nearestFloor(state, mid), explore);
    state.elapsed = 84;
    state.wax = 72;
    state.banner = null;
    state.toasts.push({ text: '📄 Lost page found! 2/' + world.pages.length, x: state.player.x, y: state.player.y - 0.8, born: state.time, color: '#ffd977' });
  }

  if (shot === 'tool') {
    // Beside a shifting shelf as it is about to roll shut, page in sight.
    const gate = world.gates[0];
    if (gate) {
      // Stand on the open side of the gate.
      const side = nearestFloor(state, { x: gate.x - 2, y: gate.y });
      walkAlong(state, side, explore);
      state.player.x = gate.x - 1.5;
      state.player.y = gate.y + 0.5;
      if (state.world.tiles[gate.y * world.W + (gate.x - 2)] !== 0) {
        state.player.x = gate.x + 0.5; state.player.y = gate.y - 1.5;
      }
      // Freeze the gate in its warning phase (red timer, shelf half-rolled).
      gate.offset = gate.period * 0.47 - state.time;
      gate.slide = 0.55;
      for (const g of world.gates.slice(1)) g.offset = g.period * 0.2 - state.time;
    }
    const page = world.pages[0];
    if (page) { page.taken = true; state.pagesGot = 1; state.totalPages = 1; }
    explore(state);
    state.elapsed = 137;
    state.wax = 58;
    state.banner = '⇄ SHIFTING SHELF — it rolls shut on its timer!';
    state.toasts.push({ text: '≋ Dust! −9 wax', x: state.player.x, y: state.player.y - 0.9, born: state.time, color: '#e5e0d0' });
  }

  if (shot === 'finish') {
    for (const page of world.pages) page.taken = true;
    state.pagesGot = world.pages.length;
    state.totalPages = 27;
    state.unlocked = true;
    walkAlong(state, { x: world.exit.x, y: world.exit.y }, explore);
    state.player.x = world.exit.x - 0.5;
    state.player.y = world.exit.y + 0.5;
    explore(state);
    state.elapsed = 612;
    state.steps = 486;
    state.wax = 64;
    state.finished = true;
  }
  return true;
}

function nearestFloor(state, want) {
  const { world } = state;
  const dist = bfsDistances(world.tiles, world.W, world.H, { x: 1, y: 1 }, () => true);
  let best = { x: 1, y: 1 }, bestScore = Infinity;
  for (let y = 1; y < world.H; y += 2) for (let x = 1; x < world.W; x += 2) {
    if (dist[y * world.W + x] < 0) continue;
    const score = Math.abs(x - want.x) + Math.abs(y - want.y);
    if (score < bestScore) { bestScore = score; best = { x, y }; }
  }
  return best;
}

export { gatePhase };
