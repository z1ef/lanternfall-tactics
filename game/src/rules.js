// The tactics rules: movement ranges (Dijkstra over terrain costs), attack ranges,
// damage and hit previews, combat resolution, healing and the initiative order.
// Pure functions over the battle state — no drawing, no input — so shots.js can stage
// real positions with the exact same code the player uses.

import { BOARD, CLASSES, COMBAT, TERRAIN } from './config.js';
import { MAPS } from './maps.js';
import { makeRandom } from './random.js';

export const key = (x, y) => `${x},${y}`;
export const inside = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

let nextId = 1;
function makeUnit(side, classId, x, y) {
  const c = CLASSES[classId];
  return {
    id: nextId++, side, classId, name: c.name, x, y,
    hp: c.hp, maxHp: c.hp, move: c.move, attack: c.attack, defence: c.defence,
    range: c.range, speed: c.speed, ability: c.ability,
    alive: true, acted: false, movedTiles: 0,
  };
}

/** A fresh battle on map `mapIndex`, seeded so screenshots and replays are reproducible. */
export function newBattle(mapIndex, seed) {
  nextId = 1;
  const map = MAPS[mapIndex];
  const state = {
    mapIndex, mapName: map.name, objective: map.objective,
    rows: map.rows, units: [], round: 1,
    order: [], turnIndex: 0, phase: 'player', // 'player' | 'enemy' | 'won' | 'lost'
    log: [], floats: [], random: makeRandom(seed),
    selectedId: null, cursor: { x: 1, y: 4 }, preview: null, banner: '',
  };
  for (const [c, x, y] of map.player) state.units.push(makeUnit('player', c, x, y));
  for (const [c, x, y] of map.enemy) state.units.push(makeUnit('enemy', c, x, y));
  beginRound(state);
  return state;
}

export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const unitById = (state, id) => state.units.find((u) => u.id === id) || null;
export const terrainAt = (state, x, y) => TERRAIN[state.rows[y][x]];

/** Initiative: fastest first; ties break to the player's side, then to unit id. */
export function buildOrder(state) {
  return state.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
}

export function beginRound(state) {
  for (const u of state.units) {
    u.acted = false; u.movedTiles = 0;
    if (u.alive) {
      const heal = terrainAt(state, u.x, u.y).heal;
      if (heal > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        state.log.push(`${u.name} rests at the shrine (+${heal} HP).`);
      }
    }
  }
  state.order = buildOrder(state);
  state.turnIndex = 0;
  advanceTurn(state);
}

/** Move the turn pointer to the next living unit that has not acted; roll the round when done. */
export function advanceTurn(state) {
  while (state.turnIndex < state.order.length) {
    const u = unitById(state, state.order[state.turnIndex]);
    if (u && u.alive && !u.acted) {
      state.phase = u.side;
      state.selectedId = u.side === 'player' ? u.id : null;
      state.cursor = { x: u.x, y: u.y };
      state.preview = null;
      return u;
    }
    state.turnIndex += 1;
  }
  state.round += 1;
  beginRound(state);
  return unitById(state, state.order[0]);
}

export const activeUnit = (state) => unitById(state, state.order[state.turnIndex]);

/** Dijkstra movement range: Map of "x,y" -> {cost, path}. Enemies block; allies can be passed. */
export function moveRange(state, unit) {
  const dist = new Map([[key(unit.x, unit.y), { cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  const stepCost = (x, y) => {
    if (unit.ability === 'phase') return 1;
    return terrainAt(state, x, y).moveCost;
  };
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    const curPath = dist.get(key(cur.x, cur.y)).path;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inside(nx, ny)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + stepCost(nx, ny);
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (!dist.has(k) || cost < dist.get(k).cost) {
        dist.set(k, { cost, path: [...curPath, { x: nx, y: ny }] });
        queue.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Tiles occupied by allies are pass-through only, never a resting place.
  for (const [k] of dist) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ.id !== unit.id) dist.delete(k);
  }
  return dist;
}

/** Attack range from a position: hills extend a ranged unit's reach by one. */
export function rangeFrom(state, unit, x, y) {
  const bonus = unit.range[1] > 1 ? terrainAt(state, x, y).rangeBonus : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

export function attackTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const [lo, hi] = rangeFrom(state, unit, fromX, fromY);
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi) tiles.push({ x, y });
  }
  return tiles;
}

export function targetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  const tiles = new Set(attackTiles(state, unit, fromX, fromY).map((t) => key(t.x, t.y)));
  return state.units.filter((u) => u.alive && u.side !== unit.side && tiles.has(key(u.x, u.y)));
}

export function healTargetsFrom(state, unit, fromX = unit.x, fromY = unit.y) {
  if (unit.ability !== 'mend') return [];
  return state.units.filter((u) => u.alive && u.side === unit.side && u.id !== unit.id
    && u.hp < u.maxHp && manhattan({ x: fromX, y: fromY }, u) <= 2 && manhattan({ x: fromX, y: fromY }, u) >= 1);
}

/** The preview the player sees before committing: damage, hit chance, counter, kill flag. */
export function previewAttack(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const defTerrain = terrainAt(state, defender.x, defender.y);
  let damage = attacker.attack - defender.defence - defTerrain.defence;
  if (attacker.ability === 'charge' && attacker.movedTiles >= COMBAT.chargeTiles) damage += COMBAT.chargeBonus;
  damage = Math.max(1, damage);
  let hit = COMBAT.baseHit - defTerrain.cover;
  if (terrainAt(state, fromX, fromY).rangeBonus > 0 && attacker.range[1] > 1) hit += COMBAT.hillHitBonus;
  hit = Math.max(COMBAT.minHit, Math.min(COMBAT.maxHit, hit));
  const dist = Math.abs(fromX - defender.x) + Math.abs(fromY - defender.y);
  const [dLo, dHi] = rangeFrom(state, defender, defender.x, defender.y);
  const counterRange = defender.ability === 'counter' ? [1, 2] : [dLo, dHi];
  const canCounter = damage < defender.hp && dist >= counterRange[0] && dist <= counterRange[1];
  let counterDamage = 0, counterHit = 0;
  if (canCounter) {
    counterDamage = Math.max(1, defender.attack - attacker.defence - terrainAt(state, fromX, fromY).defence);
    counterHit = Math.max(COMBAT.minHit, Math.min(COMBAT.maxHit, COMBAT.baseHit - terrainAt(state, fromX, fromY).cover));
  }
  return {
    attackerId: attacker.id, defenderId: defender.id, damage, hit,
    kills: damage >= defender.hp, canCounter, counterDamage, counterHit,
    splash: attacker.ability === 'splash',
  };
}

function addFloat(state, x, y, text, colour) {
  state.floats.push({ x, y, text, colour, born: state.floats.length, ttl: 90 });
}

function strike(state, attacker, defender, preview) {
  const roll = Math.floor(state.random() * 100);
  if (roll >= preview.hit) {
    addFloat(state, defender.x, defender.y, 'MISS', '#c9d4ea');
    state.log.push(`${attacker.name} attacks ${defender.name} — missed (${preview.hit}% hit, rolled ${roll}).`);
    return false;
  }
  const crit = Math.floor(state.random() * 100) < COMBAT.critChance;
  const dmg = preview.damage + (crit ? COMBAT.critBonus : 0);
  defender.hp -= dmg;
  addFloat(state, defender.x, defender.y, crit ? `-${dmg} CRIT` : `-${dmg}`, crit ? '#f2c94c' : '#ff8a80');
  state.log.push(`${attacker.name} hits ${defender.name} for ${dmg}${crit ? ' (critical!)' : ''}.`);
  if (defender.hp <= 0) {
    defender.alive = false; defender.hp = 0;
    addFloat(state, defender.x, defender.y, 'FALLEN', '#ffffff');
    state.log.push(`${defender.name} falls.`);
  }
  if (preview.splash) {
    for (const u of state.units) {
      if (u.alive && u.side !== attacker.side && u.id !== defender.id && manhattan(u, defender) === 1) {
        u.hp -= COMBAT.splashDamage;
        addFloat(state, u.x, u.y, `-${COMBAT.splashDamage} ember`, '#ffb74d');
        state.log.push(`Ember splash singes ${u.name} for ${COMBAT.splashDamage}.`);
        if (u.hp <= 0) { u.alive = false; u.hp = 0; state.log.push(`${u.name} falls to the embers.`); }
      }
    }
  }
  return true;
}

export function checkEnd(state) {
  const players = state.units.some((u) => u.alive && u.side === 'player');
  const enemies = state.units.some((u) => u.alive && u.side === 'enemy');
  if (!enemies) state.phase = 'won';
  else if (!players) state.phase = 'lost';
  return state.phase === 'won' || state.phase === 'lost';
}

/** Resolve a full attack including the counter, then end the attacker's turn. */
export function resolveAttack(state, attacker, defender) {
  const preview = previewAttack(state, attacker, defender);
  const hit = strike(state, attacker, defender, preview);
  if (hit && defender.alive && preview.canCounter) {
    const counter = previewAttack(state, defender, attacker);
    counter.damage = preview.counterDamage; counter.hit = preview.counterHit; counter.splash = false;
    strike(state, defender, attacker, counter);
  }
  attacker.acted = true;
  state.preview = null;
  if (!checkEnd(state)) advanceTurn(state);
}

export function resolveHeal(state, healer, target) {
  const amount = Math.min(COMBAT.mendAmount, target.maxHp - target.hp);
  target.hp += amount;
  addFloat(state, target.x, target.y, `+${amount}`, '#6ee7a0');
  state.log.push(`${healer.name} mends ${target.name} (+${amount} HP).`);
  healer.acted = true;
  state.preview = null;
  advanceTurn(state);
}

export function resolveWait(state, unit) {
  state.log.push(`${unit.name} waits.`);
  unit.acted = true;
  state.preview = null;
  advanceTurn(state);
}

export function moveUnit(state, unit, x, y, path) {
  unit.x = x; unit.y = y;
  unit.movedTiles = path ? path.length - 1 : unit.movedTiles;
  state.cursor = { x, y };
}
