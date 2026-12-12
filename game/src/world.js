// World building: a bookshelf maze carved by a recursive backtracker,
// then dressed with lost pages, shifting shelf gates and dust-mote dead ends.
import { mulberry32, shuffled } from './random.js';

// Tile codes
export const T = { FLOOR: 0, SHELF: 1, GATE: 2 };

export function buildLevel(def, levelIndex) {
  const rand = mulberry32(def.seed + levelIndex * 7919);
  const { cols, rows } = def;
  const W = cols * 2 + 1;
  const H = rows * 2 + 1;
  const tiles = new Uint8Array(W * H).fill(T.SHELF);
  const at = (x, y) => y * W + x;

  // Carve passages between cells.
  const visited = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  visited[0] = 1;
  tiles[at(1, 1)] = T.FLOOR;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs.filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const [dx, dy] = options[Math.floor(rand() * options.length)];
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = T.FLOOR;
    tiles[at((cx + dx) * 2 + 1, (cy + dy) * 2 + 1)] = T.FLOOR;
    visited[(cy + dy) * cols + (cx + dx)] = 1;
    stack.push([cx + dx, cy + dy]);
  }
  // Knock a few extra loops so a shifting shelf never seals the only route.
  let loops = Math.floor(cols * rows / 14);
  while (loops > 0) {
    const x = 1 + Math.floor(rand() * (W - 2));
    const y = 1 + Math.floor(rand() * (H - 2));
    if (tiles[at(x, y)] === T.SHELF && ((x % 2 === 0) !== (y % 2 === 0))) {
      tiles[at(x, y)] = T.FLOOR; loops--;
    }
  }

  const start = { x: 1, y: 1 };
  const exit = { x: W - 2, y: H - 2 };
  const dist = bfsDistances(tiles, W, H, start, () => true);

  // Dead ends: floor cells with a single open neighbour.
  const deadEnds = [];
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    const x = cx * 2 + 1, y = cy * 2 + 1;
    const open = dirs.filter(([dx, dy]) => tiles[at(x + dx, y + dy)] === T.FLOOR).length;
    if (open === 1 && !(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) deadEnds.push({ x, y });
  }

  // Lost pages hide in far dead ends first, then far corners — worth the detour.
  const far = (a, b) => (dist[at(b.x, b.y)] || 0) - (dist[at(a.x, a.y)] || 0);
  const pageSpots = shuffled(deadEnds.slice().sort(far).slice(0, Math.max(def.pages * 2, 6)), rand);
  const pages = [];
  for (const spot of pageSpots) {
    if (pages.length >= def.pages) break;
    if (pages.every((p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) >= 6)) {
      pages.push({ x: spot.x, y: spot.y, taken: false, phase: rand() * Math.PI * 2 });
    }
  }
  let guard = 0;
  while (pages.length < def.pages && guard++ < 400) {
    const x = 1 + 2 * Math.floor(rand() * cols);
    const y = 1 + 2 * Math.floor(rand() * rows);
    if ((dist[at(x, y)] || 0) > 14 && pages.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) >= 6)) {
      pages.push({ x, y, taken: false, phase: rand() * Math.PI * 2 });
    }
  }

  // Remaining dead ends collect dust motes: a wrong turn costs candle wax.
  const dust = deadEnds
    .filter((d) => !pages.some((p) => p.x === d.x && p.y === d.y))
    .filter(() => rand() < 0.75)
    .map((d) => ({ x: d.x, y: d.y, spent: false, phase: rand() * Math.PI * 2 }));

  // Shifting shelf gates sit on carved passages (odd/even tiles), never beside start/exit.
  const passages = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (tiles[at(x, y)] !== T.FLOOR) continue;
    if ((x % 2 === 0) === (y % 2 === 0)) continue;
    const d = dist[at(x, y)] || 0;
    if (d > 8 && Math.abs(x - exit.x) + Math.abs(y - exit.y) > 4) passages.push({ x, y });
  }
  const gates = [];
  for (const spot of shuffled(passages, rand)) {
    if (gates.length >= def.gates) break;
    if (gates.every((g) => Math.abs(g.x - spot.x) + Math.abs(g.y - spot.y) >= 7)) {
      gates.push({
        x: spot.x, y: spot.y,
        period: def.gatePeriod, offset: rand() * def.gatePeriod,
        open: true, slide: 1, // slide 1 = fully open, 0 = shelf rolled shut
      });
      tiles[at(spot.x, spot.y)] = T.GATE;
    }
  }

  return {
    def, levelIndex, W, H, tiles, start, exit, pages, dust, gates,
    explored: new Uint8Array(W * H),
    seed: def.seed,
  };
}

// Gate phase: open for 55% of the cycle, then the shelf rolls shut with a warning rumble.
export function gatePhase(gate, time) {
  const t = ((time + gate.offset) % gate.period) / gate.period;
  return t; // 0..0.55 open, 0.55..1 closed
}
export function gateIsOpen(gate, time) { return gatePhase(gate, time) < 0.55; }

export function isSolid(world, tx, ty, time) {
  if (tx < 0 || ty < 0 || tx >= world.W || ty >= world.H) return true;
  const tile = world.tiles[ty * world.W + tx];
  if (tile === T.SHELF) return true;
  if (tile === T.GATE) {
    const gate = world.gates.find((g) => g.x === tx && g.y === ty);
    return gate ? !gateIsOpen(gate, time) : true;
  }
  return false;
}

export function bfsDistances(tiles, W, H, from, passable) {
  const dist = new Int32Array(W * H).fill(-1);
  const queue = [from.y * W + from.x];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const x = cur % W, y = Math.floor(cur / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (dist[ni] !== -1 || tiles[ni] === T.SHELF) continue;
      if (!passable(nx, ny)) continue;
      dist[ni] = dist[cur] + 1;
      queue.push(ni);
    }
  }
  return dist;
}

// Click-to-walk path (treats gates as passable; the librarian waits at a shut shelf).
export function findPath(world, from, to) {
  const { W, H, tiles } = world;
  const prev = new Int32Array(W * H).fill(-2);
  const startI = from.y * W + from.x;
  const goalI = to.y * W + to.x;
  if (tiles[goalI] === T.SHELF) return null;
  const queue = [startI];
  prev[startI] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === goalI) break;
    const x = cur % W, y = Math.floor(cur / W);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const ni = ny * W + nx;
      if (prev[ni] !== -2 || tiles[ni] === T.SHELF) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  if (prev[goalI] === -2) return null;
  const path = [];
  for (let cur = goalI; cur !== -1; cur = prev[cur]) path.push({ x: cur % W, y: Math.floor(cur / W) });
  return path.reverse();
}
