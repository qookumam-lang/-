'use strict';
// 鉄骨の接合部めぐり: 絵画調の図解アニメーション (コードのみで描画)
// 手法: 筆のタッチを重ねて背景を描く → 桑原フィルタで絵画化 → カメラ移動・光・粒子を重ねる → 紙の質感
const W = 1080, H = 1920, FPS = 24, SHOT = 4, NSHOT = 6, TOTAL = SHOT * NSHOT * FPS;

function rngf(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const hsl = (c, dl = 0, a = 1) => `hsla(${c[0]},${c[1]}%,${clamp(c[2] + dl, 0, 100)}%,${a})`;

const C = {
  steel: [10, 50, 45], steelD: [6, 46, 34], steelL: [22, 70, 68], line: [350, 35, 15],
  plate: [16, 44, 52], bolt: [222, 12, 34], weld: [32, 28, 68], conc: [42, 10, 72], mortar: [46, 16, 84],
  sky0: [211, 60, 58], skyM: [200, 58, 74], sky1: [40, 78, 88], cloud: [42, 50, 96], cloudD: [220, 30, 80],
  hillF: [208, 30, 68], hillN: [150, 28, 52], grass: [92, 38, 44], gravel: [36, 20, 66],
};

// ---------- 筆のタッチで面を塗る ----------
function wob(pts, rng, amp = 1.6, step = 46) {
  const o = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < n; k++) { const t = k / n, j = k ? amp : amp * .4; o.push([lerp(a[0], b[0], t) + (rng() - .5) * 2 * j, lerp(a[1], b[1], t) + (rng() - .5) * 2 * j]); }
  }
  return o;
}
function path(ctx, pts) { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); }
function bbox(pts) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return [x0, y0, x1, y1]; }
const R = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
function gradT(g, x, y) { const dx = g[2] - g[0], dy = g[3] - g[1]; return clamp(((x - g[0]) * dx + (y - g[1]) * dy) / (dx * dx + dy * dy)); }

function paint(ctx, pts, col, rng, o = {}) {
  const w = wob(pts, rng, o.amp ?? 1.6), [x0, y0, x1, y1] = bbox(w);
  ctx.save(); path(ctx, w); ctx.clip();
  if (o.grad) { const g = ctx.createLinearGradient(o.grad[0], o.grad[1], o.grad[2], o.grad[3]); g.addColorStop(0, hsl(col, o.grad[4])); g.addColorStop(1, hsl(col, o.grad[5])); ctx.fillStyle = g; } else ctx.fillStyle = hsl(col);
  ctx.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6);
  const n = Math.min(5000, Math.round((x1 - x0) * (y1 - y0) / (o.dens ?? 650)));
  const dir = o.dir ?? 0, v = o.vary ?? 5, L = o.len ?? 60, wd = o.wid ?? 14, sp = o.spread ?? .45;
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, rng()), y = lerp(y0, y1, rng()), a = dir + (rng() - .5) * sp, l = L * (.4 + rng());
    const dl = (rng() - .5) * 2 * v + (o.grad ? lerp(o.grad[4], o.grad[5], gradT(o.grad, x, y)) : 0);
    ctx.strokeStyle = `hsla(${col[0] + (rng() - .5) * (o.hj ?? 5)},${col[1]}%,${clamp(col[2] + dl, 0, 100)}%,${.18 + rng() * .26})`;
    ctx.lineWidth = wd * (.5 + rng());
    ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2); ctx.lineTo(x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2); ctx.stroke();
  }
  ctx.restore();
  if (o.edge !== false) { ctx.save(); path(ctx, w); ctx.strokeStyle = hsl(C.line, 0, o.edgeA ?? .5); ctx.lineWidth = o.edgeW ?? 2.2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore(); }
}
function hl(ctx, rng, x0, y0, x1, y1, w = 4, a = .75, col = C.steelL) {
  ctx.save(); ctx.strokeStyle = hsl(col, 0, a); ctx.lineWidth = w; ctx.lineCap = 'round';
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 60)); ctx.beginPath();
  for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t) + (rng() - .5) * 1.6, y = lerp(y0, y1, t) + (rng() - .5) * 1.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
  ctx.stroke(); ctx.restore();
}
function shade(ctx, x, y, w, h, vertical, a = .36) {
  const g = vertical ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, `rgba(44,16,30,${a})`); g.addColorStop(1, 'rgba(44,16,30,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

// ---------- 空・雲・山 ----------
function sky(ctx, w, h, rng, hor) {
  const g = ctx.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, hsl(C.sky0)); g.addColorStop(.55, hsl(C.skyM)); g.addColorStop(1, hsl(C.sky1));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  for (let i = 0; i < w * h / 1400; i++) {
    const x = rng() * w, y = rng() * hor, t = y / hor, c = t < .55 ? C.sky0.map((v, k) => lerp(v, C.skyM[k], t / .55)) : [lerp(200, 40, (t - .55) / .45), 62, lerp(74, 88, (t - .55) / .45)];
    ctx.strokeStyle = hsl(c, (rng() - .5) * 7, .16 + rng() * .2); ctx.lineWidth = 10 + rng() * 22; const l = 50 + rng() * 120;
    ctx.beginPath(); ctx.moveTo(x - l / 2, y); ctx.lineTo(x + l / 2, y + (rng() - .5) * 10); ctx.stroke();
  }
}
function cloud(ctx, x, y, s, rng) {
  const pts = [];
  for (let i = 0; i < 30; i++) { const gx = (rng() + rng() + rng() - 1.5) * s * 1.35, k = 1 - Math.min(1, Math.abs(gx) / (s * 2)); pts.push([x + gx, y - Math.abs(rng() + rng() - 1) * s * .7 * k - s * .05, s * (.15 + rng() * .24) * (.5 + .5 * k)]); }
  ctx.save(); ctx.filter = 'blur(6px)';
  ctx.fillStyle = hsl(C.cloudD, 4); for (const p of pts) { ctx.beginPath(); ctx.arc(p[0] + s * .02, p[1] + s * .06, p[2], 0, 7); ctx.fill(); }
  ctx.fillStyle = hsl(C.cloud); for (const p of pts) { ctx.beginPath(); ctx.arc(p[0] - s * .03, p[1] - s * .04, p[2] * .9, 0, 7); ctx.fill(); }
  ctx.fillStyle = hsl([44, 80, 98], 0, .8); for (const p of pts) if (rng() < .5) { ctx.beginPath(); ctx.arc(p[0] - s * .08, p[1] - s * .1, p[2] * .5, 0, 7); ctx.fill(); }
  ctx.restore();
}
function hills(ctx, w, yTop, yBot, col, rng, amp = 40) {
  const pts = [[-10, yBot]], a = rng() * 9, b = rng() * 9;
  for (let x = -10; x <= w + 10; x += 30) pts.push([x, yTop + Math.sin(x / 190 + a) * amp + Math.sin(x / 67 + b) * amp * .35]);
  pts.push([w + 10, yBot]);
  paint(ctx, pts, col, rng, { dir: .2, len: 70, wid: 18, vary: 6, edge: false, amp: 3, grad: [0, yTop - amp, 0, yBot, 6, -4] });
}
function backdrop(w, h, rng, o = {}) {
  const c = mk(w, h), x = c.getContext('2d'), hor = o.hor ?? h * .86;
  sky(x, w, h, rng, hor);
  for (const cl of (o.clouds ?? [[w * .2, h * .2, 170], [w * .82, h * .36, 150], [w * .45, h * .62, 120]])) cloud(x, cl[0], cl[1], cl[2], rng);
  hills(x, w, hor - 90, h, C.hillF, rng, 36); hills(x, w, hor - 20, h, C.hillN, rng, 22);
  if (o.ground) paint(x, R(-5, o.ground, w + 10, h - o.ground + 5), C.gravel, rng, { dir: 0, len: 80, wid: 16, edge: false, grad: [0, o.ground, 0, h, 8, -8] });
  if (o.far) for (const f of o.far) { x.fillStyle = hsl(C.steel, 14, .55); x.fillRect(f[0], f[1], f[2], f[3]); }
  const d = mk(w, h), dx = d.getContext('2d'); dx.filter = `blur(${o.blur ?? 4}px)`; dx.drawImage(c, 0, 0); dx.filter = 'none'; dx.globalAlpha = .35; dx.drawImage(c, 0, 0);
  return d;
}

// ---------- 鋼材の部品 ----------
function column(ctx, rng, x, y, w, h) {
  paint(ctx, R(x, y, w, h), C.steel, rng, { dir: Math.PI / 2, len: 110, wid: 18, grad: [x, 0, x + w, 0, 9, -9] });
  hl(ctx, rng, x + 5, y, x + 5, y + h, 5, .6);
  ctx.save(); const g = ctx.createLinearGradient(x + w - w * .22, 0, x + w, 0); g.addColorStop(0, 'rgba(44,16,30,0)'); g.addColorStop(1, 'rgba(44,16,30,.3)'); ctx.fillStyle = g; ctx.fillRect(x + w - w * .22, y, w * .22, h); ctx.restore();
}
function hbeam(ctx, rng, x0, x1, yT, d, tf, fx0 = x0, fx1 = x1) {
  paint(ctx, R(x0, yT + tf, x1 - x0, d - 2 * tf), C.steelD, rng, { dir: 0, len: 110, wid: 18, grad: [0, yT, 0, yT + d, -5, 3] });
  shade(ctx, x0, yT + tf, x1 - x0, Math.min(110, d * .3), true);
  paint(ctx, R(fx0, yT, fx1 - fx0, tf), [14, 54, 54], rng, { dir: 0, len: 120, wid: 10, vary: 4 });
  paint(ctx, R(fx0, yT + d - tf, fx1 - fx0, tf), [14, 54, 52], rng, { dir: 0, len: 120, wid: 10, vary: 4 });
  hl(ctx, rng, fx0, yT + 4, fx1, yT + 4, 4, .7); hl(ctx, rng, fx0, yT + d - tf + 4, fx1, yT + d - tf + 4, 3.5, .55);
}
function hex(ctx, x, y, r, rot = 0) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; i ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); }
function bolt(ctx, rng, x, y, r) {
  const rot = rng() * 1.05;
  ctx.save();
  ctx.fillStyle = 'rgba(40,14,26,.38)'; ctx.beginPath(); ctx.arc(x + r * .3, y + r * .36, r * 1.25, 0, 7); ctx.fill();
  ctx.fillStyle = hsl(C.bolt, 22); ctx.beginPath(); ctx.arc(x, y, r * 1.28, 0, 7); ctx.fill(); ctx.strokeStyle = hsl(C.line, 0, .55); ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = hsl(C.bolt, 4); hex(ctx, x, y, r, rot); ctx.fill(); ctx.strokeStyle = hsl(C.line, 0, .75); ctx.lineWidth = 1.8; ctx.stroke();
  ctx.fillStyle = hsl(C.bolt, 30, .85); ctx.beginPath(); ctx.arc(x - r * .2, y - r * .24, r * .5, 0, 7); ctx.fill();
  ctx.fillStyle = hsl(C.bolt, -6); ctx.beginPath(); ctx.arc(x + r * .04, y + r * .04, r * .4, 0, 7); ctx.fill();
  ctx.fillStyle = hsl([40, 60, 94], 0, .9); ctx.beginPath(); ctx.arc(x - r * .32, y - r * .36, r * .15, 0, 7); ctx.fill();
  ctx.restore();
}
function boltSide(ctx, rng, x, yHead, yNut, up = true, s = 1) {
  // 側面から見たボルト: 頭 (yHead 側) とナット+ねじ先 (yNut 側)
  const d = up ? -1 : 1, bw = 34 * s, hh = 20 * s;
  const rect = (rx, ry, rw, rh, dl) => { ctx.fillStyle = hsl(C.bolt, dl); ctx.fillRect(rx, Math.min(ry, ry + rh), rw, Math.abs(rh)); ctx.strokeStyle = hsl(C.line, 0, .7); ctx.lineWidth = 1.6; ctx.strokeRect(rx, Math.min(ry, ry + rh), rw, Math.abs(rh)); };
  rect(x - bw * .62, yHead, bw * 1.24, d * 5 * s, 20); rect(x - bw / 2, yHead + d * 5 * s, bw, d * hh, 6);
  ctx.fillStyle = hsl(C.bolt, 30, .8); ctx.fillRect(x - bw / 2 + 3, Math.min(yHead + d * 5 * s, yHead + d * (5 * s + hh)) + 2, bw * .3, hh - 4);
  rect(x - bw * .62, yNut, bw * 1.24, -d * 5 * s, 20); rect(x - bw / 2, yNut - d * 5 * s, bw, -d * hh * 1.05, 2); rect(x - bw * .22, yNut - d * (5 * s + hh * 1.05), bw * .44, -d * 13 * s, 14);
}
function weld(ctx, rng, x0, y0, x1, y1, w = 12) {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (w * .55)));
  ctx.save();
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = lerp(x0, x1, t) + (rng() - .5) * w * .15, y = lerp(y0, y1, t) + (rng() - .5) * w * .15;
    ctx.fillStyle = hsl(C.weld, (rng() - .5) * 14 - 4); ctx.beginPath(); ctx.arc(x, y, w * (.48 + rng() * .14), 0, 7); ctx.fill();
    ctx.strokeStyle = hsl(C.line, 0, .32); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = hsl([42, 50, 92], 0, .5); ctx.beginPath(); ctx.arc(x - w * .16, y - w * .18, w * .17, 0, 7); ctx.fill();
  }
  ctx.restore();
}
function grassTufts(ctx, rng, x0, x1, y, n, s = 1) {
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, rng()), h = (18 + rng() * 46) * s, b = (rng() - .5) * 26 * s; ctx.strokeStyle = hsl(C.grass, (rng() - .5) * 22, .85); ctx.lineWidth = (2 + rng() * 3.5) * s; ctx.beginPath(); ctx.moveTo(x, y + rng() * 8); ctx.quadraticCurveTo(x + b * .3, y - h * .6, x + b, y - h); ctx.stroke(); }
  ctx.restore();
}

// ---------- 桑原フィルタ (絵画化) ----------
function kuwahara(c, r, mix = .22) {
  const ctx = c.getContext('2d'), w = c.width, h = c.height, im = ctx.getImageData(0, 0, w, h), d = im.data, w1 = w + 1, n = w1 * (h + 1);
  const S = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)];
  for (let y = 0; y < h; y++) {
    let a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, r0 = d[i], g0 = d[i + 1], b0 = d[i + 2], l = .299 * r0 + .587 * g0 + .114 * b0;
      a0 += r0; a1 += g0; a2 += b0; a3 += l; a4 += l * l;
      const j = (y + 1) * w1 + x + 1, u = j - w1;
      S[0][j] = S[0][u] + a0; S[1][j] = S[1][u] + a1; S[2][j] = S[2][u] + a2; S[3][j] = S[3][u] + a3; S[4][j] = S[4][u] + a4;
    }
  }
  const out = new Uint8ClampedArray(d.length), q = [[-r, -r, 0, 0], [0, -r, r, 0], [-r, 0, 0, r], [0, 0, r, r]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let best = 1e18, br = 0, bg = 0, bb = 0;
    for (let k = 0; k < 4; k++) {
      const x0 = Math.max(0, x + q[k][0]), y0 = Math.max(0, y + q[k][1]), x1 = Math.min(w - 1, x + q[k][2]) + 1, y1 = Math.min(h - 1, y + q[k][3]) + 1;
      const A = y0 * w1 + x0, B = y0 * w1 + x1, Cc = y1 * w1 + x0, D = y1 * w1 + x1, cnt = (x1 - x0) * (y1 - y0);
      const m = (S[3][D] - S[3][B] - S[3][Cc] + S[3][A]) / cnt, v = (S[4][D] - S[4][B] - S[4][Cc] + S[4][A]) / cnt - m * m;
      if (v < best) { best = v; br = (S[0][D] - S[0][B] - S[0][Cc] + S[0][A]) / cnt; bg = (S[1][D] - S[1][B] - S[1][Cc] + S[1][A]) / cnt; bb = (S[2][D] - S[2][B] - S[2][Cc] + S[2][A]) / cnt; }
    }
    const i = (y * w + x) * 4; out[i] = br * (1 - mix) + d[i] * mix; out[i + 1] = bg * (1 - mix) + d[i + 1] * mix; out[i + 2] = bb * (1 - mix) + d[i + 2] * mix; out[i + 3] = 255;
  }
  ctx.putImageData(new ImageData(out, w, h), 0, 0);
}

// ---------- 6つの場面 ----------
const shots = [];
const pushCam = (cw, ch, s0, s1) => t => { const sw = lerp(s0, s1, ease(t / SHOT)); return { sx: (cw - sw) / 2, sy: (ch - sw * H / W) / 2, sw }; };

function buildWhole() {
  const rng = rngf(11), cw = 1080, ch = 2400, c = mk(cw, ch), x = c.getContext('2d');
  sky(x, cw, ch, rng, 1700);
  for (const cl of [[250, 330, 150], [840, 210, 190], [610, 640, 110], [110, 930, 130], [950, 1080, 150], [470, 1290, 90]]) cloud(x, cl[0], cl[1], cl[2], rng);
  hills(x, cw, 1560, 1800, C.hillF, rng, 44); hills(x, cw, 1650, 1800, C.hillN, rng, 26);
  for (let i = 0; i < 26; i++) { const bx = -20 + i * 44 + rng() * 14, bw = 30 + rng() * 22, bh = 22 + rng() * 30, by = 1742 - bh; paint(x, R(bx, by, bw, bh), [30 + rng() * 20, 22, 80], rng, { dens: 300, len: 18, wid: 6, edgeA: .25 }); paint(x, [[bx - 4, by], [bx + bw / 2, by - 14 - rng() * 8], [bx + bw + 4, by]], rng() < .5 ? [14, 45, 55] : [215, 22, 50], rng, { dens: 300, len: 14, wid: 5, edgeA: .25 }); }
  paint(x, R(-5, 1740, cw + 10, 665), C.gravel, rng, { dir: 0, len: 90, wid: 18, edge: false, grad: [0, 1740, 0, 2400, 9, -6] });
  for (let i = 0; i < 900; i++) { x.fillStyle = hsl(C.gravel, (rng() - .5) * 26, .5); const gy = 1750 + rng() * 650; x.beginPath(); x.ellipse(rng() * cw, gy, 2 + rng() * 5 * (gy - 1700) / 500, 1.5 + rng() * 2.5, 0, 0, 7); x.fill(); }
  const cols = [130, 403, 677, 950], lev = [520, 860, 1200, 1540], base = 1880;
  x.save(); x.fillStyle = 'rgba(50,30,60,.16)'; x.beginPath(); x.moveTo(115, 1926); x.lineTo(965, 1926); x.lineTo(1120, 2010); x.lineTo(270, 2010); x.fill(); x.restore();
  paint(x, R(80, base, 920, 46), C.conc, rng, { dir: 0, len: 60, wid: 10, grad: [0, base, 0, base + 46, 8, -8] });
  for (let k = 0; k < 4; k++) { const yT = lev[k], yB = k < 3 ? lev[k + 1] : base; for (const cx of [403, 677]) { const dx = 540 - cx, dy = yT - yB, L = Math.hypot(dx, dy), nx = -dy / L * 9, ny = dx / L * 9; paint(x, [[cx + nx, yB + ny], [540 + nx, yT + ny], [540 - nx, yT - ny], [cx - nx, yB - ny]], C.steelD, rng, { dens: 260, len: 40, wid: 8, dir: Math.atan2(dy, dx), vary: 5, edgeA: .4 }); } }
  for (const y of lev) { paint(x, R(130, y - 18, 820, 36), C.steel, rng, { dir: 0, len: 80, wid: 9, dens: 260, grad: [0, y - 18, 0, y + 18, 8, -8] }); hl(x, rng, 130, y - 14, 950, y - 14, 3, .7); }
  for (const cx of cols) { paint(x, R(cx - 16, 500, 32, base - 500), C.steel, rng, { dir: Math.PI / 2, len: 80, wid: 9, dens: 260, grad: [cx - 16, 0, cx + 16, 0, 10, -10] }); hl(x, rng, cx - 12, 500, cx - 12, base, 3, .7); paint(x, R(cx - 30, base - 8, 60, 8), C.plate, rng, { dens: 200, len: 12, wid: 4 }); }
  for (let i = 0; i < 4; i++) { const by = 2150 - i * 46; paint(x, R(30 + i * 8, by, 300 - i * 10, 34), C.steel, rng, { dir: 0, len: 70, wid: 9, dens: 300, grad: [0, by, 0, by + 34, 8, -8] }); hl(x, rng, 34 + i * 8, by + 4, 320 - i * 2, by + 4, 3, .6); if (i < 3) for (const tx of [70, 270]) paint(x, R(tx, by - 12, 34, 12), [32, 40, 50], rng, { dens: 200, len: 10, wid: 4 }); }
  grassTufts(x, rng, 0, 380, 2215, 70, 1.3); grassTufts(x, rng, 780, 1080, 2330, 60, 1.6); grassTufts(x, rng, 0, 1080, 2400, 120, 2);
  kuwahara(c, 3);
  const nodes = []; for (const y of [...lev, base]) for (const cx of cols) nodes.push([cx, y]); nodes.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const birds = Array.from({ length: 6 }, () => [rng() * 260, 360 + rng() * 120, .8 + rng() * .5, rng() * 6]);
  shots.push({
    bg: c, cam: t => ({ sx: 0, sy: lerp(0, 480, ease(t / SHOT)), sw: 1080 }), glints: [],
    over(ctx, t, X, Y, k) {
      ctx.save(); ctx.strokeStyle = 'rgba(40,36,52,.85)'; ctx.lineCap = 'round'; ctx.lineWidth = 3.5;
      for (const b of birds) { const bx = X(-280 + b[0] + t * 330 * b[2]), by = Y(b[1] + Math.sin(t * 1.3 + b[3]) * 16), f = Math.sin(t * 11 + b[3]) * 9; ctx.beginPath(); ctx.moveTo(bx - 15, by - f); ctx.quadraticCurveTo(bx - 6, by - 2, bx, by + 2); ctx.quadraticCurveTo(bx + 6, by - 2, bx + 15, by - f); ctx.stroke(); }
      ctx.restore();
      nodes.forEach((p, i) => { const a = clamp((t - 1.1 - i * .075) / .25); if (a <= 0) return; const r = (15 + 12 * (1 - a) + Math.sin(t * 5 + i) * 1.5) * k; ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(X(p[0]), Y(p[1]), 0, X(p[0]), Y(p[1]), r * 2.6); g.addColorStop(0, `rgba(255,246,214,${.95 * a})`); g.addColorStop(.35, `rgba(255,226,150,${.6 * a})`); g.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(p[0]), Y(p[1]), r * 2.6, 0, 7); ctx.fill(); ctx.restore(); });
    },
    caption: ['鉄骨の建物は、', 'つなぎ目でできている'], labels: [], tags: [],
  });
}

function buildBeamColumn() {
  const rng = rngf(22), cw = 1300, ch = 2100, c = mk(cw, ch), x = c.getContext('2d');
  x.drawImage(backdrop(cw, ch, rng, { far: [[60, 0, 26, 2100], [1215, 0, 26, 2100], [60, 300, 1180, 24], [60, 1700, 1180, 24]] }), 0, 0);
  const yT = 762, d = 512, tf = 30;
  hbeam(x, rng, -20, 500, yT, d, tf, -20, 465); hbeam(x, rng, 800, 1320, yT, d, tf, 835, 1320);
  // スカラップ (ウェブの隅の切欠き)
  const scal = (cx, cy, a0) => { x.save(); x.fillStyle = hsl([204, 46, 78]); x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, 46, a0, a0 + Math.PI / 2); x.closePath(); x.fill(); x.strokeStyle = hsl(C.line, 0, .6); x.lineWidth = 2.4; x.beginPath(); x.arc(cx, cy, 46, a0, a0 + Math.PI / 2); x.stroke(); x.restore(); };
  scal(500, 795, Math.PI / 2); scal(500, 1241, Math.PI); scal(800, 795, 0); scal(800, 1241, -Math.PI / 2);
  column(x, rng, 500, -20, 300, 2140);
  for (const y of [756, 1238]) { paint(x, R(465, y, 370, 42), C.plate, rng, { dir: 0, len: 90, wid: 10, grad: [0, y, 0, y + 42, 9, -7] }); hl(x, rng, 468, y + 5, 832, y + 5, 4, .8); weld(x, rng, 503, y - 2, 797, y - 2, 8); weld(x, rng, 503, y + 44, 797, y + 44, 8); }
  for (const y of [762, 1244]) { weld(x, rng, 461, y + 2, 461, y + 28, 15); weld(x, rng, 839, y + 2, 839, y + 28, 15); }
  weld(x, rng, 497, 848, 497, 1190, 9); weld(x, rng, 803, 848, 803, 1190, 9);
  kuwahara(c, 4);
  shots.push({
    bg: c, cam: pushCam(cw, ch, 1180, 1090), glints: [[461, 777], [839, 777], [461, 1259], [839, 1259]],
    caption: ['柱梁接合部'], tags: [['柱', 650, 440], ['梁', 1090, 1020], ['梁', 210, 1020]],
    labels: [{ s: 'ダイアフラム', tx: 960, ty: 610, px: 818, py: 772, t0: .9 }, { s: '溶接', tx: 290, ty: 1440, px: 461, py: 1262, t0: 1.5 }],
  });
}

function buildBeamSplice() {
  const rng = rngf(33), cw = 1500, ch = 1920, c = mk(cw, ch), x = c.getContext('2d');
  x.drawImage(backdrop(cw, ch, rng, { clouds: [[300, 300, 170], [1150, 420, 180], [700, 1500, 130]], far: [[1380, 0, 28, 1920]] }), 0, 0);
  const yT = 680, d = 560, tf = 36;
  hbeam(x, rng, -20, 1520, yT, d, tf);
  x.fillStyle = hsl(C.line, 4, .85); x.fillRect(746, yT, 8, d);
  // フランジの添板 (外側・内側) と側面から見たボルト
  for (const [yo, yi, up] of [[yT - 28, yT + tf, true], [yT + d, yT + d - tf - 24, false]]) {
    paint(x, R(430, yo, 640, 28), C.plate, rng, { dir: 0, len: 90, wid: 9, grad: [0, yo, 0, yo + 28, 9, -6] }); hl(x, rng, 434, yo + 4, 1066, yo + 4, 3.5, .8);
    paint(x, R(430, yi, 640, 24), C.plate, rng, { dir: 0, len: 90, wid: 9, vary: 5 });
    for (const bx of [478, 556, 634, 706, 794, 866, 944, 1022]) up ? boltSide(x, rng, bx, yo, yi + 24, true) : boltSide(x, rng, bx, yo + 28, yi, false);
  }
  // ウェブの添板とボルト
  x.fillStyle = 'rgba(40,14,26,.3)'; x.fillRect(630, 812, 260, 320);
  paint(x, R(620, 800, 260, 320), C.plate, rng, { dir: Math.PI / 2, len: 90, wid: 14, grad: [620, 800, 880, 1120, 9, -5] }); hl(x, rng, 624, 804, 876, 804, 4, .8); hl(x, rng, 624, 804, 624, 1116, 4, .6);
  const wb = []; for (const by of [846, 920, 994, 1068]) for (const bx of [662, 712, 788, 838]) { bolt(x, rng, bx, by, 17); wb.push([bx, by]); }
  kuwahara(c, 4);
  shots.push({
    bg: c, cam: t => ({ sx: lerp(0, 420, ease(t / SHOT)), sy: 0, sw: 1080 }), glints: [...wb.filter((_, i) => i % 3 == 0), [478, 640], [706, 640], [944, 640]],
    caption: ['梁継手'], tags: [['梁', 1230, 960]],
    labels: [{ s: '高力ボルト', tx: 600, ty: 440, px: 634, py: 632, t0: .9 }, { s: '添板', tx: 1010, ty: 1420, px: 852, py: 1104, t0: 1.5 }],
  });
}

function buildBrace() {
  const rng = rngf(44), cw = 1300, ch = 2100, c = mk(cw, ch), x = c.getContext('2d');
  x.drawImage(backdrop(cw, ch, rng, { clouds: [[260, 240, 150], [1050, 1300, 170], [640, 1650, 130]] }), 0, 0);
  hbeam(x, rng, -20, 1320, 500, 300, 28);
  for (const sx of [556, 732]) { paint(x, R(sx, 528, 12, 244), C.steel, rng, { dens: 200, len: 40, wid: 6, dir: Math.PI / 2 }); hl(x, rng, sx + 2, 530, sx + 2, 770, 2.5, .6); }
  x.fillStyle = 'rgba(40,14,26,.28)'; x.beginPath(); x.moveTo(292, 812); x.lineTo(1032, 812); x.lineTo(1032, 852); x.lineTo(832, 1152); x.lineTo(492, 1152); x.lineTo(292, 852); x.fill();
  paint(x, [[280, 800], [1020, 800], [1020, 840], [820, 1140], [480, 1140], [280, 840]], C.plate, rng, { dir: Math.PI / 2, len: 100, wid: 16, grad: [280, 800, 1020, 1140, 10, -6] });
  hl(x, rng, 284, 806, 1016, 806, 4, .7); weld(x, rng, 286, 800, 1014, 800, 10);
  const bp = [];
  for (const sgn of [-1, 1]) {
    const ox = 650 + sgn * 40, oy = 870, ang = sgn < 0 ? Math.atan2(.78, -.62) : Math.atan2(.78, .62);
    x.save(); x.translate(ox, oy); x.rotate(ang);
    x.fillStyle = 'rgba(40,14,26,.25)'; x.fillRect(4, -40 + 10 * sgn * -1, 1700, 92);
    paint(x, R(0, -46, 1700, 92), C.steel, rng, { dir: 0, len: 120, wid: 14, grad: [0, -46, 0, 46, sgn < 0 ? -6 : 8, sgn < 0 ? 8 : -6] });
    paint(x, R(0, -27, 1700, 54), C.steelD, rng, { dir: 0, len: 120, wid: 12, vary: 5, edgeA: .3 });
    hl(x, rng, 2, sgn < 0 ? 42 : -42, 1700, sgn < 0 ? 42 : -42, 4, .7);
    for (const s of [52, 142, 232]) { bolt(x, rng, s, 0, 18); bp.push([ox + Math.cos(ang) * s, oy + Math.sin(ang) * s]); }
    x.restore();
  }
  kuwahara(c, 4);
  shots.push({
    bg: c, cam: pushCam(cw, ch, 1180, 1090), glints: bp,
    caption: ['ブレース接合部'], tags: [['梁', 300, 650]],
    labels: [{ s: 'ガセットプレート', tx: 650, ty: 1330, px: 650, py: 1100, t0: .9 }, { s: 'ブレース', tx: 900, ty: 1600, px: 1100, py: 1410, t0: 1.5 }],
  });
}

function buildColumnSplice() {
  const rng = rngf(55), cw = 1300, ch = 2100, c = mk(cw, ch), x = c.getContext('2d');
  x.drawImage(backdrop(cw, ch, rng, { clouds: [[240, 520, 170], [1060, 300, 150], [1010, 1500, 140]], far: [[90, 0, 26, 2100], [90, 1480, 420, 24], [800, 380, 520, 24]] }), 0, 0);
  column(x, rng, 490, -20, 320, 2140);
  x.fillStyle = hsl(C.line, 2, .9); x.fillRect(490, 992, 320, 16);
  hl(x, rng, 492, 989, 808, 989, 2.5, .5); hl(x, rng, 492, 1011, 808, 1011, 2, .35, C.line);
  kuwahara(c, 4);
  const beads = [], sp = rngf(56); for (let bx = 496; bx <= 806; bx += 7) beads.push([bx + (sp() - .5) * 2, 1000 + (sp() - .5) * 2.5, 10.5 + sp() * 2.5, (sp() - .5) * 12]);
  const sparks = Array.from({ length: 90 }, (_, i) => ({ b: .6 + i * 2.5 / 90, vx: (sp() - .5) * 520, vy: -120 - sp() * 380, life: .35 + sp() * .45 }));
  const arcX = t => lerp(496, 806, clamp((t - .6) / 2.5));
  shots.push({
    bg: c, cam: pushCam(cw, ch, 1180, 1090), glints: [],
    over(ctx, t, X, Y, k) {
      const ax = arcX(t), on = t > .6 && t < 3.1;
      for (const b of beads) { if (b[0] > ax) break; const hot = clamp(1 - (ax - b[0]) / 150) * (on ? 1 : clamp(1 - (t - 3.1) / .6)); ctx.fillStyle = `hsl(${lerp(32, 28, hot)},${lerp(26, 95, hot)}%,${lerp(64, 70, hot) + b[3] * (1 - hot)}%)`; ctx.beginPath(); ctx.arc(X(b[0]), Y(b[1]), b[2] * k, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(50,25,30,.3)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.fillStyle = 'rgba(255,246,225,.45)'; ctx.beginPath(); ctx.arc(X(b[0] - 3), Y(b[1] - 3.5), 2.4 * k, 0, 7); ctx.fill(); }
      if (!on) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fl = .75 + .25 * Math.sin(t * 61) * Math.sin(t * 37), r = 190 * k * fl, g = ctx.createRadialGradient(X(ax), Y(1000), 0, X(ax), Y(1000), r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.12, 'rgba(210,235,255,.85)'); g.addColorStop(.4, 'rgba(120,180,255,.25)'); g.addColorStop(1, 'rgba(90,150,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(ax), Y(1000), r, 0, 7); ctx.fill();
      ctx.lineCap = 'round';
      for (const s of sparks) { const a = t - s.b; if (a < 0 || a > s.life) continue; const bx = arcX(s.b), px = bx + s.vx * a, py = 1000 + s.vy * a + 900 * a * a, qx = bx + s.vx * (a - .03), qy = 1000 + s.vy * (a - .03) + 900 * (a - .03) * (a - .03); ctx.strokeStyle = `rgba(255,${190 + 50 * (1 - a / s.life) | 0},110,${1 - a / s.life})`; ctx.lineWidth = 3.2 * k; ctx.beginPath(); ctx.moveTo(X(qx), Y(qy)); ctx.lineTo(X(px), Y(py)); ctx.stroke(); }
      ctx.restore();
    },
    caption: ['柱継手'], tags: [['上の柱', 650, 560], ['下の柱', 650, 1480]],
    labels: [{ s: '完全溶込み溶接', tx: 650, ty: 1250, px: 650, py: 1016, t0: 1.7 }],
  });
}

function buildColumnBase() {
  const rng = rngf(66), cw = 1300, ch = 2100, c = mk(cw, ch), x = c.getContext('2d');
  x.drawImage(backdrop(cw, ch, rng, { hor: 1290, ground: 1290, clouds: [[230, 330, 180], [1080, 620, 160], [300, 900, 110]], far: [[1150, 0, 24, 1300]] }), 0, 0);
  // 基礎梁 (コンクリート)
  paint(x, R(-20, 1350, 1340, 380), C.conc, rng, { dir: .1, len: 70, wid: 16, spread: 2.5, grad: [0, 1350, 0, 1730, 6, -9] });
  paint(x, [[-20, 1350], [1320, 1350], [1320, 1318], [-20, 1318]], C.conc, rng, { dir: 0, len: 90, wid: 10, vary: 4, grad: [0, 1318, 0, 1350, 16, 10], edgeA: .3 });
  for (let i = 0; i < 260; i++) { x.fillStyle = hsl(C.conc, (rng() - .5) * 30, .4); x.beginPath(); x.arc(rng() * 1300, 1360 + rng() * 360, 1.5 + rng() * 3.5, 0, 7); x.fill(); }
  paint(x, R(-20, 1730, 1340, 380), C.gravel, rng, { dir: 0, len: 90, wid: 18, edge: false, grad: [0, 1730, 0, 2100, 2, -10] });
  shade(x, -20, 1730, 1340, 60, true, .3);
  // 基礎梁の中のアンカーボルト (見えない部分を淡く)
  x.save(); x.setLineDash([16, 12]); x.strokeStyle = 'rgba(70,60,80,.38)'; x.lineWidth = 5;
  for (const ax of [445, 855]) { x.beginPath(); x.moveTo(ax, 1352); x.lineTo(ax, 1640); x.stroke(); x.strokeRect(ax - 34, 1640, 68, 16); }
  x.restore();
  // モルタル・ベースプレート・柱
  paint(x, [[425, 1318], [875, 1318], [890, 1350], [410, 1350]], C.mortar, rng, { dens: 300, len: 40, wid: 8, dir: 0, vary: 4, edgeA: .35 });
  x.fillStyle = 'rgba(40,14,26,.22)'; x.beginPath(); x.moveTo(900, 1318); x.lineTo(1010, 1350); x.lineTo(890, 1350); x.fill();
  column(x, rng, 520, -20, 260, 1300);
  paint(x, R(395, 1276, 510, 42), C.plate, rng, { dir: 0, len: 100, wid: 10, grad: [0, 1276, 0, 1318, 10, -7] }); hl(x, rng, 399, 1281, 901, 1281, 4.5, .85);
  weld(x, rng, 512, 1268, 512, 1272, 16); weld(x, rng, 788, 1268, 788, 1272, 16); weld(x, rng, 528, 1272, 772, 1272, 9);
  for (const ax of [445, 855]) {
    x.fillStyle = hsl(C.bolt, 14); x.fillRect(ax - 11, 1160, 22, 116); x.strokeStyle = hsl(C.line, 0, .6); x.lineWidth = 1.6; x.strokeRect(ax - 11, 1160, 22, 116);
    x.strokeStyle = hsl(C.line, 0, .4); x.lineWidth = 1.4; for (let ty = 1166; ty < 1210; ty += 7) { x.beginPath(); x.moveTo(ax - 11, ty + 3); x.lineTo(ax + 11, ty); x.stroke(); }
    for (const [ny, nh, nw, dl] of [[1266, 10, 64, 22], [1236, 30, 46, 4], [1206, 30, 46, 8]]) { x.fillStyle = hsl(C.bolt, dl); x.fillRect(ax - nw / 2, ny, nw, nh); x.strokeStyle = hsl(C.line, 0, .7); x.lineWidth = 1.6; x.strokeRect(ax - nw / 2, ny, nw, nh); x.fillStyle = hsl(C.bolt, 32, .8); x.fillRect(ax - nw / 2 + 3, ny + 2, nw * .28, nh - 4); }
  }
  grassTufts(x, rng, 0, 330, 1745, 60, 1.5); grassTufts(x, rng, 980, 1300, 1750, 55, 1.6); grassTufts(x, rng, 0, 1300, 2100, 130, 2.4);
  for (let i = 0; i < 500; i++) { x.fillStyle = hsl(C.gravel, (rng() - .5) * 28, .55); x.beginPath(); x.ellipse(rng() * 1300, 1760 + rng() * 340, 3 + rng() * 7, 2 + rng() * 4, 0, 0, 7); x.fill(); }
  kuwahara(c, 4);
  shots.push({
    bg: c, cam: pushCam(cw, ch, 1180, 1090), glints: [[445, 1221], [855, 1221], [560, 1281]],
    over(ctx, t, X, Y, k) {
      const p = ease(clamp((t - .4) / 2.6)), lx = lerp(1150, 985, p) + Math.sin(t * 3.2) * 46 * (1 - p), ly = lerp(380, 1308, p * p * .4 + p * .6), rot = Math.sin(t * 3.2) * 1.1 * (1 - p) + .3;
      ctx.save(); ctx.translate(X(lx), Y(ly)); ctx.rotate(rot); ctx.scale(k, k * (.55 + .45 * Math.abs(Math.cos(t * 2.4)) * (1 - p) + .0));
      ctx.fillStyle = 'hsl(38,72%,52%)'; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(0, -22, 32, 0); ctx.quadraticCurveTo(0, 20, -30, 0); ctx.fill(); ctx.strokeStyle = 'rgba(110,60,20,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(30, 0); ctx.stroke(); ctx.restore();
    },
    caption: ['柱脚'], tags: [['基礎梁', 650, 1545], ['柱', 650, 700]],
    labels: [{ s: 'アンカーボルト', tx: 300, ty: 1010, px: 445, py: 1190, t0: .9 }, { s: 'ベースプレート', tx: 925, ty: 1110, px: 880, py: 1292, t0: 1.5 }],
  });
}

// ---------- 合成 ----------
let grain, grainLo;
function buildGrain() {
  const r = rngf(7); grain = mk(W, H); const g = grain.getContext('2d'), im = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) { const v = 128 + (r() - .5) * 46; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } g.putImageData(im, 0, 0);
  const s = mk(W / 12, H / 12), sx = s.getContext('2d'), si = sx.createImageData(s.width, s.height);
  for (let i = 0; i < s.width * s.height; i++) { const v = 128 + (r() - .5) * 70; si.data[i * 4] = v + 4; si.data[i * 4 + 1] = v; si.data[i * 4 + 2] = v - 6; si.data[i * 4 + 3] = 255; } sx.putImageData(si, 0, 0);
  grainLo = mk(W, H); const gl = grainLo.getContext('2d'); gl.imageSmoothingQuality = 'high'; gl.filter = 'blur(6px)'; gl.drawImage(s, 0, 0, W, H);
}
function txt(ctx, s, x, y, size, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.font = `${size}px Klee`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(40,20,20,.45)'; ctx.shadowBlur = size * .18; ctx.shadowOffsetY = size * .05;
  ctx.strokeStyle = 'rgba(52,30,28,.92)'; ctx.lineWidth = size * .17; ctx.strokeText(s, x, y); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fffaf0'; ctx.fillText(s, x, y); ctx.restore();
}
const dustP = Array.from({ length: NSHOT }, (_, i) => { const r = rngf(900 + i); return Array.from({ length: 34 }, () => [r() * W, r() * H, (r() - .3) * 26, -8 - r() * 22, 2 + r() * 5, r() * 6]); });

function renderShot(ctx, i, t) {
  const s = shots[i], cam = s.cam(Math.min(t, SHOT)), k = W / cam.sw, sh = cam.sw * H / W;
  const X = x => (x - cam.sx) * k, Y = y => (y - cam.sy) * k;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(s.bg, cam.sx, cam.sy, cam.sw, sh, 0, 0, W, H);
  // 朝日の光の帯
  const bx = lerp(-500, W + 500, clamp((t - .4) / 2.4));
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.translate(bx, H / 2); ctx.rotate(.32);
  let g = ctx.createLinearGradient(-260, 0, 260, 0); g.addColorStop(0, 'rgba(255,248,225,0)'); g.addColorStop(.5, 'rgba(255,248,225,.62)'); g.addColorStop(1, 'rgba(255,248,225,0)'); ctx.fillStyle = g; ctx.fillRect(-260, -H, 520, 2 * H); ctx.restore();
  if (s.over) s.over(ctx, t, X, Y, k);
  // きらめき
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of s.glints) {
    const gx = X(p[0]), gy = Y(p[1]), tg = .4 + 2.4 * ((gx + 500) / (W + 1000)), a = clamp(1 - Math.abs(t - tg - .1) / .32); if (a <= 0) continue;
    const r = 70 * a * k; g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r); g.addColorStop(0, `rgba(255,252,235,${a})`); g.addColorStop(.3, `rgba(255,236,180,${.5 * a})`); g.addColorStop(1, 'rgba(255,230,160,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(255,250,230,${a})`; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(gx - r * 1.3, gy); ctx.lineTo(gx + r * 1.3, gy); ctx.moveTo(gx, gy - r * 1.3); ctx.lineTo(gx, gy + r * 1.3); ctx.stroke();
  }
  ctx.restore();
  // ただよう塵
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const d of dustP[i]) { const px = ((d[0] + d[2] * t) % W + W) % W, py = ((d[1] + d[3] * t + Math.sin(t * 1.2 + d[5]) * 8) % H + H) % H; ctx.fillStyle = `rgba(255,244,214,${.2 + .18 * Math.sin(t * 1.7 + d[5])})`; ctx.beginPath(); ctx.arc(px, py, d[4], 0, 7); ctx.fill(); }
  ctx.restore();
  // 左上からの光のにじみ・周辺減光・紙の質感
  ctx.save(); ctx.globalCompositeOperation = 'screen'; g = ctx.createRadialGradient(-60, 120, 0, -60, 120, 1500); g.addColorStop(0, 'rgba(255,236,190,.34)'); g.addColorStop(1, 'rgba(255,236,190,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; g = ctx.createRadialGradient(W / 2, H / 2, 700, W / 2, H / 2, 1250); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(196,186,206,1)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = .5; ctx.drawImage(grainLo, 0, 0); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .3; ctx.drawImage(grain, 0, 0); ctx.restore();
  // 文字
  for (const tg of s.tags) txt(ctx, tg[0], X(tg[1]), Y(tg[2]), 50, .92 * clamp((t - .5) / .4));
  for (const L of s.labels) {
    const a = clamp((t - L.t0) / .35); if (a <= 0) continue;
    const tx = X(L.tx), ty = Y(L.ty), px = X(L.px), py = Y(L.py), dy = py > ty ? 38 : -38, ex = lerp(tx, px, a), ey = lerp(ty + dy, py, a);
    ctx.save(); ctx.globalAlpha = a; ctx.lineCap = 'round';
    for (const [col, lw] of [['rgba(52,30,28,.9)', 9], ['#fffaf0', 4.5]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(tx, ty + dy); ctx.lineTo(ex, ey); ctx.stroke(); }
    ctx.fillStyle = 'rgba(52,30,28,.9)'; ctx.beginPath(); ctx.arc(ex, ey, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(ex, ey, 7.5, 0, 7); ctx.fill(); ctx.restore();
    txt(ctx, L.s, tx, ty, 58, a);
  }
  const ca = clamp((t - .15) / .4), n = s.caption.length;
  s.caption.forEach((line, j) => txt(ctx, line, W / 2, (n > 1 ? 1500 : 1620) + j * 118 + (1 - ease(ca)) * 24, n > 1 ? 92 : 112, ca));
}

let A, B, main;
function renderFrame(f) {
  const T = f / FPS, i = Math.min(NSHOT - 1, Math.floor(T / SHOT)), t = T - i * SHOT, XF = .35;
  if (i > 0 && t < XF) { renderShot(B.getContext('2d'), i - 1, SHOT + t); renderShot(A.getContext('2d'), i, t); main.globalAlpha = 1; main.drawImage(B, 0, 0); main.globalAlpha = ease(t / XF); main.drawImage(A, 0, 0); main.globalAlpha = 1; }
  else renderShot(main, i, t);
  const fo = clamp((T - (SHOT * NSHOT - .5)) / .5), fi = clamp(1 - T / .4);
  if (fo > 0 || fi > 0) { main.fillStyle = `rgba(255,248,232,${Math.max(ease(fo), ease(fi))})`; main.fillRect(0, 0, W, H); }
}

(async () => {
  await document.fonts.load('60px Klee', '柱梁接合部');
  main = document.getElementById('c').getContext('2d'); A = mk(W, H); B = mk(W, H);
  buildGrain(); buildWhole(); buildBeamColumn(); buildBeamSplice(); buildBrace(); buildColumnSplice(); buildColumnBase();
  renderFrame(0); window.ready = true;
})();
