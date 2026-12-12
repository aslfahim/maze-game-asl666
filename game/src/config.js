// Midnight Library — level table and shared tuning.
export const VIEW = { w: 1280, h: 720 };
export const MAZE_BOX = { x: 22, y: 86, w: 886, h: 612 };
export const PANEL = { x: 926, y: 86, w: 332, h: 612 };

export const LEVELS = [
  { name: 'The Reading Room', cols: 11, rows: 8, pages: 3, gates: 1, gatePeriod: 9, seed: 1103 },
  { name: 'Stacks of the Moon', cols: 12, rows: 8, pages: 4, gates: 2, gatePeriod: 8, seed: 2207 },
  { name: 'The Shifting Shelf', cols: 13, rows: 9, pages: 4, gates: 3, gatePeriod: 7, seed: 3313 },
  { name: 'Dust & Marginalia', cols: 13, rows: 9, pages: 5, gates: 3, gatePeriod: 6.5, seed: 4421 },
  { name: 'The Forbidden Wing', cols: 14, rows: 9, pages: 5, gates: 4, gatePeriod: 6, seed: 5531 },
  { name: 'Dawn at the Last Door', cols: 14, rows: 10, pages: 6, gates: 4, gatePeriod: 5.5, seed: 6647 },
];

export const TUNING = {
  playerSpeed: 4.6,        // tiles per second
  playerRadius: 0.30,      // tiles
  candleBase: 300,         // px of warm light at full wax
  waxDrainPerSec: 0.55,
  waxPerPage: 7,
  waxPerDust: 9,
  exploreRadius: 3.4,      // tiles charted onto the parchment map
};

export const BOOK_COLORS = ['#b03a2e', '#1f6f6b', '#c98a2d', '#3d5a99', '#6d3b8a', '#2e7d4f', '#a34d68', '#546e7a', '#8a5a2b', '#274156'];
export const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
