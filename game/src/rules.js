// Emberfall Tactics — rules: movement ranges, attack ranges, combat maths.

import { CLASSES, COLS, ROWS, TERRAIN } from './config.js';
import { unitAt } from './state.js';

export function inBounds(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

export function terrainAt(game, x, y) {
  return TERRAIN[game.grid[y][x]];
}

export function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// Dijkstra over terrain costs. Returns a Map keyed "x,y" -> {x, y, cost, prev}
// for every tile the unit can end its move on (its own tile included, cost 0).
// Friendly units may be passed through; enemies block; nobody may stop on an
// occupied tile.
export function movementRange(game, unit) {
  const cls = CLASSES[unit.classKey];
  const key = (x, y) => x + ',' + y;
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: null };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = cls.flying ? 1 : terrainAt(game, nx, ny).moveCost;
      if (!Number.isFinite(step)) continue;
      const occupant = unitAt(game, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // enemies block the path
      const cost = cur.cost + step;
      if (cost > cls.move) continue;
      const k = key(nx, ny);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, prev: cur };
      best.set(k, node);
      queue.push(node);
    }
  }
  // Cannot stop on a tile another unit holds (own start tile excepted).
  for (const [k, node] of [...best]) {
    const occupant = unitAt(game, node.x, node.y);
    if (occupant && occupant !== unit) best.delete(k);
  }
  return best;
}

// Path of tiles from the unit's tile to a movementRange node, inclusive.
export function pathTo(node) {
  const path = [];
  for (let n = node; n; n = n.prev) path.unshift({ x: n.x, y: n.y });
  return path;
}

// Tiles the unit could attack from any tile it can reach: the red overlay.
// Computed from every reachable stopping tile, so it shows the full threat.
export function threatRange(game, unit) {
  const cls = CLASSES[unit.classKey];
  const tiles = new Set();
  for (const node of movementRange(game, unit).values()) {
    for (let dx = -cls.rangeMax; dx <= cls.rangeMax; dx++) {
      for (let dy = -cls.rangeMax; dy <= cls.rangeMax; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < cls.rangeMin || d > cls.rangeMax) continue;
        const x = node.x + dx, y = node.y + dy;
        if (inBounds(x, y)) tiles.add(x + ',' + y);
      }
    }
  }
  return tiles;
}

// Enemies the unit can attack from where it currently stands.
export function attackTargetsFrom(game, unit, x = unit.x, y = unit.y) {
  const cls = CLASSES[unit.classKey];
  return game.units.filter((u) => {
    if (!u.alive || u.side === unit.side) return false;
    const d = manhattan(x, y, u.x, u.y);
    return d >= cls.rangeMin && d <= cls.rangeMax;
  });
}

// Allies a healer can mend from where it stands (adjacent, wounded).
export function healTargetsFrom(game, unit) {
  if (!CLASSES[unit.classKey].healer) return [];
  return game.units.filter((u) =>
    u.alive && u.side === unit.side && u !== unit &&
    manhattan(unit.x, unit.y, u.x, u.y) === 1 && u.hp < u.maxHp);
}

// The numbers behind one strike, shown in the forecast before committing and
// used again when the blow lands: damage, hit chance, crit chance, and why.
export function strikePreview(game, attacker, defender) {
  const a = CLASSES[attacker.classKey];
  const d = CLASSES[defender.classKey];
  const ground = terrainAt(game, defender.x, defender.y);
  const pierce = a.weapon === 'fire' ? Math.floor(d.def / 2) : 0;
  const damage = Math.max(1, a.atk - (d.def - pierce) - ground.defense);
  const speedEdge = (a.spd - d.spd) * 2;
  const hit = Math.max(5, Math.min(100, a.hit + speedEdge - ground.evade));
  return {
    damage,
    hit,
    crit: a.crit,
    evadeFromTerrain: ground.evade,
    defenseFromTerrain: ground.defense,
    pierced: pierce,
  };
}

// Full forecast: the attacker's strike, the defender's counter if it can reach,
// and whether either side would fall.
export function combatForecast(game, attacker, defender) {
  const strike = strikePreview(game, attacker, defender);
  const dist = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const dCls = CLASSES[defender.classKey];
  const canCounter = dist >= dCls.rangeMin && dist <= dCls.rangeMax && !dCls.healer;
  const counter = canCounter ? strikePreview(game, defender, attacker) : null;
  return {
    strike,
    counter,
    defenderFalls: strike.damage >= defender.hp,
    attackerFalls: counter !== null && strike.damage < defender.hp && counter.damage >= attacker.hp,
  };
}

// Resolve one strike. Returns {hit, crit, damage} and applies the damage.
export function resolveStrike(game, attacker, defender) {
  const preview = strikePreview(game, attacker, defender);
  if (game.rng.roll100() >= preview.hit) return { hit: false, crit: false, damage: 0, preview };
  const crit = game.rng.roll100() < preview.crit;
  const damage = crit ? Math.floor(preview.damage * 1.5) : preview.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  if (defender.hp === 0) defender.alive = false;
  return { hit: true, crit, damage, preview };
}
