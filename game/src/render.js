// All drawing. The board reads at a glance: blue tiles are where the active unit can
// move, red tiles are where it can strike from the cursor tile, green tiles are mend
// targets. The right panel always shows the initiative queue, the active unit's card,
// the damage preview before you commit, and the battle log.

import { ABILITY_TEXT, BOARD, COMBAT, FONT, PALETTE, PANEL, TERRAIN, VIEW } from './config.js';
import { activeUnit, attackTiles, healTargetsFrom, key, moveRange, rangeFrom, targetsFrom, terrainAt, unitAt } from './rules.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';
export const SCREEN_MAPCLEAR = 'mapclear';

const tileXY = (x, y) => ({ px: BOARD.x + x * BOARD.tile, py: BOARD.y + y * BOARD.tile });

function text(ctx, str, x, y, size, colour, align = 'left', weight = '400') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTerrain(ctx, state) {
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
    const { px, py } = tileXY(x, y);
    const glyph = state.rows[y][x];
    const base = glyph === 'F' ? PALETTE.forest : glyph === 'H' ? PALETTE.hill
      : glyph === '~' ? PALETTE.water : glyph === '+' ? PALETTE.fort
      : glyph === 'B' ? PALETTE.bridge : ((x + y) % 2 ? PALETTE.plain : PALETTE.plainAlt);
    ctx.fillStyle = base;
    ctx.fillRect(px, py, BOARD.tile, BOARD.tile);
    if (glyph === 'F') { // lantern pines
      ctx.fillStyle = '#2e7d57';
      for (const [ox, oy, s] of [[18, 16, 11], [40, 26, 13], [24, 42, 9]]) {
        ctx.beginPath(); ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox - s * 0.7, py + oy + s * 0.6); ctx.lineTo(px + ox + s * 0.7, py + oy + s * 0.6); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.arc(px + 40, py + 26, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (glyph === 'H') {
      ctx.fillStyle = 'rgba(255,214,150,0.5)';
      ctx.beginPath(); ctx.moveTo(px + 14, py + 46); ctx.lineTo(px + 32, py + 18); ctx.lineTo(px + 50, py + 46); ctx.closePath(); ctx.fill();
    } else if (glyph === '~') {
      ctx.strokeStyle = 'rgba(160,210,255,0.55)'; ctx.lineWidth = 2;
      for (const oy of [20, 36, 50]) { ctx.beginPath(); ctx.moveTo(px + 8, py + oy); ctx.quadraticCurveTo(px + 24, py + oy - 5, px + 38, py + oy); ctx.quadraticCurveTo(px + 48, py + oy + 4, px + 56, py + oy); ctx.stroke(); }
    } else if (glyph === '+') {
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
      ctx.strokeRect(px + 12, py + 12, BOARD.tile - 24, BOARD.tile - 24);
      ctx.beginPath(); ctx.moveTo(px + 32, py + 20); ctx.lineTo(px + 32, py + 44); ctx.moveTo(px + 22, py + 30); ctx.lineTo(px + 42, py + 30); ctx.stroke();
    } else if (glyph === 'B') {
      ctx.fillStyle = 'rgba(40,26,14,0.5)';
      for (const ox of [10, 24, 38, 50]) ctx.fillRect(px + ox, py + 6, 4, BOARD.tile - 12);
    }
    ctx.strokeStyle = PALETTE.gridLine; ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, BOARD.tile - 1, BOARD.tile - 1);
  }
}

function drawOverlays(ctx, state, ui) {
  const active = activeUnit(state);
  if (!active || active.side !== 'player' || state.phase !== 'player') return;
  const range = moveRange(state, active);
  ctx.fillStyle = PALETTE.moveTile;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const { px, py } = tileXY(x, y);
    ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
  // Attack reach from the tile the unit would stand on (cursor if reachable, else its own).
  const from = range.has(key(state.cursor.x, state.cursor.y)) ? state.cursor : active;
  const targetKeys = new Set(targetsFrom(state, active, from.x, from.y).map((u) => key(u.x, u.y)));
  ctx.fillStyle = PALETTE.attackTile;
  for (const t of attackTiles(state, active, from.x, from.y)) {
    const { px, py } = tileXY(t.x, t.y);
    ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
    if (targetKeys.has(key(t.x, t.y))) {
      ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 3;
      ctx.strokeRect(px + 4, py + 4, BOARD.tile - 8, BOARD.tile - 8);
    }
  }
  ctx.fillStyle = PALETTE.healTile;
  for (const u of healTargetsFrom(state, active, from.x, from.y)) {
    const { px, py } = tileXY(u.x, u.y);
    ctx.fillRect(px + 2, py + 2, BOARD.tile - 4, BOARD.tile - 4);
  }
  // Path preview to the cursor tile.
  const info = range.get(key(state.cursor.x, state.cursor.y));
  if (info && info.path.length > 1) {
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4; ctx.lineJoin = 'round';
    ctx.beginPath();
    info.path.forEach((p, i) => {
      const cx = BOARD.x + p.x * BOARD.tile + BOARD.tile / 2, cy = BOARD.y + p.y * BOARD.tile + BOARD.tile / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
  }
  void ui;
}

function drawUnit(ctx, state, u, tick) {
  const { px, py } = tileXY(u.x, u.y);
  const cx = px + BOARD.tile / 2, cy = py + BOARD.tile / 2;
  const active = activeUnit(state);
  const isActive = active && active.id === u.id;
  const bob = isActive ? Math.sin(tick / 220) * 2 : 0;
  const body = u.side === 'player' ? PALETTE.player : PALETTE.enemy;
  const dark = u.side === 'player' ? PALETTE.playerDark : PALETTE.enemyDark;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, py + BOARD.tile - 10, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = isActive ? PALETTE.gold : body; ctx.lineWidth = isActive ? 3.5 : 2;
  ctx.beginPath(); ctx.arc(cx, cy + bob, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(cx, cy + bob, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(cx, cy - 4 + bob, 11, 0, Math.PI * 2); ctx.fill();
  // class silhouette marks
  ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const m = cy + bob;
  if (u.classId === 'blade') { ctx.beginPath(); ctx.moveTo(cx - 6, m + 8); ctx.lineTo(cx + 9, m - 10); ctx.stroke(); }
  else if (u.classId === 'archer' || u.classId === 'spitter') { ctx.beginPath(); ctx.arc(cx + 2, m - 2, 9, -1.2, 1.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + 8, m - 10); ctx.lineTo(cx + 8, m + 6); ctx.stroke(); }
  else if (u.classId === 'lancer') { ctx.beginPath(); ctx.moveTo(cx - 10, m + 9); ctx.lineTo(cx + 12, m - 12); ctx.stroke(); ctx.beginPath(); ctx.moveTo(cx + 12, m - 12); ctx.lineTo(cx + 6, m - 11); ctx.lineTo(cx + 11, m - 6); ctx.closePath(); ctx.fill(); }
  else if (u.classId === 'acolyte') { ctx.beginPath(); ctx.moveTo(cx, m - 12); ctx.lineTo(cx, m + 8); ctx.moveTo(cx - 6, m - 6); ctx.lineTo(cx + 6, m - 6); ctx.stroke(); }
  else if (u.classId === 'pyre') { ctx.beginPath(); ctx.moveTo(cx, m - 13); ctx.quadraticCurveTo(cx + 8, m - 2, cx, m + 7); ctx.quadraticCurveTo(cx - 8, m - 2, cx, m - 13); ctx.fill(); }
  else if (u.classId === 'brute') { ctx.fillRect(cx - 10, m - 8, 20, 7); ctx.fillRect(cx - 10, m + 3, 20, 7); }
  else if (u.classId === 'wraith') { ctx.beginPath(); ctx.arc(cx, m - 4, 7, Math.PI, 0); ctx.lineTo(cx + 7, m + 8); ctx.lineTo(cx + 2, m + 4); ctx.lineTo(cx - 2, m + 8); ctx.lineTo(cx - 7, m + 4); ctx.closePath(); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(cx - 7, m - 8); ctx.lineTo(cx + 7, m + 6); ctx.moveTo(cx + 7, m - 8); ctx.lineTo(cx - 7, m + 6); ctx.stroke(); }
  // HP bar + acted dim
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(px + 8, py + BOARD.tile - 9, BOARD.tile - 16, 6);
  ctx.fillStyle = frac > 0.5 ? '#6ee7a0' : frac > 0.25 ? '#f2c94c' : '#ff5252';
  ctx.fillRect(px + 9, py + BOARD.tile - 8, (BOARD.tile - 18) * frac, 4);
  text(ctx, `${u.hp}`, px + BOARD.tile - 10, py + 11, 13, '#ffffff', 'right', '700');
  if (u.acted) { ctx.fillStyle = 'rgba(10,14,24,0.35)'; ctx.beginPath(); ctx.arc(cx, cy, 21, 0, Math.PI * 2); ctx.fill(); }
}

function drawCursor(ctx, state) {
  const { px, py } = tileXY(state.cursor.x, state.cursor.y);
  ctx.strokeStyle = PALETTE.cursor; ctx.lineWidth = 3;
  const c = 12, t = BOARD.tile;
  for (const [ox, oy, dx, dy] of [[0, 0, 1, 1], [t, 0, -1, 1], [0, t, 1, -1], [t, t, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(px + ox + dx * c, py + oy); ctx.lineTo(px + ox, py + oy); ctx.lineTo(px + ox, py + oy + dy * c);
    ctx.stroke();
  }
}

function drawTopBar(ctx, state) {
  ctx.fillStyle = PALETTE.topbar; ctx.fillRect(0, 0, VIEW.width, 84);
  text(ctx, 'LANTERNFALL TACTICS', 24, 30, 26, PALETTE.gold, 'left', '800');
  text(ctx, state.mapName, 24, 60, 15, PALETTE.text, 'left', '600');
  text(ctx, state.objective, 330, 60, 14, PALETTE.muted, 'left');
  const foes = state.units.filter((u) => u.alive && u.side === 'enemy').length;
  const ours = state.units.filter((u) => u.alive && u.side === 'player').length;
  text(ctx, `ROUND ${state.round}`, VIEW.width - 24, 28, 20, PALETTE.text, 'right', '800');
  text(ctx, `Lanterns ${ours}  ·  Foes left ${foes}`, VIEW.width - 24, 56, 15, PALETTE.muted, 'right');
  const phaseText = state.phase === 'player' ? 'YOUR MOVE — blue: move · red: strike · gold path: route'
    : state.phase === 'enemy' ? 'ENEMY TURN — the dark moves…' : '';
  if (phaseText) text(ctx, phaseText, 24, 94, 13, state.phase === 'player' ? PALETTE.player : PALETTE.enemy, 'left', '700');
}

function drawOrderQueue(ctx, state) {
  const x = PANEL.x, y = 104;
  text(ctx, 'TURN ORDER (initiative)', x, y + 8, 14, PALETTE.muted, 'left', '700');
  let cx = x;
  const shown = state.order.slice(state.turnIndex, state.turnIndex + 9);
  shown.forEach((id, i) => {
    const u = state.units.find((v) => v.id === id);
    if (!u) return;
    const w = 44, h = 40;
    ctx.fillStyle = i === 0 ? PALETTE.gold : (u.side === 'player' ? PALETTE.playerDark : PALETTE.enemyDark);
    roundRect(ctx, cx, y + 18, w, h, 7); ctx.fill();
    text(ctx, u.name.slice(0, 4).toUpperCase(), cx + w / 2, y + 33, 11, i === 0 ? '#1a1405' : '#ffffff', 'center', '800');
    text(ctx, `${u.hp}♥`, cx + w / 2, y + 49, 11, i === 0 ? '#1a1405' : '#ffffff', 'center', '700');
    if (i === 0) text(ctx, '▼ NOW', cx + w / 2, y + 68, 10, PALETTE.gold, 'center', '800');
    cx += w + 5;
  });
}

function drawUnitCard(ctx, state) {
  const x = PANEL.x, y = 196, w = PANEL.width, h = 168;
  ctx.fillStyle = PALETTE.panel; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  const hovered = unitAt(state, state.cursor.x, state.cursor.y);
  const u = hovered || activeUnit(state);
  if (!u) return;
  const side = u.side === 'player' ? 'LANTERN-BEARER' : 'FOE';
  text(ctx, `${u.name}  ·  ${side}`, x + 16, y + 24, 19, u.side === 'player' ? PALETTE.player : PALETTE.enemy, 'left', '800');
  const [lo, hi] = rangeFrom(state, u, u.x, u.y);
  const lines = [
    `HP ${u.hp}/${u.maxHp}    Move ${u.move}    Range ${lo}–${hi}    Speed ${u.speed}`,
    `Attack ${u.attack}    Defence ${u.defence} (+${terrainAt(state, u.x, u.y).defence} terrain)`,
    `Standing on: ${terrainAt(state, u.x, u.y).name}`,
    ABILITY_TEXT[u.ability],
  ];
  lines.forEach((line, i) => text(ctx, line, x + 16, y + 52 + i * 24, 14.5, PALETTE.text));
  // HP bar
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x + 16, y + h - 24, w - 32, 9);
  ctx.fillStyle = '#6ee7a0'; ctx.fillRect(x + 17, y + h - 23, (w - 34) * (u.hp / u.maxHp), 7);
}

function drawPreview(ctx, state) {
  const x = PANEL.x, y = 378, w = PANEL.width, h = 118;
  ctx.fillStyle = '#241a2e'; roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#6b4a8e'; ctx.lineWidth = 1.5; roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  text(ctx, 'ATTACK PREVIEW — before you commit', x + 16, y + 20, 13, PALETTE.muted, 'left', '700');
  const p = state.preview;
  if (!p) {
    text(ctx, 'Move onto a blue tile, then hover a foe in red', x + 16, y + 48, 14.5, PALETTE.text);
    text(ctx, 'to see damage, hit chance and the counter.', x + 16, y + 72, 14.5, PALETTE.text);
    text(ctx, `Crit ${COMBAT.critChance}% (+${COMBAT.critBonus}) · forest cover cuts hit · hills extend range.`, x + 16, y + 96, 12.5, PALETTE.muted);
    return;
  }
  const a = state.units.find((u) => u.id === p.attackerId);
  const d = state.units.find((u) => u.id === p.defenderId);
  text(ctx, `${a.name} → ${d.name}:  ${p.damage} dmg · ${p.hit}% hit${p.kills ? ' · LETHAL' : ''}`, x + 16, y + 46, 17, p.kills ? PALETTE.gold : PALETTE.text, 'left', '800');
  text(ctx, p.canCounter ? `Counter: ${p.counterDamage} dmg · ${p.counterHit}% hit` : 'No counter — target falls or cannot reach you.', x + 16, y + 72, 14.5, PALETTE.text);
  text(ctx, p.splash ? 'Ember splash: adjacent foes take 2.' : 'Click the foe (or press Enter) to strike. Esc cancels.', x + 16, y + 96, 13, PALETTE.muted);
}

function drawLog(ctx, state) {
  const x = PANEL.x, y = 510;
  text(ctx, 'BATTLE LOG', x, y, 13, PALETTE.muted, 'left', '700');
  state.log.slice(-7).forEach((line, i) => {
    text(ctx, line.length > 58 ? `${line.slice(0, 57)}…` : line, x, y + 22 + i * 19, 13, PALETTE.text);
  });
}

function drawButtons(ctx, state, ui) {
  const y = VIEW.height - 52;
  const buttons = [
    { id: 'wait', label: 'Wait (Space)', x: PANEL.x, w: 150 },
    { id: 'undo', label: 'Undo move (U)', x: PANEL.x + 160, w: 160 },
    { id: 'restart', label: 'Restart (R)', x: PANEL.x + 330, w: 106 },
  ];
  ui.buttons = buttons.map((b) => ({ ...b, y, h: 38 }));
  for (const b of ui.buttons) {
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, b.x, y, b.w, 38, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; roundRect(ctx, b.x, y, b.w, 38, 8); ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, y + 19, 13.5, PALETTE.text, 'center', '700');
  }
  text(ctx, 'Arrows/WASD cursor · Enter select/strike · Tab next unit · Esc cancel', 24, VIEW.height - 33, 13, PALETTE.muted);
  void state;
}

function drawFloats(ctx, state, tick) {
  for (const f of state.floats) {
    const age = tick - f.bornAt;
    if (age > 1400) continue;
    const { px, py } = tileXY(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - age / 1400);
    text(ctx, f.text, px + BOARD.tile / 2, py + 6 - age / 40, 17, f.colour, 'center', '800');
    ctx.globalAlpha = 1;
  }
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  // The banner band spans the board only, so the panel stays readable under it.
  const boardRight = BOARD.x + BOARD.cols * BOARD.tile;
  ctx.fillStyle = 'rgba(10,14,24,0.66)';
  ctx.fillRect(0, 316, boardRight + 12, 64);
  text(ctx, state.banner, boardRight / 2, 348, 30, PALETTE.gold, 'center', '800');
}

export function drawBattle(ctx, state, ui, tick) {
  ctx.fillStyle = PALETTE.backdrop; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawTopBar(ctx, state);
  drawTerrain(ctx, state);
  drawOverlays(ctx, state, ui);
  for (const u of state.units) if (u.alive) drawUnit(ctx, state, u, tick);
  drawCursor(ctx, state);
  drawOrderQueue(ctx, state);
  drawUnitCard(ctx, state);
  drawPreview(ctx, state);
  drawLog(ctx, state);
  drawButtons(ctx, state, ui);
  drawFloats(ctx, state, tick);
  drawBanner(ctx, state);
}

export function drawTitle(ctx, tick) {
  ctx.fillStyle = PALETTE.backdrop; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // a lantern-lit skyline of pines
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 49, h = 90 + ((i * 37) % 70);
    ctx.fillStyle = '#16263f';
    ctx.beginPath(); ctx.moveTo(x, 720); ctx.lineTo(x + 22, 720 - h); ctx.lineTo(x + 44, 720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(x + 22, 720 - h + 26 + Math.sin(tick / 400 + i) * 2, 3, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, 'LANTERNFALL', VIEW.width / 2, 180, 84, PALETTE.gold, 'center', '800');
  text(ctx, 'T A C T I C S', VIEW.width / 2, 248, 34, PALETTE.text, 'center', '700');
  text(ctx, 'A turn-based tactics game on a grid that ends: move by blue tiles, strike by red,', VIEW.width / 2, 320, 18, PALETTE.text, 'center');
  text(ctx, 'read the initiative queue, preview every blow — then put the dark out, map by map.', VIEW.width / 2, 350, 18, PALETTE.text, 'center');
  const lines = [
    '5 lantern-bearers: Blade · Archer · Lancer · Acolyte · Pyre Mage',
    'Terrain matters: woods give cover, hills extend range, shrines heal, rivers block.',
    '3 maps · counters, crits, charges, ember splash · win by clearing every foe.',
  ];
  lines.forEach((l, i) => text(ctx, l, VIEW.width / 2, 410 + i * 30, 16, PALETTE.muted, 'center'));
  ctx.fillStyle = PALETTE.gold; roundRect(ctx, VIEW.width / 2 - 130, 530, 260, 54, 10); ctx.fill();
  text(ctx, 'BEGIN THE CAMPAIGN', VIEW.width / 2, 557, 18, '#1a1405', 'center', '800');
  text(ctx, 'Click or press Enter · mouse + keyboard', VIEW.width / 2, 612, 14, PALETTE.muted, 'center');
}

export function drawEndScreen(ctx, state, kind, stats) {
  const floats = state.floats;
  state.floats = []; // the end screen is a verdict, not a combat frame: no damage numbers
  drawBattle(ctx, state, { buttons: [] }, 0);
  state.floats = floats;
  ctx.fillStyle = 'rgba(8,10,18,0.78)'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const title = kind === 'won' ? 'THE LANTERNS HOLD' : kind === 'mapclear' ? 'MAP CLEARED' : 'THE DARK PREVAILS';
  text(ctx, title, VIEW.width / 2, 250, 56, kind === 'lost' ? PALETTE.enemy : PALETTE.gold, 'center', '800');
  const sub = kind === 'won' ? 'Every foe is defeated. The ford, the wood and the hill are lit again.'
    : kind === 'mapclear' ? `${state.mapName} is clear. Your survivors march on, healed.`
    : 'Every lantern-bearer has fallen. Re-light them and try a new line.';
  text(ctx, sub, VIEW.width / 2, 310, 18, PALETTE.text, 'center');
  text(ctx, `Rounds fought: ${stats.rounds}   ·   Foes felled: ${stats.kills}   ·   Lanterns standing: ${stats.survivors}`, VIEW.width / 2, 356, 17, PALETTE.muted, 'center');
  ctx.fillStyle = PALETTE.gold; roundRect(ctx, VIEW.width / 2 - 140, 420, 280, 54, 10); ctx.fill();
  text(ctx, kind === 'mapclear' ? 'NEXT MAP' : 'PLAY AGAIN', VIEW.width / 2, 447, 18, '#1a1405', 'center', '800');
  text(ctx, 'Click or press Enter', VIEW.width / 2, 504, 14, PALETTE.muted, 'center');
}
