// Lantern Vale — an original open-world errand game.
// Cross a whole valley on foot or by scooter: follow the route on
// your map, visit its landmarks, gather the six festival lanterns
// and bring them home to the arch before the evening bell.
// Controls: WASD / arrows move, Shift runs, E mounts the scooter,
// click sets a waypoint, M opens the big map, R restarts.
'use strict';

var WORLD = { w: 3600, h: 2600 };
var VIEW = { w: 1280, h: 720 };

var LANDMARKS = [
  { name: 'Festival Arch', x: 1800, y: 1500, kind: 'arch' },
  { name: 'Market Square', x: 1800, y: 1050, kind: 'market' },
  { name: 'Windmill Hill', x: 620, y: 560, kind: 'windmill' },
  { name: 'Observatory', x: 2980, y: 520, kind: 'observatory' },
  { name: 'Lantern Harbor', x: 900, y: 2240, kind: 'harbor' },
  { name: 'Pinewatch Tower', x: 560, y: 1500, kind: 'tower' },
  { name: 'Mirror Lake', x: 2620, y: 1560, kind: 'lake' },
  { name: 'Ember Lighthouse', x: 3260, y: 2220, kind: 'lighthouse' }
];

var LANTERNS = [
  { x: 620, y: 700, place: 'Windmill Hill', taken: false },
  { x: 2980, y: 680, place: 'Observatory', taken: false },
  { x: 900, y: 2080, place: 'Lantern Harbor', taken: false },
  { x: 560, y: 1660, place: 'Pinewatch Tower', taken: false },
  { x: 2620, y: 1400, place: 'Mirror Lake', taken: false },
  { x: 3260, y: 2060, place: 'Ember Lighthouse', taken: false }
];

var HOUSES = [];
(function buildHouses() {
  var spots = [
    [1620, 920], [1980, 920], [1620, 1220], [1980, 1220],
    [1500, 1050], [2100, 1050], [760, 2080], [1060, 2080],
    [760, 2380], [1060, 2380], [2860, 700], [3120, 700]
  ];
  var roofs = ['#b5523c', '#c97b3f', '#7a5ea8', '#3f7d8c'];
  for (var i = 0; i < spots.length; i++) {
    HOUSES.push({ x: spots[i][0], y: spots[i][1], roof: roofs[i % roofs.length] });
  }
})();

var TREES = [];
(function buildTrees() {
  var seed = 1234567;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  for (var i = 0; i < 340; i++) {
    var x = 90 + rnd() * (WORLD.w - 180);
    var y = 90 + rnd() * (WORLD.h - 180);
    if (Math.abs(x - 1800) < 150 || Math.abs(y - 1280) < 130) continue; // roads
    if (Math.hypot(x - 2620, y - 1560) < 330) continue;                  // lake
    TREES.push({ x: x, y: y, s: 0.8 + rnd() * 0.7, pine: rnd() > 0.45 });
  }
})();

var NPCS = [
  { x: 1740, y: 1120, hue: '#e2a13d', say: 'Lanterns, please!', phase: 0 },
  { x: 700, y: 640, hue: '#5e8ce2', say: 'Wind is up today', phase: 2 },
  { x: 960, y: 2160, hue: '#62b06a', say: 'Tide is turning', phase: 4 },
  { x: 2920, y: 620, hue: '#b06ab0', say: 'Stars tonight!', phase: 1 }
];

var state = null;
function newState() {
  return {
    mode: 'start',            // start | play | win
    px: 1800, py: 1660,       // player position in the world
    vx: 0, vy: 0, facing: 1, walkPhase: 0,
    scooter: { x: 1905, y: 1660, angle: 0 },
    riding: false,
    lanterns: LANTERNS.map(function (l) {
      return { x: l.x, y: l.y, place: l.place, taken: false };
    }),
    carried: 0, delivered: false,
    waypoint: null, bigMap: false,
    time: 0, message: '', messageUntil: 0,
    keys: {}
  };
}
state = newState();

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function questTarget(s) {
  for (var i = 0; i < s.lanterns.length; i++) {
    if (!s.lanterns[i].taken) return s.lanterns[i];
  }
  return LANDMARKS[0]; // bring them home to the Festival Arch
}

function say(s, text) { s.message = text; s.messageUntil = s.time + 3.2; }

function update(s, dt) {
  if (s.mode !== 'play') return;
  s.time += dt;
  var k = s.keys;
  var ax = (k.right ? 1 : 0) - (k.left ? 1 : 0);
  var ay = (k.down ? 1 : 0) - (k.up ? 1 : 0);
  var len = Math.hypot(ax, ay) || 1;
  var speed = s.riding ? 520 : (k.shift ? 300 : 205);
  s.vx = ax / len * (ax || ay ? speed : 0);
  s.vy = ay / len * (ax || ay ? speed : 0);
  if (ax) s.facing = ax > 0 ? 1 : -1;
  if (ax || ay) s.walkPhase += dt * (s.riding ? 4 : 11);
  s.px = Math.max(60, Math.min(WORLD.w - 60, s.px + s.vx * dt));
  s.py = Math.max(60, Math.min(WORLD.h - 60, s.py + s.vy * dt));
  // the lake is for looking at, unless you are on the pier path
  if (dist(s.px, s.py, 2620, 1560) < 285 && Math.abs(s.py - 1400) > 46) {
    var a = Math.atan2(s.py - 1560, s.px - 2620);
    s.px = 2620 + Math.cos(a) * 285;
    s.py = 1560 + Math.sin(a) * 285;
  }
  if (s.riding) {
    s.scooter.x = s.px; s.scooter.y = s.py;
    if (ax || ay) s.scooter.angle = Math.atan2(ay, ax);
  }
  for (var i = 0; i < s.lanterns.length; i++) {
    var l = s.lanterns[i];
    if (!l.taken && dist(s.px, s.py, l.x, l.y) < 64) {
      l.taken = true; s.carried++;
      say(s, 'Lantern gathered at ' + l.place + '  (' + s.carried + ' / 6)');
      beep(880 + s.carried * 60);
    }
  }
  if (s.carried === 6 && dist(s.px, s.py, 1800, 1500) < 110) {
    s.mode = 'win'; s.delivered = true; beep(1320);
  }
}

var audioCtx = null;
function beep(freq) {
  try {
    if (typeof window === 'undefined' || !window.AudioContext) return;
    audioCtx = audioCtx || new window.AudioContext();
    var o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = freq; o.type = 'sine';
    g.gain.setValueAtTime(0.12, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + 0.36);
  } catch (e) { /* sound is a garnish, never a gate */ }
}

// ---------- drawing ----------
function circle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
}
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
}
function poly(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function thickLine(ctx, x0, y0, x1, y1, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}
function label(ctx, text, x, y, size, color, align) {
  ctx.fillStyle = color;
  ctx.font = 'bold ' + size + 'px sans-serif';
  ctx.textAlign = align || 'center';
  ctx.fillText(text, x, y);
}

function drawWorld(ctx, s, camX, camY) {
  var ox = -camX, oy = -camY;
  rect(ctx, 0, 0, VIEW.w, VIEW.h, '#79a85b');
  // meadow patches
  var patches = [[500, 900], [2400, 700], [1200, 1800], [3000, 1200], [900, 300], [2100, 2200]];
  for (var i = 0; i < patches.length; i++) {
    ellipse(ctx, patches[i][0] + ox, patches[i][1] + oy, 420, 240, '#86b668');
  }
  // Mirror Lake and the southern sea
  ellipse(ctx, 2620 + ox, 1560 + oy, 310, 230, '#5d9ec4');
  ellipse(ctx, 2620 + ox, 1560 + oy, 262, 188, '#6fb0d4');
  rect(ctx, 0, 2380 + oy, VIEW.w, 300, '#4f8fb8');
  rect(ctx, 0, 2380 + oy, VIEW.w, 14, '#e8d9a8');
  // river running north to the lake, with a bridge on the east road
  thickLine(ctx, 2620 + ox, 0 + oy, 2620 + ox, 1340 + oy, 64, '#5d9ec4');
  // roads: the crossroads of the vale
  rect(ctx, 1726 + ox, 0, 148, WORLD.h, '#cbb27f');
  rect(ctx, 0, 1206 + oy, WORLD.w, 148, '#cbb27f');
  rect(ctx, 2520 + ox, 1218 + oy, 200, 124, '#a9805a'); // bridge deck
  for (var d = 0; d < WORLD.h; d += 90) rect(ctx, 1794 + ox, d + oy, 12, 44, '#e9dcba');
  for (var e = 0; e < WORLD.w; e += 90) rect(ctx, e + ox, 1274 + oy, 44, 12, '#e9dcba');
  // harbor piers and boats
  for (var p = 0; p < 3; p++) rect(ctx, 760 + p * 150 + ox, 2280 + oy, 26, 170, '#8a6544');
  poly(ctx, [[820 + ox, 2380 + oy], [920 + ox, 2380 + oy], [892 + ox, 2426 + oy], [848 + ox, 2426 + oy]], '#b5523c');
  poly(ctx, [[870 + ox, 2378 + oy], [870 + ox, 2290 + oy], [916 + ox, 2378 + oy]], '#f4ecd8');
  poly(ctx, [[1120 + ox, 2420 + oy], [1210 + ox, 2420 + oy], [1186 + ox, 2460 + oy], [1144 + ox, 2460 + oy]], '#3f7d8c');
  // houses
  for (var h = 0; h < HOUSES.length; h++) {
    var hs = HOUSES[h], hx = hs.x + ox, hy = hs.y + oy;
    if (hx < -160 || hy < -160 || hx > VIEW.w + 160 || hy > VIEW.h + 160) continue;
    rect(ctx, hx - 58, hy - 30, 116, 84, '#f2e4c8');
    poly(ctx, [[hx - 70, hy - 28], [hx + 70, hy - 28], [hx, hy - 88]], hs.roof);
    rect(ctx, hx - 14, hy + 6, 28, 48, '#7a5230');
    rect(ctx, hx - 46, hy - 12, 24, 24, '#bfe0ea');
    rect(ctx, hx + 24, hy - 12, 24, 24, '#bfe0ea');
  }
  drawLandmarks(ctx, s, ox, oy);
  // trees (sorted feel: plain scatter is fine at this scale)
  for (var t = 0; t < TREES.length; t++) {
    var tr = TREES[t], tx = tr.x + ox, ty = tr.y + oy;
    if (tx < -80 || ty < -120 || tx > VIEW.w + 80 || ty > VIEW.h + 80) continue;
    rect(ctx, tx - 5 * tr.s, ty, 10 * tr.s, 26 * tr.s, '#7a5230');
    if (tr.pine) {
      poly(ctx, [[tx - 30 * tr.s, ty + 6], [tx + 30 * tr.s, ty + 6], [tx, ty - 74 * tr.s]], '#2f6b46');
      poly(ctx, [[tx - 22 * tr.s, ty - 34 * tr.s], [tx + 22 * tr.s, ty - 34 * tr.s], [tx, ty - 96 * tr.s]], '#388254');
    } else {
      circle(ctx, tx, ty - 34 * tr.s, 34 * tr.s, '#3e7d3a');
      circle(ctx, tx - 20 * tr.s, ty - 16 * tr.s, 22 * tr.s, '#4c8f45');
      circle(ctx, tx + 20 * tr.s, ty - 16 * tr.s, 22 * tr.s, '#4c8f45');
    }
  }
  // lanterns waiting at their landmarks, glowing
  for (var j = 0; j < s.lanterns.length; j++) {
    var l = s.lanterns[j];
    if (l.taken) continue;
    var lx = l.x + ox, ly = l.y + oy + Math.sin(s.time * 2.4 + j) * 5;
    circle(ctx, lx, ly, 34, 'rgba(255,196,84,0.35)');
    rect(ctx, lx - 13, ly - 20, 26, 40, '#e8a33d');
    rect(ctx, lx - 16, ly - 26, 32, 8, '#8a4b2a');
    rect(ctx, lx - 16, ly + 18, 32, 8, '#8a4b2a');
    circle(ctx, lx, ly, 7, '#fff3c4');
  }
  // NPC wanderers
  for (var n = 0; n < NPCS.length; n++) {
    var npc = NPCS[n];
    var nx = npc.x + Math.sin(s.time * 0.35 + npc.phase) * 70 + ox;
    var ny = npc.y + Math.cos(s.time * 0.27 + npc.phase) * 40 + oy;
    drawPerson(ctx, nx, ny, npc.hue, 1, s.time * 6 + npc.phase);
    if (dist(s.px, s.py, npc.x, npc.y) < 260) {
      rect(ctx, nx - 74, ny - 104, 148, 30, 'rgba(255,252,240,0.95)');
      label(ctx, npc.say, nx, ny - 83, 16, '#4a3a28');
    }
  }
  // the scooter, parked or ridden
  drawScooter(ctx, s.scooter.x + ox, s.scooter.y + oy, s.scooter.angle);
  // the player, lanterns bobbing in a satchel row
  drawPerson(ctx, s.px + ox, s.py + oy, '#c94f42', s.facing, s.walkPhase);
  for (var c = 0; c < s.carried; c++) {
    circle(ctx, s.px + ox - 30 + c * 13, s.py + oy - 66 + Math.sin(s.time * 3 + c) * 3, 6, '#ffc454');
  }
  // route line to the current objective
  var target = questTarget(s);
  ctx.strokeStyle = 'rgba(255,244,200,0.85)';
  ctx.lineWidth = 4; ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.moveTo(s.px + ox, s.py + oy - 40);
  ctx.lineTo(target.x + ox, target.y + oy - 40);
  ctx.stroke(); ctx.setLineDash([]);
  circle(ctx, target.x + ox, target.y + oy - 40, 12, '#ffc454');
  label(ctx, '!', target.x + ox, target.y + oy - 33, 18, '#7a4a12');
  if (s.waypoint) {
    circle(ctx, s.waypoint.x + ox, s.waypoint.y + oy, 10, '#7fd4ff');
    label(ctx, 'x', s.waypoint.x + ox, s.waypoint.y + oy + 6, 16, '#14506e');
  }
}

function drawLandmarks(ctx, s, ox, oy) {
  // Festival Arch with bunting
  var ax = 1800 + ox, ay = 1500 + oy;
  rect(ctx, ax - 120, ay - 130, 26, 150, '#8a6544');
  rect(ctx, ax + 94, ay - 130, 26, 150, '#8a6544');
  rect(ctx, ax - 132, ay - 158, 264, 30, '#a9805a');
  var flags = ['#e2a13d', '#c94f42', '#5e8ce2', '#62b06a', '#b06ab0'];
  for (var i = 0; i < 9; i++) {
    var fx = ax - 116 + i * 29;
    poly(ctx, [[fx, ay - 128], [fx + 24, ay - 128], [fx + 12, ay - 96]], flags[i % flags.length]);
  }
  label(ctx, 'Festival Arch', ax, ay - 176, 22, '#fff6da');
  // Market stalls
  var mx = 1800 + ox, my = 1050 + oy;
  for (var m = -1; m <= 1; m++) {
    var sx = mx + m * 170;
    rect(ctx, sx - 62, my - 16, 124, 52, '#a9805a');
    poly(ctx, [[sx - 74, my - 16], [sx + 74, my - 16], [sx + 46, my - 66], [sx - 46, my - 66]],
      m === 0 ? '#c94f42' : '#3f7d8c');
    circle(ctx, sx - 30, my + 8, 13, '#e8a33d');
    circle(ctx, sx, my + 8, 13, '#c94f42');
    circle(ctx, sx + 30, my + 8, 13, '#62b06a');
  }
  label(ctx, 'Market Square', mx, my - 88, 22, '#fff6da');
  // Windmill, sails turning
  var wx = 620 + ox, wy = 560 + oy;
  poly(ctx, [[wx - 52, wy + 90], [wx + 52, wy + 90], [wx + 30, wy - 110], [wx - 30, wy - 110]], '#efe3cc');
  poly(ctx, [[wx - 40, wy - 108], [wx + 40, wy - 108], [wx, wy - 158]], '#b5523c');
  for (var b = 0; b < 4; b++) {
    var ang = s.time * 0.7 + b * Math.PI / 2;
    thickLine(ctx, wx, wy - 96, wx + Math.cos(ang) * 118, wy - 96 + Math.sin(ang) * 118, 13, '#f4ecd8');
  }
  circle(ctx, wx, wy - 96, 14, '#8a6544');
  label(ctx, 'Windmill Hill', wx, wy + 128, 22, '#fff6da');
  // Observatory dome and telescope
  var obx = 2980 + ox, oby = 520 + oy;
  rect(ctx, obx - 80, oby - 10, 160, 100, '#d8d2c4');
  ctx.fillStyle = '#5e7a9e';
  ctx.beginPath(); ctx.arc(obx, oby - 10, 82, Math.PI, 0); ctx.fill();
  thickLine(ctx, obx + 10, oby - 70, obx + 118, oby - 140, 20, '#33475e');
  label(ctx, 'Observatory', obx, oby + 128, 22, '#fff6da');
  // Pinewatch tower
  var tx2 = 560 + ox, ty2 = 1500 + oy;
  rect(ctx, tx2 - 14, ty2 - 120, 28, 150, '#8a6544');
  rect(ctx, tx2 - 58, ty2 - 196, 116, 82, '#a9805a');
  poly(ctx, [[tx2 - 70, ty2 - 194], [tx2 + 70, ty2 - 194], [tx2, ty2 - 256]], '#2f6b46');
  label(ctx, 'Pinewatch Tower', tx2, ty2 + 66, 22, '#fff6da');
  // Ember Lighthouse on the point
  var lx2 = 3260 + ox, ly2 = 2220 + oy;
  poly(ctx, [[lx2 - 44, ly2 + 110], [lx2 + 44, ly2 + 110], [lx2 + 26, ly2 - 130], [lx2 - 26, ly2 - 130]], '#f4ecd8');
  poly(ctx, [[lx2 - 38, ly2 + 30], [lx2 + 38, ly2 + 30], [lx2 + 33, ly2 - 30], [lx2 - 33, ly2 - 30]], '#c94f42');
  rect(ctx, lx2 - 30, ly2 - 168, 60, 40, '#33475e');
  circle(ctx, lx2, ly2 - 148, 15, '#ffe9a3');
  var beam = 0.5 + 0.5 * Math.sin(s.time * 0.9);
  ctx.globalAlpha = 0.16 + beam * 0.14;
  poly(ctx, [[lx2, ly2 - 148], [lx2 - 460, ly2 - 260], [lx2 - 460, ly2 - 40]], '#ffe9a3');
  ctx.globalAlpha = 1;
  label(ctx, 'Ember Lighthouse', lx2, ly2 + 148, 22, '#fff6da');
  label(ctx, 'Lantern Harbor', 900 + ox, 2220 + oy, 22, '#fff6da');
  label(ctx, 'Mirror Lake', 2620 + ox, 1520 + oy, 22, '#eaf6ff');
}

function drawPerson(ctx, x, y, coat, facing, phase) {
  var bob = Math.abs(Math.sin(phase)) * 4;
  ellipse(ctx, x, y + 34, 24, 8, 'rgba(0,0,0,0.22)');
  var step = Math.sin(phase) * 13;
  thickLine(ctx, x, y + 8, x + step, y + 34, 11, '#4a4038');
  thickLine(ctx, x, y + 8, x - step, y + 34, 11, '#4a4038');
  poly(ctx, [[x - 20, y + 14], [x + 20, y + 14], [x + 14, y - 34 - bob], [x - 14, y - 34 - bob]], coat);
  thickLine(ctx, x - 14, y - 24 - bob, x - 26, y + 6 + step * 0.5, 9, coat);
  thickLine(ctx, x + 14, y - 24 - bob, x + 26, y + 6 - step * 0.5, 9, coat);
  circle(ctx, x, y - 52 - bob, 19, '#f0c49c');
  ctx.fillStyle = '#5a4030';
  ctx.beginPath(); ctx.arc(x, y - 56 - bob, 19, Math.PI, 0); ctx.fill();
  circle(ctx, x + facing * 7, y - 50 - bob, 3, '#33261c');
  // a little festival scarf
  rect(ctx, x - 15, y - 38 - bob, 30, 9, '#ffc454');
}

function drawScooter(ctx, x, y, angle) {
  ellipse(ctx, x, y + 26, 46, 10, 'rgba(0,0,0,0.22)');
  var c = Math.cos(angle), sn = Math.sin(angle);
  function pt(dx, dy) { return [x + dx * c - dy * sn, y + dx * sn + dy * c]; }
  var nose = pt(44, 0), tail = pt(-40, 0), seat = pt(-12, -14), bar = pt(34, -30);
  thickLine(ctx, tail[0], tail[1], nose[0], nose[1], 17, '#3f7d8c');
  thickLine(ctx, seat[0], seat[1], bar[0], bar[1], 9, '#33475e');
  circle(ctx, nose[0], nose[1] + 8, 14, '#2c2c30');
  circle(ctx, tail[0], tail[1] + 8, 14, '#2c2c30');
  circle(ctx, nose[0], nose[1] + 8, 6, '#cfd6da');
  circle(ctx, tail[0], tail[1] + 8, 6, '#cfd6da');
  var lamp = pt(52, -8);
  circle(ctx, lamp[0], lamp[1], 8, '#ffe9a3');
}

function drawMinimap(ctx, s, big) {
  var mw = big ? 880 : 252, mh = big ? 636 : 182;
  var mx = big ? (VIEW.w - mw) / 2 : VIEW.w - mw - 18;
  var my = big ? (VIEW.h - mh) / 2 : 18;
  rect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 'rgba(24,36,44,0.88)');
  rect(ctx, mx, my, mw, mh, '#6f9c54');
  var kx = mw / WORLD.w, ky = mh / WORLD.h;
  rect(ctx, mx, my + 2380 * ky, mw, mh - 2380 * ky, '#4f8fb8');
  ellipse(ctx, mx + 2620 * kx, my + 1560 * ky, 310 * kx, 230 * ky, '#5d9ec4');
  rect(ctx, mx + 1726 * kx, my, 148 * kx, mh, '#cbb27f');
  rect(ctx, mx, my + 1206 * ky, mw, 148 * ky, '#cbb27f');
  for (var i = 0; i < LANDMARKS.length; i++) {
    var lm = LANDMARKS[i];
    circle(ctx, mx + lm.x * kx, my + lm.y * ky, big ? 8 : 5, '#fff6da');
    if (big) label(ctx, lm.name, mx + lm.x * kx, my + lm.y * ky - 14, 19, '#fff6da');
  }
  var target = questTarget(s);
  ctx.strokeStyle = '#ffc454'; ctx.lineWidth = big ? 4 : 2;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(mx + s.px * kx, my + s.py * ky);
  ctx.lineTo(mx + target.x * kx, my + target.y * ky);
  ctx.stroke(); ctx.setLineDash([]);
  for (var j = 0; j < s.lanterns.length; j++) {
    if (!s.lanterns[j].taken) {
      circle(ctx, mx + s.lanterns[j].x * kx, my + s.lanterns[j].y * ky, big ? 9 : 6, '#ffc454');
    }
  }
  circle(ctx, mx + s.px * kx, my + s.py * ky, big ? 11 : 7, '#c94f42');
  circle(ctx, mx + s.px * kx, my + s.py * ky, big ? 5 : 3, '#ffffff');
  if (big) label(ctx, 'Lantern Vale — the whole valley (M to close)', VIEW.w / 2, my - 22, 24, '#fff6da');
}

function drawHud(ctx, s) {
  rect(ctx, 18, 18, 470, 104, 'rgba(24,36,44,0.82)');
  label(ctx, 'LANTERN VALE', 38, 54, 28, '#ffc454', 'left');
  var target = questTarget(s);
  var goal = s.carried < 6
    ? 'Gather lanterns: ' + s.carried + ' / 6 — next at ' + target.place
    : 'All six gathered — bring them to the Festival Arch!';
  label(ctx, goal, 38, 88, 19, '#fff6da', 'left');
  var mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  label(ctx, (s.riding ? 'Riding the scooter' : 'On foot') + '   ' +
    mins + ':' + (secs < 10 ? '0' : '') + secs, 38, 114, 17, '#bcd6c4', 'left');
  rect(ctx, 18, VIEW.h - 46, 760, 32, 'rgba(24,36,44,0.72)');
  label(ctx, 'WASD move · Shift run · E scooter · click waypoint · M map · R restart',
    32, VIEW.h - 24, 17, '#e8f0e4', 'left');
  if (s.message && s.time < s.messageUntil) {
    rect(ctx, VIEW.w / 2 - 330, 140, 660, 44, 'rgba(255,246,218,0.95)');
    label(ctx, s.message, VIEW.w / 2, 169, 21, '#6a4410');
  }
  if (!s.riding && dist(s.px, s.py, s.scooter.x, s.scooter.y) < 110 && s.mode === 'play') {
    rect(ctx, VIEW.w / 2 - 130, VIEW.h - 104, 260, 38, 'rgba(255,246,218,0.95)');
    label(ctx, 'Press E to ride the scooter', VIEW.w / 2, VIEW.h - 79, 19, '#6a4410');
  }
}

function draw(ctx, s) {
  var camX = Math.max(0, Math.min(WORLD.w - VIEW.w, s.px - VIEW.w / 2));
  var camY = Math.max(0, Math.min(WORLD.h - VIEW.h, s.py - VIEW.h / 2));
  drawWorld(ctx, s, camX, camY);
  if (s.mode === 'start') {
    rect(ctx, 0, 0, VIEW.w, VIEW.h, 'rgba(18,28,40,0.55)');
    rect(ctx, 290, 120, 700, 470, 'rgba(255,248,228,0.97)');
    label(ctx, 'LANTERN VALE', VIEW.w / 2, 210, 58, '#8a4b12');
    label(ctx, 'An open-world errand across one small valley', VIEW.w / 2, 252, 23, '#5a4632');
    label(ctx, 'The festival needs its six lanterns, scattered at the', VIEW.w / 2, 316, 22, '#4a3a28');
    label(ctx, 'windmill, observatory, harbor, tower, lake and lighthouse.', VIEW.w / 2, 348, 22, '#4a3a28');
    label(ctx, 'Cross the vale on foot or by scooter, follow the dotted', VIEW.w / 2, 392, 22, '#4a3a28');
    label(ctx, 'route, and bring every lantern home to the arch.', VIEW.w / 2, 424, 22, '#4a3a28');
    label(ctx, 'WASD / arrows move · Shift runs · E mounts the scooter', VIEW.w / 2, 478, 20, '#6a563e');
    label(ctx, 'Click sets a waypoint · M opens the map', VIEW.w / 2, 508, 20, '#6a563e');
    rect(ctx, VIEW.w / 2 - 150, 526, 300, 46, '#c94f42');
    label(ctx, 'Press Enter to set out', VIEW.w / 2, 556, 23, '#ffffff');
    return;
  }
  drawMinimap(ctx, s, s.bigMap);
  drawHud(ctx, s);
  if (s.mode === 'win') {
    rect(ctx, 0, 0, VIEW.w, VIEW.h, 'rgba(30,24,52,0.62)');
    for (var i = 0; i < 6; i++) {
      var lx = 390 + i * 100, ly = 250 + Math.sin(i * 1.7) * 22;
      circle(ctx, lx, ly, 44, 'rgba(255,196,84,0.4)');
      rect(ctx, lx - 17, ly - 27, 34, 54, '#e8a33d');
      circle(ctx, lx, ly, 10, '#fff3c4');
    }
    label(ctx, 'The vale is lit!', VIEW.w / 2, 420, 56, '#ffc454');
    var mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
    label(ctx, 'All six lanterns home in ' + mins + ':' + (secs < 10 ? '0' : '') + secs,
      VIEW.w / 2, 472, 26, '#fff6da');
    label(ctx, 'Press R to walk the valley again', VIEW.w / 2, 526, 21, '#d8e4d2');
  }
}

// ---------- browser boot ----------
function shotState(kind) {
  var s = newState();
  if (kind === 'start') { s.mode = 'start'; s.px = 1800; s.py = 1500; }
  if (kind === 'play') {
    s.mode = 'play'; s.px = 1980; s.py = 1330; s.riding = true;
    s.scooter.x = 1980; s.scooter.y = 1330; s.scooter.angle = -0.4;
    s.lanterns[0].taken = true; s.lanterns[3].taken = true; s.carried = 2;
    s.time = 96; s.message = 'Lantern gathered at Pinewatch Tower  (2 / 6)';
    s.messageUntil = 999;
  }
  if (kind === 'map') {
    s.mode = 'play'; s.px = 2400; s.py = 1280; s.bigMap = true;
    s.lanterns[0].taken = true; s.carried = 1; s.time = 150;
  }
  if (kind === 'end') {
    s.mode = 'win'; s.px = 1800; s.py = 1560; s.carried = 6;
    s.lanterns.forEach(function (l) { l.taken = true; });
    s.time = 754;
  }
  return s;
}

if (typeof document !== 'undefined') {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  if (params.get('shot')) {
    state = shotState(params.get('shot'));
    draw(ctx, state);
  } else {
    var keyMap = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
      ShiftLeft: 'shift', ShiftRight: 'shift'
    };
    window.addEventListener('keydown', function (ev) {
      if (keyMap[ev.code]) { state.keys[keyMap[ev.code]] = true; ev.preventDefault(); }
      if (ev.code === 'Enter' && state.mode === 'start') state.mode = 'play';
      if (ev.code === 'KeyM') state.bigMap = !state.bigMap;
      if (ev.code === 'KeyR') { var keep = state.mode; state = newState(); state.mode = 'play'; }
      if (ev.code === 'KeyE' && state.mode === 'play') {
        if (state.riding) { state.riding = false; say(state, 'Parked the scooter'); }
        else if (dist(state.px, state.py, state.scooter.x, state.scooter.y) < 110) {
          state.riding = true; say(state, 'Riding! The valley is yours');
        }
      }
    });
    window.addEventListener('keyup', function (ev) {
      if (keyMap[ev.code]) state.keys[keyMap[ev.code]] = false;
    });
    canvas.addEventListener('click', function (ev) {
      var r = canvas.getBoundingClientRect();
      var camX = Math.max(0, Math.min(WORLD.w - VIEW.w, state.px - VIEW.w / 2));
      var camY = Math.max(0, Math.min(WORLD.h - VIEW.h, state.py - VIEW.h / 2));
      state.waypoint = {
        x: camX + (ev.clientX - r.left) * VIEW.w / r.width,
        y: camY + (ev.clientY - r.top) * VIEW.h / r.height
      };
      if (state.mode === 'start') state.mode = 'play';
    });
    var last = performance.now();
    function frame(now) {
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(state, dt);
      draw(ctx, state);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    newState: newState, update: update, draw: draw,
    shotState: shotState, questTarget: questTarget,
    WORLD: WORLD, VIEW: VIEW, LANDMARKS: LANDMARKS
  };
}
