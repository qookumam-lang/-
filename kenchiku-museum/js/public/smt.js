/* せんだいメディアテーク 作り込み版
   構成: プレート（7枚の薄い床）・チューブ（13本の鋼管の筒）・スキン（面ごとに違う外皮）。
   寸法は概数（平面 約50m角、高さ 約36m）。階高・チューブの位置と太さは特徴が分かる程度の推定。
   座標: 定禅寺通の側（正面・南）が +z。単位 m。 */
(function () {
  const { box: b, cyl: c, arc, wall: w, rod, stairs } = K;
  const PI = Math.PI, T = THREE;
  const base = K.byId.smt;
  const PB = [7.2, 11.2, 15.2, 20.2, 24.2, 29.2, 34], PT = 0.4;          // プレートの下端と厚さ
  const FL = [0.2].concat(PB.slice(0, 6).map(y => y + PT));              // 各階の床
  const TOP = 34 + PT, HW = 25;
  const TUBES = [[-18, -18, 4.2], [18, -18, 4.2], [18, 18, 4.2], [-18, 18, 4.2], [0, -18, 2.2], [0, 18, 2.4], [-18, 0, 2], [18, 0, 2.2], [-7, -6, 1.6], [8, -5, 1.4], [-6, 7, 1.5], [7, 8, 1.7], [0, 1, 1.2]];
  const clear = (x, z, r) => TUBES.every(t => Math.hypot(x - t[0], z - t[1]) > t[2] + r + 0.5);
  const STAIR = t => t[2] > 3 && t[1] > 0, LIFT = t => t[2] > 3 && t[1] < 0;

  const CEIL = new T.MeshStandardMaterial({ color: 0xf4f3ee, roughness: 0.9, emissive: 0xf4f3ee, emissiveIntensity: 0.32 });
  // チューブの穴をあけたプレート
  function plate(g, top, o) {
    const sh = new T.Shape([[-HW, -HW + 0.9], [HW, -HW + 0.9], [HW, HW - 0.9], [-HW, HW - 0.9]].map(p => new T.Vector2(p[0], p[1])));
    TUBES.forEach(t => { const h = new T.Path(); h.absarc(t[0], t[1], t[2] + 0.28, 0, PI * 2, true); sh.holes.push(h); });
    const geo = new T.ExtrudeGeometry(sh, { depth: PT, bevelEnabled: false, curveSegments: 10 }); geo.rotateX(PI / 2);
    const me = b(g, 1, 1, 1, 0, 0, 0, 'white', o); me.geometry = geo; me.scale.set(1, 1, 1); me.position.set(0, top, 0);
    // 天井面: 下向きの面は地面の照り返し色を拾って茶色く見えるので、白い天井板を別に張って少し自ら明るくする
    const cg = new T.ShapeGeometry(sh, 10); cg.rotateX(PI / 2);
    const ce = new T.Mesh(cg, CEIL); ce.position.set(0, top - PT - 0.012, 0); ce.receiveShadow = false; ce.userData.noCollide = 1; g.add(ce);
    return me;
  }

  K.add(Object.assign({}, base, {
    floors: [{ n: '1階プラザ', x: 0, y: 0.3, z: 14, yaw: 0 }, { n: '2階（情報・こども）', x: 4, y: 7.7, z: 14, yaw: 0 }, { n: '3階（図書館）', x: 0, y: 11.7, z: 14, yaw: 0 }, { n: '5階（ギャラリー）', x: 0, y: 20.7, z: 14, yaw: 0 }, { n: '7階（スタジオ）', x: 0, y: 29.7, z: 14, yaw: 0 }],
    build(g) {
      let sd = 7; const rr = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
      // ── プレート
      b(g, 50, 0.2, 50, 0, 0, 0, 'stonefloor');
      PB.forEach((y, i) => plate(g, y + PT, i === 6 ? { roof: 1 } : null));
      PB.forEach(y => { b(g, 50, 0.06, 0.05, 0, y + PT - 0.03, HW - 0.92, 'stainless'); });   // 南のプレート小口の見切り

      // ── チューブ: 斜めに編んだ鋼管、階ごとの輪、ガラスの囲い
      TUBES.forEach(t => {
        const [x, z, r] = t, n = r > 3 ? 16 : r > 1.8 ? 10 : 8, tk = r > 3 ? 0.11 : 0.07;
        for (let k = 0; k < n; k++) {
          const a0 = (k * 2 * PI) / n, a1 = a0 + (k % 2 ? 1.15 : -1.15);
          const m = rod(g, [x + r * Math.cos(a0), 0.2, z + r * Math.sin(a0)], [x + r * Math.cos(a1), TOP + 1.6, z + r * Math.sin(a1)], tk, 'steel');
          if (m) m.userData.noCollide = 1;
        }
        PB.forEach(y => { const m = c(g, r + 0.06, 0.1, x, y + PT - 0.05, z, 'steel', { open: 1, seg: 24 }); m.userData.noCollide = 1; });
        const gp = 0.36;
        if (STAIR(t)) arc(g, r + 0.22, TOP + 1.4, x, 0.2, z, 'glass', { a0: PI + gp, a1: PI * 3 - gp, seg: 28 });
        else arc(g, r + 0.22, TOP + 1.4, x, 0.2, z, 'glass', { seg: r > 3 ? 28 : 18 });
        c(g, r + 0.3, 0.08, x, TOP + 1.55, z, 'glass', { seg: 24, roof: 1 });          // 光を落とす頂部のふた
      });

      // ── 階段のチューブ（正面側の2本）: 折り返し階段をガラスの箱に収める
      TUBES.filter(STAIR).forEach(t => {
        const [cx, cz] = t;
        for (let s = 0; s < 6; s++) {
          const y0 = FL[s], H = FL[s + 1] - y0, nf = H > 5.2 ? 4 : 2, h = H / nf;
          for (let k = 0; k < nf; k++) {
            const y = y0 + k * h, up = k % 2 === 0;
            if (up) stairs(g, 1.3, h, 4.4, cx - 0.7, y, cz - 2.2, 'white', { n: Math.round(h / 0.185) });
            else stairs(g, 1.3, h, 4.4, cx + 0.7, y, cz + 2.2, 'white', { n: Math.round(h / 0.185), ry: PI });
            if (up) b(g, 2.76, 0.1, 1.2, cx, y + h - 0.1, cz + 2.8, 'white');
            else if (k < nf - 1) b(g, 2.76, 0.1, 1.2, cx, y + h - 0.1, cz - 2.8, 'white');
          }
        }
        FL.forEach((y, i) => { if (i) b(g, 2.76, 0.14, 2.7, cx, y - 0.14, cz - 3.5, 'white'); });   // 各階の床とつなぐ橋
        const yb = 0.2, hh = TOP + 1.2 - yb;
        [-1.4, 1.4].forEach(e => w(g, cx + e, cz - 4.55, cx + e, cz + 3.42, yb, hh, 'glass', { t: 0.03 }));
        w(g, cx - 1.4, cz + 3.42, cx + 1.4, cz + 3.42, yb, hh, 'glass', { t: 0.03 });
        w(g, cx, cz - 2.2, cx, cz + 2.2, yb, hh, 'glass', { t: 0.03 });
      });
      // ── エレベーターのチューブ（奥の2本）
      TUBES.filter(LIFT).forEach((t, i) => {
        const [cx, cz] = t;
        [[-1.25, -1.25], [1.25, -1.25], [1.25, 1.25], [-1.25, 1.25]].forEach(p => b(g, 0.1, TOP, 0.1, cx + p[0], 0.2, cz + p[1], 'dsteel'));
        PB.forEach(y => { b(g, 2.6, 0.1, 0.1, cx, y + PT, cz + 1.25, 'dsteel'); b(g, 2.6, 0.1, 0.1, cx, y + PT, cz - 1.25, 'dsteel'); });
        const cy = FL[i ? 3 : 0];
        b(g, 2.2, 2.5, 2.2, cx, cy, cz, 'stainless'); b(g, 1.1, 2.1, 0.04, cx, cy, cz + 1.12, 'dsteel');
      });

      // ── スキン（面ごとに違う）
      // 南: 全面ガラス。プレートより外に張り出し、床の位置に白い帯、細い方立
      w(g, -HW, HW, HW, HW, 0.2, TOP - 0.2, 'glass', { t: 0.06 });
      for (let x = -HW; x <= HW + 0.01; x += 2.5) b(g, 0.035, TOP - 0.2, 0.2, x, 0.2, HW - 0.14, 'stainless');
      PB.forEach(y => b(g, 50, 0.5, 0.02, 0, y - 0.05, HW + 0.04, 'enamel'));
      b(g, 50.2, 0.12, 0.3, 0, TOP, HW - 0.1, 'stainless', { roof: 1 });
      // 正面の入口（大きな折れ戸）
      K.door(g, -5, 5, 0, 3.4, HW - 0.6, HW + 0.6, 'z');
      [-5, 5].forEach(x => b(g, 0.12, 3.4, 0.14, x, 0.2, HW, 'dsteel')); b(g, 10.1, 0.12, 0.14, 0, 3.6, HW, 'dsteel');
      [-2.5, 0, 2.5].forEach(x => b(g, 0.06, 3.4, 0.1, x, 0.2, HW, 'dsteel'));
      // 東: ガラスと細かい方立、階ごとの無目
      w(g, HW, -HW, HW, HW, 0.2, TOP - 0.2, 'glass', { t: 0.06 });
      for (let z = -HW; z <= HW + 0.01; z += 1.25) b(g, 0.12, TOP - 0.2, 0.035, HW + 0.02, 0.2, z, 'stainless');
      PB.forEach(y => b(g, 0.1, PT + 0.1, 50, HW + 0.03, y - 0.05, 0, 'grey'));
      // 北: 階ごとにガラス・半透明の板・アルミの板を並べ替える
      FL.forEach((y, i) => {
        const top = i < 6 ? PB[i] : TOP, h = top - y;
        for (let k = 0; k < 20; k++) { const x = -HW + 1.25 + k * 2.5, v = rr(), m = v < 0.42 ? 'glass' : v < 0.72 ? 'enamel' : 'stainless'; b(g, 2.46, h, m === 'glass' ? 0.05 : 0.08, x, y, -HW, m); }
        b(g, 50, PT, 0.12, 0, top, -HW, 'grey');
      });
      // 西: 設備と避難階段を覆う鋼の横ルーバー
      w(g, -HW + 0.5, -HW, -HW + 0.5, HW, 0.2, TOP - 0.2, 'dsteel', { t: 0.1 });
      for (let y = 0.6; y < TOP; y += 0.45) b(g, 0.16, 0.05, 50, -HW, y, 0, 'roofsteel', { rz: 0.5 });
      for (let z = -HW; z <= HW + 0.01; z += 5) b(g, 0.1, TOP - 0.2, 0.1, -HW + 0.12, 0.2, z, 'roofsteel');

      // ── 屋上: ルーバーの大屋根と機械
      for (let x = -20; x <= 20; x += 10) for (let z = -20; z <= 20; z += 10) if (clear(x, z, 0.3)) b(g, 0.16, 3.2, 0.16, x, TOP, z, 'steel', { roof: 1 });
      [-20, -10, 0, 10, 20].forEach(z => b(g, 44, 0.2, 0.14, 0, TOP + 3.2, z, 'steel', { roof: 1 }));
      for (let x = -22; x <= 22; x += 0.8) b(g, 0.05, 0.22, 44, x, TOP + 3.4, 0, 'roofsteel', { roof: 1, rz: 0.45 });
      [[-10, -9, 6, 2.2, 4], [9, 10, 5, 1.8, 6], [-11, 12, 4, 2, 3]].forEach(q => b(g, q[2], q[3], q[4], q[0], TOP, q[1], 'grey', { roof: 1 }));
      b(g, 49.6, 1.1, 0.06, 0, TOP, -HW + 0.2, 'glass', { roof: 1 }); b(g, 0.06, 1.1, 49.6, HW - 0.2, TOP, 0, 'glass', { roof: 1 });

      // ── 天井の照明（階ごとに並べ方を変える）
      PB.forEach((y, i) => {
        if (i === 6) return;
        const st = [5, 4, 3.2, 3.2, 5, 5][i], ln = i === 2 || i === 3;
        for (let x = -22; x <= 22; x += st) for (let z = -21; z <= 21; z += ln ? 6 : st) if (clear(x, z, 0.4)) b(g, ln ? 0.1 : 0.5, 0.04, ln ? 4.6 : 0.5, x, y - 0.045, z, 'enamel');
      });

      // ── 家具
      const chair = (x, y, z, m) => { c(g, 0.22, 0.05, x, y + 0.42, z, m, { seg: 10 }); c(g, 0.03, 0.42, x, y, z, 'chrome', { seg: 6 }); };
      const table = (x, y, z, r, m) => { if (!clear(x, z, r + 0.6)) return; c(g, r, 0.04, x, y + 0.7, z, m || 'white', { seg: 16 }); c(g, 0.05, 0.7, x, y, z, 'chrome', { seg: 6 }); for (let k = 0; k < 4; k++) chair(x + Math.cos(k * PI / 2 + 0.6) * (r + 0.38), y, z + Math.sin(k * PI / 2 + 0.6) * (r + 0.38), 'black'); };
      const desk = (x, y, z, wd, dp, m) => { if (!clear(x, z, Math.max(wd, dp) / 2)) return; b(g, wd, 0.04, dp, x, y + 0.7, z, m || 'white'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => b(g, 0.04, 0.7, 0.04, x + p[0] * (wd / 2 - 0.05), y, z + p[1] * (dp / 2 - 0.05), 'chrome')); };
      const BOOK = ['red', 'blue', 'yellow', 'verde', 'ochre', 'hsred', 'greyd'];
      const shelf = (x, y, z, len, hgt) => { if (!clear(x, z, len / 2)) return; b(g, len, hgt, 0.5, x, y, z, 'white'); for (let s2 = 0; s2 < Math.floor(hgt / 0.36); s2++) for (let k = 0; k < 3; k++) { const l2 = len / 3 - 0.06; b(g, l2, 0.26, 0.54, x + (k - 1) * (len / 3), y + 0.08 + s2 * 0.36, z, BOOK[Math.floor(rr() * BOOK.length)]); } };
      const sofa = (x, y, z, wd, m, ry) => { if (!clear(x, z, wd / 2)) return; b(g, wd, 0.4, 0.8, x, y, z, m, { ry }); };

      // 1階プラザ: 受付、カフェ、ショップ
      let y = FL[0];
      arc(g, 3.2, 1.05, -11, y, 12, 'red', { a0: PI * 0.5, a1: PI * 1.5, seg: 20 }); c(g, 3.3, 0.05, -11, y + 1.05, 12, 'white', { a0: PI * 0.5, a1: PI * 1.5, seg: 20 });
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) table(8 + i * 3.4, y, 12 + j * 3.6, 0.45);
      b(g, 6, 1.0, 0.7, 13, y, 6.2, 'stainless'); b(g, 6, 1.9, 0.5, 13, y, 4.6, 'black');
      for (let i = 0; i < 4; i++) shelf(-12 + i * 0.0, y, -6 - i * 2.2, 5, 1.5);
      for (let i = 0; i < 3; i++) desk(-4 + i * 4, y, -12, 2.4, 1.2, 'woodf');
      // 2階: 情報・こどもの本。低い白い仕切りと丸い読書の島
      y = FL[1];
      [[-11, 11, 3.4, 0.2, 4.2], [10, 13, 3, 1.4, 5.4], [11, -11, 3.6, 3.4, 7.2], [-12, -10, 3, 4.4, 8.6]].forEach(q => { if (clear(q[0], q[1], q[2])) arc(g, q[2], 1.3, q[0], y, q[1], 'shojip', { a0: q[3], a1: q[4], seg: 20 }); });
      [[-11, 11], [10, 13], [11, -11], [-12, -10]].forEach(p => table(p[0], y, p[1], 0.6, 'woodf'));
      for (let i = 0; i < 6; i++) { const x = -3 + (i % 3) * 3, z = 13 + Math.floor(i / 3) * 3; if (clear(x, z, 0.6)) b(g, 0.7, 0.45, 0.7, x, y, z, ['red', 'yellow', 'blue', 'verde'][i % 4]); }
      for (let i = 0; i < 5; i++) shelf(-2 + i * 0.0, y, -9 - i * 2.0, 6, 1.15);
      for (let i = 0; i < 4; i++) desk(-20 + 0, y, -8 + i * 4.5, 1.4, 3, 'white');
      // 3・4階: 図書館。書架の列と、南のガラス沿いの閲覧席
      [2, 3].forEach(f => {
        y = FL[f];
        for (let r = 0; r < 11; r++) { const z = -21 + r * 2.4; [-13.5, -2.5, 8.5].forEach(x => { if (f === 3 && x > 0) return; shelf(x, y, z, 7.5, f === 2 ? 1.9 : 1.5); }); }
        for (let i = 0; i < 9; i++) { const x = -20 + i * 5; desk(x, y, 21.5, 3.6, 1.1, 'woodf'); if (clear(x, 21.5, 2)) [-1, 0, 1].forEach(e => chair(x + e * 1.1, y, 20.5, 'black')); }
        for (let i = 0; i < 3; i++) sofa(14 + (i % 2) * 3, y, 8 + i * 3.2, 2.2, 'verde', 0.3 * i);
        if (f === 3) for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) desk(7 + j * 5, y, -20 + i * 3.4, 3.2, 1.2, 'white');
      });
      // 5・6階: ギャラリー。可動の展示壁と長椅子
      [4, 5].forEach(f => {
        y = FL[f]; const top = PB[f] - y;
        const ws = f === 4 ? [[-14, -12, -14, 2], [-14, 2, -6, 2], [3, -14, 13, -14], [13, -14, 13, -4], [-3, 12, 9, 12], [12, 4, 12, 14], [-12, 10, -12, 20]] : [[-15, -15, 5, -15], [-15, -15, -15, -3], [5, -15, 5, -9], [-12, 4, 2, 4], [2, 4, 2, 14], [11, -6, 11, 10], [11, 10, 19, 10], [-13, 13, -4, 13]];
        ws.forEach(q => { const mx = (q[0] + q[2]) / 2, mz = (q[1] + q[3]) / 2; if (!clear(mx, mz, 1.5)) return; w(g, q[0], q[1], q[2], q[3], y, top - 0.5, 'white', { t: 0.3 }); const fr = [[0.9, 1.2], [1.4, 1.0], [0.7, 0.9]]; for (let k = 0; k < 3; k++) { const tt = 0.22 + k * 0.28, px = q[0] + (q[2] - q[0]) * tt, pz = q[1] + (q[3] - q[1]) * tt, al = q[0] === q[2]; b(g, al ? 0.04 : fr[k][0], fr[k][1], al ? fr[k][0] : 0.04, px + (al ? 0.17 : 0), y + 1.1, pz + (al ? 0 : 0.17), ['black', 'ochre', 'greyd'][k]); } });
        [[-8, -6], [7, -2], [-2, 17], [16, 16]].forEach(p => { if (clear(p[0], p[1], 1.2)) b(g, 2.2, 0.42, 0.6, p[0], y, p[1], 'black'); });
      });
      // 7階: スタジオ。緑の曲面の部屋、ラウンジ、長い机
      y = FL[6];
      arc(g, 6, PB[6] - y - 0.6, -9, y, -10, 'verde', { a0: 0.5, a1: PI * 1.75, seg: 28 });
      arc(g, 4.2, PB[6] - y - 0.6, 11, y, -11, 'white', { a0: PI * 0.9, a1: PI * 2.4, seg: 24 });
      for (let i = 0; i < 5; i++) sofa(-12 + i * 5.5, y, 14 + (i % 2) * 2.4, 2.6, i % 2 ? 'red' : 'white', 0.25 * (i - 2));
      for (let i = 0; i < 4; i++) { desk(8 + i * 0.0, y, 2 + i * 3.2, 5, 1.2, 'white'); if (clear(8, 2 + i * 3.2, 2.6)) [-1.5, 0, 1.5].forEach(e => chair(8 + e, y, 2 + i * 3.2 + 0.95, 'verde')); }
      for (let i = 0; i < 3; i++) table(-14 + i * 4, y, 4, 0.5);
    }
  }));
})();
