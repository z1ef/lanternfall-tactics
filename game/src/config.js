// Lanternfall Tactics — every tuning number, colour and class stat in one place.
// The board is a fixed 12x9 grid of 64px tiles on a 1280x720 logical canvas;
// the renderer scales the whole canvas to the window, so no rule depends on screen size.

export const VIEW = { width: 1280, height: 720 };
export const BOARD = { cols: 12, rows: 9, tile: 64, x: 24, y: 104 };
export const PANEL = { x: 820, width: 436 };

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const PALETTE = {
  backdrop: '#101623',
  topbar: '#182238',
  panel: '#1b2742',
  panelEdge: '#2e4066',
  text: '#eef2fb',
  muted: '#93a4c4',
  gold: '#f2c94c',
  player: '#4fc3f7',
  playerDark: '#1d6fa8',
  enemy: '#e5534b',
  enemyDark: '#8e2f2a',
  moveTile: 'rgba(79,195,247,0.34)',
  attackTile: 'rgba(229,83,75,0.40)',
  healTile: 'rgba(110,231,160,0.40)',
  cursor: '#ffe082',
  plain: '#33415e',
  plainAlt: '#2c3954',
  forest: '#1f4d3a',
  hill: '#6b5a3e',
  water: '#1c4d75',
  fort: '#5a4a72',
  bridge: '#7a5c3d',
  gridLine: 'rgba(10,14,24,0.55)',
};

// Terrain: moveCost Infinity = impassable. defence cuts incoming damage; cover cuts the
// attacker's hit chance; rangeBonus extends a ranged unit's reach; heal restores HP per round.
export const TERRAIN = {
  '.': { name: 'Plain', moveCost: 1, defence: 0, cover: 0, rangeBonus: 0, heal: 0 },
  F: { name: 'Lanternwood', moveCost: 2, defence: 2, cover: 15, rangeBonus: 0, heal: 0 },
  H: { name: 'Ember Hill', moveCost: 2, defence: 1, cover: 0, rangeBonus: 1, heal: 0 },
  '~': { name: 'River', moveCost: Infinity, defence: 0, cover: 0, rangeBonus: 0, heal: 0 },
  B: { name: 'Bridge', moveCost: 1, defence: 0, cover: 0, rangeBonus: 0, heal: 0 },
  '+': { name: 'Shrine Fort', moveCost: 1, defence: 3, cover: 10, rangeBonus: 0, heal: 3 },
};

// Unit classes. range is [min, max] in Manhattan tiles. speed sets the initiative order.
export const CLASSES = {
  blade:   { name: 'Blade',   hp: 22, move: 4, attack: 8, defence: 2, range: [1, 1], speed: 7, ability: 'counter' },
  archer:  { name: 'Archer',  hp: 16, move: 4, attack: 7, defence: 1, range: [2, 3], speed: 8, ability: 'volley' },
  lancer:  { name: 'Lancer',  hp: 20, move: 6, attack: 7, defence: 2, range: [1, 1], speed: 9, ability: 'charge' },
  acolyte: { name: 'Acolyte', hp: 15, move: 4, attack: 4, defence: 1, range: [1, 2], speed: 6, ability: 'mend' },
  pyre:    { name: 'Pyre Mage', hp: 14, move: 4, attack: 8, defence: 0, range: [1, 2], speed: 5, ability: 'splash' },
  husk:    { name: 'Husk',    hp: 18, move: 4, attack: 7, defence: 1, range: [1, 1], speed: 5, ability: 'none' },
  spitter: { name: 'Spitter', hp: 13, move: 4, attack: 6, defence: 0, range: [2, 3], speed: 7, ability: 'none' },
  brute:   { name: 'Brute',   hp: 30, move: 3, attack: 10, defence: 3, range: [1, 1], speed: 3, ability: 'none' },
  wraith:  { name: 'Wraith',  hp: 16, move: 5, attack: 8, defence: 1, range: [1, 1], speed: 10, ability: 'phase' },
};

export const ABILITY_TEXT = {
  counter: 'Riposte: always strikes back, even at range 2.',
  volley: 'Longbow: +1 max range from Ember Hills.',
  charge: 'Charge: +3 damage after moving 3+ tiles.',
  mend: 'Mend: heal an ally for 8 HP instead of attacking.',
  splash: 'Ember splash: foes beside the target take 2.',
  phase: 'Phases over rivers and woods at cost 1.',
  none: 'No special ability.',
};

export const COMBAT = {
  baseHit: 85,
  hillHitBonus: 10,
  minHit: 30,
  maxHit: 100,
  chargeBonus: 3,
  chargeTiles: 3,
  splashDamage: 2,
  mendAmount: 8,
  critChance: 10,
  critBonus: 4,
};
