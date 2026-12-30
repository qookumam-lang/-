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
  P.car = (g, x, z, ry, o) => {
    const q = at(g, x, z, ry), col = (o && o.col) || 'white';
    b(q, 1.7, 0.6, 4.3, 0, 0.3, 0, col); b(q, 1.56, 0.52, 2.3, 0, 0.9, -0.2, col);
    b(q, 1.6, 0.4, 2.0, 0, 0.94, -0.2, 'blackst'); b(q, 1.5, 0.42, 2.34, 0, 0.93, -0.2, 'blackst');
    b(q, 1.58, 0.04, 2.1, 0, 1.42, -0.2, col);
    [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]].forEach(w => { c(q, 0.32, 0.22, w[0], 0.32, w[1], 'black', { seg: 12, rz: PI / 2, c: 1 }); c(q, 0.17, 0.23, w[0], 0.32, w[1], 'stainless', { seg: 8, rz: PI / 2, c: 1 }); });
    [-0.6, 0.6].forEach(e => { b(q, 0.34, 0.14, 0.04, e, 0.62, 2.14, 'shojip'); b(q, 0.34, 0.12, 0.04, e, 0.66, -2.14, 'red'); });
    b(q, 0.5, 0.14, 0.03, 0, 0.42, 2.15, 'white'); b(q, 1.72, 0.14, 0.2, 0, 0.3, 2.1, 'greyd'); b(q, 1.72, 0.14, 0.2, 0, 0.3, -2.1, 'greyd');
    [-0.9, 0.9].forEach(e => b(q, 0.08, 0.1, 0.16, e, 0.98, 0.85, col));
    return q;
  };
  // 室外機・貯水槽・袖看板・置き看板（建物まわりの小物）
  P.ac = (g, x, y, z, ry) => { const q = at(g, x, z, ry); q.position.y = y; b(q, 0.8, 0.6, 0.3, 0, 0, 0, 'enamel'); c(q, 0.22, 0.02, -0.12, 0.3, 0.155, 'greyd', { seg: 10, rx: PI / 2, c: 1 }); return q; };
  P.tank = (g, x, y, z) => { c(g, 1.0, 1.6, x, y + 0.9, z, 'enamel', { seg: 14 }); c(g, 1.03, 0.08, x, y + 2.5, z, 'grey', { seg: 14 }); [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(p => b(g, 0.1, 0.9, 0.1, x + p[0], y, z + p[1], 'dsteel')); };
  P.aboard = (g, x, z, ry, col) => { const q = at(g, x, z, ry); b(q, 0.55, 0.9, 0.04, 0, 0.05, 0.14, col || 'white', { rx: -0.22 }); b(q, 0.55, 0.9, 0.04, 0, 0.05, -0.14, col || 'white', { rx: 0.22 }); b(q, 0.4, 0.2, 0.05, 0, 0.55, 0.2, 'black', { rx: -0.22 }); return q; };
  // 横断歩道（白い帯）
  P.zebra = (g, x, z, w, l, ns) => { const n = Math.floor(w / 0.9); for (let i = 0; i < n; i++) { const t = -w / 2 + 0.45 + i * 0.9; b(g, ns ? 0.45 : l, 0.012, ns ? l : 0.45, x + (ns ? t : 0), -0.046, z + (ns ? 0 : t), 'white').castShadow = false; } };
})();
