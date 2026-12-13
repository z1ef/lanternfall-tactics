// The enemy mind. For the active enemy it scores every reachable tile: can it strike
// from there, how much expected damage, does it kill, how exposed does it end up?
// It takes the best scoring tile, preferring kills and safe ground (forest, fort).

import { key, moveRange, previewAttack, targetsFrom, terrainAt, manhattan, resolveAttack, resolveWait, moveUnit } from './rules.js';

function scoreTile(state, unit, x, y) {
  let score = -manhattan({ x, y }, nearestPlayer(state, unit)) * 2;
  const terrain = terrainAt(state, x, y);
  score += terrain.defence * 3 + terrain.cover / 10;
  const targets = targetsFrom(state, unit, x, y);
  let best = null;
  for (const t of targets) {
    const p = previewAttack(state, unit, t, x, y);
    const expected = (p.damage * p.hit) / 100 + (p.kills ? 40 : 0) - (p.canCounter ? (p.counterDamage * p.counterHit) / 200 : 0);
    if (!best || expected > best.expected) best = { target: t, expected };
  }
  if (best) score += 30 + best.expected * 4;
  // Ranged enemies prefer to keep their distance band, not hug a blade.
  if (unit.range[0] >= 2 && targets.length === 0) score -= 6;
  return { score, target: best ? best.target : null };
}

function nearestPlayer(state, unit) {
  let best = null, bestD = Infinity;
  for (const u of state.units) {
    if (!u.alive || u.side !== 'player') continue;
    const d = manhattan(unit, u);
    if (d < bestD) { bestD = d; best = u; }
  }
  return best || unit;
}

/** Play the active enemy's whole turn: move, then attack the best target in reach. */
export function enemyTakeTurn(state, unit) {
  const range = moveRange(state, unit);
  let bestTile = { x: unit.x, y: unit.y, score: -Infinity, target: null };
  for (const [k, info] of range) {
    const [x, y] = k.split(',').map(Number);
    const { score, target } = scoreTile(state, unit, x, y);
    const total = score - info.cost * 0.1;
    if (total > bestTile.score) bestTile = { x, y, score: total, target, path: info.path };
  }
  if (bestTile.x !== unit.x || bestTile.y !== unit.y) moveUnit(state, unit, bestTile.x, bestTile.y, bestTile.path);
  const targets = targetsFrom(state, unit);
  if (targets.length) {
    let chosen = targets[0], chosenScore = -Infinity;
    for (const t of targets) {
      const p = previewAttack(state, unit, t);
      const s = (p.damage * p.hit) / 100 + (p.kills ? 40 : 0);
      if (s > chosenScore) { chosenScore = s; chosen = t; }
    }
    resolveAttack(state, unit, chosen);
  } else {
    resolveWait(state, unit);
  }
}
