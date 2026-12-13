// Emberfall Tactics — game state: units on the board, phase, selection, log.

import { CLASSES, MAPS } from './config.js';

// Small seeded RNG so a battle can be replayed from ?seed= and screenshots are
// reproducible. Combat rolls draw from it in order.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return {
    next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    },
    roll100() { return Math.floor(this.next() * 100); },
  };
}

let nextId = 1;

function makeUnit(side, classKey, name, x, y) {
  const c = CLASSES[classKey];
  return {
    id: nextId++,
    side, // 'player' | 'enemy'
    classKey,
    name,
    x, y,
    px: x, py: y, // pixel-space position in tile units, for slide animation
    hp: c.hp,
    maxHp: c.hp,
    acted: false,
    alive: true,
    flash: 0, // red hit-flash timer, seconds
    lungeX: 0, lungeY: 0, // attack lunge offset in tiles
    fade: 1, // death fade
  };
}

export function createGame(seed) {
  return {
    seed,
    rng: makeRng(seed),
    mapIndex: 0,
    turn: 1,
    phase: 'title', // title | player | enemy | mapclear | victory | defeat
    units: [],
    grid: [],
    selected: null, // unit being commanded
    movedFrom: null, // {x, y} before the selected unit moved (for undo)
    hasMoved: false,
    hover: { x: -1, y: -1 },
    cursor: { x: 2, y: 4 }, // keyboard cursor
    forecastTarget: null, // enemy unit in the attack forecast panel
    floaters: [], // floating damage/heal numbers {x, y, text, color, t}
    banner: null, // {text, sub, t, dur} centre-screen phase banner
    log: [],
    busy: false, // an animation or the enemy phase is resolving
    totalTurns: 0,
    startedAt: null,
  };
}

export function loadMap(game, mapIndex, keepHp) {
  const map = MAPS[mapIndex];
  game.mapIndex = mapIndex;
  game.grid = map.grid.map((row) => row.split(''));
  game.turn = 1;
  const survivors = new Map();
  if (keepHp) {
    for (const u of game.units) if (u.side === 'player' && u.alive) survivors.set(u.name, u.hp);
  }
  game.units = [];
  for (const [cls, name, x, y] of map.player) {
    const u = makeUnit('player', cls, name, x, y);
    if (survivors.has(name)) u.hp = u.maxHp; // the company rests fully between maps
    game.units.push(u);
  }
  for (const [cls, name, x, y] of map.enemy) game.units.push(makeUnit('enemy', cls, name, x, y));
  game.selected = null;
  game.forecastTarget = null;
  game.hasMoved = false;
  game.movedFrom = null;
  game.floaters = [];
  const captain = game.units.find((u) => u.classKey === 'captain');
  if (captain) game.cursor = { x: captain.x, y: captain.y };
  return map;
}

export function unitAt(game, x, y) {
  return game.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function livingUnits(game, side) {
  return game.units.filter((u) => u.alive && u.side === side);
}

export function addLog(game, text) {
  game.log.unshift(text);
  if (game.log.length > 40) game.log.length = 40;
}

export function showBanner(game, text, sub, dur = 1.5) {
  game.banner = { text, sub: sub || '', t: 0, dur };
}
