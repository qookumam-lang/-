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
  const tyreM = new T.MeshStandardMaterial({ color: 0x121214, roughness: 0.92 });
  const cvTex = (w, h, draw) => { const cn = document.createElement('canvas'); cn.width = w; cn.height = h; draw(cn.getContext('2d'), w, h); const t = new T.CanvasTexture(cn); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
  let CM = null;
  const carMats = () => CM || (CM = {
    rim: new T.MeshStandardMaterial({ metalness: 0.7, roughness: 0.35, map: cvTex(128, 128, (x, w) => {      // アルミホイール: 5本スポーク
      x.fillStyle = '#0d0d0f'; x.fillRect(0, 0, w, w); x.translate(w / 2, w / 2); x.fillStyle = '#c4c7cc'; x.beginPath(); x.arc(0, 0, 60, 0, 7); x.fill(); x.fillStyle = '#9da1a8'; x.beginPath(); x.arc(0, 0, 54, 0, 7); x.fill(); x.fillStyle = '#c9ccd1';
      x.beginPath(); x.arc(0, 0, 50, 0, 7); x.fill(); x.fillStyle = '#17171a'; for (let k = 0; k < 5; k++) { const a = (k * 2 * PI) / 5; x.beginPath(); x.arc(0, 0, 48, a + 0.22, a + 2 * PI / 5 - 0.22); x.arc(0, 0, 17, a + 2 * PI / 5 - 0.5, a + 0.5, true); x.fill(); }
      x.fillStyle = '#8e9299'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill(); x.fillStyle = '#3a3c40'; for (let k = 0; k < 5; k++) { const a = (k * 2 * PI) / 5 + 0.63; x.beginPath(); x.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.6, 0, 7); x.fill(); } }) }),
    head: new T.MeshStandardMaterial({ metalness: 0.5, roughness: 0.12, map: cvTex(128, 48, (x, w, h) => {    // 前照灯: 黒い箱の中に丸い灯体2つと細い昼間灯
      const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dfe5ea'); gr.addColorStop(1, '#8e969e'); x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = '#aeb6be'; x.fillRect(3, 3, w - 6, h - 6); x.fillStyle = '#5d656e'; x.fillRect(3, h - 16, w - 6, 13);
      [[38, 22, 14], [80, 22, 11]].forEach(q2 => { const g2 = x.createRadialGradient(q2[0], q2[1], 1, q2[0], q2[1], q2[2]); g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.5, '#d9e4ee'); g2.addColorStop(1, '#59626c'); x.fillStyle = g2; x.beginPath(); x.arc(q2[0], q2[1], q2[2], 0, 7); x.fill(); });
      x.fillStyle = '#f4f7fa'; x.fillRect(10, h - 11, w - 20, 4); x.fillStyle = '#e89a2c'; x.fillRect(w - 26, 8, 16, 9); }) }),
    tail: new T.MeshStandardMaterial({ metalness: 0.3, roughness: 0.18, map: cvTex(128, 48, (x, w, h) => {    // 尾灯: 赤い面に明るい帯、後退灯と方向指示器
      x.fillStyle = '#7d0d10'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8161b'; x.fillRect(3, 3, w - 6, h - 6); x.fillStyle = '#ff5a4e'; x.fillRect(8, 9, w - 50, 9); x.fillRect(8, 28, w - 50, 9); x.fillStyle = '#f1f1ee'; x.fillRect(w - 38, 8, 14, 30); x.fillStyle = '#e8922a'; x.fillRect(w - 21, 8, 14, 30); }) }),
    grille: new T.MeshStandardMaterial({ metalness: 0.6, roughness: 0.4, map: cvTex(128, 32, (x, w, h) => { x.fillStyle = '#0c0d0f'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3c4046'; x.lineWidth = 2; for (let y = 5; y < h; y += 7) { x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke(); } x.strokeStyle = '#8b9097'; x.lineWidth = 3; x.strokeRect(1.5, 1.5, w - 3, h - 3); }) }),
    plate: ['12-34', '56-78', '・3-92', '80-15'].map((n, k) => new T.MeshStandardMaterial({ roughness: 0.6, map: cvTex(128, 64, (x, w, h) => {     // ナンバー（番号は架空）
      x.fillStyle = k === 3 ? '#f2cf2e' : '#f4f4ee'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a8d86'; x.lineWidth = 2; x.strokeRect(1, 1, w - 2, h - 2); x.fillStyle = k === 3 ? '#16181a' : '#1d5c3a'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold 13px sans-serif'; x.fillText(['中央 300', '東 530', '北 501', '南 580'][k], w / 2, 13); x.font = 'bold 36px sans-serif'; x.fillText(n, w / 2 + 6, 42); x.font = 'bold 13px sans-serif'; x.fillText(['さ', 'て', 'む', 'え'][k], 16, 42); }) }))
  });
  /* 車体の断面を前から後ろへ並べる。[z, 半幅, 底, 肩（窓の下端）, 屋根（客室のない所は面の高さ）, 屋根の半幅]。c0→c0+1 が前の窓、c0+1→c1 が客室、c1→c1+1 が後ろの窓 */
  const CARS = {
    sedan: { L: 4.5, w: 1.72, c0: 3, c1: 5, st: [[2.25, 0.66, 0.34, 0.60, 0.62, 0.56], [2.17, 0.80, 0.24, 0.70, 0.73, 0.70], [1.70, 0.86, 0.20, 0.80, 0.85, 0.76], [0.95, 0.86, 0.20, 0.90, 0.94, 0.74], [0.20, 0.86, 0.20, 0.93, 1.42, 0.60], [-0.95, 0.86, 0.20, 0.95, 1.41, 0.60], [-1.62, 0.86, 0.20, 0.97, 1.02, 0.74], [-2.12, 0.82, 0.24, 0.92, 0.95, 0.70], [-2.25, 0.68, 0.36, 0.78, 0.80, 0.58]] },
    kei: { L: 3.4, w: 1.47, c0: 3, c1: 5, st: [[1.70, 0.60, 0.34, 0.66, 0.68, 0.52], [1.63, 0.71, 0.24, 0.78, 0.81, 0.62], [1.28, 0.735, 0.20, 0.90, 0.94, 0.64], [1.02, 0.735, 0.20, 0.95, 0.99, 0.64], [0.48, 0.735, 0.20, 0.98, 1.68, 0.60], [-1.50, 0.735, 0.20, 0.98, 1.68, 0.60], [-1.66, 0.735, 0.22, 0.98, 1.02, 0.64], [-1.70, 0.70, 0.32, 0.90, 0.93, 0.60]] },
    van: { L: 4.7, w: 1.8, c0: 3, c1: 5, st: [[2.35, 0.72, 0.36, 0.72, 0.74, 0.60], [2.26, 0.86, 0.26, 0.84, 0.87, 0.74], [1.78, 0.90, 0.20, 0.96, 1.00, 0.78], [1.42, 0.90, 0.20, 1.02, 1.06, 0.78], [0.58, 0.90, 0.20, 1.06, 1.86, 0.72], [-2.10, 0.90, 0.20, 1.06, 1.85, 0.72], [-2.30, 0.90, 0.22, 1.06, 1.10, 0.76], [-2.35, 0.84, 0.32, 0.96, 0.99, 0.70]] },
    hatch: { L: 4.0, w: 1.7, c0: 3, c1: 5, st: [[2.00, 0.64, 0.34, 0.62, 0.64, 0.54], [1.92, 0.78, 0.24, 0.72, 0.75, 0.68], [1.50, 0.85, 0.20, 0.84, 0.88, 0.74], [0.98, 0.85, 0.20, 0.92, 0.96, 0.72], [0.28, 0.85, 0.20, 0.95, 1.50, 0.60], [-1.45, 0.85, 0.20, 0.97, 1.48, 0.60], [-1.92, 0.85, 0.22, 0.97, 1.02, 0.68], [-2.00, 0.76, 0.34, 0.86, 0.89, 0.60]] }
  };
  // 断面1枚: 下まわりは角を丸め、肩から上は屋根へすぼめる。半周13点を左右に並べて24点の輪にする
  const ring = s2 => { const [z, w, y0, yb, yr, wr] = s2, d = yr - yb, sh = w * 0.94, rr = Math.min(0.1, d * 0.45), R = [[0, y0], [w * 0.6, y0], [w * 0.86, y0 + 0.015], [w * 0.965, y0 + 0.07], [w, y0 + 0.17], [w, (y0 + yb) / 2 + 0.05], [w * 0.985, yb - 0.07], [sh, yb],
      [wr + (sh - wr) * 0.12 + rr * 0.25, yb + d * 0.88 - rr * 0.1], [wr - rr * 0.2, yr - rr * 0.35], [wr - rr * 1.1, yr - rr * 0.06], [wr * 0.5, yr + Math.min(0.012, d * 0.5)], [0, yr + Math.min(0.02, d)]];
    const out = R.map(p => [p[0], p[1], z]); for (let k = R.length - 2; k >= 1; k--) out.push([-R[k][0], R[k][1], z]); return out; };
  // 断面の列を前後方向になめらかに補間して細かくする（鼻先・尻の丸み、屋根のつながり）
  const fine = st => { const out = [], cr = (a, b, c2, d, t) => { const v = 0.5 * (2 * b + (c2 - a) * t + (2 * a - 5 * b + 4 * c2 - d) * t * t + (3 * b - a - 3 * c2 + d) * t * t * t); return Math.max(Math.min(b, c2) - 0.0001, Math.min(Math.max(b, c2) + 0.0001, v)); };
    for (let i = 0; i < st.length - 1; i++) { const a = st[Math.max(0, i - 1)], b2 = st[i], c2 = st[i + 1], d = st[Math.min(st.length - 1, i + 2)], n = Math.abs(b2[0] - c2[0]) > 0.5 ? 4 : 3;
      for (let k = 0; k < n; k++) { const t = k / n; out.push(b2.map((v, q) => (q === 0 ? v + (c2[0] - v) * t : cr(a[q], v, c2[q], d[q], t)))); } }
    out.push(st[st.length - 1].slice()); return out; };
  const bodyGeo = {};
  const carBody = ty => {                                    // 断面をつないだ車体（塗装面と硝子面は同じ頂点を使い、面だけ分ける。陰影は全体でなめらかに）
    if (bodyGeo[ty]) return bodyGeo[ty];
    const C = CARS[ty], S0 = C.st, fs = fine(S0), rs = fs.map(ring), N = rs[0].length, pos = [], pa = [], gl = [];
    const zf0 = S0[C.c0][0], zf1 = S0[C.c0 + 1][0], zr0 = S0[C.c1][0], zr1 = S0[C.c1 + 1][0];
    rs.forEach(r => r.forEach(p => pos.push(p[0], p[1], p[2])));
    for (let i = 0; i < rs.length - 1; i++) { const zm = (fs[i][0] + fs[i + 1][0]) / 2, cab = zm < zf1 && zm > zr0, ws = (zm < zf0 && zm > zf1) || (zm < zr0 && zm > zr1);
      for (let k = 0; k < N; k++) { const k2 = (k + 1) % N, a = i * N + k, b2 = i * N + k2, c2 = (i + 1) * N + k2, d = (i + 1) * N + k;
        const side = k === 7 || k === N - 8, up = k >= 7 && k <= N - 8, glass = (cab && side) || (ws && up && !(k === 7 || k === N - 8) ? true : ws && side);
        (glass ? gl : pa).push(a, b2, c2, a, c2, d); } }
    [0, rs.length - 1].forEach((i, e) => { const ctr = pos.length / 3; let cy = 0; rs[i].forEach(p => (cy += p[1] / N)); pos.push(0, cy, rs[i][0][2] + (e ? -0.04 : 0.04)); for (let k = 0; k < N; k++) { const a = i * N + k, b2 = i * N + ((k + 1) % N); if (e) pa.push(a, b2, ctr); else pa.push(b2, a, ctr); } });
    let vol = 0; const v = k => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]]; for (let k = 0; k < pa.length; k += 3) { const A = v(pa[k]), B = v(pa[k + 1]), Cc = v(pa[k + 2]); vol += A[0] * (B[1] * Cc[2] - B[2] * Cc[1]) - A[1] * (B[0] * Cc[2] - B[2] * Cc[0]) + A[2] * (B[0] * Cc[1] - B[1] * Cc[0]); }
    if (vol < 0) [pa, gl].forEach(idx => { for (let k = 0; k < idx.length; k += 3) { const t = idx[k]; idx[k] = idx[k + 1]; idx[k + 1] = t; } });
    const all = new T.BufferGeometry(); all.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); all.setIndex(pa.concat(gl)); all.computeVertexNormals();
    const mk = idx => { const ge = new T.BufferGeometry(); ge.setAttribute('position', all.attributes.position); ge.setAttribute('normal', all.attributes.normal); ge.setIndex(idx); const g2 = ge.toNonIndexed(); g2.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2)); return g2; };
    return (bodyGeo[ty] = { pa: mk(pa), gl: mk(gl) });
  };
  /* 写真の車: 横から撮った写真の輪郭から断面の列を起こし（assets/cars.js）、写真を横から投影して貼る。
     前後の窓は硝子の面、車輪は写真の車輪を貼った円板つきのタイヤ。白い車は色を掛けて色違いにする */
  const PH = window.__CARPH || {}, phC = {}, TINTC = { black: 0x4a4e55, greyd: 0x7b7f86, navy: 0x4d5f8c, grey: 0xb4b8bd, stainless: 0xd0d3d6, green: 0x5f9a7c, blue: 0x4f7fd0, red: 0xd2352c };   // 写真に掛ける色（暗い塗装は黒つぶれしないよう明るめに）
  const phOf = k => { const c = phC[k] || (phC[k] = { m: {}, wg: {} }); if (!c.t) { const im = new Image(), t = new T.Texture(im); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; im.onload = () => { t.needsUpdate = true; }; im.src = PH[k].img; c.t = t; } return c; };
  const phMat = (k, col) => { const c = phOf(k), id = col || '-'; return c.m[id] || (c.m[id] = new T.MeshStandardMaterial({ map: c.t, color: col ? (TINTC[col] || PAINT[col]) : 0xffffff, roughness: 0.4, metalness: 0.12 })); };
  // 写真の車の断面は点を減らす（細部は写真が持つ。街に200台近く置くので形は軽く）: 半周8点、左右で14点
  const ring2 = s2 => { const [z, w, y0, yb, yr, wr] = s2, d = yr - yb, sh = w * 0.94, rr = Math.min(0.1, d * 0.45), R = [[0, y0], [w * 0.86, y0 + 0.015], [w, y0 + 0.16], [w, (y0 + yb) / 2 + 0.05], [sh, yb], [wr + (sh - wr) * 0.12 + rr * 0.25, yb + d * 0.88 - rr * 0.1], [wr - rr * 1.0, yr - rr * 0.06], [0, yr + Math.min(0.02, d)]];
    const out = R.map(p => [p[0], p[1], z]); for (let q = R.length - 2; q >= 1; q--) out.push([-R[q][0], R[q][1], z]); return out; };
  const phBody = k => { const c = phOf(k); if (c.g) return c.g;
    const D = PH[k], hl = D.L / 2, rs = D.st.map(ring2), N = rs[0].length, pos = [], uv = [], pa = [], gl = [], cab = D.cab;
    rs.forEach(r => r.forEach(p => { pos.push(p[0], p[1], p[2]); uv.push((p[2] + hl) / D.L, p[1] / D.H); }));
    for (let i = 0; i < rs.length - 1; i++) { const zm = (D.st[i][0] + D.st[i + 1][0]) / 2, ws = (zm > cab[0] && zm < cab[1]) || (zm > cab[2] && zm < cab[3]);
      for (let q = 0; q < N; q++) { const q2 = (q + 1) % N, a = i * N + q, b2 = i * N + q2, c2 = (i + 1) * N + q2, d = (i + 1) * N + q; (ws && q > 4 && q < N - 5 ? gl : pa).push(a, b2, c2, a, c2, d); } }
    [0, rs.length - 1].forEach((i, e) => { const ctr = pos.length / 3; let cy = 0; rs[i].forEach(p => (cy += p[1] / N)); const z = rs[i][0][2] + (e ? 0.03 : -0.03); pos.push(0, cy, z); uv.push((z + hl) / D.L, cy / D.H); for (let q = 0; q < N; q++) { const a = i * N + q, b2 = i * N + ((q + 1) % N); if (e) pa.push(a, b2, ctr); else pa.push(b2, a, ctr); } });
    let vol = 0; const v = q => [pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]]; for (let q = 0; q < pa.length; q += 3) { const A = v(pa[q]), B = v(pa[q + 1]), Cc = v(pa[q + 2]); vol += A[0] * (B[1] * Cc[2] - B[2] * Cc[1]) - A[1] * (B[0] * Cc[2] - B[2] * Cc[0]) + A[2] * (B[0] * Cc[1] - B[1] * Cc[0]); }
    if (vol < 0) [pa, gl].forEach(idx => { for (let q = 0; q < idx.length; q += 3) { const t = idx[q]; idx[q] = idx[q + 1]; idx[q + 1] = t; } });
    const all = new T.BufferGeometry(); all.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); all.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); all.setIndex(pa.concat(gl)); all.computeVertexNormals();
    // 横を向いていない面（屋根・ボンネット・前後）は写真の端が筋になって伸びるので、扉の塗装の色の所を拾わせる
    const mk = idx => { const ge = new T.BufferGeometry(); ['position', 'normal', 'uv'].forEach(n => ge.setAttribute(n, all.attributes[n])); ge.setIndex(idx); const g2 = ge.toNonIndexed(), P2 = g2.attributes.position, U = g2.attributes.uv, A = new T.Vector3(), B = new T.Vector3(), Cc = new T.Vector3();
      for (let q = 0; q < P2.count; q += 3) { A.fromBufferAttribute(P2, q); B.fromBufferAttribute(P2, q + 1).sub(A); Cc.fromBufferAttribute(P2, q + 2).sub(A); B.cross(Cc).normalize(); if (Math.abs(B.x) < 0.6) for (let e = 0; e < 3; e++) U.setXY(q + e, D.pu + (U.getX(q + e) - 0.5) * 0.01, D.pv); }
      return g2; };
    // 車輪の円板: 写真の車輪の所を切り出して貼る（左右で向きを合わせる）
    const disc = (wh, e) => { const g2 = new T.CircleGeometry(wh[1] * 0.99, 14), U = g2.attributes.uv, P2 = g2.attributes.position; for (let q = 0; q < U.count; q++) U.setXY(q, wh[2] + (P2.getX(q) / wh[1]) * D.ru * (e < 0 ? 1 : -1), D.rv + (P2.getY(q) / wh[1]) * D.rv); return g2; };
    return (c.g = { pa: mk(pa), gl: mk(gl), discs: D.wh.map(wh => [disc(wh, -1), disc(wh, 1)]) });
  };
  const phCar = (q, k, col, x, z) => { const D = PH[k], G = phBody(k), X = carMats(), hl = D.L / 2, st = D.st, M = phMat(k, col), W0 = phMat(k, null);
    const add = (ge, m, sh) => { const me = new T.Mesh(ge, m); me.castShadow = !!sh; me.receiveShadow = true; q.add(me); return me; };
    add(G.pa, M, 1); add(G.gl, glassM, 0);
    D.wh.forEach((wh, i) => { const sw = st.reduce((a, b2) => (Math.abs(b2[0] - wh[0]) < Math.abs(a[0] - wh[0]) ? b2 : a))[1]; [-1, 1].forEach(e => {
      const ty2 = c(q, wh[1], 0.22, e * (sw - 0.1), wh[1], wh[0], 'black', { seg: 14, rz: PI / 2, c: 1 }); ty2.material = tyreM;
      const dm = add(G.discs[i][e < 0 ? 0 : 1], W0, 0); dm.position.set(e * (sw + 0.014), wh[1], wh[0]); dm.rotation.y = e * PI / 2; }); });
    b(q, D.w - 0.3, 0.1, D.L - 0.8, 0, st[Math.floor(st.length / 2)][2] - 0.06, 0, 'black').castShadow = false;
    const F = st[st.length - 1], R0 = st[0], pn = Math.abs(Math.round(x * 3 + z * 5)) % 3, F2 = st[st.length - 3], R2 = st[2], hy = Math.min(F2[4] - 0.2, 0.82), ty3 = Math.min(R2[4] - 0.25, 1.02);
    [-1, 1].forEach(e => { const hd = b(q, 0.42, 0.14, 0.1, e * (F[1] - 0.24), hy, F[0] - 0.09, 'white', { ry: e * 0.3 }); hd.material = X.head; if (e < 0) hd.scale.x *= -1;
      const tl = b(q, 0.16, 0.42, 0.1, e * (R0[1] - 0.1), ty3, R0[0] + 0.03, 'red', { ry: -e * 0.25 }); tl.material = X.tail; tl.scale.z *= -1; });
    b(q, F[1] * 0.9, 0.11, 0.05, 0, hy - 0.02, F[0] + 0.03, 'black').material = X.grille; b(q, F[1] * 1.5, 0.12, 0.05, 0, F[2] + 0.02, F[0] + 0.02, 'black').material = X.grille;
    b(q, 0.33, 0.165, 0.015, 0, F[2] + 0.17, F[0] + 0.06, 'white').material = X.plate[pn];
    b(q, 0.33, 0.165, 0.015, 0, R0[2] + 0.3, R0[0] - 0.058, 'white', { ry: PI }).material = X.plate[pn];
    return q; };
  let rimG = null;
  // 乗用車: セダン・軽ワゴン・ミニバン・小型の4種。断面をつないだ丸みのある車体、硝子、車輪（ホイール）、灯火、ミラー、扉の見切り、ナンバー
  P.car = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), col = (o && o.col) || 'white', ALIAS = { sedan: 'sd', kei: 'kw', hatch: 'ht', van: 'pv' };
    let ty = (o && o.type) || (PH.pv ? ['pv', 'kw', 'ps', 'sd', 'ht', 'kb', 'pr', 'bk', 'sd', 'pv', 'kw'] : ['sedan', 'kei', 'hatch', 'van', 'kei', 'sedan', 'hatch'])[Math.abs(Math.round(x * 7 + z * 13)) % (PH.pv ? 11 : 7)];
    if (PH.pv && ALIAS[ty]) ty = ALIAS[ty];
    if (PH[ty]) return phCar(q, ty, (ty === 'pv' || ty === 'sd' || ty === 'ht') && col !== 'white' && col !== 'enamel' && PAINT[col] ? col : null, x, z);   // 白い車だけ色を掛けて色違いにする
    const C = CARS[ty], S = C.st, hl = C.L / 2, M = pm(col), G = carBody(ty), X = carMats();
    const add = (ge, m, sh) => { const me = new T.Mesh(ge, m); me.castShadow = !!sh; me.receiveShadow = true; q.add(me); return me; };
    add(G.pa, M, 1); add(G.gl, glassM, 0);
    const F = S[0], F1 = S[1], Rr = S[S.length - 1], R1 = S[S.length - 2], cw = S[C.c0], rf = S[C.c0 + 1], rb = S[C.c1], w = cw[1], pn = Math.abs(Math.round(x * 3 + z * 5)) % 3;
    // 車輪: 黒いタイヤとホイール、車体側の輪の囲い
    rimG = rimG || new T.CircleGeometry(0.225, 20);
    [hl * 0.62, -hl * 0.62].forEach(wz => [-1, 1].forEach(e => { c(q, 0.385, 0.06, e * (w - 0.025), 0.33, wz, 'black', { seg: 18, rz: PI / 2, c: 1 }).castShadow = false; const ty2 = c(q, 0.315, 0.21, e * (w - 0.1), 0.315, wz, 'black', { seg: 18, rz: PI / 2, c: 1 }); ty2.material = tyreM; const rm = add(rimG, X.rim, 0); rm.position.set(e * (w + 0.008), 0.315, wz); rm.rotation.y = e * PI / 2; }));
    b(q, w * 2 - 0.3, 0.1, C.L - 0.7, 0, 0.16, 0, 'black').castShadow = false;
    // 前: 前照灯、格子、下の開口、ナンバー
    [-1, 1].forEach(e => { const hd = b(q, 0.44, 0.15, 0.1, e * (F[1] - 0.19), F[3] - 0.2, F[0] + 0.0, 'white', { ry: e * 0.3 }); hd.material = X.head; if (e < 0) hd.scale.x *= -1; });
    b(q, F[1] * 0.86, 0.12, 0.05, 0, F[3] - 0.185, F[0] + 0.04, 'black').material = X.grille; b(q, F[1] * 1.5, 0.1, 0.05, 0, F[2] + 0.0, F[0] + 0.03, 'black').material = X.grille;
    b(q, 0.33, 0.165, 0.015, 0, F[2] + 0.11, F[0] + 0.062, 'white').material = X.plate[ty === 'kei' ? 3 : pn];
    // 後ろ: 尾灯、ナンバー、下の黒い帯
    [-1, 1].forEach(e => { const tl = b(q, 0.44, 0.16, 0.1, e * (Rr[1] - 0.19), Rr[3] - 0.17, Rr[0] - 0.0, 'red', { ry: -e * 0.3 }); tl.material = X.tail; tl.scale.z *= -1; if (e > 0) tl.scale.x *= -1; });
    const pr = b(q, 0.33, 0.165, 0.015, 0, Rr[3] - 0.32, Rr[0] - 0.06, 'white', { ry: PI }); pr.material = X.plate[ty === 'kei' ? 3 : pn];
    b(q, Rr[1] * 1.6, 0.1, 0.05, 0, Rr[2] + 0.0, Rr[0] - 0.03, 'black').castShadow = false;
    // 横: ミラー、扉の見切り、取っ手、中柱
    const zB = (rf[0] + rb[0]) / 2 + 0.05, tilt = Math.atan2(w * 0.93 - rf[5], rf[4] - rf[3]), pl = Math.hypot(w * 0.93 - rf[5], rf[4] - rf[3]) * 0.86;
    [-1, 1].forEach(e => {
      b(q, 0.17, 0.11, 0.1, e * (w + 0.06), cw[3] + 0.03, cw[0] - 0.12, 'black').material = M; b(q, 0.04, 0.03, 0.05, e * (w - 0.02), cw[3] + 0.04, cw[0] - 0.12, 'black');
      [cw[0] - 0.06, zB, rb[0] + 0.12].forEach(zs => b(q, 0.012, cw[3] - cw[2] - 0.2, 0.014, e * (w + 0.001), cw[2] + 0.13, zs, 'black').castShadow = false);
      [zB + 0.14, rb[0] + 0.26].forEach(zs => b(q, 0.02, 0.028, 0.15, e * (w - 0.012), cw[3] - 0.1, zs, 'stainless').castShadow = false);
      b(q, 0.03, pl, 0.1, e * ((w * 0.93 + rf[5]) / 2 + 0.012), rf[3] + 0.01, zB, 'black', { rz: e * tilt }).castShadow = false;
    });
    return q;
  };
  // 室外機・貯水槽・袖看板・置き看板（建物まわりの小物）
  P.ac = (g, x, y, z, ry) => { const q = at(g, x, z, ry); q.position.y = y; b(q, 0.8, 0.6, 0.3, 0, 0, 0, 'enamel'); c(q, 0.22, 0.02, -0.12, 0.3, 0.155, 'greyd', { seg: 10, rx: PI / 2, c: 1 }); return q; };
  P.tank = (g, x, y, z) => { c(g, 1.0, 1.6, x, y + 0.9, z, 'enamel', { seg: 14 }); c(g, 1.03, 0.08, x, y + 2.5, z, 'grey', { seg: 14 }); [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(p => b(g, 0.1, 0.9, 0.1, x + p[0], y, z + p[1], 'dsteel')); };
  P.aboard = (g, x, z, ry, col) => { const q = at(g, x, z, ry); b(q, 0.55, 0.9, 0.04, 0, 0.05, 0.14, col || 'white', { rx: -0.22 }); b(q, 0.55, 0.9, 0.04, 0, 0.05, -0.14, col || 'white', { rx: 0.22 }); b(q, 0.4, 0.2, 0.05, 0, 0.55, 0.2, 'black', { rx: -0.22 }); return q; };
  // 横断歩道（白い帯）
  P.zebra = (g, x, z, w, l, ns) => { const n = Math.floor(w / 0.9); for (let i = 0; i < n; i++) { const t = -w / 2 + 0.45 + i * 0.9; b(g, ns ? 0.45 : l, 0.012, ns ? l : 0.45, x + (ns ? t : 0), -0.046, z + (ns ? 0 : t), 'white').castShadow = false; } };
})();
