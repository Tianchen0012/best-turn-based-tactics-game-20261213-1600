// Emberfall Tactics — canvas rendering: terrain, overlays, unit sprites, effects.

import { CLASSES, COLS, ROWS, TILE } from './config.js';

// Deterministic per-tile hash so grass tufts and trees never swim between frames.
function hash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function tileRect(ctx, x, y, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
}

function drawPlains(ctx, x, y) {
  const base = (x + y) % 2 === 0 ? '#7fb35e' : '#76a857';
  tileRect(ctx, x, y, base);
  ctx.strokeStyle = 'rgba(46,94,38,.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const gx = x * TILE + 8 + hash(x, y, i) * (TILE - 16);
    const gy = y * TILE + 14 + hash(y, x, i + 9) * (TILE - 20);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 3, gy - 8);
    ctx.moveTo(gx + 4, gy);
    ctx.lineTo(gx + 6, gy - 9);
    ctx.stroke();
  }
}

function drawForest(ctx, x, y) {
  drawPlains(ctx, x, y);
  const trees = [[20, 26, 15], [44, 20, 12], [32, 44, 14]];
  for (const [ox, oy, r] of trees) {
    const cx = x * TILE + ox, cy = y * TILE + oy;
    ctx.fillStyle = '#5d4028';
    ctx.fillRect(cx - 3, cy + r - 4, 6, 10);
    ctx.fillStyle = '#2e6b34';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3c8a44';
    ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.35, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,220,.35)';
    ctx.beginPath(); ctx.arc(cx - r * 0.42, cy - r * 0.5, r * 0.22, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHill(ctx, x, y) {
  tileRect(ctx, x, y, (x + y) % 2 === 0 ? '#a8a06a' : '#9d955f');
  const cx = x * TILE + TILE / 2, cy = y * TILE + TILE - 12;
  ctx.fillStyle = '#8a7f4e';
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy); ctx.lineTo(cx, cy - 34); ctx.lineTo(cx + 26, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b5a96f';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 34); ctx.lineTo(cx + 26, cy); ctx.lineTo(cx + 4, cy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e2c8';
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 24); ctx.lineTo(cx, cy - 34); ctx.lineTo(cx + 7, cy - 24);
  ctx.lineTo(cx + 2, cy - 20); ctx.lineTo(cx - 3, cy - 22);
  ctx.closePath(); ctx.fill();
}

function drawRiver(ctx, x, y, time) {
  const grad = ctx.createLinearGradient(x * TILE, y * TILE, x * TILE, (y + 1) * TILE);
  grad.addColorStop(0, '#3a7bd5');
  grad.addColorStop(1, '#2b5ea8');
  tileRect(ctx, x, y, grad);
  ctx.strokeStyle = 'rgba(210,235,255,.75)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    const wy = y * TILE + 14 + i * 18 + Math.sin(time * 2 + x * 1.7 + i * 2.1) * 3;
    const wx = x * TILE + 8 + hash(x, y, i + 30) * 18;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 10, wy - 5, wx + 20, wy);
    ctx.quadraticCurveTo(wx + 30, wy + 5, wx + 40, wy);
    ctx.stroke();
  }
}

function drawBridge(ctx, x, y, time) {
  drawRiver(ctx, x, y, time);
  ctx.fillStyle = '#9a6b40';
  ctx.fillRect(x * TILE, y * TILE + 12, TILE, TILE - 24);
  ctx.fillStyle = '#b07f4e';
  for (let i = 0; i < 4; i++) ctx.fillRect(x * TILE + 3 + i * 16, y * TILE + 14, 12, TILE - 28);
  ctx.fillStyle = '#6e4a28';
  ctx.fillRect(x * TILE, y * TILE + 8, TILE, 6);
  ctx.fillRect(x * TILE, y * TILE + TILE - 14, TILE, 6);
}

function drawFort(ctx, x, y) {
  tileRect(ctx, x, y, '#b9b3a4');
  ctx.strokeStyle = 'rgba(90,84,70,.5)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(x * TILE, y * TILE + i * 16); ctx.lineTo((x + 1) * TILE, y * TILE + i * 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x * TILE + i * 16, y * TILE); ctx.lineTo(x * TILE + i * 16, (y + 1) * TILE); ctx.stroke();
  }
  const cx = x * TILE + TILE / 2, top = y * TILE + 8;
  ctx.fillStyle = '#8d8672';
  ctx.fillRect(cx - 18, top + 14, 36, 34);
  ctx.fillStyle = '#7a7360';
  for (let i = 0; i < 4; i++) ctx.fillRect(cx - 18 + i * 10, top + 6, 7, 10);
  ctx.fillStyle = '#4c4638';
  ctx.beginPath();
  ctx.moveTo(cx - 7, top + 48); ctx.lineTo(cx - 7, top + 34);
  ctx.arc(cx, top + 34, 7, Math.PI, 0); ctx.lineTo(cx + 7, top + 48);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d4028'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, top + 6); ctx.lineTo(cx, top - 4); ctx.stroke();
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.moveTo(cx, top - 4); ctx.lineTo(cx + 13, top); ctx.lineTo(cx, top + 4);
  ctx.closePath(); ctx.fill();
}

function drawCliff(ctx, x, y) {
  tileRect(ctx, x, y, '#6f6a63');
  ctx.fillStyle = '#5b564f';
  ctx.beginPath();
  ctx.moveTo(x * TILE + 4, (y + 1) * TILE - 4);
  ctx.lineTo(x * TILE + 20, y * TILE + 10);
  ctx.lineTo(x * TILE + 38, y * TILE + 26);
  ctx.lineTo(x * TILE + 48, y * TILE + 8);
  ctx.lineTo((x + 1) * TILE - 4, (y + 1) * TILE - 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a8478';
  ctx.beginPath();
  ctx.moveTo(x * TILE + 20, y * TILE + 10);
  ctx.lineTo(x * TILE + 38, y * TILE + 26);
  ctx.lineTo(x * TILE + 30, (y + 1) * TILE - 4);
  ctx.lineTo(x * TILE + 14, (y + 1) * TILE - 4);
  ctx.closePath(); ctx.fill();
}

const TERRAIN_DRAW = { '.': drawPlains, 'F': drawForest, 'H': drawHill, '~': drawRiver, '=': drawBridge, '+': drawFort, '#': drawCliff };

// Weapon glyphs drawn in the unit's hand, one silhouette per weapon type.
function drawWeapon(ctx, weapon, cx, cy, flip) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flip, 1);
  ctx.lineCap = 'round';
  if (weapon === 'sword') {
    ctx.strokeStyle = '#e9f2ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, 6); ctx.lineTo(24, -14); ctx.stroke();
    ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(6, 2); ctx.lineTo(14, 10); ctx.stroke();
  } else if (weapon === 'lance') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(4, 14); ctx.lineTo(22, -18); ctx.stroke();
    ctx.fillStyle = '#e9f2ff';
    ctx.beginPath(); ctx.moveTo(22, -24); ctx.lineTo(27, -14); ctx.lineTo(18, -15); ctx.closePath(); ctx.fill();
  } else if (weapon === 'axe') {
    ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(8, 12); ctx.lineTo(20, -12); ctx.stroke();
    ctx.fillStyle = '#cfd8e6';
    ctx.beginPath();
    ctx.moveTo(20, -18); ctx.quadraticCurveTo(34, -12, 30, 2);
    ctx.quadraticCurveTo(24, -4, 18, -4); ctx.closePath(); ctx.fill();
  } else if (weapon === 'bow') {
    ctx.strokeStyle = '#7a4d21'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(14, -2, 17, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5;
    const a = Math.PI * 0.42;
    ctx.beginPath();
    ctx.moveTo(14 + 17 * Math.cos(a), -2 - 17 * Math.sin(a));
    ctx.lineTo(14 + 17 * Math.cos(a), -2 + 17 * Math.sin(a));
    ctx.stroke();
    ctx.strokeStyle = '#e9f2ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(2, -2); ctx.lineTo(28, -2); ctx.stroke();
  } else if (weapon === 'fire') {
    ctx.fillStyle = '#ff8a3c';
    ctx.beginPath(); ctx.arc(18, -8, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd23c';
    ctx.beginPath(); ctx.arc(18, -10, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4028'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(10, 12); ctx.lineTo(17, -2); ctx.stroke();
  } else if (weapon === 'staff') {
    ctx.strokeStyle = '#a87c3f'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(16, -16); ctx.stroke();
    ctx.strokeStyle = '#37d67a'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, -24); ctx.lineTo(16, -10);
    ctx.moveTo(9, -17); ctx.lineTo(23, -17);
    ctx.stroke();
  }
  ctx.restore();
}

// One unit sprite: side ring, cloak body in class colour, head, class extras
// (horse, wings, hood, shield, horns), weapon, HP bar with number.
function drawUnit(ctx, unit, time) {
  const cls = CLASSES[unit.classKey];
  const cx = (unit.px + unit.lungeX + 0.5) * TILE;
  const bob = unit.alive && !unit.acted ? Math.sin(time * 3 + unit.id * 1.7) * 1.6 : 0;
  const cy = (unit.py + unit.lungeY + 0.5) * TILE + bob;
  const flip = unit.side === 'player' ? 1 : -1;
  ctx.save();
  ctx.globalAlpha = unit.fade;
  // ground shadow + side ring
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = unit.side === 'player' ? '#57b6ff' : '#ff6b5e';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 21, 8, 0, 0, Math.PI * 2); ctx.stroke();

  if (unit.classKey === 'cavalier') {
    // horse body, neck and head behind the rider
    ctx.fillStyle = '#7a5230';
    ctx.beginPath(); ctx.ellipse(cx - 2 * flip, cy + 12, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 12 * flip, cy + 8); ctx.lineTo(cx + 24 * flip, cy - 8);
    ctx.lineTo(cx + 30 * flip, cy - 4); ctx.lineTo(cx + 20 * flip, cy + 12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d3d22'; ctx.lineWidth = 4;
    for (const lx of [-16, -6, 8, 16]) {
      ctx.beginPath(); ctx.moveTo(cx + lx * flip, cy + 18); ctx.lineTo(cx + lx * flip, cy + 27); ctx.stroke();
    }
    ctx.strokeStyle = '#3c2a18'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx - 22 * flip, cy + 6); ctx.quadraticCurveTo(cx - 30 * flip, cy + 16, cx - 26 * flip, cy + 26); ctx.stroke();
  }
  if (unit.classKey === 'pegasus') {
    // white wings, flapping gently
    const flap = Math.sin(time * 6 + unit.id) * 5;
    ctx.fillStyle = '#f4f9ff';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + 4 * s, cy - 2);
      ctx.quadraticCurveTo(cx + 30 * s, cy - 26 - flap, cx + 34 * s, cy - 6 - flap);
      ctx.quadraticCurveTo(cx + 20 * s, cy - 2, cx + 6 * s, cy + 8);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#b9d4f2'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(cx, cy + 14, 18, 9, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // cloak body
  const bodyTop = unit.classKey === 'cavalier' || unit.classKey === 'pegasus' ? cy - 16 : cy - 6;
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : cls.color;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + 22);
  ctx.quadraticCurveTo(cx - 14, bodyTop + 6, cx - 7, bodyTop);
  ctx.lineTo(cx + 7, bodyTop);
  ctx.quadraticCurveTo(cx + 14, bodyTop + 6, cx + 13, cy + 22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  // trim sash
  ctx.strokeStyle = cls.trim; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(cx - 9, bodyTop + 12); ctx.lineTo(cx + 9, bodyTop + 20); ctx.stroke();

  // head
  const headY = bodyTop - 8;
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, headY, 8.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.stroke();
  if (unit.classKey === 'mage' || unit.classKey === 'hexer' || unit.classKey === 'cleric') {
    // pointed hood
    ctx.fillStyle = unit.flash > 0 ? '#fff' : cls.color;
    ctx.beginPath();
    ctx.moveTo(cx - 10, headY + 4);
    ctx.quadraticCurveTo(cx - 6, headY - 16, cx + 4 * flip, headY - 20);
    ctx.quadraticCurveTo(cx + 8, headY - 10, cx + 10, headY + 4);
    ctx.quadraticCurveTo(cx, headY - 4, cx - 10, headY + 4);
    ctx.closePath(); ctx.fill();
  } else if (unit.classKey === 'warlord') {
    // horned helm
    ctx.fillStyle = '#3a3f4a';
    ctx.beginPath(); ctx.arc(cx, headY - 2, 9.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8e2c8'; ctx.lineWidth = 4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + 8 * s, headY - 6);
      ctx.quadraticCurveTo(cx + 18 * s, headY - 12, cx + 16 * s, headY - 22);
      ctx.stroke();
    }
  } else {
    // hair / helm cap in trim colour
    ctx.fillStyle = unit.flash > 0 ? '#fff' : cls.trim;
    ctx.beginPath(); ctx.arc(cx, headY - 2.5, 8.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  }
  // eyes
  ctx.fillStyle = '#22242c';
  ctx.fillRect(cx + 2 * flip - 1.2, headY - 1, 2.4, 3);
  ctx.fillRect(cx + 6.5 * flip - 1.2, headY - 1, 2.4, 3);

  if (unit.classKey === 'captain') {
    // kite shield on the off arm
    ctx.fillStyle = '#2f6fe4';
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 20 * flip, cy - 4);
    ctx.lineTo(cx - 8 * flip, cy - 4);
    ctx.lineTo(cx - 8 * flip, cy + 10);
    ctx.quadraticCurveTo(cx - 14 * flip, cy + 20, cx - 20 * flip, cy + 10);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(cx - 14 * flip, cy + 3, 3.4, 0, Math.PI * 2); ctx.fill();
  }

  drawWeapon(ctx, cls.weapon, cx, cy + 2, flip);

  if (unit.acted && unit.alive) {
    ctx.fillStyle = 'rgba(20,26,40,.45)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 24, 30, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfe3ff';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✓', cx + 16, cy - 14);
  }
  ctx.restore();

  // HP bar + number (never faded by the acted overlay)
  if (unit.alive) {
    const w = 46, bx = cx - w / 2, by = cy - 40;
    ctx.fillStyle = 'rgba(8,12,22,.78)';
    ctx.fillRect(bx - 2, by - 2, w + 4, 13);
    ctx.fillStyle = '#3a4356';
    ctx.fillRect(bx, by, w, 9);
    const frac = unit.hp / unit.maxHp;
    ctx.fillStyle = frac > 0.5 ? '#37d67a' : frac > 0.25 ? '#ffb13c' : '#ff5040';
    ctx.fillRect(bx, by, w * frac, 9);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10.5px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.hp + '/' + unit.maxHp, cx, by + 8.5);
  }
}

// view: {moveTiles: Map|null, threatTiles: Set|null, attackTiles: Set|null,
//        pathPreview: [{x,y}]|null, targetMarks: [unit]}
export function drawBoard(ctx, game, view, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) TERRAIN_DRAW[game.grid[y][x]](ctx, x, y, time);
  }
  // range overlays: red threat under blue movement so the board stays readable
  if (view.threatTiles) {
    ctx.fillStyle = 'rgba(232,64,52,.34)';
    for (const k of view.threatTiles) {
      const [x, y] = k.split(',').map(Number);
      if (view.moveTiles && view.moveTiles.has(k)) continue;
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.moveTiles) {
    ctx.fillStyle = 'rgba(64,140,255,.45)';
    for (const node of view.moveTiles.values()) {
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (view.attackTiles) {
    ctx.fillStyle = 'rgba(232,64,52,.42)';
    for (const k of view.attackTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  // grid lines
  ctx.strokeStyle = 'rgba(20,40,24,.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) { ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, ROWS * TILE); }
  for (let y = 0; y <= ROWS; y++) { ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(COLS * TILE, y * TILE + 0.5); }
  ctx.stroke();

  // path preview dots toward the hovered destination
  if (view.pathPreview && view.pathPreview.length > 1) {
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    for (const p of view.pathPreview.slice(1)) {
      ctx.beginPath();
      ctx.arc((p.x + 0.5) * TILE, (p.y + 0.5) * TILE, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    const end = view.pathPreview[view.pathPreview.length - 1];
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.strokeRect(end.x * TILE + 3, end.y * TILE + 3, TILE - 6, TILE - 6);
  }

  // hover + keyboard cursor
  if (game.hover.x >= 0) {
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(game.hover.x * TILE + 2, game.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 3;
  const cxp = game.cursor.x * TILE, cyp = game.cursor.y * TILE, arm = 14;
  ctx.beginPath();
  for (const [ox, oy, dx, dy] of [[3, 3, 1, 1], [TILE - 3, 3, -1, 1], [3, TILE - 3, 1, -1], [TILE - 3, TILE - 3, -1, -1]]) {
    ctx.moveTo(cxp + ox + arm * dx, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy);
    ctx.lineTo(cxp + ox, cyp + oy + arm * dy);
  }
  ctx.stroke();

  // units, back row first so lower units overlap naturally
  const sorted = [...game.units].sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    if (!unit.alive && unit.fade <= 0) continue;
    drawUnit(ctx, unit, time);
  }

  // selected ring + attackable-target markers
  if (game.selected && game.selected.alive) {
    const u = game.selected;
    const pulse = 3 + Math.sin(time * 6) * 1.2;
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = pulse;
    ctx.beginPath();
    ctx.ellipse((u.px + 0.5) * TILE, (u.py + 0.5) * TILE + 24, 26, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const target of view.targetMarks || []) {
    const tx = (target.px + 0.5) * TILE, ty = (target.py + 0.5) * TILE - 6;
    const bounce = Math.sin(time * 7) * 3;
    ctx.fillStyle = '#ff5040';
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(tx - 9, ty - 34 + bounce);
    ctx.lineTo(tx + 9, ty - 34 + bounce);
    ctx.lineTo(tx, ty - 20 + bounce);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // floating combat numbers
  ctx.textAlign = 'center';
  for (const f of game.floaters) {
    const alpha = Math.max(0, 1 - f.t / 1.15);
    ctx.globalAlpha = alpha;
    ctx.font = 'bold ' + (f.big ? 30 : 23) + 'px Verdana, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(10,14,24,.9)';
    const fx = (f.x + 0.5) * TILE, fy = f.y * TILE + 6 - f.t * 42;
    ctx.strokeText(f.text, fx, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, fx, fy);
  }
  ctx.globalAlpha = 1;

  // phase banner sweeping across the middle
  if (game.banner) {
    const b = game.banner;
    const inT = Math.min(1, b.t / 0.25);
    const outT = Math.min(1, Math.max(0, (b.dur - b.t) / 0.3));
    const alpha = Math.min(inT, outT);
    const w = COLS * TILE, midY = (ROWS * TILE) / 2;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(10,16,30,.78)';
    ctx.fillRect(0, midY - 52, w, 104);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(0, midY - 52, w, 3);
    ctx.fillRect(0, midY + 49, w, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd97a';
    ctx.font = '800 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(b.text, w / 2, midY + 6);
    if (b.sub) {
      ctx.fillStyle = '#d7e3fb';
      ctx.font = '600 19px Verdana, sans-serif';
      ctx.fillText(b.sub, w / 2, midY + 36);
    }
    ctx.globalAlpha = 1;
  }
}
