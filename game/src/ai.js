// Emberfall Tactics — enemy AI: each foe weighs every tile it can reach and
// every target it could strike from there, then takes the best trade.

import { CLASSES } from './config.js';
import { livingUnits } from './state.js';
import { attackTargetsFrom, manhattan, movementRange, pathTo, strikePreview, terrainAt } from './rules.js';

// Score one (destination, target) option. Expected damage dealt counts most,
// a kill is worth a fortune, standing on good ground helps, eating a counter
// hurts, and wounded prey is preferred so the AI finishes units off.
function scoreOption(game, unit, dest, target) {
  const strike = strikePreview(game, unit, target);
  let score = strike.damage * (strike.hit / 100) * 10;
  if (strike.damage >= target.hp) score += 120; // secure the kill
  score += (target.maxHp - target.hp) * 0.6; // focus the wounded
  if (target.classKey === 'captain') score += 25; // hunt the leader
  if (target.classKey === 'cleric') score += 18; // silence the healer
  const ground = terrainAt(game, dest.x, dest.y);
  score += ground.defense * 4 + ground.evade * 0.25;
  const dist = manhattan(dest.x, dest.y, target.x, target.y);
  const tCls = CLASSES[target.classKey];
  if (dist >= tCls.rangeMin && dist <= tCls.rangeMax && !tCls.healer && strike.damage < target.hp) {
    const counter = strikePreview(game, target, unit);
    score -= counter.damage * (counter.hit / 100) * 7;
    if (counter.damage >= unit.hp) score -= 90; // do not suicide into a counter
  }
  return score;
}

// Decide one enemy's whole action: {path, dest, target|null}. With no target
// in reach the unit advances toward the nearest player unit, preferring
// cover on the way. The warlord guards his fort until someone comes close.
export function planEnemyAction(game, unit) {
  const range = movementRange(game, unit);
  const players = livingUnits(game, 'player');
  let best = null;
  for (const node of range.values()) {
    for (const target of attackTargetsFrom(game, unit, node.x, node.y)) {
      const score = scoreOption(game, unit, node, target) - node.cost * 0.1;
      if (!best || score > best.score) best = { score, node, target };
    }
  }
  if (best) return { path: pathTo(best.node), dest: best.node, target: best.target };

  if (CLASSES[unit.classKey].boss) {
    // Hold the fort while the enemy keeps its distance; if a foe comes within
    // striking distance of the walls, sally out after them so the battle can
    // never stall forever against the fort's healing.
    const nearest = Math.min(...players.map((p) => manhattan(unit.x, unit.y, p.x, p.y)));
    if (game.turn <= 6 && nearest > CLASSES[unit.classKey].move + CLASSES[unit.classKey].rangeMax + 2) {
      return { path: [{ x: unit.x, y: unit.y }], dest: { x: unit.x, y: unit.y }, target: null };
    }
  }
  let advance = null;
  for (const node of range.values()) {
    const nearest = Math.min(...players.map((p) => manhattan(node.x, node.y, p.x, p.y)));
    const ground = terrainAt(game, node.x, node.y);
    const score = -nearest * 10 + ground.defense * 3 + ground.evade * 0.2 - node.cost * 0.05;
    if (!advance || score > advance.score) advance = { score, node };
  }
  return { path: pathTo(advance.node), dest: advance.node, target: null };
}
