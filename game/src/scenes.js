// Karang Biru — procedural reef scenes.
// Every level is a list of painted elements. A "difference" is one element whose
// options change between panel A and panel B (colour, count, size, flip, missing…),
// so both panels are drawn by the exact same code path with different options.

export const W = 560, H = 420;

// Deterministic pseudo-random from a seed, so decorative scatter is identical
// on both panels and in every screenshot.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function circle(c, x, y, r, fill) {
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = fill; c.fill();
}
function ellipse(c, x, y, rx, ry, rot, fill) {
  c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = fill; c.fill();
}
function poly(c, pts, fill) {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath(); c.fillStyle = fill; c.fill();
}
function strokePath(c, pts, width, color, cap = 'round') {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = width; c.strokeStyle = color; c.lineCap = cap; c.lineJoin = 'round';
  c.stroke();
}

// ---------- backdrop ----------
function backdrop(c, o) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, o.top); g.addColorStop(0.55, o.mid); g.addColorStop(1, o.deep);
  c.fillStyle = g; c.fillRect(0, 0, W, H);

  // sun rays slanting through the water
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 5; i++) {
    const x = 40 + i * 118 + (o.rayShift || 0);
    const rg = c.createLinearGradient(x, 0, x + 130, H);
    rg.addColorStop(0, `rgba(255,246,190,${o.rayAlpha})`);
    rg.addColorStop(1, 'rgba(255,246,190,0)');
    c.fillStyle = rg;
    poly(c, [[x, 0], [x + 46, 0], [x + 150, H], [x + 30, H]], rg);
  }
  c.restore();

  // distant rock silhouettes
  c.fillStyle = o.farRock;
  poly(c, [[-10, H], [-10, 300], [70, 252], [150, 292], [230, 262], [320, 300],
           [410, 258], [500, 296], [570, 268], [570, H]], o.farRock);

  // sandy floor with a soft dune line
  const sg = c.createLinearGradient(0, 330, 0, H);
  sg.addColorStop(0, o.sandTop); sg.addColorStop(1, o.sandDeep);
  c.beginPath();
  c.moveTo(0, 352);
  c.bezierCurveTo(140, 330, 260, 362, 390, 344);
  c.bezierCurveTo(470, 334, 530, 350, W, 342);
  c.lineTo(W, H); c.lineTo(0, H); c.closePath();
  c.fillStyle = sg; c.fill();

  // caustic light dapples on the sand
  const r = rng(o.seed);
  c.save(); c.globalAlpha = 0.16; c.fillStyle = '#ffffff';
  for (let i = 0; i < 46; i++) {
    ellipse(c, r() * W, 348 + r() * 66, 9 + r() * 20, 2.4 + r() * 3, 0, '#ffffff');
  }
  c.restore();

  // pebbles + tiny shells scattered on the floor
  const r2 = rng(o.seed + 7);
  for (let i = 0; i < 34; i++) {
    const x = r2() * W, y = 356 + r2() * 58, s = 2 + r2() * 4.5;
    ellipse(c, x, y, s, s * 0.62, 0, r2() > 0.5 ? o.pebble : o.pebble2);
  }
  // plankton motes drifting in the water column
  const r3 = rng(o.seed + 13);
  c.save(); c.globalAlpha = 0.5;
  for (let i = 0; i < 60; i++) circle(c, r3() * W, r3() * 330, 0.8 + r3() * 1.6, '#dff6ff');
  c.restore();
}

// ---------- flora ----------
function kelp(c, x, y, hgt, sway, color, blades) {
  for (let b = 0; b < blades; b++) {
    const bx = x + (b - (blades - 1) / 2) * 11;
    const bh = hgt * (0.78 + 0.22 * ((b * 37) % 10) / 10);
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push([bx + Math.sin(t * 3.1 + b * 1.7) * sway * t, y - bh * t]);
    }
    strokePath(c, pts, 7.5, color);
    // leaf nodules along the blade
    for (let i = 2; i <= 7; i += 2) {
      const [px, py] = pts[i];
      ellipse(c, px + (i % 4 ? 7 : -7), py, 8, 3.6, i % 4 ? -0.6 : 0.6, color);
    }
  }
}

function staghorn(c, x, y, s, color, tip) {
  const branch = (bx, by, ang, len, wdt, depth) => {
    const ex = bx + Math.cos(ang) * len, ey = by + Math.sin(ang) * len;
    strokePath(c, [[bx, by], [ex, ey]], wdt, color);
    circle(c, ex, ey, wdt * 0.62, tip);
    if (depth <= 0) return;
    branch(ex, ey, ang - 0.48, len * 0.72, wdt * 0.72, depth - 1);
    branch(ex, ey, ang + 0.42, len * 0.76, wdt * 0.72, depth - 1);
    if (depth > 1) branch(ex, ey, ang + 0.05, len * 0.62, wdt * 0.6, depth - 1);
  };
  branch(x, y, -Math.PI / 2, 34 * s, 9 * s, 3);
  ellipse(c, x, y + 3, 22 * s, 7 * s, 0, 'rgba(90,60,40,.35)');
}

function brainCoral(c, x, y, r, base, groove) {
  ellipse(c, x, y + r * 0.55, r * 1.05, r * 0.32, 0, 'rgba(90,60,40,.3)');
  c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath();
  c.fillStyle = base; c.fill();
  c.save();
  c.beginPath(); c.arc(x, y, r, Math.PI, 0); c.closePath(); c.clip();
  c.strokeStyle = groove; c.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    const yy = y - r + 6 + i * (r / 3.4);
    for (let px = x - r; px <= x + r; px += 6) {
      const py = yy + Math.sin((px - x) / 9 + i * 2.1) * 4;
      px === x - r ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.stroke();
  }
  c.restore();
}

function anemone(c, x, y, s, color, tipColor) {
  ellipse(c, x, y + 4, 20 * s, 6 * s, 0, 'rgba(90,60,40,.3)');
  for (let i = 0; i < 17; i++) {
    const a = Math.PI + (i / 16) * Math.PI;
    const len = (20 + ((i * 53) % 13)) * s;
    const ex = x + Math.cos(a) * len * 1.25, ey = y + Math.sin(a) * len;
    const mx = x + Math.cos(a) * len * 0.6, my = y + Math.sin(a) * len * 0.75 - 4 * s;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey);
    c.lineWidth = 5.5 * s; c.strokeStyle = color; c.lineCap = 'round'; c.stroke();
    circle(c, ex, ey, 3.4 * s, tipColor);
  }
  circle(c, x, y - 2 * s, 7 * s, tipColor);
}

function seaFan(c, x, y, s, color) {
  c.save();
  c.translate(x, y); c.scale(s, s);
  c.strokeStyle = color; c.lineWidth = 2.2;
  for (let i = -6; i <= 6; i++) {
    c.beginPath(); c.moveTo(0, 0);
    c.quadraticCurveTo(i * 5, -38, i * 7.6, -74 + Math.abs(i) * 4.2);
    c.stroke();
  }
  for (let j = 1; j <= 5; j++) {
    c.beginPath();
    for (let i = -6; i <= 6; i++) {
      const px = i * (4.2 + j * 0.75), py = -j * 14.5 + Math.abs(i) * j * 0.72;
      i === -6 ? c.moveTo(px, py) : c.lineTo(px, py);
    }
    c.stroke();
  }
  c.restore();
}

function rock(c, x, y, wdt, hgt, color, dark) {
  poly(c, [[x - wdt / 2, y], [x - wdt / 2 + 8, y - hgt * 0.6], [x - wdt * 0.18, y - hgt],
           [x + wdt * 0.28, y - hgt * 0.88], [x + wdt / 2, y - hgt * 0.45], [x + wdt / 2 - 4, y]], color);
  poly(c, [[x - wdt * 0.18, y - hgt], [x + wdt * 0.28, y - hgt * 0.88],
           [x + wdt * 0.1, y - hgt * 0.4], [x - wdt * 0.22, y - hgt * 0.42]], dark);
  ellipse(c, x - wdt * 0.3, y - hgt * 0.72, 9, 4, -0.4, 'rgba(255,255,255,.22)');
}

// ---------- fauna ----------
function fish(c, x, y, s, body, stripe, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  // tail + fins
  poly(c, [[-16, 0], [-30, -13], [-27, 0], [-30, 13]], stripe);
  poly(c, [[-2, -11], [6, -20], [11, -10]], stripe);
  poly(c, [[2, 10], [9, 18], [13, 9]], stripe);
  // body
  ellipse(c, 0, 0, 21, 12.5, 0, body);
  // stripes clipped to body
  c.save();
  c.beginPath(); c.ellipse(0, 0, 21, 12.5, 0, 0, Math.PI * 2); c.clip();
  c.fillStyle = stripe;
  c.fillRect(-13, -13, 6, 26); c.fillRect(1, -13, 6, 26);
  ellipse(c, 6, -6, 17, 7, 0, 'rgba(255,255,255,.35)');
  c.restore();
  circle(c, 13, -3, 3.1, '#ffffff'); circle(c, 14, -3, 1.8, '#12222e');
  c.beginPath(); c.arc(18, 3, 3.4, 0.3, 1.7);
  c.lineWidth = 1.8; c.strokeStyle = 'rgba(18,34,46,.7)'; c.stroke();
  c.restore();
}

function turtle(c, x, y, s, flip, shell, spot) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  // flippers
  ellipse(c, -22, 13, 15, 6, 0.65, '#4e9a6a');
  ellipse(c, 20, 14, 16, 6.5, -0.55, '#57a873');
  ellipse(c, -26, -9, 12, 5, -0.7, '#4e9a6a');
  // head
  circle(c, 40, -4, 9.5, '#6cb984');
  circle(c, 44, -7, 2.2, '#12222e');
  c.beginPath(); c.arc(45, 0, 3.6, 0.2, 1.5);
  c.lineWidth = 1.8; c.strokeStyle = 'rgba(18,34,46,.65)'; c.stroke();
  // shell dome
  c.beginPath(); c.ellipse(0, 0, 36, 23, 0, Math.PI, 0); c.closePath();
  c.fillStyle = shell; c.fill();
  ellipse(c, 0, 2, 37, 8, 0, '#e8d9a8');
  // scute pattern
  c.strokeStyle = spot; c.lineWidth = 2.4;
  for (const [sx, sy, sr] of [[-18, -11, 9], [2, -15, 10], [20, -9, 8], [-6, -5, 8], [13, -3, 7]]) {
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = sx + Math.cos(a) * sr, py = sy + Math.sin(a) * sr * 0.78;
      i ? c.lineTo(px, py) : c.moveTo(px, py);
    }
    c.closePath(); c.stroke();
  }
  ellipse(c, -12, -17, 17, 6, -0.25, 'rgba(255,255,255,.28)');
  c.restore();
}

function jellyfish(c, x, y, s, color, glow) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (glow) { circle(c, 0, 6, 34, 'rgba(150,220,255,.16)'); }
  for (let i = -3; i <= 3; i++) {
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const t = j / 6;
      pts.push([i * 6.5 + Math.sin(t * 5 + i * 1.9) * 5 * t, 4 + t * 44]);
    }
    strokePath(c, pts, 3.2, color);
  }
  c.beginPath(); c.arc(0, 4, 24, Math.PI, 0); c.closePath();
  c.fillStyle = color; c.fill();
  ellipse(c, -8, -11, 10, 5.5, -0.5, 'rgba(255,255,255,.55)');
  circle(c, 8, -6, 3.4, 'rgba(255,255,255,.5)');
  circle(c, -2, -14, 2.6, 'rgba(255,255,255,.5)');
  c.restore();
}

function starfish(c, x, y, s, color, dot) {
  c.save(); c.translate(x, y); c.scale(s, s); c.rotate(0.35);
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? 10.5 : 24;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    i ? c.lineTo(px, py) : c.moveTo(px, py);
  }
  c.closePath(); c.fillStyle = color; c.fill();
  c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = color; c.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    circle(c, Math.cos(a) * 13, Math.sin(a) * 13, 2.5, dot);
    circle(c, Math.cos(a) * 6.5, Math.sin(a) * 6.5, 2, dot);
  }
  circle(c, 0, 0, 3.2, dot);
  c.restore();
}

function crab(c, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      strokePath(c, [[dir * 12, 4 + i * 3], [dir * 26, 8 + i * 5], [dir * 33, 16 + i * 3]], 4.5, color);
    }
    // claw arm + pincer
    strokePath(c, [[dir * 10, -4], [dir * 24, -14]], 6, color);
    circle(c, dir * 29, -18, 10, color);
    poly(c, [[dir * 29, -18], [dir * 42, -27], [dir * 36, -13]], color);
  }
  ellipse(c, 0, 0, 21, 13, 0, color);
  ellipse(c, -6, -6, 11, 5, -0.3, 'rgba(255,255,255,.35)');
  strokePath(c, [[-6, -11], [-7, -19]], 3.4, color);
  strokePath(c, [[6, -11], [7, -19]], 3.4, color);
  circle(c, -7, -21, 4.4, '#ffffff'); circle(c, 7, -21, 4.4, '#ffffff');
  circle(c, -7, -21, 2.2, '#12222e'); circle(c, 7, -21, 2.2, '#12222e');
  c.restore();
}

function seahorse(c, x, y, s, color, flip) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s);
  strokePath(c, [[0, -26], [7, -14], [5, 0], [-3, 12], [2, 24], [12, 28], [16, 20]], 10, color);
  // belly ridges
  c.strokeStyle = 'rgba(120,70,0,.4)'; c.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    c.beginPath(); c.moveTo(-4 + i, -12 + i * 8); c.lineTo(9 - i * 0.4, -14 + i * 8); c.stroke();
  }
  // head + snout + coronet
  circle(c, 2, -29, 8.5, color);
  strokePath(c, [[8, -27], [21, -24]], 5.5, color);
  poly(c, [[-4, -36], [0, -45], [4, -36]], color);
  circle(c, 4, -31, 2.1, '#12222e');
  // dorsal fin
  ellipse(c, -9, -4, 10, 5.5, -0.7, 'rgba(255,255,255,.55)');
  c.restore();
}

function octopus(c, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = 0; i < 8; i++) {
    const a = (i / 7 - 0.5) * 2.2;
    const ex = Math.sin(a) * 34, ey = 26 + Math.cos(a) * 6;
    c.beginPath(); c.moveTo(Math.sin(a) * 13, 10);
    c.quadraticCurveTo(Math.sin(a) * 30, 22, ex, ey - 6);
    c.lineWidth = 8.5; c.strokeStyle = color; c.lineCap = 'round'; c.stroke();
    circle(c, ex, ey - 6, 4.4, color);
  }
  c.beginPath(); c.arc(0, 8, 25, Math.PI, 0); c.closePath();
  c.fillStyle = color; c.fill();
  ellipse(c, -9, -13, 10, 5.5, -0.5, 'rgba(255,255,255,.4)');
  for (const [sx, sy] of [[12, -14], [17, -4], [-17, -3]]) circle(c, sx, sy, 3, 'rgba(255,255,255,.45)');
  circle(c, -9, 2, 5.4, '#ffffff'); circle(c, 9, 2, 5.4, '#ffffff');
  circle(c, -9, 3, 2.8, '#12222e'); circle(c, 9, 3, 2.8, '#12222e');
  c.beginPath(); c.arc(0, 8, 5, 0.25, Math.PI - 0.25);
  c.lineWidth = 2.2; c.strokeStyle = 'rgba(60,10,40,.7)'; c.stroke();
  c.restore();
}

// ---------- props ----------
function chest(c, x, y, s, open, gemColor) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 0, 16, 40, 7, 0, 'rgba(90,60,40,.35)');
  if (open) {
    // gold mound + gems spilling out
    ellipse(c, 0, -16, 30, 13, 0, '#ffcf3f');
    for (const [gx, gy, gr] of [[-18, -22, 5], [-4, -27, 6], [11, -23, 5], [21, -17, 4]]) {
      circle(c, gx, gy, gr, '#ffe27a');
    }
    poly(c, [[-9, -30], [-3, -38], [3, -30], [-3, -24]], gemColor);
    poly(c, [[13, -27], [18, -34], [23, -27], [18, -21]], '#57e6c9');
    // lid swung back
    c.save(); c.translate(-32, -14); c.rotate(-1.92);
    c.fillStyle = '#7a4a22'; c.fillRect(0, -13, 64, 14);
    c.fillStyle = '#5d3717'; c.fillRect(0, -13, 64, 4);
    c.restore();
  } else {
    c.beginPath(); c.arc(0, -12, 32, Math.PI, 0); c.closePath();
    c.fillStyle = '#8a5628'; c.fill();
    c.fillStyle = '#6e421e'; c.fillRect(-32, -14, 64, 5);
  }
  // body planks
  c.fillStyle = '#8a5628'; c.fillRect(-34, -12, 68, 28);
  c.fillStyle = 'rgba(0,0,0,.18)';
  c.fillRect(-34, -2, 68, 3); c.fillRect(-34, 8, 68, 3);
  // iron bands + lock
  c.fillStyle = '#3d4a55';
  c.fillRect(-34, -12, 8, 28); c.fillRect(26, -12, 8, 28); c.fillRect(-5, -12, 10, 28);
  circle(c, 0, 0, 7.5, '#ffd94d');
  circle(c, 0, -1.5, 2.6, '#5d4300'); c.fillStyle = '#5d4300'; c.fillRect(-1.4, -1, 2.8, 5);
  c.restore();
}

function anchor(c, x, y, s, tilt) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  c.strokeStyle = '#46545f'; c.lineCap = 'round';
  c.lineWidth = 8; c.beginPath(); c.moveTo(0, -46); c.lineTo(0, 26); c.stroke();
  c.lineWidth = 6.5; c.beginPath(); c.moveTo(-24, -32); c.lineTo(24, -32); c.stroke();
  c.lineWidth = 7;
  c.beginPath(); c.arc(0, 4, 30, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke();
  poly(c, [[-33, 16], [-20, 8], [-24, 24]], '#46545f');
  poly(c, [[33, 16], [20, 8], [24, 24]], '#46545f');
  c.lineWidth = 5.5; c.beginPath(); c.arc(0, -54, 9, 0, Math.PI * 2); c.stroke();
  // rope coil
  c.strokeStyle = '#c9a86a'; c.lineWidth = 4;
  c.beginPath(); c.arc(0, -46, 11, 0.4, 2.6); c.stroke();
  c.restore();
}

function shell(c, x, y, s, color, stripe) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.arc(0, 4, 17, Math.PI, 0); c.closePath();
  c.fillStyle = color; c.fill();
  c.strokeStyle = stripe; c.lineWidth = 2.6;
  for (let i = -3; i <= 3; i++) {
    c.beginPath(); c.moveTo(0, 4);
    c.lineTo(Math.sin(i * 0.42) * 17, 4 - Math.cos(i * 0.42) * 17); c.stroke();
  }
  ellipse(c, 0, 5, 17, 4.5, 0, stripe);
  c.restore();
}

function bubbles(c, x, y, count, rBase) {
  for (let i = 0; i < count; i++) {
    const bx = x + Math.sin(i * 2.3) * 9, by = y - i * 21;
    const r = rBase * (0.65 + ((i * 41) % 10) / 14);
    circle(c, bx, by, r, 'rgba(220,245,255,.28)');
    c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2);
    c.lineWidth = 1.6; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
    circle(c, bx - r * 0.35, by - r * 0.35, r * 0.26, 'rgba(255,255,255,.9)');
  }
}

function diver(c, x, y, s, flip, suit) {
  c.save(); c.translate(x, y); c.scale(flip ? -s : s, s); c.rotate(0.22);
  // tank
  c.save(); c.rotate(-0.5);
  ellipse(c, -6, -16, 20, 7.5, 0, '#c7d3da');
  ellipse(c, -6, -19, 16, 3.4, 0, '#eef6fa');
  c.restore();
  // legs + fins
  strokePath(c, [[-18, 4], [-38, 12]], 9, suit);
  strokePath(c, [[-16, -4], [-36, -8]], 9, suit);
  poly(c, [[-38, 12], [-56, 20], [-54, 8], [-40, 4]], '#ffd94d');
  poly(c, [[-36, -8], [-54, -14], [-50, -2], [-38, -1]], '#ffd94d');
  // torso + arm
  strokePath(c, [[-18, 0], [12, -6]], 15, suit);
  strokePath(c, [[6, -4], [24, 8]], 8, suit);
  circle(c, 26, 10, 5, '#f2c49b');
  // head, mask, snorkel light
  circle(c, 22, -12, 10.5, '#f2c49b');
  ellipse(c, 26, -13, 8.5, 6, 0, '#123a52');
  ellipse(c, 28, -14.5, 5.5, 3.6, 0, '#7fd4f2');
  strokePath(c, [[16, -20], [13, -34]], 4.5, '#ff7a59');
  c.restore();
}

function pearlClam(c, x, y, s, open, pearlColor) {
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 0, 10, 30, 6, 0, 'rgba(90,60,40,.3)');
  if (open) {
    c.save(); c.translate(-24, 2); c.rotate(-0.85);
    c.beginPath(); c.arc(24, 2, 26, Math.PI, 0); c.closePath();
    c.fillStyle = '#b07cc6'; c.fill();
    c.beginPath(); c.arc(24, 2, 20, Math.PI, 0); c.closePath();
    c.fillStyle = '#e9d5f5'; c.fill();
    c.restore();
    ellipse(c, 0, 4, 26, 9, 0, '#e9d5f5');
    circle(c, 0, -4, 10, pearlColor);
    circle(c, -3.5, -8, 3.4, 'rgba(255,255,255,.95)');
  }
  c.beginPath(); c.arc(0, 8, 27, Math.PI, 0); c.closePath();
  c.fillStyle = '#9a63b8'; c.fill();
  c.strokeStyle = 'rgba(80,40,110,.55)'; c.lineWidth = 2.6;
  for (let i = -3; i <= 3; i++) {
    c.beginPath(); c.moveTo(0, 8);
    c.lineTo(Math.sin(i * 0.4) * 27, 8 - Math.cos(i * 0.4) * 27); c.stroke();
  }
  c.restore();
}

// ---------- levels ----------
// Element shape: { x, y, r, label?, draw(c, opts), a, b }
// When a and b differ the element IS a difference (label names it for toasts).
const el = (x, y, r, draw, a, b, label) => ({ x, y, r, draw, a, b: b ?? a, label });

export const LEVELS = [
  {
    name: 'Level 1 · Terumbu Pagi', short: 'Terumbu Pagi', par: 120,
    bg: { top: '#39b6e8', mid: '#1283bd', deep: '#0a5d8f', rayAlpha: 0.20, seed: 11,
          farRock: 'rgba(10,80,120,.55)', sandTop: '#f2ddae', sandDeep: '#d9b978',
          pebble: '#b8a888', pebble2: '#e8dcc0' },
    elements: [
      el(86, 356, 52, (c, o) => staghorn(c, 86, 368, 1.15, o.c, '#ffd9c9'),
         { c: '#ff7a59' }, { c: '#ff7a59' }),
      el(470, 352, 54, (c, o) => staghorn(c, 470, 366, 1.25, o.c, '#ffe9a8'),
         { c: '#f2a03d' }, { c: '#f2a03d' }),
      el(180, 368, 44, (c, o) => brainCoral(c, 180, 378, 40, o.c, o.g),
         { c: '#7ac74f', g: '#4e8a2e' }, { c: '#7ac74f', g: '#4e8a2e' }),
      el(392, 372, 40, (c, o) => anemone(c, 392, 380, 1.15, o.c, o.t),
         { c: '#ff6fa5', t: '#ffd1e3' }, { c: '#9b6ff2', t: '#e2d4ff' }, 'Anemon ganti warna'),
      el(280, 386, 52, (c, o) => chest(c, 280, 382, 1.05, o.open, '#ff5d7a'),
         { open: true }, { open: false }, 'Peti harta tertutup'),
      el(128, 128, 52, (c, o) => turtle(c, 128, 128, 1.15, false, o.shell, o.spot),
         { shell: '#3e8e5a', spot: '#2c6b42' }, { shell: '#3e8e5a', spot: '#2c6b42' }),
      el(330, 92, 36, (c, o) => fish(c, 330, 92, 1.25, o.body, o.stripe, false),
         { body: '#ff8c2e', stripe: '#ffffff' }, { body: '#2e9bff', stripe: '#ffffff' },
         'Ikan badut ganti warna'),
      el(438, 140, 32, (c, o) => fish(c, 438, 140, 1.05, o.body, o.stripe, true),
         { body: '#ffd94d', stripe: '#2e6bff' }, { body: '#ffd94d', stripe: '#2e6bff' }),
      el(238, 178, 30, (c, o) => fish(c, 238, 178, 0.95, o.body, o.stripe, false),
         { body: '#ff5d7a', stripe: '#ffe3ea' }, { body: '#ff5d7a', stripe: '#ffe3ea' }),
      el(58, 238, 34, (c, o) => kelp(c, 58, 372, 150, 13, o.c, o.blades),
         { c: '#2e9e6b', blades: 4 }, { c: '#2e9e6b', blades: 4 }),
      el(516, 226, 36, (c, o) => kelp(c, 516, 374, 168, 15, o.c, o.blades),
         { c: '#35b57c', blades: 4 }, { c: '#35b57c', blades: 2 }, 'Kelp kehilangan daun'),
      el(96, 402, 30, (c, o) => starfish(c, 96, 402, 1, o.c, '#fff3d6'),
         { c: '#ff9f2e' }, { c: '#ff5d7a' }, 'Bintang laut ganti warna'),
      el(486, 404, 30, (c, o) => crab(c, 486, 400, 0.95, o.c),
         { c: '#e8503a' }, { c: '#e8503a' }),
      el(196, 300, 30, (c, o) => bubbles(c, 196, 318, o.n, 9),
         { n: 5 }, { n: 3 }, 'Gelembung berkurang'),
      el(356, 262, 34, (c, o) => jellyfish(c, 356, 238, 0.95, o.c, false),
         { c: 'rgba(255,150,200,.85)' }, { c: 'rgba(255,150,200,.85)' }),
      el(452, 300, 34, (c, o) => seaFan(c, 452, 372, 1.05, o.c),
         { c: '#c65df2' }, { c: '#c65df2' }),
      el(150, 262, 30, (c, o) => shell(c, 150, 396, 1, o.c, o.s),
         { c: '#ffd9c9', s: '#e88a5d' }, { c: '#ffd9c9', s: '#e88a5d' }),
      el(332, 404, 26, (c, o) => { if (o.show) starfish(c, 332, 404, 0.72, '#c65df2', '#f3e2ff'); },
         { show: true }, { show: false }, 'Bintang ungu hilang'),
      el(64, 84, 30, (c, o) => fish(c, 64, 84, 0.8, o.body, o.stripe, false),
         { body: '#57e6c9', stripe: '#0a7a66' }, { body: '#57e6c9', stripe: '#0a7a66' }),
      el(500, 66, 28, (c, o) => bubbles(c, 500, 96, o.n, 7),
         { n: 4 }, { n: 4 }),
    ],
  },
  {
    name: 'Level 2 · Hutan Kelp', short: 'Hutan Kelp', par: 150,
    bg: { top: '#1f9e9a', mid: '#0d7a7d', deep: '#084f5c', rayAlpha: 0.15, seed: 29,
          farRock: 'rgba(6,64,72,.6)', sandTop: '#e6d3a3', sandDeep: '#c2a468',
          pebble: '#a89a7c', pebble2: '#d8cba6' },
    elements: [
      el(70, 210, 44, (c, o) => kelp(c, 70, 378, 235, 17, o.c, o.blades),
         { c: '#1e8a57', blades: 5 }, { c: '#1e8a57', blades: 5 }),
      el(150, 238, 40, (c, o) => kelp(c, 150, 380, 190, 14, o.c, o.blades),
         { c: '#27a368', blades: 4 }, { c: '#27a368', blades: 4 }),
      el(492, 204, 44, (c, o) => kelp(c, 492, 378, 248, 18, o.c, o.blades),
         { c: '#1e8a57', blades: 5 }, { c: '#1e8a57', blades: 5 }),
      el(414, 252, 38, (c, o) => kelp(c, 414, 380, 172, 13, o.c, o.blades),
         { c: '#2fb573', blades: 4 }, { c: '#2fb573', blades: 4 }),
      el(280, 120, 58, (c, o) => diver(c, 280, 120, 1.2, false, o.suit),
         { suit: '#123a52' }, { suit: '#a31e4d' }, 'Baju penyelam ganti warna'),
      el(112, 128, 34, (c, o) => seahorse(c, 112, 128, 1.1, o.c, o.flip),
         { c: '#ffb03a', flip: false }, { c: '#ffb03a', flip: true }, 'Kuda laut berbalik arah'),
      el(452, 110, 38, (c, o) => jellyfish(c, 452, 92, 1.05, o.c, false),
         { c: 'rgba(120,220,255,.85)' }, { c: 'rgba(255,210,90,.9)' }, 'Ubur-ubur ganti warna'),
      el(228, 226, 34, (c, o) => fish(c, 228, 226, 1.15, o.body, o.stripe, false),
         { body: '#2e9bff', stripe: '#ffd94d' }, { body: '#2e9bff', stripe: '#ff5d7a' },
         'Garis ikan ganti warna'),
      el(338, 262, 30, (c, o) => fish(c, 338, 262, 0.95, o.body, o.stripe, true),
         { body: '#ff8c2e', stripe: '#ffffff' }, { body: '#ff8c2e', stripe: '#ffffff' }),
      el(280, 372, 52, (c, o) => pearlClam(c, 280, 378, 1.25, o.open, o.pearl),
         { open: true, pearl: '#ffffff' }, { open: false, pearl: '#ffffff' }, 'Kerang mutiara tertutup'),
      el(96, 384, 46, (c, o) => anchor(c, 96, 372, 1.05, o.tilt),
         { tilt: -0.32 }, { tilt: 0.38 }, 'Jangkar miring ke arah lain'),
      el(468, 388, 42, (c, o) => brainCoral(c, 468, 396, 38, o.c, o.g),
         { c: '#f2a03d', g: '#b96f16' }, { c: '#ff6fa5', g: '#c23a72' }, 'Karang otak ganti warna'),
      el(196, 398, 28, (c, o) => shell(c, 196, 402, 1.1, o.c, o.s),
         { c: '#ffe9a8', s: '#d99a2e' }, { c: '#ffe9a8', s: '#7a4ae8' }, 'Garis kerang ganti warna'),
      el(366, 404, 28, (c, o) => starfish(c, 366, 404, 0.9, o.c, '#eafff3'),
         { c: '#35c48d' }, { c: '#35c48d' }),
      el(180, 316, 30, (c, o) => anemone(c, 180, 382, 1, o.c, o.t),
         { c: '#57c8e6', t: '#d9f4ff' }, { c: '#57c8e6', t: '#d9f4ff' }),
      el(330, 160, 28, (c, o) => bubbles(c, 330, 196, o.n, 8),
         { n: 4 }, { n: 4 }),
      el(60, 66, 28, (c, o) => fish(c, 60, 66, 0.85, o.body, o.stripe, false),
         { body: '#ffd94d', stripe: '#2e6bff' }, { body: '#ffd94d', stripe: '#2e6bff' }),
      el(516, 330, 30, (c, o) => seaFan(c, 516, 386, 0.95, o.c),
         { c: '#ff8c5d' }, { c: '#ff8c5d' }),
    ],
  },
  {
    name: 'Level 3 · Gua Karang Malam', short: 'Gua Karang Malam', par: 180,
    bg: { top: '#144a7d', mid: '#0b2f57', deep: '#051c36', rayAlpha: 0.07, seed: 47,
          farRock: 'rgba(4,24,48,.75)', sandTop: '#cbb98d', sandDeep: '#8a7a52',
          pebble: '#7c725e', pebble2: '#a89a7c' },
    elements: [
      el(84, 330, 60, (c, o) => rock(c, 84, 384, 150, 128, o.c, o.d),
         { c: '#2c4a66', d: '#1d3449' }, { c: '#2c4a66', d: '#1d3449' }),
      el(478, 326, 62, (c, o) => rock(c, 478, 386, 158, 138, o.c, o.d),
         { c: '#2c4a66', d: '#1d3449' }, { c: '#2c4a66', d: '#1d3449' }),
      el(280, 384, 56, (c, o) => chest(c, 280, 384, 1.15, true, o.gem),
         { gem: '#ff5d7a' }, { gem: '#57e6c9' }, 'Permata peti ganti warna'),
      el(150, 150, 44, (c, o) => jellyfish(c, 150, 128, 1.15, o.c, o.glow),
         { c: 'rgba(150,220,255,.9)', glow: true }, { c: 'rgba(150,220,255,.9)', glow: false },
         'Cahaya ubur-ubur padam'),
      el(416, 138, 44, (c, o) => jellyfish(c, 416, 116, 1.05, o.c, true),
         { c: 'rgba(255,150,220,.9)' }, { c: 'rgba(255,150,220,.9)' }),
      el(282, 104, 36, (c, o) => fish(c, 282, 104, 1.2, o.body, o.stripe, false),
         { body: '#7a5df2', stripe: '#ffd94d' }, { body: '#7a5df2', stripe: '#ffd94d' }),
      el(96, 388, 44, (c, o) => octopus(c, 96, 384, 1.1, o.c),
         { c: '#c65df2' }, { c: '#ff7a59' }, 'Gurita ganti warna'),
      el(466, 392, 42, (c, o) => crab(c, 466, 398, 1.05, o.c),
         { c: '#e8503a' }, { c: '#7a5df2' }, 'Kepiting ganti warna'),
      el(196, 392, 36, (c, o) => anemone(c, 196, 398, 1.1, o.c, o.t),
         { c: '#57e6c9', t: '#d9fff4' }, { c: '#57e6c9', t: '#d9fff4' }),
      el(368, 396, 38, (c, o) => brainCoral(c, 368, 404, 34, o.c, o.g),
         { c: '#4a7ac7', g: '#2c4f8a' }, { c: '#4a7ac7', g: '#2c4f8a' }),
      el(238, 238, 34, (c, o) => turtle(c, 238, 238, 1.05, true, o.shell, o.spot),
         { shell: '#2c6b8a', spot: '#1d4a61' }, { shell: '#3e8e5a', spot: '#2c6b42' }, 'Tempurung penyu ganti warna'),
      el(356, 216, 32, (c, o) => seahorse(c, 356, 216, 1.05, o.c, false),
         { c: '#57e6c9' }, { c: '#ffd94d' }, 'Kuda laut ganti warna'),
      el(84, 250, 32, (c, o) => seaFan(c, 84, 318, 1.1, o.c),
         { c: '#ff6fa5' }, { c: '#ff6fa5' }),
      el(486, 244, 32, (c, o) => seaFan(c, 486, 314, 1.1, o.c),
         { c: '#57c8e6' }, { c: '#57c8e6' }),
      el(150, 404, 30, (c, o) => { if (o.show) starfish(c, 150, 404, 0.85, '#ffd94d', '#fff7d6'); },
         { show: true }, { show: false }, 'Bintang laut hilang'),
      el(416, 406, 30, (c, o) => shell(c, 416, 406, 1.05, o.c, o.s),
         { c: '#e2d4ff', s: '#8a63d9' }, { c: '#e2d4ff', s: '#8a63d9' }),
      el(282, 300, 30, (c, o) => bubbles(c, 282, 332, o.n, 8),
         { n: 5 }, { n: 5 }),
      el(64, 74, 28, (c, o) => fish(c, 64, 74, 0.85, o.body, o.stripe, false),
         { body: '#ff8c2e', stripe: '#ffffff' }, { body: '#2e9bff', stripe: '#ffffff' },
         'Ikan kecil ganti warna'),
      el(500, 66, 28, (c, o) => fish(c, 500, 66, 0.85, o.body, o.stripe, true),
         { body: '#ffd94d', stripe: '#2e6bff' }, { body: '#ffd94d', stripe: '#2e6bff' }),
      el(196, 170, 30, (c, o) => kelp(c, 196, 384, 150, 12, o.c, o.blades),
         { c: '#1e7a6b', blades: 3 }, { c: '#1e7a6b', blades: 5 }, 'Kelp bertambah daun'),
      el(330, 404, 26, (c, o) => pearlClam(c, 330, 406, 0.85, o.open, '#ffd1e3'),
         { open: true }, { open: true }),
    ],
  },
];

export function diffsOf(level) {
  return level.elements.filter((e) => e.label);
}

export function drawScene(canvas, level, side) {
  const c = canvas.getContext('2d');
  c.clearRect(0, 0, W, H);
  backdrop(c, level.bg);
  for (const e of level.elements) e.draw(c, side === 'A' ? e.a : e.b);
  // soft vignette to seat the panels
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(2,20,38,.28)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  return c;
}
