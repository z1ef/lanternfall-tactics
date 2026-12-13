// Lanternfall Tactics — entry point. Wires the canvas, mouse and keyboard to the rules,
// runs enemy turns on a short timer so the player can watch the dark move, and advances
// the campaign map by map. With ?shot=cover|clash|order|victory it stages that scene
// (shots.js) and holds still, which is how the entry's screenshots were taken.

import { BOARD, VIEW } from './config.js';
import { enemyTakeTurn } from './ai.js';
import { sfx } from './audio.js';
import {
  activeUnit, healTargetsFrom, key, moveRange, moveUnit, newBattle, previewAttack,
  resolveAttack, resolveHeal, resolveWait, targetsFrom, unitAt,
} from './rules.js';
import {
  SCREEN_LOST, SCREEN_MAPCLEAR, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON,
  drawBattle, drawEndScreen, drawTitle,
} from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 42);

const ui = { buttons: [] };
let screen = SCREEN_TITLE;
let state = newBattle(0, seed);
let mapIndex = 0;
let undoSnapshot = null;
let enemyTimer = 0;
let kills = 0;

if (shot) {
  const staged = stageShot(shot);
  state = staged.state;
  screen = staged.screen;
  // Keep only the freshest damage numbers, staggered, so the staged frame stays legible.
  state.floats = state.floats.slice(-3);
  state.floats.forEach((f, i) => { f.bornAt = performance.now() - 150 - i * 160; });
}

function startCampaign() {
  mapIndex = 0;
  kills = 0;
  state = newBattle(0, seed);
  screen = SCREEN_PLAY;
  undoSnapshot = null;
  sfx.turn();
}

function nextMap() {
  mapIndex += 1;
  if (mapIndex >= 3) { screen = SCREEN_WON; sfx.win(); return; }
  state = newBattle(mapIndex, seed + mapIndex * 13);
  screen = SCREEN_PLAY;
  undoSnapshot = null;
  sfx.turn();
}

function stampFloats() {
  for (const f of state.floats) if (f.bornAt === undefined) f.bornAt = performance.now();
  state.floats = state.floats.filter((f) => performance.now() - f.bornAt < 1500);
}

function refreshPreview() {
  const active = activeUnit(state);
  if (!active || active.side !== 'player' || screen !== SCREEN_PLAY) { state.preview = null; return; }
  const hovered = unitAt(state, state.cursor.x, state.cursor.y);
  if (hovered && hovered.side === 'enemy') {
    const range = moveRange(state, active);
    const canReach = targetsFrom(state, active).some((u) => u.id === hovered.id);
    if (canReach) state.preview = previewAttack(state, active, hovered);
    else state.preview = null;
    void range;
  } else if (state.preview && hovered && hovered.id === state.preview.defenderId) {
    // keep
  } else if (!hovered) {
    // Preview the foe the cursor tile would let us strike, for planning.
    const range = moveRange(state, active);
    if (range.has(key(state.cursor.x, state.cursor.y))) {
      const targets = targetsFrom(state, active, state.cursor.x, state.cursor.y);
      if (targets.length) {
        const saved = active.movedTiles;
        active.movedTiles = Math.max(0, range.get(key(state.cursor.x, state.cursor.y)).path.length - 1);
        state.preview = previewAttack(state, active, targets[0], state.cursor.x, state.cursor.y);
        active.movedTiles = saved;
        return;
      }
    }
    state.preview = null;
  }
}

function confirmTile() {
  const active = activeUnit(state);
  if (!active || active.side !== 'player' || screen !== SCREEN_PLAY) return;
  const { x, y } = state.cursor;
  const hovered = unitAt(state, x, y);
  // Strike a foe in reach.
  if (hovered && hovered.side === 'enemy' && targetsFrom(state, active).some((u) => u.id === hovered.id)) {
    const before = hovered.alive;
    resolveAttack(state, active, hovered);
    if (before && !hovered.alive) { kills += 1; sfx.fall(); } else sfx.hit();
    undoSnapshot = null;
    afterAction();
    return;
  }
  // Mend an ally.
  if (hovered && hovered.side === 'player' && healTargetsFrom(state, active).some((u) => u.id === hovered.id)) {
    resolveHeal(state, active, hovered);
    sfx.heal();
    undoSnapshot = null;
    afterAction();
    return;
  }
  // Move onto a reachable empty tile.
  const range = moveRange(state, active);
  const info = range.get(key(x, y));
  if (info && !hovered) {
    undoSnapshot = { id: active.id, x: active.x, y: active.y, movedTiles: active.movedTiles };
    moveUnit(state, active, x, y, info.path);
    sfx.move();
    refreshPreview();
  }
}

function afterAction() {
  stampFloats();
  if (state.phase === 'won') {
    screen = mapIndex >= 2 ? SCREEN_WON : SCREEN_MAPCLEAR;
    sfx.win();
  } else if (state.phase === 'lost') {
    screen = SCREEN_LOST;
    sfx.lose();
  }
  refreshPreview();
}

function undoMove() {
  if (!undoSnapshot) return;
  const u = state.units.find((v) => v.id === undoSnapshot.id);
  if (u && !u.acted) { u.x = undoSnapshot.x; u.y = undoSnapshot.y; u.movedTiles = undoSnapshot.movedTiles; state.cursor = { x: u.x, y: u.y }; }
  undoSnapshot = null;
  refreshPreview();
}

function endTurn() {
  const active = activeUnit(state);
  if (active && active.side === 'player' && screen === SCREEN_PLAY) {
    resolveWait(state, active);
    undoSnapshot = null;
    afterAction();
  }
}

function stats() {
  return {
    rounds: state.round,
    kills: state.units.filter((u) => u.side === 'enemy' && !u.alive).length,
    survivors: state.units.filter((u) => u.side === 'player' && u.alive).length,
  };
}

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (VIEW.width / rect.width),
    y: (event.clientY - rect.top) * (VIEW.height / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < BOARD.cols && ty < BOARD.rows) {
    state.cursor = { x: tx, y: ty };
    refreshPreview();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toLogical(event);
  if (screen === SCREEN_TITLE) { startCampaign(); return; }
  if (screen === SCREEN_MAPCLEAR) { nextMap(); return; }
  if (screen === SCREEN_WON || screen === SCREEN_LOST) { startCampaign(); return; }
  for (const b of ui.buttons) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      if (b.id === 'wait') endTurn();
      else if (b.id === 'undo') undoMove();
      else if (b.id === 'restart') { state = newBattle(mapIndex, seed + mapIndex * 13); undoSnapshot = null; }
      return;
    }
  }
  const tx = Math.floor((p.x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((p.y - BOARD.y) / BOARD.tile);
  if (tx >= 0 && ty >= 0 && tx < BOARD.cols && ty < BOARD.rows) {
    state.cursor = { x: tx, y: ty };
    confirmTile();
  }
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (screen === SCREEN_TITLE && (k === 'enter' || k === ' ')) { startCampaign(); return; }
  if (screen === SCREEN_MAPCLEAR && k === 'enter') { nextMap(); return; }
  if ((screen === SCREEN_WON || screen === SCREEN_LOST) && k === 'enter') { startCampaign(); return; }
  if (screen !== SCREEN_PLAY) return;
  const c = state.cursor;
  if (k === 'arrowleft' || k === 'a') c.x = Math.max(0, c.x - 1);
  else if (k === 'arrowright' || k === 'd') c.x = Math.min(BOARD.cols - 1, c.x + 1);
  else if (k === 'arrowup' || k === 'w') c.y = Math.max(0, c.y - 1);
  else if (k === 'arrowdown' || k === 's') c.y = Math.min(BOARD.rows - 1, c.y + 1);
  else if (k === 'enter') { confirmTile(); return; }
  else if (k === ' ') { endTurn(); return; }
  else if (k === 'u') { undoMove(); return; }
  else if (k === 'r') { state = newBattle(mapIndex, seed + mapIndex * 13); undoSnapshot = null; return; }
  else if (k === 'escape') { undoMove(); return; }
  else if (k === 'tab') {
    event.preventDefault();
    const active = activeUnit(state);
    if (active) state.cursor = { x: active.x, y: active.y };
    return;
  } else return;
  refreshPreview();
});

function frame(now) {
  if (!shot) {
    stampFloats();
    const active = activeUnit(state);
    if (screen === SCREEN_PLAY && active && active.side === 'enemy' && state.phase === 'enemy') {
      enemyTimer += 16;
      if (enemyTimer > 650) {
        enemyTimer = 0;
        enemyTakeTurn(state, active);
        sfx.hit();
        afterAction();
      }
    } else enemyTimer = 0;
  }
  if (screen === SCREEN_TITLE) drawTitle(ctx, now);
  else if (screen === SCREEN_PLAY) drawBattle(ctx, state, ui, now);
  else drawEndScreen(ctx, state, screen === SCREEN_WON ? 'won' : screen === SCREEN_MAPCLEAR ? 'mapclear' : 'lost', stats());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
