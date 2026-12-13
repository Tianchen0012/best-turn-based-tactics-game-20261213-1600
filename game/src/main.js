// Emberfall Tactics — main loop, turn flow, input, side panel, combat scenes.

import { CLASSES, COLS, MAPS, ROWS, TILE } from './config.js';
import { addLog, createGame, livingUnits, loadMap, showBanner, unitAt } from './state.js';
import {
  attackTargetsFrom, combatForecast, healTargetsFrom, manhattan,
  movementRange, pathTo, resolveStrike, terrainAt, threatRange,
} from './rules.js';
import { planEnemyAction } from './ai.js';
import { drawBoard } from './render.js';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261213;
const game = createGame(seed);
game.speed = 1; // animation speed multiplier (raised by scripted playtests)

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const el = (id) => document.getElementById(id);
const view = { moveTiles: null, threatTiles: null, attackTiles: null, pathPreview: null, targetMarks: [] };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms / game.speed));
const key = (x, y) => x + ',' + y;

// ---------- selection & overlays ----------

function refreshOverlays() {
  view.moveTiles = null;
  view.threatTiles = null;
  view.attackTiles = null;
  view.pathPreview = null;
  view.targetMarks = [];
  const u = game.selected;
  if (!u || game.phase !== 'player' || game.busy) return;
  if (!game.hasMoved) {
    view.moveTiles = movementRange(game, u);
    view.threatTiles = CLASSES[u.classKey].healer ? null : threatRange(game, u);
  } else {
    const cls = CLASSES[u.classKey];
    view.attackTiles = new Set();
    for (let dx = -cls.rangeMax; dx <= cls.rangeMax; dx++) {
      for (let dy = -cls.rangeMax; dy <= cls.rangeMax; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < cls.rangeMin || d > cls.rangeMax) continue;
        const x = u.x + dx, y = u.y + dy;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) view.attackTiles.add(key(x, y));
      }
    }
    view.targetMarks = cls.healer ? healTargetsFrom(game, u) : attackTargetsFrom(game, u);
  }
}

function selectUnit(unit) {
  game.selected = unit;
  game.hasMoved = false;
  game.movedFrom = null;
  game.forecastTarget = null;
  if (unit) {
    game.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refreshOverlays();
  updatePanel();
}

function deselect() {
  game.selected = null;
  game.forecastTarget = null;
  refreshOverlays();
  updatePanel();
}

// ---------- animation helpers ----------

async function animateMove(unit, path) {
  if (path.length < 2) return;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    sfx.moveStep();
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps);
      await sleep(24);
    }
  }
  unit.x = path[path.length - 1].x;
  unit.y = path[path.length - 1].y;
  unit.px = unit.x;
  unit.py = unit.y;
}

function addFloater(x, y, text, color, big = false) {
  game.floaters.push({ x, y, text, color, big, t: 0 });
}

// One strike with lunge, flash, floating number and sound. Returns the result.
async function animateStrike(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x), dy = Math.sign(defender.y - attacker.y);
  for (let s = 1; s <= 4; s++) {
    attacker.lungeX = dx * 0.32 * (s / 4);
    attacker.lungeY = dy * 0.32 * (s / 4);
    await sleep(26);
  }
  sfx.swing();
  const result = resolveStrike(game, attacker, defender);
  if (result.hit) {
    defender.flash = 0.28;
    if (result.crit) sfx.crit(); else sfx.hit();
    addFloater(defender.x, defender.y, (result.crit ? 'CRIT ' : '') + '-' + result.damage,
      result.crit ? '#ffd23c' : '#ff6b5e', result.crit);
    addLog(game, attacker.name + ' hits ' + defender.name + ' for ' + result.damage +
      (result.crit ? ' (critical!)' : '') + '.');
  } else {
    sfx.miss();
    const why = result.preview.evadeFromTerrain > 0
      ? 'MISS — cover!' : 'MISS';
    addFloater(defender.x, defender.y, why, '#cfe3ff');
    addLog(game, attacker.name + ' attacks ' + defender.name + ' and misses' +
      (result.preview.evadeFromTerrain > 0
        ? ' — the ' + terrainAt(game, defender.x, defender.y).name.toLowerCase() +
          ' gave +' + result.preview.evadeFromTerrain + ' evasion.'
        : '.'));
  }
  await sleep(340);
  attacker.lungeX = 0;
  attacker.lungeY = 0;
  updatePanel();
  if (!defender.alive) await animateDeath(defender);
  return result;
}

async function animateDeath(unit) {
  sfx.death();
  addLog(game, unit.name + ' has fallen!');
  for (let s = 0; s < 12; s++) {
    unit.fade = 1 - s / 12;
    await sleep(40);
  }
  unit.fade = 0;
}

// Attack + possible counterattack, then win/lose checks.
async function runCombat(attacker, defender) {
  game.busy = true;
  refreshOverlays();
  const forecast = combatForecast(game, attacker, defender);
  await animateStrike(attacker, defender);
  if (defender.alive && forecast.counter) {
    await sleep(220);
    addLog(game, defender.name + ' counterattacks!');
    await animateStrike(defender, attacker);
  }
  game.busy = false;
  updatePanel();
  return checkBattleEnd();
}

async function runHeal(healer, ally) {
  game.busy = true;
  refreshOverlays();
  const amount = Math.min(CLASSES[healer.classKey].healPower, ally.maxHp - ally.hp);
  ally.hp += amount;
  sfx.heal();
  addFloater(ally.x, ally.y, '+' + amount, '#37d67a', true);
  addLog(game, healer.name + ' mends ' + ally.name + ' for ' + amount + ' HP.');
  await sleep(650);
  game.busy = false;
  updatePanel();
}

// ---------- battle end ----------

function battleOutcome() {
  const captain = game.units.find((u) => u.classKey === 'captain');
  if (!captain.alive || livingUnits(game, 'player').length === 0) return 'defeat';
  if (livingUnits(game, 'enemy').length === 0) return game.mapIndex + 1 < MAPS.length ? 'mapclear' : 'victory';
  return null;
}

function checkBattleEnd() {
  const outcome = battleOutcome();
  if (!outcome) return false;
  game.phase = outcome;
  game.selected = null;
  refreshOverlays();
  if (outcome === 'mapclear') {
    sfx.victory();
    showBanner(game, 'MAP CLEAR!', 'The raiders are routed — press on to the keep', 2.2);
    addLog(game, 'Map clear in ' + game.turn + ' turns!');
    setTimeout(() => showOverlay('mapclear'), 1600 / game.speed);
  } else if (outcome === 'victory') {
    sfx.victory();
    showBanner(game, 'VICTORY!', 'Emberfall is free again', 2.6);
    setTimeout(() => showOverlay('victory'), 1800 / game.speed);
  } else {
    sfx.defeat();
    showBanner(game, 'DEFEAT', 'The company has fallen…', 2.6);
    setTimeout(() => showOverlay('defeat'), 1800 / game.speed);
  }
  updatePanel();
  return true;
}

// ---------- player actions ----------

async function moveSelectedTo(node) {
  const unit = game.selected;
  game.busy = true;
  game.movedFrom = { x: unit.x, y: unit.y };
  refreshOverlays();
  await animateMove(unit, pathTo(node));
  game.hasMoved = true;
  game.busy = false;
  game.cursor = { x: unit.x, y: unit.y };
  refreshOverlays();
  updatePanel();
}

function finishUnit(unit) {
  unit.acted = true;
  game.selected = null;
  game.hasMoved = false;
  game.movedFrom = null;
  game.forecastTarget = null;
  refreshOverlays();
  updatePanel();
  if (livingUnits(game, 'player').every((u) => u.acted) && game.phase === 'player') {
    addLog(game, 'All units have acted — enemy phase!');
    setTimeout(() => endPlayerTurn(), 450 / game.speed);
  }
}

async function confirmAttack() {
  const attacker = game.selected;
  const defender = game.forecastTarget;
  if (!attacker || !defender || game.busy) return;
  game.forecastTarget = null;
  sfx.confirm();
  const ended = await runCombat(attacker, defender);
  if (!ended && attacker.alive) finishUnit(attacker);
  else if (!ended) { game.selected = null; refreshOverlays(); updatePanel(); }
}

async function clickTile(x, y) {
  if (game.phase !== 'player' || game.busy) return;
  game.cursor = { x, y };
  const clicked = unitAt(game, x, y);
  const sel = game.selected;

  if (!sel) {
    if (clicked && clicked.side === 'player' && !clicked.acted) selectUnit(clicked);
    else updatePanel();
    return;
  }

  // Forecast is open: clicking the target again confirms, elsewhere cancels it.
  if (game.forecastTarget) {
    if (clicked === game.forecastTarget) { await confirmAttack(); return; }
    game.forecastTarget = null;
    updatePanel();
    return;
  }

  if (clicked === sel) {
    if (game.hasMoved) { sfx.confirm(); finishUnit(sel); } // click self = Wait
    else deselect();
    return;
  }

  const selCls = CLASSES[sel.classKey];

  // Clicked an enemy: forecast if in range now, else move into range first.
  if (clicked && clicked.side === 'enemy' && !selCls.healer) {
    if (attackTargetsFrom(game, sel).includes(clicked)) {
      game.hasMoved = true; // staying put still spends the move
      game.movedFrom = { x: sel.x, y: sel.y };
      game.forecastTarget = clicked;
      sfx.select();
      refreshOverlays();
      updatePanel();
      return;
    }
    if (!game.hasMoved) {
      const range = movementRange(game, sel);
      let bestNode = null;
      for (const node of range.values()) {
        const d = manhattan(node.x, node.y, clicked.x, clicked.y);
        if (d >= selCls.rangeMin && d <= selCls.rangeMax) {
          if (!bestNode || node.cost < bestNode.cost) bestNode = node;
        }
      }
      if (bestNode) {
        await moveSelectedTo(bestNode);
        game.forecastTarget = clicked;
        refreshOverlays();
        updatePanel();
        return;
      }
    }
    sfx.cancel();
    return;
  }

  // Clicked a wounded ally with the cleric selected: heal.
  if (clicked && clicked.side === 'player' && selCls.healer && healTargetsFrom(game, sel).includes(clicked)) {
    await runHeal(sel, clicked);
    finishUnit(sel);
    return;
  }

  // Switch to another ready friendly unit (only before moving).
  if (clicked && clicked.side === 'player' && !clicked.acted && !game.hasMoved) {
    selectUnit(clicked);
    return;
  }

  // Clicked a blue movement tile: move there.
  if (!game.hasMoved && view.moveTiles && view.moveTiles.has(key(x, y))) {
    await moveSelectedTo(view.moveTiles.get(key(x, y)));
    return;
  }

  if (!game.hasMoved) deselect();
}

// ---------- enemy phase & turn cycle ----------

async function endPlayerTurn() {
  if (game.phase !== 'player' || game.busy) return;
  game.phase = 'enemy';
  game.selected = null;
  game.forecastTarget = null;
  game.busy = true;
  sfx.phaseEnemy();
  showBanner(game, 'ENEMY PHASE', 'Turn ' + game.turn, 1.3);
  refreshOverlays();
  updatePanel();
  await sleep(1150);
  for (const enemy of livingUnits(game, 'enemy')) {
    if (battleOutcome()) break;
    const plan = planEnemyAction(game, enemy);
    if (plan.path.length > 1) await animateMove(enemy, plan.path);
    if (plan.target && plan.target.alive) {
      addLog(game, enemy.name + ' attacks ' + plan.target.name + '!');
      updatePanel();
      await runCombat(enemy, plan.target);
      game.busy = true;
    }
    enemy.acted = true;
    updatePanel();
    await sleep(260);
  }
  game.busy = false;
  if (checkBattleEnd()) return;
  startPlayerTurn();
}

function startPlayerTurn() {
  game.phase = 'player';
  game.turn += 1;
  game.totalTurns += 1;
  for (const unit of game.units) {
    unit.acted = false;
    if (unit.alive) {
      const heal = terrainAt(game, unit.x, unit.y).heal;
      if (heal > 0 && unit.hp < unit.maxHp) {
        const amount = Math.min(heal, unit.maxHp - unit.hp);
        unit.hp += amount;
        addFloater(unit.x, unit.y, '+' + amount, '#37d67a');
        addLog(game, unit.name + ' rests on the fort and recovers ' + amount + ' HP.');
      }
    }
  }
  sfx.phasePlayer();
  showBanner(game, 'PLAYER PHASE', 'Turn ' + game.turn, 1.3);
  addLog(game, '— Turn ' + game.turn + ': your move. —');
  refreshOverlays();
  updatePanel();
}

// ---------- side panel ----------

function unitCardUnit() {
  if (game.selected) return game.selected;
  if (game.hover.x >= 0) return unitAt(game, game.hover.x, game.hover.y);
  return unitAt(game, game.cursor.x, game.cursor.y);
}

function updatePanel() {
  const map = MAPS[game.mapIndex];
  el('turnInfo').textContent = map.name + ' · Turn ' + game.turn;
  const banner = el('phaseBanner');
  if (game.phase === 'enemy') { banner.textContent = 'ENEMY PHASE'; banner.className = 'enemy'; }
  else if (game.phase === 'victory' || game.phase === 'mapclear') { banner.textContent = 'VICTORY!'; banner.className = 'done'; }
  else if (game.phase === 'defeat') { banner.textContent = 'DEFEAT'; banner.className = 'enemy'; }
  else { banner.textContent = 'PLAYER PHASE'; banner.className = ''; }
  banner.id = 'phaseBanner';

  const u = unitCardUnit();
  if (u) {
    const cls = CLASSES[u.classKey];
    el('unitName').textContent = (u.side === 'player' ? '🔵 ' : '🔴 ') + u.name;
    el('unitClass').textContent = cls.label + ' · ' + cls.weapon +
      (cls.flying ? ' · flying' : '') + (cls.boss ? ' · boss' : '') +
      (u.acted ? ' · acted ✓' : '');
    el('hpText').textContent = 'HP ' + u.hp + '/' + u.maxHp;
    el('hpBarInner').style.width = (100 * u.hp / u.maxHp) + '%';
    el('hpBarInner').style.background = u.hp / u.maxHp > 0.5
      ? 'linear-gradient(90deg,#37d67a,#8bf5b0)'
      : u.hp / u.maxHp > 0.25 ? 'linear-gradient(90deg,#ffb13c,#ffd23c)' : 'linear-gradient(90deg,#ff5040,#ff8a5e)';
    const range = cls.rangeMin === cls.rangeMax ? cls.rangeMax : cls.rangeMin + '–' + cls.rangeMax;
    el('statTable').innerHTML =
      '<tr><td>Attack</td><td><b>' + cls.atk + '</b></td><td>Defense</td><td><b>' + cls.def + '</b></td></tr>' +
      '<tr><td>Speed</td><td><b>' + cls.spd + '</b></td><td>Move</td><td><b>' + cls.move + '</b></td></tr>' +
      '<tr><td>Range</td><td><b>' + range + '</b></td><td>Hit / Crit</td><td><b>' + cls.hit + '% / ' + cls.crit + '%</b></td></tr>' +
      (cls.healer ? '<tr><td>Heal</td><td><b>' + cls.healPower + ' HP</b></td><td></td><td></td></tr>' : '');
    const ground = terrainAt(game, u.x, u.y);
    el('terrainInfo').textContent = 'Standing on ' + ground.name +
      (ground.evade ? ' · +' + ground.evade + ' evasion' : '') +
      (ground.defense ? ' · +' + ground.defense + ' defense' : '') +
      (ground.heal ? ' · heals ' + ground.heal + '/turn' : '');
  } else {
    el('unitName').textContent = 'Select a unit';
    el('unitClass').textContent = 'Click a blue unit, or press Tab';
    el('hpText').textContent = '';
    el('hpBarInner').style.width = '0%';
    el('statTable').innerHTML = '';
    const hx = game.hover.x >= 0 ? game.hover.x : game.cursor.x;
    const hy = game.hover.y >= 0 ? game.hover.y : game.cursor.y;
    const ground = terrainAt(game, hx, hy);
    el('terrainInfo').textContent = ground.name +
      (ground.evade ? ' · +' + ground.evade + ' evasion' : '') +
      (ground.defense ? ' · +' + ground.defense + ' defense' : '') +
      (ground.heal ? ' · heals ' + ground.heal + '/turn' : '') +
      (Number.isFinite(ground.moveCost) ? ' · move cost ' + ground.moveCost : ' · impassable (flyers only)');
  }

  // attack forecast
  const fc = el('forecast');
  if (game.forecastTarget && game.selected) {
    const a = game.selected, d = game.forecastTarget;
    const f = combatForecast(game, a, d);
    const line = (who, s, hp) =>
      '<b>' + who + '</b>: ' + s.damage + ' dmg · ' + s.hit + '% hit · ' + s.crit + '% crit' +
      ' <span class="muted">(target ' + hp + ' HP)</span>';
    el('forecastBody').innerHTML =
      line(a.name + ' ⚔ ' + d.name, f.strike, d.hp) +
      (f.defenderFalls ? '<div>☠ ' + d.name + ' would fall!</div>' : '') +
      '<div class="vs">— counter —</div>' +
      (f.counter
        ? line(d.name + ' ↩ ' + a.name, f.counter, a.hp) +
          (f.attackerFalls ? '<div>☠ ' + a.name + ' would fall to the counter!</div>' : '')
        : '<div class="muted">' + d.name + ' cannot counter from this range.</div>');
    fc.classList.remove('hidden');
  } else {
    fc.classList.add('hidden');
  }

  el('waitBtn').disabled = !(game.phase === 'player' && game.selected && !game.busy);
  el('undoBtn').disabled = !(game.phase === 'player' && game.selected && game.hasMoved && !game.busy);
  el('endTurnBtn').disabled = game.phase !== 'player' || game.busy;

  // turn order: ready player units first, then acted, then the enemy force
  const order = [
    ...livingUnits(game, 'player').sort((a, b) => (a.acted - b.acted) || a.id - b.id),
    ...livingUnits(game, 'enemy').sort((a, b) => a.id - b.id),
  ];
  el('orderList').innerHTML = order.map((unit) =>
    '<li class="' + (unit.side === 'enemy' ? 'enemy' : '') + (unit.acted ? ' acted' : '') +
    (game.selected === unit ? ' current' : '') + '">' +
    '<span>' + (unit.side === 'player' ? '🔵' : '🔴') + ' ' + unit.name +
    ' <span class="muted">' + CLASSES[unit.classKey].label + '</span></span>' +
    '<span class="hp">' + unit.hp + ' HP</span></li>').join('');

  el('log').innerHTML = game.log.map((line) => '<div>' + line + '</div>').join('');
}

// ---------- overlay screens ----------

function showOverlay(kind) {
  const overlay = el('overlay');
  const title = el('overlayTitle');
  const text = el('overlayText');
  const btn = el('overlayBtn');
  el('overlayHelp').style.display = kind === 'title' || kind === 'help' ? '' : 'none';
  if (kind === 'title') {
    title.textContent = '⚔ EMBERFALL TACTICS';
    text.textContent = MAPS[0].story;
    btn.textContent = '▶ Start battle';
    btn.onclick = () => { overlay.classList.add('hidden'); startBattle(0, false); };
  } else if (kind === 'help') {
    title.textContent = 'How to play';
    text.textContent = '';
    btn.textContent = 'Back to battle';
    btn.onclick = () => overlay.classList.add('hidden');
  } else if (kind === 'mapclear') {
    title.textContent = '🏆 MAP CLEAR!';
    text.textContent = 'The river is yours, cleared on turn ' + game.turn + '. ' + MAPS[1].story +
      ' Your company rests and recovers fully before the assault.';
    btn.textContent = '▶ Storm the Ember Keep';
    btn.onclick = () => { overlay.classList.add('hidden'); startBattle(1, true); };
  } else if (kind === 'victory') {
    title.textContent = '🏆 VICTORY!';
    text.textContent = 'Dravok has fallen and Emberfall is free. The company finished in ' +
      (game.totalTurns + game.turn) + ' turns with ' + livingUnits(game, 'player').length +
      ' of 6 companions standing. Bards will sing of this — probably in tune.';
    btn.textContent = '↻ Play again';
    btn.onclick = () => { overlay.classList.add('hidden'); restart(); };
  } else if (kind === 'defeat') {
    title.textContent = '💀 DEFEAT';
    text.textContent = 'The company breaks and the raiders keep Emberfall… this time. ' +
      'Use forests and hills for cover, let archers and the mage strike from range, ' +
      'and keep Mira close to mend the front line.';
    btn.textContent = '↻ Try again';
    btn.onclick = () => { overlay.classList.add('hidden'); restart(); };
  }
  overlay.classList.remove('hidden');
}

function startBattle(mapIndex, keepHp) {
  const map = loadMap(game, mapIndex, keepHp);
  game.phase = 'player';
  if (mapIndex === 0) { game.totalTurns = 0; game.log = []; }
  addLog(game, map.name + ' — defeat every enemy!');
  sfx.phasePlayer();
  showBanner(game, 'PLAYER PHASE', map.name + ' · Turn 1', 1.6);
  refreshOverlays();
  updatePanel();
}

function restart() {
  game.rng = createGame(seed).rng;
  startBattle(0, false);
}

// ---------- input ----------

function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) * (canvas.width / rect.width) / TILE);
  const y = Math.floor((event.clientY - rect.top) * (canvas.height / rect.height) / TILE);
  return { x, y };
}

canvas.addEventListener('mousemove', (event) => {
  const { x, y } = tileFromEvent(event);
  game.hover = { x, y };
  view.pathPreview = null;
  if (game.selected && !game.hasMoved && view.moveTiles && view.moveTiles.has(key(x, y))) {
    view.pathPreview = pathTo(view.moveTiles.get(key(x, y)));
  }
  updatePanel();
});
canvas.addEventListener('mouseleave', () => { game.hover = { x: -1, y: -1 }; view.pathPreview = null; updatePanel(); });
canvas.addEventListener('click', (event) => {
  unlockAudio();
  const { x, y } = tileFromEvent(event);
  if (x >= 0 && y >= 0 && x < COLS && y < ROWS) clickTile(x, y);
});
document.addEventListener('pointerdown', unlockAudio, { once: true });

document.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (k === 'h') { showOverlay('help'); return; }
  if (k === 'm') { toggleSound(); return; }
  if (game.phase !== 'player' || game.busy) return;
  const moves = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (moves[k]) {
    game.cursor.x = Math.max(0, Math.min(COLS - 1, game.cursor.x + moves[k][0]));
    game.cursor.y = Math.max(0, Math.min(ROWS - 1, game.cursor.y + moves[k][1]));
    view.pathPreview = null;
    if (game.selected && !game.hasMoved && view.moveTiles && view.moveTiles.has(key(game.cursor.x, game.cursor.y))) {
      view.pathPreview = pathTo(view.moveTiles.get(key(game.cursor.x, game.cursor.y)));
    }
    updatePanel();
    event.preventDefault();
  } else if (k === 'enter' || k === ' ') {
    clickTile(game.cursor.x, game.cursor.y);
    event.preventDefault();
  } else if (k === 'escape') {
    if (game.forecastTarget) { game.forecastTarget = null; updatePanel(); }
    else if (game.selected && !game.hasMoved) deselect();
  } else if (k === 'tab') {
    const ready = livingUnits(game, 'player').filter((u) => !u.acted && u !== game.selected);
    if (ready.length && (!game.selected || !game.hasMoved)) selectUnit(ready[0]);
    event.preventDefault();
  } else if (k === 'e') {
    endPlayerTurn();
  }
});

el('confirmAttack').addEventListener('click', () => confirmAttack());
el('cancelAttack').addEventListener('click', () => { game.forecastTarget = null; sfx.cancel(); updatePanel(); });
el('waitBtn').addEventListener('click', () => { if (game.selected) { sfx.confirm(); finishUnit(game.selected); } });
el('undoBtn').addEventListener('click', async () => {
  const unit = game.selected;
  if (!unit || !game.movedFrom || game.busy) return;
  game.busy = true;
  game.forecastTarget = null;
  refreshOverlays();
  await animateMove(unit, [{ x: unit.x, y: unit.y }, game.movedFrom]);
  game.hasMoved = false;
  game.movedFrom = null;
  game.busy = false;
  sfx.cancel();
  refreshOverlays();
  updatePanel();
});
el('endTurnBtn').addEventListener('click', () => endPlayerTurn());
el('helpBtn').addEventListener('click', () => showOverlay('help'));
el('restartBtn').addEventListener('click', () => { el('overlay').classList.add('hidden'); restart(); });

function toggleSound() {
  setMuted(!isMuted());
  el('soundBtn').textContent = isMuted() ? '🔇 Muted' : '🔊 Sound';
}
el('soundBtn').addEventListener('click', toggleSound);

// ---------- render loop ----------

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  for (const unit of game.units) if (unit.flash > 0) unit.flash -= dt;
  for (const f of game.floaters) f.t += dt;
  game.floaters = game.floaters.filter((f) => f.t < 1.15);
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.dur) game.banner = null;
  }
  drawBoard(ctx, game, view, now / 1000);
  requestAnimationFrame(frame);
}

// Boot: board visible behind the title card, battle starts on the button.
loadMap(game, 0, false);
game.phase = 'title';
refreshOverlays();
updatePanel();
showOverlay('title');
requestAnimationFrame(frame);

// Scripted-playtest handle: the same entry points the mouse and keys use, so
// automated checks drive real game states instead of mocking them.
window.__game = {
  game,
  helpers: { movementRange, attackTargetsFrom, healTargetsFrom },
  clickTile,
  endPlayerTurn,
  confirmAttack,
  startBattle,
  setSpeed(v) { game.speed = v; },
  summary() {
    return {
      phase: game.phase, turn: game.turn, map: game.mapIndex, busy: game.busy,
      selected: game.selected ? game.selected.name : null,
      forecast: game.forecastTarget ? game.forecastTarget.name : null,
      players: livingUnits(game, 'player').map((u) => u.name + ' ' + u.hp + 'hp @' + u.x + ',' + u.y + (u.acted ? ' acted' : '')),
      enemies: livingUnits(game, 'enemy').map((u) => u.name + ' ' + u.hp + 'hp @' + u.x + ',' + u.y),
    };
  },
};
