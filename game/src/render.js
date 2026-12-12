// Rendering: dark wood shelves with coloured spines, rug corridors, candle
// light, a parchment minimap that fills as you explore, and the HUD.
import { VIEW, MAZE_BOX, PANEL, BOOK_COLORS, fmtTime } from './config.js';
import { T, gatePhase } from './world.js';
import { tileHash } from './random.js';

export function tileMetrics(world) {
  const size = Math.floor(Math.min(MAZE_BOX.w / world.W, MAZE_BOX.h / world.H));
  return {
    size,
    ox: MAZE_BOX.x + Math.floor((MAZE_BOX.w - size * world.W) / 2),
    oy: MAZE_BOX.y + Math.floor((MAZE_BOX.h - size * world.H) / 2),
  };
}
export const tileCenter = (m, tx, ty) => ({ x: m.ox + (tx + 0.5) * m.size, y: m.oy + (ty + 0.5) * m.size });

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawShelfTile(ctx, x, y, s, tx, ty, seed) {
  ctx.fillStyle = '#3a2313';
  ctx.fillRect(x, y, s, s);
  ctx.fillStyle = '#4a2d18';
  ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
  // Two rows of book spines, seeded per tile so they never flicker.
  for (let row = 0; row < 2; row++) {
    const ry = y + 3 + row * (s / 2);
    const rh = s / 2 - 6;
    let bx = x + 3;
    let k = 0;
    while (bx < x + s - 5 && k < 6) {
      const bw = 3 + tileHash(tx, ty, seed + row * 31 + k) * 4;
      const lean = tileHash(tx, ty, seed + 97 + row * 13 + k) > 0.86;
      ctx.fillStyle = BOOK_COLORS[Math.floor(tileHash(tx, ty, seed + row * 57 + k * 3) * BOOK_COLORS.length)];
      ctx.save();
      ctx.translate(bx + bw / 2, ry + rh);
      if (lean) ctx.rotate(0.16);
      ctx.fillRect(-bw / 2, -rh, bw, rh);
      ctx.fillStyle = 'rgba(255,220,150,0.55)';
      ctx.fillRect(-bw / 2, -rh + 2, bw, 1.4);
      ctx.restore();
      bx += bw + 1.2; k++;
    }
    ctx.fillStyle = '#2a180b';
    ctx.fillRect(x + 1, ry + rh + 1, s - 2, 2.4); // shelf board
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
}

function drawFloorTile(ctx, x, y, s, tx, ty) {
  const checker = (tx + ty) % 2 === 0;
  ctx.fillStyle = checker ? '#5d2430' : '#53202b';
  ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = 'rgba(201,138,45,0.20)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + s / 2, y + 3); ctx.lineTo(x + s - 3, y + s / 2);
  ctx.lineTo(x + s / 2, y + s - 3); ctx.lineTo(x + 3, y + s / 2);
  ctx.closePath(); ctx.stroke();
  ctx.fillStyle = 'rgba(255,214,150,0.10)';
  ctx.fillRect(x + s / 2 - 1.5, y + s / 2 - 1.5, 3, 3);
}

function drawGate(ctx, world, gate, m, time) {
  const x = m.ox + gate.x * m.size, y = m.oy + gate.y * m.size, s = m.size;
  drawFloorTile(ctx, x, y, s, gate.x, gate.y);
  const phase = gatePhase(gate, time);
  const closingSoon = phase > 0.42 && phase < 0.55;
  // The shelf slides sideways; slide 1 = rolled away (open), 0 = shut.
  const slide = gate.slide;
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
  ctx.translate((1 - slide) * 0 - slide * s * 0.92, 0);
  drawShelfTile(ctx, x, y, s, gate.x + 40, gate.y + 40, world.seed);
  ctx.restore();
  // Brass frame + timer bar so the rhythm reads at a glance.
  ctx.strokeStyle = closingSoon && Math.floor(time * 6) % 2 ? '#ff5d47' : '#e8b64c';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x + 3, y + s - 7, s - 6, 4);
  const frac = phase < 0.55 ? 1 - phase / 0.55 : (phase - 0.55) / 0.45;
  ctx.fillStyle = phase < 0.55 ? (closingSoon ? '#ff5d47' : '#7ee2a0') : '#e8b64c';
  ctx.fillRect(x + 3, y + s - 7, (s - 6) * frac, 4);
  ctx.fillStyle = 'rgba(20,10,4,0.78)';
  roundRect(ctx, x + 2, y + 2, s - 4, Math.max(13, s * 0.42), 4); ctx.fill();
  ctx.fillStyle = closingSoon ? '#ff8a75' : '#ffe9b0';
  ctx.font = `bold ${Math.max(10, s * 0.36)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(phase < 0.55 ? '⇄' : '🔒', x + s / 2, y + 2 + Math.max(13, s * 0.42) / 2);
}

function drawPage(ctx, cx, cy, s, time, phase) {
  const bob = Math.sin(time * 2.6 + phase) * 2.4;
  const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, s * 0.95);
  glow.addColorStop(0, 'rgba(255,214,120,0.55)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s, cy - s + bob, s * 2, s * 2);
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(Math.sin(time * 1.7 + phase) * 0.14);
  const w = s * 0.52, h = s * 0.68;
  ctx.fillStyle = '#f6e3b4';
  roundRect(ctx, -w / 2, -h / 2, w, h, 2); ctx.fill();
  ctx.strokeStyle = '#a97b2f'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,20,0.75)'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, -h / 2 + 5 + i * (h / 4.4));
    ctx.lineTo(w / 2 - 3 - (i % 2) * 4, -h / 2 + 5 + i * (h / 4.4));
    ctx.stroke();
  }
  ctx.fillStyle = '#b03a2e';
  ctx.font = `bold ${s * 0.34}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('✦', 0, -h / 2 - 1);
  ctx.restore();
}

function drawDust(ctx, cx, cy, s, time, phase) {
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const a = time * 0.9 + phase + i * 0.7;
    const r = s * (0.10 + 0.035 * i);
    ctx.fillStyle = `rgba(205,200,190,${0.5 - i * 0.045})`;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7 - i * 1.1, 2.6 - i * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(230,225,210,0.85)';
  ctx.font = `${Math.max(10, s * 0.36)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('≋', cx, cy + s * 0.30);
  ctx.restore();
}

function drawExitDoor(ctx, world, m, unlocked, time) {
  const { exit } = world;
  const x = m.ox + exit.x * m.size, y = m.oy + exit.y * m.size, s = m.size;
  const cx = x + s / 2;
  const pulse = 0.75 + Math.sin(time * 3.2) * 0.25;
  const glow = ctx.createRadialGradient(cx, y + s / 2, 2, cx, y + s / 2, s * 2.1);
  glow.addColorStop(0, unlocked ? `rgba(126,226,160,${0.55 * pulse})` : 'rgba(232,182,76,0.30)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - s * 2.1, y - s * 1.6, s * 4.2, s * 4.2);
  // Door leaf with arch, panels and a brass knob — wider than one tile so it
  // reads as a door from across the room.
  const dw = s * 1.55, dx = cx - dw / 2, dy = y - s * 1.45, dh = s * 2.45;
  ctx.fillStyle = unlocked ? '#1f5c3a' : '#4a2d18';
  roundRect(ctx, dx, dy, dw, dh, 12); ctx.fill();
  ctx.strokeStyle = unlocked ? '#7ee2a0' : '#e8b64c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1.6;
  roundRect(ctx, dx + 7, dy + 9, dw - 14, dh * 0.40, 5); ctx.stroke();
  roundRect(ctx, dx + 7, dy + dh * 0.55, dw - 14, dh * 0.36, 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, dy + 4); ctx.lineTo(cx, dy + dh - 4); ctx.stroke();
  ctx.fillStyle = '#ffd977';
  ctx.beginPath(); ctx.arc(cx - 7, dy + dh * 0.52, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 7, dy + dh * 0.52, 3.6, 0, Math.PI * 2); ctx.fill();
  if (!unlocked) {
    ctx.strokeStyle = '#cfd6dd'; ctx.lineWidth = 3.4; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(dx - 3, dy + dh * 0.40); ctx.lineTo(dx + dw + 3, dy + dh * 0.40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(dx - 3, dy + dh * 0.62); ctx.lineTo(dx + dw + 3, dy + dh * 0.62); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e8b64c';
    roundRect(ctx, cx - 8, dy + dh * 0.44, 16, 15, 3); ctx.fill();
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#3a2313';
    ctx.beginPath(); ctx.arc(cx, dy + dh * 0.44 + 7, 3, 0, Math.PI * 2); ctx.fill();
  }
  // EXIT sign — readable from across the room, lit even in the dark.
  const label = unlocked ? 'EXIT ➜' : 'EXIT 🔒';
  ctx.font = `bold ${Math.max(13, s * 0.52)}px Georgia, serif`;
  const tw = ctx.measureText(label).width + 16;
  ctx.fillStyle = unlocked ? '#14532d' : '#5c1f16';
  roundRect(ctx, cx - tw / 2, y - s * 2.28, tw, Math.max(20, s * 0.72), 5); ctx.fill();
  ctx.strokeStyle = unlocked ? '#7ee2a0' : '#e8b64c'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff3cf';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, y - s * 2.28 + Math.max(20, s * 0.72) / 2 + 1);
}

function drawLibrarian(ctx, px, py, s, facing, time, moving) {
  const bob = moving ? Math.abs(Math.sin(time * 11)) * 2.2 : Math.sin(time * 2) * 0.8;
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.42 + bob, s * 0.34, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  // Robe
  ctx.fillStyle = '#274156';
  ctx.beginPath();
  ctx.moveTo(-s * 0.30, s * 0.42);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.12, 0, -s * 0.18);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.12, s * 0.30, s * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, -s * 0.16); ctx.lineTo(0, s * 0.40); ctx.stroke();
  // Head + pointed hat
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(0, -s * 0.30, s * 0.20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1d2f45';
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, -s * 0.42); ctx.lineTo(s * 0.34, -s * 0.42);
  ctx.lineTo(s * 0.10 + facing * 3, -s * 0.86); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(-s * 0.34, -s * 0.46, s * 0.68, 3.4);
  ctx.fillStyle = '#2b1c10';
  ctx.beginPath(); ctx.arc(facing * s * 0.07 - 3.4, -s * 0.30, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(facing * s * 0.07 + 3.4, -s * 0.30, 1.8, 0, Math.PI * 2); ctx.fill();
  // Candle in the leading hand
  const hx = facing * s * 0.38, hy = s * 0.06;
  ctx.strokeStyle = '#274156'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(facing * s * 0.16, -s * 0.02); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#f6e3b4';
  ctx.fillRect(hx - 3, hy - 10, 6, 11);
  const flick = Math.sin(time * 13) * 1.6 + Math.sin(time * 29) * 0.8;
  const flame = ctx.createRadialGradient(hx + flick * 0.4, hy - 16, 1, hx, hy - 16, 15);
  flame.addColorStop(0, 'rgba(255,246,200,0.95)');
  flame.addColorStop(0.45, 'rgba(255,180,70,0.75)');
  flame.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = flame;
  ctx.beginPath(); ctx.ellipse(hx + flick * 0.4, hy - 16, 7, 13, flick * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, state, m) {
  const { world } = state;
  const x = PANEL.x + 14, y = PANEL.y + 52, w = PANEL.w - 28;
  const cell = Math.min(w / world.W, 300 / world.H);
  const mw = cell * world.W, mh = cell * world.H;
  const mx = x + (w - mw) / 2;
  // Parchment
  ctx.fillStyle = '#e9d5a3';
  roundRect(ctx, x - 6, y - 8, w + 12, mh + 40, 8); ctx.fill();
  ctx.strokeStyle = '#a97b2f'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#5c3d14';
  ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('🗺  PARCHMENT MAP', x, y + 4);
  const exploredCount = world.explored.reduce((a, b) => a + b, 0);
  const pct = Math.round((exploredCount / world.explored.length) * 100);
  ctx.textAlign = 'right';
  ctx.fillText(`${pct}% charted`, x + w, y + 4);
  ctx.fillStyle = '#d9c28c';
  ctx.fillRect(mx, y + 16, mw, mh);
  for (let ty = 0; ty < world.H; ty++) for (let tx = 0; tx < world.W; tx++) {
    if (!world.explored[ty * world.W + tx]) continue;
    const tile = world.tiles[ty * world.W + tx];
    ctx.fillStyle = tile === T.SHELF ? '#6b4423' : tile === T.GATE ? '#8a5aa8' : '#f7ecd0';
    ctx.fillRect(mx + tx * cell, y + 16 + ty * cell, Math.ceil(cell), Math.ceil(cell));
  }
  // Pages, exit and player always inked once charted (exit glows through).
  for (const p of world.pages) {
    if (p.taken || !world.explored[p.y * world.W + p.x]) continue;
    ctx.fillStyle = '#d97706';
    ctx.beginPath(); ctx.arc(mx + (p.x + 0.5) * cell, y + 16 + (p.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2); ctx.fill();
  }
  const ex = mx + (world.exit.x + 0.5) * cell, ey = y + 16 + (world.exit.y + 0.5) * cell;
  ctx.fillStyle = state.unlocked ? '#16a34a' : '#b91c1c';
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4.5, cell * 0.55), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.max(8, cell * 0.8)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('E', ex, ey + 0.5);
  const px = mx + state.player.x * cell, py = y + 16 + state.player.y * cell;
  ctx.fillStyle = '#1d4ed8';
  ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.5), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
  return y + mh + 48;
}

function drawPanel(ctx, state) {
  ctx.fillStyle = '#241407';
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12); ctx.fill();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 21px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(`Level ${state.levelIndex + 1} · ${state.world.def.name}`, PANEL.x + 16, PANEL.y + 28);

  let y = drawMinimap(ctx, state);

  // Objective + wax
  ctx.fillStyle = '#f6e3b4';
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'left';
  const obj = state.unlocked
    ? '✦ The reading-room door is OPEN — reach the EXIT!'
    : `✦ Collect lost pages to unlock the EXIT (${state.pagesGot}/${state.world.pages.length})`;
  wrapText(ctx, obj, PANEL.x + 16, y + 6, PANEL.w - 32, 22);
  y += 58;
  ctx.fillStyle = '#f6e3b4'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('🕯  CANDLE WAX', PANEL.x + 16, y);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.ceil(state.wax)}%`, PANEL.x + PANEL.w - 16, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#3a2313';
  roundRect(ctx, PANEL.x + 16, y + 12, PANEL.w - 32, 16, 8); ctx.fill();
  const waxGrad = ctx.createLinearGradient(PANEL.x + 16, 0, PANEL.x + PANEL.w - 16, 0);
  waxGrad.addColorStop(0, '#f59e0b'); waxGrad.addColorStop(1, '#fde68a');
  ctx.fillStyle = state.wax < 25 && Math.floor(state.time * 4) % 2 ? '#ef4444' : waxGrad;
  if (state.wax > 0.5) { roundRect(ctx, PANEL.x + 16, y + 12, (PANEL.w - 32) * state.wax / 100, 16, 8); ctx.fill(); }
  y += 52;
  ctx.fillStyle = 'rgba(246,227,180,0.82)';
  ctx.font = '14.5px Georgia, serif';
  const lines = [
    '📄  Lost page  →  +wax, unlocks the door',
    '⇄  Shifting shelf  →  rolls shut on a timer',
    '≋  Dust-mote dead end  →  costs wax',
    '🖱  Click a corridor to walk there',
    '⌨  WASD / arrows · P pause · R restart · M mute',
  ];
  for (const line of lines) { ctx.fillText(line, PANEL.x + 16, y); y += 24; }
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); y += lineH; line = word; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#241407';
  ctx.fillRect(0, 0, VIEW.w, 74);
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(0, 74, VIEW.w, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.fillText('🕯 MIDNIGHT LIBRARY', 22, 38);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = 'rgba(246,227,180,0.8)';
  ctx.fillText('find the lost pages · mind the shifting shelves', 24, 63);

  const chips = [
    ['⏱ TIME', fmtTime(state.elapsed)],
    ['👣 STEPS', String(state.steps)],
    ['📄 PAGES', `${state.pagesGot}/${state.world.pages.length}`],
    ['🕯 WAX', `${Math.ceil(state.wax)}%`],
    ['📚 LEVEL', `${state.levelIndex + 1}/6`],
  ];
  let x = 560;
  for (const [label, value] of chips) {
    ctx.font = 'bold 12px Georgia, serif';
    const w = Math.max(ctx.measureText(label).width, 52) + 26;
    ctx.fillStyle = '#3a2313';
    roundRect(ctx, x, 12, w, 50, 9); ctx.fill();
    ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = 'rgba(255,217,119,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, 26);
    ctx.fillStyle = '#fff3cf';
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(value, x + w / 2, 48);
    x += w + 10;
  }
}

export function drawGame(ctx, state) {
  const { world } = state;
  const m = tileMetrics(world);
  ctx.fillStyle = '#120b08';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Maze backdrop
  ctx.fillStyle = '#1d1007';
  roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 12); ctx.fill();
  ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 2; ctx.stroke();

  for (let ty = 0; ty < world.H; ty++) for (let tx = 0; tx < world.W; tx++) {
    const tile = world.tiles[ty * world.W + tx];
    const x = m.ox + tx * m.size, y = m.oy + ty * m.size;
    if (tile === T.SHELF) drawShelfTile(ctx, x, y, m.size, tx, ty, world.seed);
    else drawFloorTile(ctx, x, y, m.size, tx, ty);
  }
  for (const gate of world.gates) drawGate(ctx, world, gate, m, state.time);

  // Click-to-walk path ribbon
  if (state.path && state.path.length > 1) {
    ctx.strokeStyle = 'rgba(126,226,160,0.65)';
    ctx.lineWidth = 3; ctx.setLineDash([2, 7]); ctx.lineCap = 'round';
    ctx.beginPath();
    const p0 = tileCenter(m, Math.floor(state.player.x), Math.floor(state.player.y));
    ctx.moveTo(state.player.x * m.size + m.ox, state.player.y * m.size + m.oy);
    for (const step of state.path) { const c = tileCenter(m, step.x, step.y); ctx.lineTo(c.x, c.y); }
    ctx.stroke(); ctx.setLineDash([]);
    void p0;
  }

  for (const d of world.dust) {
    if (d.spent) continue;
    const c = tileCenter(m, d.x, d.y);
    drawDust(ctx, c.x, c.y, m.size, state.time, d.phase);
  }

  const px = m.ox + state.player.x * m.size;
  const py = m.oy + state.player.y * m.size;

  // Candle darkness: the room stays readable, the light tells the story.
  const radius = state.candleRadius;
  const dark = ctx.createRadialGradient(px, py, radius * 0.25, px, py, radius * 1.55);
  dark.addColorStop(0, 'rgba(8,4,18,0)');
  dark.addColorStop(0.55, 'rgba(8,4,18,0.18)');
  dark.addColorStop(1, 'rgba(8,4,18,0.62)');
  ctx.fillStyle = dark;
  ctx.fillRect(MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12);
  const warm = ctx.createRadialGradient(px, py, 4, px, py, radius);
  warm.addColorStop(0, 'rgba(255,190,90,0.30)');
  warm.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(px - radius, py - radius, radius * 2, radius * 2);

  // Glowing things shine through the dark.
  for (const p of world.pages) {
    if (p.taken) continue;
    const c = tileCenter(m, p.x, p.y);
    drawPage(ctx, c.x, c.y, m.size, state.time, p.phase);
  }
  drawExitDoor(ctx, world, m, state.unlocked, state.time);
  drawLibrarian(ctx, px, py, m.size, state.facing, state.time, state.moving);

  // Floating toasts (+page, −wax…)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const toast of state.toasts) {
    const age = state.time - toast.born;
    ctx.globalAlpha = Math.max(0, 1 - age / 1.8);
    ctx.font = 'bold 19px Georgia, serif';
    ctx.fillStyle = toast.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
    const tx = m.ox + toast.x * m.size, ty = m.oy + toast.y * m.size - age * 34;
    ctx.strokeText(toast.text, tx, ty);
    ctx.fillText(toast.text, tx, ty);
  }
  ctx.globalAlpha = 1;

  drawHeader(ctx, state);
  drawPanel(ctx, state);

  if (state.banner) {
    ctx.fillStyle = 'rgba(20,10,4,0.88)';
    const bw = 640;
    const bx = MAZE_BOX.x + (MAZE_BOX.w - bw) / 2;
    roundRect(ctx, bx, 96, bw, 64, 12); ctx.fill();
    ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 24px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner, bx + bw / 2, 128);
  }
  if (state.paused && !state.finished) overlay(ctx, '⏸  PAUSED', 'Press P to return to the stacks');
  if (state.finished) drawWin(ctx, state);
}

function overlay(ctx, title, sub) {
  ctx.fillStyle = 'rgba(10,5,2,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(title, VIEW.w / 2, VIEW.h / 2 - 30);
  ctx.fillStyle = '#f6e3b4';
  ctx.font = '21px Georgia, serif';
  ctx.fillText(sub, VIEW.w / 2, VIEW.h / 2 + 26);
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(10,5,2,0.58)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Falling pages confetti
  for (let i = 0; i < 42; i++) {
    const fx = (tileHash(i, 7, 3) * VIEW.w + Math.sin(state.time * 1.4 + i) * 26 + VIEW.w) % VIEW.w;
    const fy = (tileHash(i, 11, 5) * VIEW.h + state.time * (34 + tileHash(i, 3, 9) * 40)) % (VIEW.h + 40) - 20;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(state.time * (0.8 + tileHash(i, 5, 1)) + i);
    ctx.fillStyle = i % 3 ? '#f6e3b4' : '#ffd977';
    ctx.fillRect(-7, -10, 14, 20);
    ctx.strokeStyle = '#a97b2f'; ctx.strokeRect(-7, -10, 14, 20);
    ctx.restore();
  }
  const bw = 640, bh = 380, bx = (VIEW.w - bw) / 2, by = (VIEW.h - bh) / 2;
  ctx.fillStyle = '#241407';
  roundRect(ctx, bx, by, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd977';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('🌅 DAWN BREAKS!', VIEW.w / 2, by + 58);
  ctx.fillStyle = '#f6e3b4';
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillText('Every lost page is home. The library sleeps again.', VIEW.w / 2, by + 102);
  const stars = state.wax > 55 ? '★★★' : state.wax > 28 ? '★★☆' : '★☆☆';
  ctx.fillStyle = '#ffd977';
  ctx.font = '44px Georgia, serif';
  ctx.fillText(stars, VIEW.w / 2, by + 152);
  ctx.fillStyle = '#fff3cf';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText(`⏱ ${fmtTime(state.elapsed)}    👣 ${state.steps} steps    📄 ${state.totalPages} pages`, VIEW.w / 2, by + 208);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#f6e3b4';
  ctx.fillText(`🕯 ${Math.ceil(state.wax)}% wax left · 📚 6 wings cleared`, VIEW.w / 2, by + 248);
  ctx.fillStyle = '#14532d';
  roundRect(ctx, VIEW.w / 2 - 170, by + 282, 340, 56, 12); ctx.fill();
  ctx.strokeStyle = '#7ee2a0'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#eafff1';
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillText('↻  READ IT AGAIN  (Enter)', VIEW.w / 2, by + 311);
}
