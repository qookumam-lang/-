/* 街の小物。一つずつ実物の寸法で組む（m）。どれも (g, x, z, ry) に置き、正面は +z。
   K.props.<名前>(g, x, z, ry, o)。街では buildTown() が通り沿いに並べ、最後に素材ごとにまとめて描く */
(function () {
  const T = THREE, b = K.box, c = K.cyl, rod = K.rod, PI = Math.PI;
  const at = (g, x, z, ry) => { const q = new T.Group(); q.position.set(x, 0, z); q.rotation.y = ry || 0; g.add(q); return q; };
  const P = K.props = {};
  P.lights = [];                                  // 夕方・夜に灯る位置（街の光のにじみに使う）
  const lit = (x, z, ry, dz, y, k) => P.lights.push([x + Math.sin(ry || 0) * dz, y, z + Math.cos(ry || 0) * dz, k || 1]);

  // 街路灯（官庁街・大通り）: 鋼管柱 5.5m、腕を道路側へ出す
  P.lamp = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    c(q, 0.11, 0.35, 0, 0, 0, 'dsteel', { seg: 8, rt: 0.075 });
    c(q, 0.065, 5.3, 0, 0.3, 0, 'dsteel', { seg: 8, rt: 0.045 });
    rod(q, [0, 5.55, 0], [0, 5.75, 0.9], 0.035, 'dsteel');
    b(q, 0.22, 0.09, 0.55, 0, 5.68, 1.05, 'dsteel');
    b(q, 0.16, 0.02, 0.42, 0, 5.665, 1.05, 'shojip');
    lit(x, z, ry, 1.05, 5.6, 1.5);
    return q;
  };
  // 電柱（住宅街）: コンクリート柱 10m、腕金2段、がいし、柱上変圧器、街灯、番号札
  P.pole = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry); o = o || {};
    c(q, 0.17, 10, 0, 0, 0, 'conc', { seg: 10, rt: 0.11 });
    [9.4, 8.7].forEach((y, i) => {
      b(q, 1.7 - i * 0.3, 0.08, 0.08, 0, y, 0.13, 'greyd');
      [-1, 0, 1].forEach(e => c(q, 0.035, 0.14, e * (0.7 - i * 0.15), y + 0.08, 0.13, 'white', { seg: 6 }));
    });
    if (o.tr) { c(q, 0.27, 0.75, 0.38, 6.9, 0, 'grey', { seg: 10 }); b(q, 0.5, 0.06, 0.06, 0.2, 6.85, 0, 'greyd'); c(q, 0.05, 0.18, 0.38, 7.65, 0, 'white', { seg: 6 }); }
    rod(q, [0, 5.2, 0], [0, 5.5, 0.8], 0.025, 'greyd'); b(q, 0.14, 0.07, 0.4, 0, 5.46, 0.95, 'grey'); b(q, 0.1, 0.015, 0.3, 0, 5.45, 0.95, 'shojip');
    lit(x, z, ry, 0.95, 5.4, 1.2);
    b(q, 0.12, 0.3, 0.01, 0, 1.9, 0.165, 'yellow'); b(q, 0.2, 0.9, 0.012, 0, 0.5, 0.17, 'yellow'); [0.62, 0.92, 1.22].forEach(y => b(q, 0.2, 0.1, 0.014, 0, y, 0.17, 'black'));
    for (let y = 2.2; y < 8.3; y += 0.45) rod(q, [-0.22, y, 0], [0.22, y, 0], 0.009, 'greyd');
    return q;
  };
  // 電線: 柱から柱へ、たるませて3本＋通信線1本
  P.wires = (g, a, d) => {
    const n = 5, dx = d[0] - a[0], dz = d[1] - a[1], L = Math.hypot(dx, dz), px = -dz / L, pz = dx / L;
    [[-0.7, 9.52], [0, 9.52], [0.7, 9.52], [0, 6.2]].forEach(w => {
      for (let i = 0; i < n; i++) {
        const t0 = i / n, t1 = (i + 1) / n, s = t => (w[1] > 7 ? 0.55 : 0.8) * 4 * t * (1 - t);
        rod(g, [a[0] + dx * t0 + px * w[0], w[1] - s(t0), a[1] + dz * t0 + pz * w[0]], [a[0] + dx * t1 + px * w[0], w[1] - s(t1), a[1] + dz * t1 + pz * w[0]], w[1] > 7 ? 0.012 : 0.02, 'black').castShadow = false;
      }
    });
  };
  // ベンチ: 座3枚・背2枚の板、鋳物の脚
  P.bench = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    [-0.14, 0, 0.14].forEach(d => b(q, 1.6, 0.035, 0.11, 0, 0.42, d, 'wood'));
    [0.62, 0.78].forEach(y => b(q, 1.6, 0.11, 0.03, 0, y, -0.24, 'wood'));
    [-0.65, 0.65].forEach(e => { b(q, 0.05, 0.42, 0.4, e, 0, 0, 'dsteel'); b(q, 0.05, 0.5, 0.04, e, 0.42, -0.23, 'dsteel'); b(q, 0.05, 0.03, 0.42, e, 0.6, -0.02, 'dsteel'); });
    return q;
  };
  // 自動販売機: 幅1.0×高さ1.83×奥行0.7、見本の列、取出口、わきにリサイクル箱
  P.vending = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), col = (o && o.col) || 'white';
    b(q, 1.0, 1.83, 0.7, 0, 0.04, 0, col); b(q, 1.02, 0.04, 0.72, 0, 0, 0, 'black');
    b(q, 0.86, 0.78, 0.02, -0.03, 0.98, 0.35, 'black');
    [0, 1, 2].forEach(r => { b(q, 0.84, 0.015, 0.05, -0.03, 1.0 + r * 0.25, 0.33, 'white'); for (let i = 0; i < 9; i++) c(q, 0.03, 0.13, -0.4 + i * 0.092, 1.03 + r * 0.25, 0.335, ['red', 'blue', 'green', 'yellow', 'white', 'ochre'][(i * 7 + r * 3) % 6], { seg: 6 }); });
    b(q, 0.86, 0.06, 0.022, -0.03, 0.9, 0.35, 'grey');
    b(q, 0.1, 0.22, 0.022, 0.4, 0.62, 0.35, 'grey'); b(q, 0.06, 0.02, 0.03, 0.4, 0.74, 0.355, 'black');
    b(q, 0.6, 0.2, 0.022, -0.1, 0.22, 0.35, 'black'); b(q, 0.9, 0.16, 0.02, -0.03, 1.66, 0.35, 'shojip');
    lit(x, z, ry, 0.4, 1.3, 0.9);
    b(q, 0.42, 0.85, 0.4, 0.78, 0, -0.1, 'greyd'); [-0.09, 0.09].forEach(e => c(q, 0.055, 0.012, 0.78 + e, 0.66, 0.105, 'black', { seg: 8, rx: PI / 2 }));
    return q;
  };
  // 石灯籠（春日形）: 基礎・竿・中台・火袋・笠・宝珠
  P.toro = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), s = (o && o.s) || 1, m = 'granite';
    c(q, 0.34 * s, 0.14 * s, 0, 0, 0, m, { seg: 6 }); c(q, 0.27 * s, 0.1 * s, 0, 0.14 * s, 0, m, { seg: 6, rt: 0.2 * s });
    c(q, 0.105 * s, 0.86 * s, 0, 0.24 * s, 0, m, { seg: 10 }); c(q, 0.125 * s, 0.05 * s, 0, 0.62 * s, 0, m, { seg: 10 });
    c(q, 0.19 * s, 0.1 * s, 0, 1.1 * s, 0, m, { seg: 6, rt: 0.3 * s }); c(q, 0.3 * s, 0.05 * s, 0, 1.2 * s, 0, m, { seg: 6 });
    c(q, 0.2 * s, 0.3 * s, 0, 1.25 * s, 0, m, { seg: 6 }); b(q, 0.14 * s, 0.17 * s, 0.36 * s, 0, 1.31 * s, 0, 'shojip'); b(q, 0.36 * s, 0.17 * s, 0.14 * s, 0, 1.31 * s, 0, 'shojip');
    c(q, 0.46 * s, 0.2 * s, 0, 1.55 * s, 0, m, { seg: 6, rt: 0.1 * s }); c(q, 0.47 * s, 0.035 * s, 0, 1.535 * s, 0, m, { seg: 6 });
    lit(x, z, ry, 0, 1.4 * s, 0.7);
    c(q, 0.07 * s, 0.07 * s, 0, 1.75 * s, 0, m, { seg: 8 }); c(q, 0.085 * s, 0.14 * s, 0, 1.8 * s, 0, m, { seg: 8, rt: 0.01 });
    return q;
  };
  // 鳥居（明神鳥居）: 柱2本に貫・島木・笠木、根元は黒い根巻き
  P.torii = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), w = (o && o.w) || 5;
    [-1, 1].forEach(e => { c(q, 0.24, 4.6, e * w / 2, 0, 0, 'verm', { seg: 12, rt: 0.2, rz: -e * 0.035 }); c(q, 0.28, 0.5, e * w / 2, 0, 0, 'black', { seg: 12 }); c(q, 0.4, 0.14, e * w / 2, 0, 0, 'granite', { seg: 12 }); });
    b(q, w + 0.9, 0.24, 0.2, 0, 3.55, 0, 'verm'); b(q, 0.18, 0.62, 0.16, 0, 3.8, 0, 'verm');
    b(q, w + 1.7, 0.26, 0.34, 0, 4.45, 0, 'verm'); b(q, w + 2.1, 0.2, 0.44, 0, 4.71, 0, 'black');
    [-1, 1].forEach(e => b(q, 0.5, 0.2, 0.44, e * (w / 2 + 1.15), 4.76, 0, 'black', { rz: e * 0.12 }));
    return q;
  };
  // 手水舎: 四本柱に切妻屋根、石の水盤と柄杓掛け
  P.chozuya = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    [[-1.3, -0.9], [1.3, -0.9], [-1.3, 0.9], [1.3, 0.9]].forEach(p => { b(q, 0.16, 2.5, 0.16, p[0], 0.1, p[1], 'hinoki'); b(q, 0.3, 0.1, 0.3, p[0], 0, p[1], 'granite'); });
    [-0.9, 0.9].forEach(d => b(q, 2.9, 0.16, 0.12, 0, 2.5, d, 'hinoki')); [-1.3, 1.3].forEach(e => b(q, 0.12, 0.16, 2.1, e, 2.44, 0, 'hinoki'));
    K.roof(q, 3.7, 2.9, 0.9, 0, 2.66, 0, 'kawara', { roof: 0 });
    b(q, 1.7, 0.55, 0.8, 0, 0.1, 0, 'granite'); b(q, 1.46, 0.02, 0.56, 0, 0.635, 0, 'water'); b(q, 2.1, 0.1, 1.2, 0, 0, 0, 'granite');
    b(q, 1.5, 0.03, 0.03, 0, 0.74, 0, 'hinoki'); [-0.45, 0, 0.45].forEach(e => { c(q, 0.045, 0.07, e, 0.75, 0.16, 'hinoki', { seg: 8 }); rod(q, [e, 0.79, 0.12], [e, 0.79, -0.25], 0.008, 'hinoki'); });
    return q;
  };
  // 生垣・板塀・石積み（区間）
  P.hedge = (g, x0, z0, x1, z1, h) => { const L = Math.hypot(x1 - x0, z1 - z0); return b(g, L, h || 1.1, 0.5, (x0 + x1) / 2, 0, (z0 + z1) / 2, 'masuHedge', { ry: -Math.atan2(z1 - z0, x1 - x0) }); };
  P.fence = (g, x0, z0, x1, z1, o) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.8)), m = (o && o.m) || 'woodd', ry = -Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) b(g, 0.09, 1.05, 0.09, x0 + (x1 - x0) * i / n, 0, z0 + (z1 - z0) * i / n, m);
    [0.45, 0.9].forEach(y => b(g, L, 0.07, 0.035, (x0 + x1) / 2, y, (z0 + z1) / 2, m, { ry }));
  };
  P.stonewall = (g, x0, z0, x1, z1, h) => { const L = Math.hypot(x1 - x0, z1 - z0); b(g, L, h || 0.55, 0.45, (x0 + x1) / 2, 0, (z0 + z1) / 2, 'stone', { ry: -Math.atan2(z1 - z0, x1 - x0) }); b(g, L + 0.06, 0.06, 0.52, (x0 + x1) / 2, h || 0.55, (z0 + z1) / 2, 'trav', { ry: -Math.atan2(z1 - z0, x1 - x0) }); };
  // 車止め・植えます・郵便ポスト・バス停・案内板・マンホール
  P.bollard = (g, x, z) => { c(g, 0.07, 0.85, x, 0, z, 'dsteel', { seg: 8 }); c(g, 0.073, 0.08, x, 0.66, z, 'white', { seg: 8 }); c(g, 0.085, 0.03, x, 0.85, z, 'dsteel', { seg: 8 }); };
  P.planter = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    b(q, 1.4, 0.5, 0.6, 0, 0, 0, 'concS'); b(q, 1.28, 0.03, 0.48, 0, 0.49, 0, 'tsuchi');
    [-0.42, 0, 0.42].forEach((e, i) => { const me = new T.Mesh(new T.SphereGeometry(0.3 + (i % 2) * 0.05, 8, 6), K.m('masuHedge')); me.position.set(e, 0.68, 0); me.scale.y = 0.75; me.castShadow = true; q.add(me); });
    return q;
  };
  P.post = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    c(q, 0.09, 0.75, 0, 0, 0, 'red', { seg: 8 }); c(q, 0.2, 0.04, 0, 0, 0, 'red', { seg: 10 });
    b(q, 0.52, 0.66, 0.44, 0, 0.75, 0, 'red'); b(q, 0.56, 0.05, 0.48, 0, 1.41, 0, 'red');
    [-0.12, 0.12].forEach(e => b(q, 0.19, 0.035, 0.02, e, 1.2, 0.225, 'black')); b(q, 0.3, 0.2, 0.012, 0, 0.92, 0.225, 'white'); b(q, 0.12, 0.1, 0.014, 0, 1.3, 0.225, 'white');
    return q;
  };
  P.busstop = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    c(q, 0.22, 0.12, 0, 0, 0, 'conc', { seg: 10 }); c(q, 0.03, 2.5, 0, 0.1, 0, 'grey', { seg: 8 });
    c(q, 0.27, 0.035, 0, 2.5, 0, 'blue', { seg: 20, rx: PI / 2 }); c(q, 0.2, 0.04, 0, 2.5, 0, 'white', { seg: 20, rx: PI / 2 });
    b(q, 0.42, 0.62, 0.03, 0, 1.45, 0, 'white'); b(q, 0.42, 0.1, 0.034, 0, 2.02, 0, 'blue'); [1.55, 1.68, 1.81, 1.94].forEach(y => b(q, 0.34, 0.012, 0.034, 0, y, 0, 'grey'));
    return q;
  };
  P.sign = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    [-0.55, 0.55].forEach(e => b(q, 0.07, 1.9, 0.07, e, 0, 0, 'dsteel'));
    b(q, 1.2, 0.95, 0.04, 0, 0.85, 0, 'white'); b(q, 1.2, 0.16, 0.044, 0, 1.64, 0, 'dsteel');
    b(q, 0.7, 0.5, 0.046, -0.18, 0.98, 0, 'grass'); b(q, 0.5, 0.03, 0.05, -0.2, 1.2, 0, 'blue'); b(q, 0.03, 0.4, 0.05, -0.05, 1.03, 0, 'grey'); c(q, 0.03, 0.05, -0.05, 1.2, 0, 'red', { seg: 8, rx: PI / 2 });
    [1.38, 1.28, 1.18, 1.08].forEach(y => b(q, 0.3, 0.025, 0.046, 0.38, y, 0, 'grey'));
    return q;
  };
  P.manhole = (g, x, z) => { c(g, 0.33, 0.012, x, -0.046, z, 'dsteel', { seg: 16 }); c(g, 0.26, 0.014, x, -0.046, z, 'greyd', { seg: 16 }); };
  // 自転車: 車輪2つ、菱形の枠、ハンドル、サドル、スタンド
  P.bike = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), col = (o && o.col) || 'blue';
    [-0.52, 0.52].forEach(e => { c(q, 0.33, 0.035, 0, 0.33, e, 'black', { seg: 16, rz: PI / 2, open: 1 }); c(q, 0.31, 0.006, 0, 0.33, e, 'stainless', { seg: 12, rz: PI / 2 }); c(q, 0.34, 0.07, 0, 0.33, e, 'grey', { seg: 12, rz: PI / 2, open: 1, a0: -0.6, a1: 1.6 }); });
    const A = [0, 0.33, -0.52], B = [0, 0.33, 0.52], S = [0, 0.82, -0.2], H = [0, 0.9, 0.36], C = [0, 0.3, -0.05];
    [[A, S], [S, C], [C, A], [C, H], [S, H], [H, B]].forEach(p => rod(q, p[0], p[1], 0.016, col));
    rod(q, S, [0, 0.93, -0.24], 0.013, 'grey'); b(q, 0.14, 0.05, 0.26, 0, 0.93, -0.25, 'black');
    rod(q, H, [0, 1.02, 0.33], 0.013, 'grey'); rod(q, [-0.27, 1.02, 0.3], [0.27, 1.02, 0.3], 0.012, 'grey'); [-0.27, 0.27].forEach(e => c(q, 0.018, 0.1, e * 0.83, 1.02, 0.3, 'black', { seg: 6, rz: PI / 2, c: 1 }));
    b(q, 0.3, 0.2, 0.26, 0, 0.72, 0.6, 'grey'); rod(q, [0.1, 0.3, -0.45], [0.16, 0, -0.5], 0.01, 'grey');
    b(q, 0.03, 0.02, 0.5, 0, 0.7, -0.55, 'grey');
    q.rotation.z = 0.06;
    return q;
  };
  // 古典の丘: 倒れた円柱の太鼓石と礎石
  P.drum = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), r = (o && o.r) || 0.55;
    if (o && o.lie) { const me = c(q, r, 0.9, 0, r, 0, 'marble', { seg: 16, rz: PI / 2, c: 1 }); me.rotation.y = 0.2; } else { c(q, r, 0.7, 0, 0, 0, 'marble', { seg: 16 }); if (o && o.two) c(q, r * 0.96, 0.7, 0.05, 0.7, 0.04, 'marble', { seg: 16 }); }
    return q;
  };
  // 立て札（社寺・公園の説明板）: 屋根付きの木の板
  P.kosatsu = (g, x, z, ry) => {
    const q = at(g, x, z, ry);
    [-0.5, 0.5].forEach(e => b(q, 0.09, 1.9, 0.09, e, 0, 0, 'woodd'));
    b(q, 0.95, 0.7, 0.03, 0, 0.95, 0, 'hinoki'); [1.5, 1.38, 1.26, 1.14].forEach(y => b(q, 0.7, 0.02, 0.034, 0, y, 0, 'black'));
    b(q, 1.4, 0.05, 0.34, 0, 1.84, 0.08, 'woodd', { rx: 0.35 }); b(q, 1.4, 0.05, 0.34, 0, 1.84, -0.08, 'woodd', { rx: -0.35 });
    return q;
  };
  // 乗用車: 車体・客室・窓・車輪4つ・前照灯・尾灯・ナンバー。全長4.3m
  const PAINT = { white: 0xf1f1ec, grey: 0x8d9196, black: 0x1a1b1e, blue: 0x1f4f9c, red: 0xa81f1a, enamel: 0xe6e2d4, greyd: 0x4a4d52, stainless: 0xbfc3c8, yellow: 0xe6b20e, ochre: 0xa97f2c, navy: 0x1c2a44, green: 0x2e5d48 }, paint = {};
  const pm = k => paint[k] || (paint[k] = new T.MeshStandardMaterial({ color: PAINT[k] || 0xdddddd, metalness: 0.55, roughness: 0.3 }));
  const glassM = new T.MeshStandardMaterial({ color: 0x0b1015, metalness: 0.9, roughness: 0.06 });
  const ext = (q, pts, w, mat, bev) => {                    // 横から見た輪郭を車幅ぶん押し出す（角は丸める）
    const sh = new T.Shape(); pts.forEach((p, i) => (i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])));
    const m = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: w - 2 * bev, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 1 }), mat);
    m.rotation.y = -PI / 2; m.position.x = w / 2 - bev; m.castShadow = true; q.add(m); return m;
  };
  const CARS = {
    sedan: { L: 4.5, w: 1.72, lamp: 0.7, body: [[-2.18, 0.3], [-2.22, 0.55], [-2.18, 0.82], [-1.9, 0.94], [-1.2, 0.97], [0.9, 0.97], [1.85, 0.86], [2.16, 0.72], [2.22, 0.48], [2.18, 0.3]], cab: [[-1.75, 0.94], [-1.15, 1.4], [0.15, 1.43], [0.95, 0.94]], gl: [[-1.52, 0.99], [-1.1, 1.34], [0.1, 1.37], [0.74, 0.99]] },
    kei: { L: 3.4, w: 1.48, lamp: 0.74, body: [[-1.66, 0.3], [-1.7, 0.6], [-1.67, 0.95], [0.95, 0.96], [1.5, 0.88], [1.68, 0.66], [1.66, 0.3]], cab: [[-1.66, 0.93], [-1.6, 1.68], [0.45, 1.7], [1.0, 0.93]], gl: [[-1.48, 1.02], [-1.45, 1.6], [0.4, 1.62], [0.8, 1.02]] },
    van: { L: 4.7, w: 1.8, lamp: 0.8, body: [[-2.31, 0.32], [-2.35, 0.7], [-2.33, 1.0], [1.3, 1.0], [2.08, 0.92], [2.33, 0.68], [2.31, 0.32]], cab: [[-2.32, 0.98], [-2.24, 1.85], [0.7, 1.88], [1.45, 0.98]], gl: [[-2.08, 1.08], [-2.04, 1.76], [0.62, 1.79], [1.2, 1.08]] },
  };
  // 乗用車: セダン・軽ワゴン・ミニバンの3種。輪郭を押し出した車体、硝子、ピラー、車輪、灯火、ミラー、ナンバー
  P.car = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), col = (o && o.col) || 'white', ty = (o && o.type) || ['sedan', 'kei', 'sedan', 'van', 'kei'][Math.abs(Math.round(x * 7 + z * 13)) % 5], C = CARS[ty], w = C.w, hl = C.L / 2, M = pm(col);
    ext(q, C.body, w, M, 0.07); ext(q, C.cab, w - 0.14, M, 0.06); ext(q, C.gl, w - 0.1, glassM, 0.01);
    const n = C.cab.length, fa = C.cab[n - 1], fb = C.cab[n - 2], ra = C.cab[0], rb = C.cab[1];
    const ws = (a, d2, sg) => { const len = Math.hypot(a[0] - d2[0], a[1] - d2[1]) - 0.14, an = Math.atan2(Math.abs(a[1] - d2[1]), Math.abs(a[0] - d2[0])); b(q, w - 0.34, 0.03, len, 0, (a[1] + d2[1]) / 2 + 0.02, (a[0] + d2[0]) / 2 + sg * 0.035, 'blackst', { rx: sg * an }).material = glassM; };
    ws(fa, fb, 1); ws(ra, rb, -1);
    const mid = (C.gl[0][0] + C.gl[3][0]) / 2 + 0.1; [-1, 1].forEach(e => { b(q, 0.03, C.gl[1][1] - C.gl[0][1], 0.09, e * (w / 2 - 0.04), C.gl[0][1], mid, 'black'); b(q, 0.02, 0.03, 0.16, e * (w / 2 + 0.005), 0.86, mid - 0.25, 'stainless'); b(q, 0.02, 0.03, 0.16, e * (w / 2 + 0.005), 0.86, mid + 0.75, 'stainless'); b(q, 0.012, 0.6, 0.012, e * (w / 2 + 0.002), 0.34, mid, 'black'); });
    b(q, w - 0.12, 0.14, C.L - 0.5, 0, 0.2, 0, 'black');
    [hl * 0.62, -hl * 0.62].forEach(wz => [-1, 1].forEach(e => { c(q, 0.39, 0.03, e * (w / 2 - 0.012), 0.33, wz, 'black', { seg: 16, rz: PI / 2, c: 1 }); c(q, 0.32, 0.21, e * (w / 2 - 0.1), 0.32, wz, 'black', { seg: 16, rz: PI / 2, c: 1 }); c(q, 0.2, 0.22, e * (w / 2 - 0.1), 0.32, wz, 'stainless', { seg: 10, rz: PI / 2, c: 1 }); c(q, 0.07, 0.23, e * (w / 2 - 0.1), 0.32, wz, 'greyd', { seg: 6, rz: PI / 2, c: 1 }); }));
    [-1, 1].forEach(e => { b(q, 0.36, 0.13, 0.06, e * (w / 2 - 0.3), C.lamp - 0.06, hl - 0.03, 'shojip'); b(q, 0.3, 0.14, 0.06, e * (w / 2 - 0.27), C.lamp, -hl + 0.02, 'red'); b(q, 0.1, 0.06, 0.05, e * (w / 2 - 0.3), 0.4, hl, 'ochre'); b(q, 0.16, 0.1, 0.12, e * (w / 2 + 0.07), fa[1] + 0.06, fa[0] - 0.12, 'black'); });
    b(q, w * 0.48, 0.12, 0.05, 0, C.lamp - 0.07, hl - 0.01, 'blackst'); b(q, w * 0.6, 0.14, 0.05, 0, 0.36, hl, 'blackst');
    b(q, 0.33, 0.165, 0.02, 0, 0.44, hl + 0.03, 'white'); b(q, 0.33, 0.165, 0.02, 0, C.lamp - 0.2, -hl - 0.03, 'white');
    b(q, w - 0.3, 0.1, 0.06, 0, 0.3, -hl + 0.01, 'greyd');
    return q;
  };
  // 室外機・貯水槽・袖看板・置き看板（建物まわりの小物）
  P.ac = (g, x, y, z, ry) => { const q = at(g, x, z, ry); q.position.y = y; b(q, 0.8, 0.6, 0.3, 0, 0, 0, 'enamel'); c(q, 0.22, 0.02, -0.12, 0.3, 0.155, 'greyd', { seg: 10, rx: PI / 2, c: 1 }); return q; };
  P.tank = (g, x, y, z) => { c(g, 1.0, 1.6, x, y + 0.9, z, 'enamel', { seg: 14 }); c(g, 1.03, 0.08, x, y + 2.5, z, 'grey', { seg: 14 }); [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(p => b(g, 0.1, 0.9, 0.1, x + p[0], y, z + p[1], 'dsteel')); };
  P.aboard = (g, x, z, ry, col) => { const q = at(g, x, z, ry); b(q, 0.55, 0.9, 0.04, 0, 0.05, 0.14, col || 'white', { rx: -0.22 }); b(q, 0.55, 0.9, 0.04, 0, 0.05, -0.14, col || 'white', { rx: 0.22 }); b(q, 0.4, 0.2, 0.05, 0, 0.55, 0.2, 'black', { rx: -0.22 }); return q; };
  // 横断歩道（白い帯）
  P.zebra = (g, x, z, w, l, ns) => { const n = Math.floor(w / 0.9); for (let i = 0; i < n; i++) { const t = -w / 2 + 0.45 + i * 0.9; b(g, ns ? 0.45 : l, 0.012, ns ? l : 0.45, x + (ns ? t : 0), -0.046, z + (ns ? 0 : t), 'white').castShadow = false; } };
})();
