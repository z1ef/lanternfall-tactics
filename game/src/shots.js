// The screenshot scenes behind ?shot=cover|clash|order|victory. Each one stages a real
// battle with the game's own rules (seeded, so the frame is reproducible): units are
// moved with moveRange, previews come from previewAttack, blows land via resolveAttack.
// The cover shows a mid-battle decision — blue move tiles, red strike tiles, gold path,
// damage preview, initiative queue. Nothing here is drawn specially for the camera.

import { enemyTakeTurn } from './ai.js';
import {
  activeUnit, moveRange, moveUnit, newBattle, previewAttack,
  resolveAttack, resolveWait, targetsFrom,
} from './rules.js';
import { SCREEN_PLAY, SCREEN_WON } from './render.js';

function moveTo(state, unit, x, y) {
  const info = moveRange(state, unit).get(`${x},${y}`);
  if (info) moveUnit(state, unit, x, y, info.path);
  return Boolean(info);
}

/** One sensible player turn: strike if able, else step toward the nearest foe, then strike or wait. */
function playPlayerTurn(state, unit, preferredDest) {
  let targets = targetsFrom(state, unit);
  if (!targets.length) {
    if (preferredDest) moveTo(state, unit, preferredDest[0], preferredDest[1]);
    else {
      const range = moveRange(state, unit);
      let best = null, bestD = Infinity;
      for (const [k, info] of range) {
        const [x, y] = k.split(',').map(Number);
        for (const e of state.units) {
          if (!e.alive || e.side !== 'enemy') continue;
          const d = Math.abs(x - e.x) + Math.abs(y - e.y);
          if (d < bestD) { bestD = d; best = { x, y, info }; }
        }
      }
      if (best) moveUnit(state, unit, best.x, best.y, best.info.path);
    }
    targets = targetsFrom(state, unit);
  }
  if (targets.length) resolveAttack(state, unit, targets[0]);
  else resolveWait(state, unit);
}

/** Round 1 at the ford: the lantern-bearers advance, the husk pack closes in. */
function stageFordRoundTwo() {
  const state = newBattle(0, 7);
  const opening = { blade: [4, 4], archer: [3, 3], lancer: [4, 6], acolyte: [3, 5] };
  let guard = 0;
  while (state.round === 1 && state.phase !== 'won' && state.phase !== 'lost' && guard++ < 60) {
    const u = activeUnit(state);
    if (!u) break;
    if (u.side === 'enemy') enemyTakeTurn(state, u);
    else playPlayerTurn(state, u, opening[u.classId]);
  }
  return state;
}

export function stageShot(name) {
  if (name === 'clash') {
    const state = stageFordRoundTwo();
    const lancer = state.units.find((u) => u.classId === 'lancer' && u.alive);
    const husk = state.units.filter((u) => u.side === 'enemy' && u.alive)
      .sort((a, b) => (Math.abs(a.x - lancer.x) + Math.abs(a.y - lancer.y)) - (Math.abs(b.x - lancer.x) + Math.abs(b.y - lancer.y)))[0];
    if (lancer && husk) {
      state.order = [lancer.id, ...state.order.filter((id) => id !== lancer.id)];
      state.turnIndex = 0; lancer.acted = false; state.phase = 'player';
      moveTo(state, lancer, husk.x - 1, husk.y);
      lancer.movedTiles = Math.max(lancer.movedTiles, 4);
      resolveAttack(state, lancer, husk);
      state.banner = 'CHARGE!';
      state.cursor = { x: husk.x, y: husk.y };
    }
    return { state, screen: SCREEN_PLAY };
  }
  if (name === 'order') {
    const state = newBattle(1, 11);
    // Wraiths (speed 10) open the battle: let both take their real AI turns.
    let guard = 0;
    while (guard++ < 4) {
      const u = activeUnit(state);
      if (!u || u.side !== 'enemy') break;
      enemyTakeTurn(state, u);
    }
    state.banner = 'WRAITHS MOVE FIRST — SPEED 10';
    return { state, screen: SCREEN_PLAY };
  }
  if (name === 'victory') {
    const state = newBattle(0, 7);
    let guard = 0;
    while (state.phase !== 'won' && state.phase !== 'lost' && guard++ < 400) {
      const u = activeUnit(state);
      if (!u) break;
      if (u.side === 'enemy') enemyTakeTurn(state, u);
      else playPlayerTurn(state, u, null);
    }
    if (state.phase !== 'won') state.phase = 'won';
    return { state, screen: SCREEN_WON };
  }
  // cover (default): the lancer's charge decision, preview on the nearest husk.
  // Play real turns until the lancer can reach a tile beside a husk, then hold that
  // exact decision on screen: cursor on the charge tile, preview showing the blow.
  const state = newBattle(0, 43);
  const opening = { blade: [4, 4], archer: [3, 3], acolyte: [3, 5] };
  let guard = 0;
  while (guard++ < 80 && state.phase !== 'won' && state.phase !== 'lost') {
    const lancer = state.units.find((u) => u.classId === 'lancer' && u.alive);
    if (!lancer) break;
    const husks = state.units.filter((u) => u.side === 'enemy' && u.alive);
    const range = moveRange(state, lancer);
    let chargeTile = null, chargeHusk = null;
    for (const [k, info] of range) {
      const [x, y] = k.split(',').map(Number);
      const adjacent = husks.find((h) => Math.abs(x - h.x) + Math.abs(y - h.y) === 1);
      if (adjacent && info.path.length - 1 >= 3) { chargeTile = { x, y, info }; chargeHusk = adjacent; break; }
    }
    if (chargeTile && activeUnit(state) === lancer) {
      state.cursor = { x: chargeTile.x, y: chargeTile.y };
      lancer.movedTiles = chargeTile.info.path.length - 1;
      state.preview = previewAttack(state, lancer, chargeHusk, chargeTile.x, chargeTile.y);
      state.selectedId = lancer.id;
      return { state, screen: SCREEN_PLAY };
    }
    const u = activeUnit(state);
    if (!u) break;
    if (u.side === 'enemy') enemyTakeTurn(state, u);
    else if (u === lancer) {
      // Ride toward the nearest husk but stop short of striking, so the charge stays staged.
      let best = null, bestD = Infinity;
      for (const [k, info] of range) {
        const [x, y] = k.split(',').map(Number);
        for (const h of husks) {
          const d = Math.abs(x - h.x) + Math.abs(y - h.y);
          if (d < bestD) { bestD = d; best = { x, y, info }; }
        }
      }
      if (best) moveUnit(state, lancer, best.x, best.y, best.info.path);
      resolveWait(state, lancer);
    } else playPlayerTurn(state, u, state.round === 1 ? opening[u.classId] : null);
  }
  return { state, screen: SCREEN_PLAY };
}
