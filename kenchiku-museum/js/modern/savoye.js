/* サヴォア邸 作り込み版
   根拠: Wikipedia（en: Villa Savoye / ja: サヴォア邸）で確かめられるのは、五原則、柱間 4.75m、
   「16等分した正方形を2辺方向に張り出した平面」、長い立面は柱が面一・短い立面は柱が引っ込むこと、
   1階=玄関ホール・スロープ・階段・車庫・使用人室、2階=居間・台所・寝室3つ・テラス、屋上=ソラリウム、
   1階の曲面ガラスは車の回転半径で決まること、スロープが屋内で2階へ、屋外で屋上へ続くこと、まで。
   階高・室の寸法・窓割り・家具の位置などは図面を参照できていないため推定（basis に明記）。
   座標: 玄関（曲面ガラスの頂点）のある側が +z。スロープの軸は z 方向。単位 m。 */
(function () {
  const { box: b, cyl: c, arc, frust, surf, rod, plant } = K;
  const PI = Math.PI;

  const SP = 4.75;                         // 柱間（資料どおり）
  const HX = 9.5, HZ = 10.75;              // 2階の箱の半幅: 19.0 × 21.5（4スパン＋両側 1.25 の張り出し。張り出し寸法は推定）
  const WT = 0.25, IX = HX - WT, IZ = HZ - WT;
  const FL1 = 0.1, SB = 2.85, F2 = 3.2, CL = 6.0, RF = 6.3, PT = 6.6;   // 高さはすべて推定
  const SILL = F2 + 0.95, HEAD = F2 + 2.05;                              // 水平連続窓
  const ZA = 3.75, ZB = -5.75, ZL = -7.0;   // スロープ: 上り口／折返し側の端／踊場の奥
  const M1 = (FL1 + F2) / 2, M2 = (F2 + RF) / 2;
  const UR = 5.9, UZ = 1.6;                // 1階の U 字壁: 半径と半円の中心
  const SX = -3.5, SZ = 1.2, SR = 1.15;    // らせん階段
  const W = 'savWhite', GR = 'savGreen', FR = 'dsteel';
  const INV = new THREE.MeshBasicMaterial({ visible: false });

  /* ── 質感 ── */
  const plaster = (name, col, a) => K.defTex(name, { uv: [2.6, 2.6], rough: 0.92, size: 512 }, function (x, w, h) {
    x.fillStyle = col; x.fillRect(0, 0, w, h);
    if (K.texTools.photo(x, w, h, 'plaster', 2.6, 1.3)) { x.globalAlpha = a || 0.8; x.fillStyle = col; x.fillRect(0, 0, w, h); x.globalAlpha = 1; }
  });
  plaster(W, '#fdfcf8', 0.9);
  plaster(GR, '#35543f', 0.85);
  plaster('savGreenD', '#263c30', 0.9);
  plaster('savRose', '#efd3c4', 0.85);
  plaster('savBlue', '#a9bfcf', 0.82);
  plaster('savSalmon', '#dc9a78', 0.85);
  plaster('savNavy', '#3f5f86', 0.85);
  K.defTex('savGravel', { img: 'g_gravel', uv: [3, 3], rough: 1 }, function (x, w, h) { x.fillStyle = '#b3aea0'; x.fillRect(0, 0, w, h); });
  K.defTex('savGrass', { img: 'g_grass', uv: [3, 3], rough: 1 }, function (x, w, h) { x.fillStyle = '#7f9a5c'; x.fillRect(0, 0, w, h); });
  K.defTex('savPave', { uv: [2.4, 2.4], rough: 0.9, bump: 0.01, size: 1024 }, function (x, w, h, bump) {     // テラスのコンクリート平板（600角は推定）
    const r = K.texTools.rng(31), n = 4, s = w / n;
    x.fillStyle = bump ? '#909090' : '#c9c6bc'; x.fillRect(0, 0, w, h);
    if (!bump) { K.texTools.photo(x, w, h, 'conc', 2.4, 1.2, '#f0eee6'); K.texTools.mottle(x, w, h, r, 30, 'rgba(70,70,60,0.06)', 'rgba(240,238,228,0.06)', 150); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (!bump) { x.fillStyle = r() < 0.5 ? `rgba(60,60,55,${r() * 0.07})` : `rgba(245,243,235,${r() * 0.07})`; x.fillRect(i * s, j * s, s, s); }
      x.strokeStyle = bump ? '#303030' : 'rgba(70,72,62,0.75)'; x.lineWidth = 3; x.strokeRect(i * s, j * s, s, s);
    }
  });
  K.defTex('savTileD', { uv: [0.6, 0.6], rough: 0.4, size: 512 }, function (x, w, h) {                        // ホールの床タイル（斜め張り。寸法は推定）
    const r = K.texTools.rng(8);
    x.fillStyle = '#e4dfd0'; x.fillRect(0, 0, w, h);
    K.texTools.speck(x, w, h, r, 2500, 0.05);
    x.strokeStyle = 'rgba(120,112,96,0.8)'; x.lineWidth = 2.5;
    for (let k = -2; k <= 4; k++) { x.beginPath(); x.moveTo(k * w / 2, 0); x.lineTo(k * w / 2 + w, h); x.stroke(); x.beginPath(); x.moveTo(k * w / 2, 0); x.lineTo(k * w / 2 - w, h); x.stroke(); }
  });
  K.defTex('savMosaic', { uv: [0.4, 0.4], rough: 0.3, size: 512 }, function (x, w, h) {                       // 浴室のモザイクタイル
    const r = K.texTools.rng(19), n = 16, s = w / n;
    x.fillStyle = '#c9d2d4'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = r(); x.fillStyle = `rgb(${96 + v * 40 | 0},${138 + v * 36 | 0},${160 + v * 34 | 0})`; x.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
  });

  /* ── 自前の部品 ── */
  const inv = (g, w, h, d, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), INV); me.position.set(x, y + h / 2, z); g.add(me); return me; };
  // 軸 ax（'x' なら x 方向に延びる）の箱
  const bar = (g, ax, a0, a1, cc, y, h, t, m, o) => (a1 - a0 < 0.005 ? null : ax === 'x' ? b(g, a1 - a0, h, t, (a0 + a1) / 2, y, cc, m, o) : b(g, t, h, a1 - a0, cc, y, (a0 + a1) / 2, m, o));
  // 間仕切り壁。doors: [[d0,d1,開き側(±1, 0で扉なし)]…]
  function pw(g, ax, a0, a1, cc, y, h, m, doors, t) {
    t = t || 0.1; let s = a0; const dh = 2.05;
    (doors || []).forEach(d => {
      bar(g, ax, s, d[0], cc, y, h, t, m); bar(g, ax, d[0], d[1], cc, y + dh, h - dh, t, m);
      if (d[2]) {                                             // 扉は開け放して壁に沿わせる（当たり判定なし）
        const w = d[1] - d[0] - 0.04, off = d[2] * (w / 2 + t / 2), hx = d[3] ? d[1] - 0.02 : d[0] + 0.02;
        const me = ax === 'x' ? b(g, 0.04, dh - 0.02, w, hx, y, cc + off, 'grey') : b(g, w, dh - 0.02, 0.04, cc + off, y, hx, 'grey');
        me.userData.noCollide = true;
      }
      s = d[1];
    });
    bar(g, ax, s, a1, cc, y, h, t, m);
  }
  // サッシ（黒っぽい枠＋ガラス）。o.div 方立の位置、o.n 等分、o.door 通り抜けられる範囲
  function win(g, ax, a0, a1, cc, y, h, o) {
    o = o || {};
    const f = o.f || 0.05, d = 0.07, m = o.m || FR, O = o.roof ? { roof: 1 } : undefined;
    bar(g, ax, a0, a1, cc, y, f, d, m, O); bar(g, ax, a0, a1, cc, y + h - f, f, d, m, O);
    let div = o.div || [];
    if (o.n) for (let i = 1; i < o.n; i++) div = div.concat(a0 + (a1 - a0) * i / o.n);
    [a0 + f / 2, a1 - f / 2].concat(div).forEach(p => bar(g, ax, p - f / 2, p + f / 2, cc, y, h, d, m, O));
    (o.rails || []).forEach(r => bar(g, ax, a0, a1, cc, y + r, f, d, m, O));
    bar(g, ax, a0 + f / 2, a1 - f / 2, cc, y + f / 2, h - f, 0.012, 'glass', O);
    if (o.door) { const [p, q] = o.door; if (ax === 'x') K.door(g, p, q, y - 0.3, y + h, cc - 0.5, cc + 0.5, 'z'); else K.door(g, cc - 0.5, cc + 0.5, y - 0.3, y + h, p, q, 'x'); }
  }
  // 上端・下端が z 方向に傾いた壁（スロープの手すり壁など）
  function wallS(g, x0, x1, z0, z1, b0, b1, t0, t1, m, o) {
    return frust(g, [[x0, b0, z0], [x1, b0, z0], [x1, b1, z1], [x0, b1, z1]], [[x0, t0, z0], [x1, t0, z0], [x1, t1, z1], [x0, t1, z1]], m, o);
  }
  // スロープ1本: z=ZA での高さ yA、z=ZB での高さ yB
  function run(g, x0, x1, yA, yB, o) {
    const L = ZA - ZB, dy = yA - yB, th = -Math.atan2(dy, L), t = 0.15, cy = (yA + yB) / 2 - t / 2 / Math.cos(th);
    b(g, x1 - x0, t, Math.hypot(L, dy), (x0 + x1) / 2, cy - t / 2, (ZA + ZB) / 2, 'concS', Object.assign({ rx: th }, o));
    b(g, x1 - x0, 0.02, Math.hypot(L, dy), (x0 + x1) / 2, cy - (t / 2 + 0.011) / Math.cos(th) - 0.01, (ZA + ZB) / 2, W, Object.assign({ rx: th }, o));   // 裏は白
  }
  const lin = (z, yA, yB) => yB + (yA - yB) * (z - ZB) / (ZA - ZB);
  // 厚みのある曲面壁（屋上のソラリウム）。角度は +z から +x 回り
  function curved(g, cx, cz, r, a0, a1, y, h, m, o) {
    const t = 0.15, P = (rr, a, yy) => [cx + rr * Math.sin(a), yy, cz + rr * Math.cos(a)], n = Math.max(8, Math.round(Math.abs(a1 - a0) * 9));
    surf(g, (u, v) => P(r, a0 + (a1 - a0) * u, y + h * v), n, 1, m, o);
    surf(g, (u, v) => P(r - t, a0 + (a1 - a0) * u, y + h * v), n, 1, m, o);
    surf(g, (u, v) => P(r - t * v, a0 + (a1 - a0) * u, y + h), n, 1, m, o);
    [a0, a1].forEach(a => surf(g, (u, v) => P(r - t * u, a, y + h * v), 1, 1, m, o));
  }
  // 穴あきの床版（らせん階段まわり）
  function holePlate(g, x0, x1, z0, z1, cx, cz, r, y, t, m) {
    const sh = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(p => new THREE.Vector2(p[0], -p[1])));
    const hp = new THREE.Path(); hp.absarc(cx, -cz, r, 0, PI * 2, true); sh.holes.push(hp);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 28 });
    geo.rotateX(-PI / 2);
    const me = new THREE.Mesh(geo, K.m(m)); me.position.y = y; me.castShadow = me.receiveShadow = true; g.add(me);
  }

  /* ── 家具 ── */
  function shrub(g, x, y, z, r, o) {                          // 植込みの低木（屋上のものは屋根と一緒に消えるよう自前で作る）
    [[0, 0.7, 0, 1], [0.6, 0.5, 0.2, 0.7], [-0.5, 0.45, -0.3, 0.75]].forEach(q => {
      const me = new THREE.Mesh(new THREE.IcosahedronGeometry(r * q[3], 1), K.m('leaf'));
      me.position.set(x + q[0] * r, y + q[1] * r, z + q[2] * r); me.scale.y = 0.8; me.castShadow = me.receiveShadow = true; me.userData.noCollide = true;
      if (o && o.roof) me.userData.roof = 1; g.add(me);
    });
  }
  const GLOBE = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d8, emissiveIntensity: 0.9, roughness: 0.4, clippingPlanes: [K.clip] });
  const globe = (g, x, y, z, r) => { K.dome(g, r || 0.13, x, y - (r || 0.13) - 0.06, z, 'enamel', { roof: 0, tl: PI }).material = GLOBE; c(g, 0.012, 0.06, x, y - 0.06, z, 'chrome', { seg: 6 }); };   // 乳白ガラスの球形照明（光源なし）
  function grp(g, x, y, z, ry) { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry || 0; g.add(q); return q; }
  function armchair(g, x, y, z, ry) {                         // 鋼管と革の角形ひじ掛け椅子（LC2 風）
    const q = grp(g, x, y, z, ry);
    b(q, 0.5, 0.2, 0.52, 0, 0.2, 0.02, 'black');
    [-0.31, 0.31].forEach(s => b(q, 0.12, 0.36, 0.6, s, 0.2, 0, 'black'));
    b(q, 0.74, 0.4, 0.12, 0, 0.2, -0.3, 'black');
    [[-0.37, -0.36], [0.37, -0.36], [-0.37, 0.3], [0.37, 0.3]].forEach(p => c(q, 0.012, 0.62, p[0], 0, p[1], 'chrome', { seg: 6 }));
    b(q, 0.76, 0.02, 0.02, 0, 0.6, -0.36, 'chrome'); [-0.37, 0.37].forEach(s => b(q, 0.02, 0.02, 0.66, s, 0.6, -0.03, 'chrome'));
  }
  function chaise(g, x, y, z, ry) {                           // 寝椅子（シェーズ・ロング LC4 風）
    const q = grp(g, x, y, z, ry), pr = [[-0.8, 0.78], [-0.3, 0.36], [0.2, 0.52], [0.8, 0.34]];
    const f = u => { const k = Math.min(2, Math.floor(u * 3)), t = u * 3 - k; return [pr[k][0] + (pr[k + 1][0] - pr[k][0]) * t, pr[k][1] + (pr[k + 1][1] - pr[k][1]) * t]; };
    surf(q, (u, v) => { const p = f(u); return [(v - 0.5) * 0.52, p[1], p[0]]; }, 3, 1, 'black');
    surf(q, (u, v) => { const p = f(u); return [(v - 0.5) * 0.52, p[1] - 0.05, p[0]]; }, 3, 1, 'black');
    [-0.27, 0.27].forEach(s => K.arc(q, 0.55, 0.02, s, 0.7, -0.05, 'chrome', { seg: 14, a0: -2.4, a1: -0.74, c: 1 }).rotation.set(0, 0, PI / 2));
    b(q, 0.6, 0.03, 0.9, 0, 0.1, -0.05, 'dsteel'); [[-0.28, -0.45], [0.28, -0.45], [-0.28, 0.35], [0.28, 0.35]].forEach(p => b(q, 0.04, 0.1, 0.04, p[0], 0, p[1], 'dsteel'));
    b(q, 0.3, 0.1, 0.12, 0, 0.8, -0.78, 'black');
  }
  function chair(g, x, y, z, ry) {                            // 曲木の小椅子
    const q = grp(g, x, y, z, ry);
    c(q, 0.2, 0.03, 0, 0.44, 0, 'oakd', { seg: 14 });
    [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]].forEach(p => c(q, 0.014, p[1] < 0 ? 0.85 : 0.44, p[0], 0, p[1], 'oakd', { seg: 6 }));
    b(q, 0.34, 0.1, 0.02, 0, 0.75, -0.15, 'oakd');
  }
  function table(g, w, d, h, x, y, z, m) {
    b(g, w, 0.04, d, x, y + h - 0.04, z, m || 'oakd');
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => c(g, 0.02, h - 0.04, x + p[0] * (w / 2 - 0.08), y, z + p[1] * (d / 2 - 0.08), 'chrome', { seg: 8 }));
  }
  function bed(g, x, y, z, ry, w, cover) {
    const q = grp(g, x, y, z, ry); w = w || 1.0;
    b(q, w, 0.28, 2.0, 0, 0, 0, 'oakd'); b(q, w - 0.04, 0.16, 1.96, 0, 0.28, 0, 'shoji');
    b(q, w - 0.02, 0.05, 1.35, 0, 0.42, 0.3, cover || 'savBlue'); b(q, w * 0.6, 0.1, 0.36, 0, 0.44, -0.75, 'enamel');
    b(q, w, 0.75, 0.05, 0, 0, -1.02, 'oakd');
  }

  K.add({
    id: 'savoye', theme: 'modern', name: 'サヴォア邸', arch: 'ル・コルビュジエ（＋ピエール・ジャンヌレ）', year: '1931年', place: 'フランス・ポワシー', struct: '鉄筋コンクリート造',
    detail: true, solid: true,
    facts: [['設計・施工', '1928年設計開始、1931年竣工'], ['柱間', '4.75m（当初案の5mから縮小）'], ['用途', '週末住宅（別荘）'], ['保存', '1960年代にフランスの歴史的建造物に指定、2016年に世界遺産（ル・コルビュジエの建築作品の一つ）'], ['内装・家具', 'シャルロット・ペリアンが協力']],
    points: [
      '近代建築の五原則（ピロティ・屋上庭園・自由な平面・水平連続窓・自由な立面）を、最も完成度高く実現した住宅。',
      '居室を2階に持ち上げ、1階はピロティとする。1階の曲面ガラスの壁は、自動車の回転半径から決められた。',
      '平面の中央にスロープ（斜路）があり、1階ホールから2階へ、さらに屋外へ出て屋上のソラリウムまで続く。歩きながら空間が移り変わる「建築的プロムナード」。',
      '2階は居間・台所・寝室とテラス（空中庭園）からなり、四周に水平連続窓がまわる。テラスの部分は同じ帯がガラスのない開口になる。',
      '鉄筋コンクリートの独立柱で支えるので壁は自由に配置でき、立面も構造から解放されている。'
    ],
    basis: [
      'Wikipedia（en: Villa Savoye、ja: サヴォア邸）で確かめた事項: 五原則、柱間4.75m、16等分の正方形を2方向へ張り出した平面、長い立面では柱が外壁と面一で短い立面では柱が引っ込むこと、各階の室構成（1階=玄関ホール・スロープ・階段・車庫・運転手と女中の部屋／2階=居間・台所・主寝室・息子の寝室・客用寝室・テラス／屋上=ソラリウム）、曲面ガラスが車の回転半径で決まったこと、スロープが屋内で2階へ・屋外で屋上へ続くこと、テラスの開口に細い小柱が2本立つこと、玄関ホールの洗面台、窓枠が木製であること、雨樋や水切りを外壁に付けていないこと。歴史的建造物の指定年は en 版が1965年、ja 版が1964年とするため「1960年代」と書いた。',
      '外形 19.0×21.5m は「4.75m×4スパン＋両側の張り出し」として組んだ推定値（張り出し 1.25m は推定）。階高（約3.1m）、窓の高さ、パラペット、柱の太さも推定。',
      '室の並び（玄関側に居間と台所、その奥にテラス、反対側に寝室群、最奥に主寝室・浴室）は一般に知られる平面の記憶に基づく再構成で、壁の位置・室の寸法・扉の位置は推定。方位は示していない。',
      'スロープは歩いて登れるよう勾配を約1/6（1本 9.5m）とした。実物の勾配・長さは確認できていない。らせん階段は1回転・18段の推定形。',
      '屋上ソラリウムの曲面壁の形と淡い色（ばら色・青）、内部の色壁、家具（鋼管の椅子・寝椅子など）、台所・浴室の設備、1階の使用人室の間取り、車庫の扉は推定。浴室のタイル張りの寝椅子は実物にあるが、形と寸法は推定。',
      '周囲の芝生・木立・砂利の車路は雰囲気を起こしたもので、配置は推定。門番小屋は作っていない。',
      'しっくい・コンクリート・砂利・木の床・樹木・空は、別の場所で撮影された実物スキャン素材（Poly Haven）で、この建物そのものの写真ではない。'
    ],
    floors: [
      { n: '芝生から見る', x: 15, y: 0, z: 27, yaw: 0.5, pitch: 0.05 },
      { n: 'ピロティ（玄関前）', x: 3.2, y: 0.03, z: 11.6, yaw: 0.55, pitch: 0.05 },
      { n: '1階ホール', x: 3.2, y: FL1, z: 5.4, yaw: 0.75 },
      { n: 'スロープの踊場', x: 0.6, y: M1, z: -6.4, yaw: PI + 0.25, pitch: 0.1 },
      { n: '2階ホール', x: -2.2, y: F2, z: 3.9, yaw: -2.2 },
      { n: '居間', x: -2.6, y: F2, z: 7.6, yaw: -1.75 },
      { n: '台所', x: -6.3, y: F2, z: 6.6, yaw: 2.6 },
      { n: 'テラス（空中庭園）', x: 8.0, y: F2, z: -4.6, yaw: 0.85 },
      { n: '主寝室と浴室', x: -6.0, y: F2, z: -8.2, yaw: -1.45 },
      { n: '息子の寝室', x: -5.5, y: F2, z: -1.7, yaw: 2.0 },
      { n: '屋上へのスロープ', x: 0.62, y: F2, z: 4.4, yaw: 0, pitch: 0.2 },
      { n: '屋上ソラリウム', x: -0.6, y: RF, z: 5.0, yaw: PI, pitch: 0 }
    ],
    build(g) {
      const R1 = { roof: 1 };

      /* ════ 敷地（建物の足もと）════ */
      b(g, 21.4, 0.05, 24, 0, -0.02, 0, 'savGravel');                              // ピロティ下の砂利

      /* ════ ピロティ（丸柱 径 280 は推定）════ */
      const colX = [-HX + 0.15, -SP, 0, SP, HX - 0.15], colZ = [-9.5, -SP, 0, SP, 9.5];
      colX.forEach((x, i) => colZ.forEach((z, j) => {
        if (i === 2 && j !== 0) return;                                            // 中央の列はスロープがあるので外す（下で別に立てる）
        if ((i === 1 || i === 3) && j === 0) return;                               // 1階の奥の壁の中
        c(g, 0.14, SB - 0.0, x, 0, z, W, { seg: 18 });
      }));
      [-1.45, 1.45].forEach(x => { c(g, 0.14, SB, x, 0, 9.5, W, { seg: 18 }); c(g, 0.14, SB - FL1, x, FL1, 5.15, W, { seg: 18 }); });   // 玄関の両脇とホール
      b(g, 3.2, 0.3, 0.28, 0, SB - 0.3, 9.5, W);                                   // 玄関前の梁
      [-HX + 0.15, -SP, SP, HX - 0.15].forEach(x => b(g, 0.28, 0.25, 19, x, SB - 0.25, 0, W));   // 柱列をつなぐ梁（推定）

      /* ════ 1階 ════ */
      // 床
      b(g, UR * 2, FL1, 9.5 + UZ, 0, 0, (UZ - 9.5) / 2, 'concS');
      c(g, UR, FL1, 0, 0, UZ, 'concS', { a0: -PI / 2, a1: PI / 2, seg: 40 });
      b(g, UR * 2 - 0.3, 0.012, UZ + 0.3, 0, FL1, (UZ - 0.3) / 2 + 0.0, 'savTileD');            // ホールの床（-0.3〜UZ）
      c(g, UR - 0.05, 0.012, 0, FL1, UZ, 'savTileD', { a0: -PI / 2, a1: PI / 2, seg: 40 });
      // U 字の曲面ガラス（工場用サッシ風の細い縦割り）
      [[-PI / 2, -0.15], [0.15, PI / 2]].forEach(a => {
        arc(g, UR, SB - FL1 - 0.25, 0, FL1 + 0.25, UZ, 'glass', { a0: a[0], a1: a[1] });
        arc(g, UR, 0.25, 0, FL1, UZ, GR, { a0: a[0], a1: a[1] });
        [FL1 + 0.25, FL1 + 1.1, SB - 0.06].forEach(y => arc(g, UR + 0.005, 0.05, 0, y, UZ, FR, { a0: a[0], a1: a[1] }));
      });
      for (let i = 0; i <= 36; i++) {
        const a = -PI / 2 + PI * i / 36; if (Math.abs(a) < 0.14) continue;
        b(g, 0.05, SB - FL1 - 0.25, 0.07, UR * Math.sin(a), FL1 + 0.25, UZ + UR * Math.cos(a), FR, { ry: a });
      }
      // 玄関扉（黒い両開き）
      const DZ = UZ + UR * Math.cos(0.15);
      [-0.88, 0.88].forEach(x => b(g, 0.08, SB - FL1, 0.12, x, FL1, DZ, 'black'));
      b(g, 1.84, SB - FL1 - 2.25, 0.08, 0, FL1 + 2.25, DZ, 'black');
      [-0.42, 0.42].forEach(x => { b(g, 0.82, 2.25, 0.05, x, FL1, DZ, 'black'); b(g, 0.5, 1.5, 0.06, x, FL1 + 0.55, DZ, 'glass'); b(g, 0.03, 0.3, 0.12, x - Math.sign(x) * 0.34, FL1 + 0.95, DZ, 'chrome'); });
      K.door(g, -0.8, 0.8, 0, 2.5, DZ - 0.55, DZ + 0.55, 'z');
      b(g, 2.2, 0.06, 0.9, 0, 0.04, DZ + 0.55, 'concS');                           // 靴ずり
      // 緑の外壁（直線部）
      // -x 側: 使用人室の横長窓
      const gw = (ax, a0, a1, cc, y, h, inn) => { bar(g, ax, a0, a1, cc, y, h, 0.2, GR); bar(g, ax, a0 + 0.2, a1, cc + inn * 0.11, y, h, 0.02, W); };   // 外は緑、室内側は白
      gw('z', -9.5, UZ, -UR + 0.1, FL1, 1.5 - FL1, 1); gw('z', -9.5, UZ, -UR + 0.1, 2.35, SB - 2.35, 1);
      [[-9.5, -9.0], [-6.5, -6.1], [-3.5, -3.1], [-0.5, UZ]].forEach(p => gw('z', p[0], p[1], -UR + 0.1, 1.5, 0.85, 1));
      [[-9.0, -6.5], [-6.1, -3.5], [-3.1, -0.5]].forEach(p => win(g, 'z', p[0], p[1], -UR + 0.1, 1.5, 0.85, { n: 3 }));
      // +x 側: 車庫の扉3枚
      gw('z', -9.5, UZ, UR - 0.1, FL1, SB - FL1, -1);
      [-7.6, -4.6, -1.6].forEach(z => {
        b(g, 0.04, 2.3, 2.7, UR + 0.02, FL1, z, 'savGreenD');
        [-0.675, 0, 0.675].forEach(d => b(g, 0.05, 2.3, 0.03, UR + 0.025, FL1, z + d, 'black'));
        b(g, 0.05, 0.04, 2.7, UR + 0.025, FL1 + 2.3, z, 'black');
      });
      gw('x', -UR, UR - 0.2, -9.4, FL1, SB - FL1, 1); bar(g, 'x', UR - 0.2, UR, -9.4, FL1, SB - FL1, 0.2, GR);   // 奥の壁
      // ホールの仕切り
      pw(g, 'x', 1.37, UR - 0.2, 0.5, FL1, SB - FL1, W, [[3.0, 3.85, -1]]);        // 車庫との境
      pw(g, 'x', -UR + 0.2, -1.31, -0.3, FL1, SB - FL1, W, [[-2.45, -1.6, -1]]);   // 使用人室の廊下との境
      // 車庫
      b(g, 0.12, SB - FL1, 10.0, 1.31, FL1, -4.5, W);
      table(g, 1.6, 0.6, 0.85, 2.3, FL1, -8.9, 'woodd');
      b(g, 0.5, 1.8, 1.2, 1.7, FL1, -2.0, 'greyd');                                // 戸棚
      // 簡単な当時風の自動車（箱形の表現）
      (function () {
        const q = grp(g, 3.3, FL1, -5.6, 0.0);
        b(q, 1.5, 0.5, 3.9, 0, 0.35, 0, 'black'); b(q, 1.4, 0.6, 1.9, 0, 0.85, -0.5, 'black'); b(q, 1.3, 0.42, 1.8, 0, 0.92, -0.5, 'glass');
        b(q, 1.1, 0.35, 1.2, 0, 0.85, 1.3, 'black'); b(q, 0.9, 0.5, 0.06, 0, 0.5, 1.96, 'chrome');
        [[-0.78, 1.25], [0.78, 1.25], [-0.78, -1.3], [0.78, -1.3]].forEach(p => { const w = c(q, 0.36, 0.16, p[0], 0.36, p[1], 'black', { seg: 16, c: 1 }); w.rotation.z = PI / 2; });
        [-0.6, 0.6].forEach(s => c(q, 0.09, 0.08, s, 0.95, 1.95, 'chrome', { seg: 10, c: 1 }).rotation.x = PI / 2);
      })();
      // 使用人室（洗濯室・女中室・運転手室。間取りは推定）
      pw(g, 'z', -9.3, -0.3, -2.6, FL1, SB - FL1, W, [[-8.6, -7.8, -1], [-5.4, -4.6, -1], [-2.4, -1.6, -1]]);
      [-3.3, -6.3].forEach(z => b(g, UR - 0.2 - 2.65, SB - FL1, 0.1, (-UR + 0.2 - 2.65) / 2, FL1, z, W));
      b(g, 1.4, 0.85, 0.6, -5.0, FL1, -0.75, W); b(g, 1.4, 0.03, 0.62, -5.0, FL1 + 0.85, -0.75, 'tile'); b(g, 0.5, 0.02, 0.4, -5.2, FL1 + 0.885, -0.75, 'stainless');   // 洗濯室の流し
      b(g, 0.6, 0.9, 0.6, -3.2, FL1, -2.9, 'enamel');
      bed(g, -5.25, FL1, -4.4, PI / 2, 0.9, 'savRose'); b(g, 0.9, 1.8, 0.5, -3.15, FL1, -5.95, 'oak');
      bed(g, -5.25, FL1, -8.7, PI / 2, 0.9, 'savBlue'); table(g, 0.9, 0.6, 0.72, -3.3, FL1, -6.9); chair(g, -3.9, FL1, -7.2, PI / 2);
      // ホール: 洗面台（柱のそば）、長椅子、卓
      b(g, 0.5, 0.16, 0.4, 1.95, FL1 + 0.72, 5.15, 'enamel'); c(g, 0.07, 0.72, 1.95, FL1, 5.15, 'enamel', { seg: 12 }); b(g, 0.03, 0.14, 0.03, 1.95, FL1 + 0.88, 5.0, 'chrome');
      table(g, 1.4, 0.6, 0.72, 4.2, FL1, 1.2, 'black');
      b(g, 0.4, 0.4, 1.6, -5.3, FL1, 2.6, 'black');

      /* ════ スロープ（幅 1.2 の2列。屋内で2階へ、屋外で屋上へ）════ */
      run(g, 0.06, 1.25, FL1, M1);                                                 // ①1階→踊場
      b(g, 0.6, 0.05, 0.5, 0.65, FL1, ZA + 0.2, 'concS', { rx: 0.1 });
      run(g, -1.25, -0.06, F2, M1);                                                // ②踊場→2階
      run(g, 0.06, 1.25, F2, M2);                                                  // ③2階テラス→屋外踊場
      run(g, -1.25, -0.06, RF, M2, R1);                                            // ④屋外踊場→屋上
      b(g, 2.5, 0.15, ZB - ZL, 0, M1 - 0.15, (ZB + ZL) / 2, 'concS');              // 踊場（屋内）
      b(g, 2.5, 0.15, ZB - ZL, 0, M2 - 0.15, (ZB + ZL) / 2, 'concS');              // 踊場（屋外）
      // 中央の壁: 下は白い壁、上は三角形のガラス（屋内②と屋外③の境）
      wallS(g, -0.06, 0.06, ZB, ZA, FL1, FL1, M2 + 0.9, F2 + 0.9, W);
      const zc = ZB + (0.9 + 0.16) / (2 * (RF - M2) / (ZA - ZB));                  // ガラスの三角形が始まる位置
      wallS(g, -0.012, 0.012, zc, ZA, lin(zc, F2, M2) + 0.9, F2 + 0.9, lin(zc, RF, M2) - 0.16, RF - 0.16, 'glass');
      for (let z = zc + 1.0; z < ZA + 0.01; z += (ZA - zc - 1.0) / 4 - 0.001) b(g, 0.05, lin(z, RF, M2) - 0.16 - lin(z, F2, M2) - 0.9, 0.05, 0, lin(z, F2, M2) + 0.9, Math.min(z, ZA - 0.025), FR);
      wallS(g, -0.03, 0.03, zc, ZA, lin(zc, F2, M2) + 0.9, F2 + 0.9, lin(zc, F2, M2) + 0.95, F2 + 0.95, FR);
      // ① の外側（ホール側）の手すり壁、③ の外側（テラス側）の手すり壁
      wallS(g, 1.25, 1.37, ZB, ZA, FL1, FL1, M1 + 0.95, FL1 + 0.95, W);
      wallS(g, 1.25, 1.37, ZB, ZA, F2 - 0.3, F2 - 0.3, M2 + 0.9, F2 + 0.9, W);
      // ② の外側: 2階ホール・廊下との境の手すり壁（下は1階の壁）
      b(g, 0.12, F2 + 0.95 - FL1, ZA - ZB, -1.31, FL1, (ZA + ZB) / 2, W);
      b(g, 1.19, SB - FL1, 0.1, -0.655, FL1, ZA - 0.05, W);                        // ② の下をふさぐ壁（1階ホール側）
      // ④ の外側の壁（屋上まで立ち上げる）と、内側の手すり
      wallS(g, -1.37, -1.25, ZB, ZA, M2 - 0.16, RF - 0.16, RF + 0.9, RF + 0.9, W, R1);
      rod(g, [-0.03, M2 + 0.9, ZB], [-0.03, RF + 0.9, ZA], 0.022, 'black', R1);
      for (let i = 1; i <= 5; i++) { const z = ZB + (ZA - ZB) * i / 5 - 0.03; b(g, 0.03, 0.9, 0.03, -0.03, lin(z, RF, M2), z, 'black', R1); }
      frust(g, [[-0.05, M2, ZB], [-0.01, M2, ZB], [-0.01, RF, ZA], [-0.05, RF, ZA]], [[-0.05, M2 + 0.9, ZB], [-0.01, M2 + 0.9, ZB], [-0.01, RF + 0.9, ZA], [-0.05, RF + 0.9, ZA]], 'glass').material = INV;
      [M1, M2].forEach(y => b(g, 2.5, 0.02, ZB - ZL, 0, y - 0.172, (ZB + ZL) / 2, W));
      // 黒い鋼管の手すり
      rod(g, [1.31, M1 + 1.0, ZB], [1.31, FL1 + 1.0, ZA], 0.02, 'black'); rod(g, [1.31, M2 + 0.95, ZB], [1.31, F2 + 0.95, ZA], 0.02, 'black');
      rod(g, [-1.31, F2 + 1.0, ZB], [-1.31, F2 + 1.0, ZA], 0.02, 'black'); rod(g, [0, M2 + 0.95, ZB], [0, lin(zc, F2, M2) + 0.95, zc], 0.02, 'black');
      // 踊場まわりの壁
      b(g, 2.74, RF + 0.9 - FL1, 0.12, 0, FL1, ZL - 0.06, W);                      // 奥
      b(g, 0.12, RF + 0.9 - FL1, ZB - ZL, -1.31, FL1, (ZB + ZL) / 2, W);
      b(g, 0.12, M2 + 0.9 - FL1, ZB - ZL, 1.31, FL1, (ZB + ZL) / 2, W);

      /* ════ 2階の床版（下面が白い「箱」の底）════ */
      const slab = (x0, x1, z0, z1) => b(g, x1 - x0, F2 - 0.02 - SB, z1 - z0, (x0 + x1) / 2, SB, (z0 + z1) / 2, W);
      const fin2 = (x0, x1, z0, z1, m) => b(g, x1 - x0, 0.02, z1 - z0, (x0 + x1) / 2, F2 - 0.02, (z0 + z1) / 2, m);
      slab(-HX, -4.9, -HZ, HZ); slab(-2.1, -1.25, -HZ, HZ); slab(-4.9, -2.1, -HZ, -0.2); slab(-4.9, -2.1, 2.6, HZ);
      holePlate(g, -4.9, -2.1, -0.2, 2.6, SX, SZ, SR + 0.03, SB, F2 - 0.02 - SB, W);
      slab(-1.25, HX, ZA, HZ); slab(1.25, HX, ZL, ZA); slab(-1.25, HX, -HZ, ZL);
      // 仕上げ
      fin2(-4.7, IX, 5.05, IZ, 'floorwood');                                       // 居間
      fin2(-IX, -4.7, 5.05, IZ, 'tile');                                           // 台所
      fin2(-IX, -4.9, 2.0, 5.05, 'tile');                                          // 配膳室・サービステラス
      fin2(-IX, -4.9, ZL, 2.0, 'floorwood');                             // 息子の寝室・客用寝室
      fin2(-4.9, -2.1, ZL, -0.2, 'savTileD'); fin2(-4.9, -2.1, 2.6, 5.05, 'savTileD'); fin2(-2.1, -1.25, ZL, 5.05, 'savTileD'); fin2(-1.25, 0, ZA, 5.05, 'savTileD');
      holePlate(g, -4.9, -2.1, -0.2, 2.6, SX, SZ, SR + 0.03, F2 - 0.02, 0.02, 'savTileD');
      fin2(-IX, -1.3, -IZ, ZL, 'floorwood');                                       // 主寝室
      fin2(-1.3, 2.2, -IZ, ZL, 'savMosaic');                                       // 浴室
      fin2(2.2, 5.0, -IZ, ZL, 'floorwood');                                        // ブドワール
      fin2(5.0, IX, -IZ, ZL, 'savPave'); fin2(1.25, IX, ZL, ZA, 'savPave'); fin2(0, IX, ZA, 5.05, 'savPave');   // テラス

      /* ════ 外壁（白い箱）と水平連続窓 ════ */
      // 帯: 下（床版〜窓台）と上（窓上〜パラペット）
      [-1, 1].forEach(s => {
        b(g, WT, SILL - SB, HZ * 2, s * (HX - WT / 2), SB, 0, W); b(g, WT, PT - HEAD, HZ * 2, s * (HX - WT / 2), HEAD, 0, W);
        b(g, IX * 2, SILL - SB, WT, 0, SB, s * (HZ - WT / 2), W); b(g, IX * 2, PT - HEAD, WT, 0, HEAD, s * (HZ - WT / 2), W);
        [-1, 1].forEach(q => { bar(g, 'z', q > 0 ? 9.55 : -HZ, q > 0 ? HZ : -9.55, s * (HX - WT / 2), SILL, HEAD - SILL, WT, W); bar(g, 'x', q > 0 ? 8.3 : -IX, q > 0 ? IX : -8.3, s * (HZ - WT / 2), SILL, HEAD - SILL, WT, W); });
      });
      const rib = (ax, a0, a1, cc) => win(g, ax, a0, a1, cc, SILL, HEAD - SILL, { n: Math.max(1, Math.round((a1 - a0) / 1.19)) });
      const post = (ax, a, cc) => bar(g, ax, a - 0.06, a + 0.06, cc, SILL, HEAD - SILL, WT, W);
      rib('x', -8.3, -4.75, HZ - 0.12); post('x', -4.75, HZ - WT / 2); rib('x', -4.75, 8.3, HZ - 0.12);                  // 正面: 台所｜居間
      rib('x', -8.3, -1.3, -HZ + 0.12); post('x', -1.3, -HZ + WT / 2); rib('x', -1.3, 2.2, -HZ + 0.12); post('x', 2.2, -HZ + WT / 2); rib('x', 2.2, 5.0, -HZ + 0.12); post('x', 5.0, -HZ + WT / 2);   // 背面: 主寝室｜浴室｜ブドワール｜（屋根つきテラスは開口）
      rib('z', 5.0, 9.55, HX - 0.12); post('z', 5.0, HX - WT / 2);                                                         // +x: 居間｜テラスの開口
      [0, -SP].forEach(z => c(g, 0.06, HEAD - SILL, HX - WT / 2, SILL, z, W, { seg: 10 }));                               // 開口の小柱2本
      rib('z', 5.0, 9.55, -HX + 0.12); post('z', 5.0, -HX + WT / 2); post('z', 2.0, -HX + WT / 2);                         // -x: 台所｜サービステラス（開口）
      rib('z', -2.2, 2.0, -HX + 0.12); post('z', -2.2, -HX + WT / 2); rib('z', ZL, -2.2, -HX + 0.12); post('z', ZL, -HX + WT / 2); rib('z', -9.55, ZL, -HX + 0.12);

      /* ════ 2階の間仕切り（位置は推定）════ */
      const H2 = CL - F2;
      // 居間の南側: ホールとの壁（扉）、テラス側の大ガラス（引き戸）
      pw(g, 'x', -4.8, 1.25, 5.0, F2, H2, W, [[-1.1, -0.2, 1]], 0.12);
      win(g, 'x', 1.25, IX, 5.0, F2, H2, { div: [5.25], door: [1.45, 5.2], f: 0.07 });
      // 居間｜台所
      pw(g, 'z', 5.0, IZ, -4.75, F2, H2, W, [[5.35, 6.2, -1]], 0.12);
      b(g, 0.012, H2, 4.3, -4.68, F2, 8.4, 'savSalmon');                           // 居間の色壁
      // 台所・配膳室・サービステラス
      pw(g, 'x', -IX, -4.8, 5.0, F2, H2, W, [[-8.4, -7.6, 0], [-6.1, -5.3, 0]], 0.12);
      b(g, 0.05, 2.05, 0.78, -7.62, F2, 4.6, FR).userData.noCollide = true;        // サービステラスへの扉（開）
      pw(g, 'z', 2.0, 5.0, -6.4, F2, H2, W, null, 0.1);
      pw(g, 'z', 2.0, 5.0, -4.9, F2, H2, W, [[3.2, 4.0, 1]], 0.1);
      b(g, IX - 4.9, H2, 0.12, (-IX - 4.9) / 2, F2, 2.0, W);
      // 寝室群
      pw(g, 'z', ZL, 2.0, -4.9, F2, H2, W, [[-6.65, -5.85, -1], [-0.95, -0.15, -1]], 0.1);
      b(g, IX - 4.9, H2, 0.1, (-IX - 4.9) / 2, F2, -2.2, W);
      b(g, 4.3, H2, 0.012, -7.1, F2, -2.14, 'savNavy');   // 息子の寝室の色壁
      // 浴室ブロック（息子・客用）
      pw(g, 'z', -5.5, -1.0, -2.6, F2, H2, W, [[-3.6, -2.8, -1]], 0.1);
      b(g, 2.3, H2, 0.1, -3.75, F2, -1.0, W); b(g, 2.3, H2, 0.1, -3.75, F2, -5.5, W);
      // 主寝室の並び（最奥）
      pw(g, 'x', -IX, -1.37, ZL, F2, H2, W, [[-2.4, -1.6, -1]], 0.12);
      pw(g, 'x', 1.37, 5.0, ZL, F2, H2, W, null, 0.12);
      pw(g, 'z', -IZ, ZL, 2.2, F2, H2, W, [[-8.1, -7.25, 1]], 0.1);
      b(g, 0.12, H2, 0.9, 5.0, F2, -IZ + 0.45, W); b(g, 0.12, H2 - 2.2, IZ + ZL, 5.0, F2 + 2.2, (-IZ + ZL) / 2, W);
      win(g, 'z', -9.65, ZL, 5.0, F2, 2.2, { div: [-8.75], door: [-8.7, -7.9], f: 0.06 });
      b(g, IX - 5.0, 0.3, 0.2, (IX + 5.0) / 2, CL - 0.3, ZL, W);                   // 屋根つきテラスの鼻先の梁
      // ホール｜テラス（x=0, 上り口の横）: ガラスと扉
      win(g, 'z', ZA, 5.0, 0, F2, H2, { div: [4.75], door: [3.85, 4.7], rails: [2.1], f: 0.06 });

      /* ════ らせん階段（1階〜2階、18段。白い曲面の手すり壁）════ */
      (function () {
        const n = 18, rise = (F2 - FL1) / n, st = PI / 9, p0 = PI * 2 / 9;         // 上り口・下り口は +z 寄り（0〜40°）
        for (let i = 0; i < n; i++) c(g, i > 15 ? SR + 0.1 : SR - 0.03, 0.05, SX, FL1 + (i + 1) * rise - 0.05 - (i === 17 ? 0.006 : 0), SZ, 'greyd', { a0: p0 + i * st, a1: p0 + (i + 1) * st, seg: 3 });   // 最上の2段は床版の下にもぐらせ、すき間をなくす
        c(g, 0.13, F2 + 0.95 - FL1, SX, FL1, SZ, W, { seg: 14 });
        const a0 = p0, a1 = p0 + 16 * st;
        surf(g, (u, v) => { const a = a0 + (a1 - a0) * u; return [SX + (SR - 0.02) * Math.sin(a), FL1 + u * 16 * rise - 0.12 + v * 1.1, SZ + (SR - 0.02) * Math.cos(a)]; }, 40, 1, W);
        arc(g, SR + 0.02, 0.95 + 0.35, SX, SB, SZ, W, { a0: p0, a1: PI * 2 });      // 2階の穴のまわりの手すり壁
      })();

      /* ════ 2階の家具・設備 ════ */
      // 居間: 暖炉、長い卓、ひじ掛け椅子、寝椅子、窓下の棚、吊り照明
      b(g, 1.0, 0.95, 0.75, -4.0, F2, 9.9, 'brick'); b(g, 0.6, 0.45, 0.1, -4.0, F2 + 0.15, 9.5, 'black'); c(g, 0.11, H2 - 0.95, -4.0, F2 + 0.95, 10.0, 'dsteel', { seg: 12 });
      table(g, 2.2, 0.85, 0.73, -2.2, F2, 7.4);
      [-2.9, -2.2, -1.5].forEach(x => { chair(g, x, F2, 6.75, 0); chair(g, x, F2, 8.05, PI); });
      b(g, 2.6, 0.012, 3.4, 5.6, F2, 7.9, 'savRose');                              // 敷物
      armchair(g, 4.8, F2, 8.9, 0.15); armchair(g, 6.4, F2, 8.9, -0.15); armchair(g, 7.2, F2, 7.3, -PI / 2);
      chaise(g, 4.2, F2, 6.6, PI / 2 + 0.2);
      table(g, 0.9, 0.9, 0.4, 5.6, F2, 7.7, 'black');
      b(g, 10.5, 0.6, 0.34, 3.0, F2, IZ - 0.17, W); b(g, 10.5, 0.03, 0.36, 3.0, F2 + 0.6, IZ - 0.18, 'oakd');   // 窓下の造付け棚
      b(g, 9.0, 0.1, 0.2, 2.6, CL - 0.75, 7.6, 'chrome'); [-1.5, 2.6, 6.7].forEach(x => c(g, 0.008, 0.65, x, CL - 0.65, 7.6, 'chrome', { seg: 5 }));   // 天井から吊った細長い照明
      // 台所: 白いタイルの調理台（窓下と壁沿い）、流し、レンジ、中央の配膳台
      b(g, 4.3, 0.85, 0.6, -7.0, F2, IZ - 0.3, W); b(g, 4.3, 0.04, 0.62, -7.0, F2 + 0.85, IZ - 0.31, 'tile');
      b(g, 0.6, 0.85, 3.2, -IX + 0.3, F2, 8.0, W); b(g, 0.62, 0.04, 3.2, -IX + 0.31, F2 + 0.85, 8.0, 'tile');
      b(g, 0.9, 0.02, 0.45, -6.4, F2 + 0.89, IZ - 0.32, 'stainless'); b(g, 0.03, 0.22, 0.03, -6.4, F2 + 0.89, IZ - 0.08, 'chrome');
      b(g, 0.6, 0.88, 0.9, -IX + 0.31, F2, 5.75, 'enamel'); b(g, 0.5, 0.02, 0.8, -IX + 0.31, F2 + 0.88, 5.75, 'black');       // レンジ
      b(g, 1.7, 0.85, 0.8, -6.9, F2, 7.6, W); b(g, 1.74, 0.04, 0.84, -6.9, F2 + 0.85, 7.6, 'tile');
      b(g, 0.35, 0.7, 2.6, -4.99, F2 + 1.4, 8.7, W); [-0.65, 0.65].forEach(d => b(g, 0.01, 0.66, 1.26, -5.17, F2 + 1.42, 8.7 + d, 'steel'));   // 吊戸棚（アルミの引き戸）
      // 配膳室
      b(g, 0.45, 0.85, 2.2, -6.12, F2, 3.4, W); b(g, 0.47, 0.04, 2.2, -6.11, F2 + 0.85, 3.4, 'tile'); b(g, 0.3, 0.9, 2.2, -6.2, F2 + 1.4, 3.4, W);
      // サービステラス
      b(g, 0.5, 0.5, 0.5, -8.9, F2, 2.5, 'concS'); plant(g, -8.9, F2 + 0.5, 2.5, 0.7);
      // 息子の寝室
      bed(g, -8.75, F2, -0.9, 0, 0.95, 'savNavy'); table(g, 1.5, 0.6, 0.72, -7.0, F2, 1.6); chair(g, -7.0, F2, 1.0, 0); b(g, 0.55, 1.9, 1.6, -5.25, F2, 1.0, 'oak');
      // 客用寝室
      bed(g, -8.75, F2, -5.6, 0, 0.95, 'savRose'); b(g, 0.55, 1.9, 1.5, -5.25, F2, -3.1, 'oak'); table(g, 0.9, 0.5, 0.72, -6.9, F2, -2.55); chair(g, -6.9, F2, -3.1, PI);
      b(g, 0.5, 0.14, 0.38, -5.2, F2 + 0.7, -4.6, 'enamel');
      // 浴室ブロック
      b(g, 0.75, 0.55, 1.7, -4.4, F2, -4.55, 'enamel'); b(g, 0.6, 0.02, 1.5, -4.4, F2 + 0.48, -4.55, 'water');
      b(g, 0.5, 0.14, 0.4, -4.5, F2 + 0.7, -2.6, 'enamel'); c(g, 0.19, 0.4, -4.45, F2, -1.5, 'enamel', { rt: 0.21, seg: 14 }); b(g, 0.38, 0.4, 0.16, -4.45, F2 + 0.38, -1.15, 'enamel');
      b(g, 2.2, H2, 0.012, -3.75, F2, -5.44, 'savMosaic');
      // 主寝室
      bed(g, -5.4, F2, -9.4, 0, 1.6, 'savRose'); [-6.5, -4.3].forEach(x => b(g, 0.45, 0.5, 0.4, x, F2, -10.2, 'oak'));
      b(g, 0.6, 2.0, 3.0, -IX + 0.3, F2, -8.8, 'oak'); [-9.55, -8.05].forEach(z => b(g, 0.012, 1.96, 0.012, -IX + 0.61, F2, z + 0.75, 'black'));
      armchair(g, -3.0, F2, -8.0, PI * 0.75);
      b(g, 0.012, H2, 3.3, -IX + 0.01, F2, -8.8, 'savBlue');
      // 浴室: 沈めた浴槽と、タイル張りの寝椅子（寝室との境）
      (function () {
        const x0 = -0.9, z0 = -10.2, z1 = -8.0;
        b(g, 1.0, 0.5, z1 - z0, x0 + 1.0, F2, (z0 + z1) / 2, 'savMosaic');          // 浴槽のかたまり
        b(g, 0.76, 0.03, z1 - z0 - 0.24, x0 + 1.0, F2 + 0.48, (z0 + z1) / 2, 'water');
        b(g, 0.84, 0.035, z1 - z0 - 0.16, x0 + 1.0, F2 + 0.5, (z0 + z1) / 2, 'savBlue').userData.noCollide = true;
        const pr = [[0, 0.95], [0.55, 0.5], [1.15, 0.68], [z1 - z0, 0.5]];            // 寝椅子の波形の断面（z 方向に寝る）
        const f = u => { const k = Math.min(2, Math.floor(u * 3)), t = u * 3 - k; return [pr[k][0] + (pr[k + 1][0] - pr[k][0]) * t, pr[k][1] + (pr[k + 1][1] - pr[k][1]) * t]; };
        surf(g, (u, v) => { const p = f(u); return [x0 - 0.75 + 0.75 * v + 0.5, F2 + p[1], z0 + p[0]]; }, 3, 1, 'savMosaic');
        surf(g, (u, v) => { const p = f(u); return [x0 - 0.25, F2 + p[1] * v, z0 + p[0]]; }, 3, 1, 'savMosaic');
        surf(g, (u, v) => { const p = f(u); return [x0 + 0.5, F2 + 0.5 + (p[1] - 0.5) * v, z0 + p[0]]; }, 3, 1, 'savMosaic');
        b(g, 0.75, 0.95, 0.04, x0 + 0.125, F2, z0 - 0.02, 'savMosaic'); b(g, 0.75, 0.5, 0.04, x0 + 0.125, F2, z1 + 0.02, 'savMosaic');
        b(g, 0.03, 0.5, 0.03, x0 + 1.0, F2 + 0.5, z0 + 0.08, 'chrome');
        b(g, 0.42, 0.14, 0.55, 1.9, F2 + 0.72, -8.8, 'enamel'); c(g, 0.06, 0.72, 1.95, F2, -8.8, 'enamel', { seg: 10 });   // 洗面
        c(g, 0.19, 0.4, 1.75, F2, -10.0, 'enamel', { rt: 0.21, seg: 14 }); b(g, 0.38, 0.45, 0.16, 1.75, F2 + 0.38, -10.36, 'enamel');
      })();
      // ブドワール
      table(g, 1.1, 0.55, 0.72, 3.4, F2, -10.1); chair(g, 3.4, F2, -9.5, PI); armchair(g, 4.1, F2, -7.9, PI);
      // テラス: 植込みの箱、開口に造付けたコンクリートの卓
      b(g, 0.8, 0.45, 5.0, IX - 0.4, F2, -4.2, W); [-6.0, -4.4, -2.6].forEach((z, i) => plant(g, IX - 0.4, F2 + 0.45, z, 0.8 + 0.25 * (i % 2)));
      b(g, 3.0, 0.45, 0.7, 3.1, F2, ZL + 0.47, W); [2.2, 3.9].forEach(x => plant(g, x, F2 + 0.45, ZL + 0.47, 1.0));
      b(g, 1.3, 0.08, 2.6, IX - 0.55, SILL - 0.08, 2.3, 'concS'); b(g, 0.12, SILL - 0.08 - F2, 1.2, IX - 1.0, F2, 2.3, 'concS');
      table(g, 1.0, 1.0, 0.72, 7.2, F2, -9.0, 'savWhite'); chair(g, 7.2, F2, -8.2, PI); chair(g, 6.4, F2, -9.0, PI / 2);

      // テラスの植込み（スロープ沿い）、球形の照明、敷物、洗面など
      b(g, 0.7, 0.45, 4.2, 1.72, F2, -2.6, W); b(g, 0.55, 0.02, 4.05, 1.72, F2 + 0.45, -2.6, 'savGrass'); [-4.2, -2.9, -1.4].forEach(z => shrub(g, 1.72, F2 + 0.45, z, 0.36));
      b(g, 0.6, 0.02, 4.8, IX - 0.4, F2 + 0.45, -4.2, 'savGrass');
      [[-7, 7.6], [-7.1, 0], [-7.1, -4.6], [-5.4, -8.6], [3.6, -8.8], [-2.9, 3.5], [-1.95, -3.0], [-5.65, 3.5], [5.5, 7.8]].forEach(p => globe(g, p[0], CL, p[1]));
      [[2.6, 3.4], [-3.6, 3.6], [-4.0, -1.9], [-4.0, -5.0], [-4.0, -8.0]].forEach(p => globe(g, p[0], SB, p[1], 0.11));
      b(g, 1.4, 0.012, 2.0, -7.6, F2, -0.6, 'savBlue'); b(g, 1.4, 0.012, 2.0, -7.6, F2, -5.2, 'savSalmon'); b(g, 2.2, 0.012, 1.4, -5.4, F2, -7.9, 'savRose');
      b(g, 0.5, 0.14, 0.38, -5.2, F2 + 0.7, -1.6, 'enamel');                         // 息子の寝室の洗面
      [[-7.9, 0.16], [-7.4, 0.12], [-6.9, 0.1]].forEach(p => c(g, p[1], 0.16, p[0], F2 + 0.89, IZ - 0.3, 'stainless', { seg: 12 }));   // 台所の鍋
      b(g, 1.2, 0.6, 0.1, 4.6, FL1 + 0.12, 0.62, 'enamel'); b(g, 1.2, 0.6, 0.1, -4.0, FL1 + 0.12, -0.18, 'enamel');                     // 1階ホールの放熱器

      /* ════ 屋根 ════ */
      const roofS = (x0, x1, z0, z1, m) => { b(g, x1 - x0, RF - 0.02 - CL, z1 - z0, (x0 + x1) / 2, CL, (z0 + z1) / 2, W, R1); b(g, x1 - x0, 0.02, z1 - z0, (x0 + x1) / 2, RF - 0.02, (z0 + z1) / 2, m, R1); };
      roofS(-IX, -1.25, -IZ, IZ, 'savGravel'); roofS(-1.25, IX, 5.0, IZ, 'savPave'); roofS(-1.25, 0, ZA, 5.0, 'savPave'); roofS(-1.25, IX, -IZ, ZL, 'savGravel');
      // 屋上の縁: 立上り（見える）と、落下防止の当たり板（見えない）
      b(g, IX, 0.3, 0.15, IX / 2, RF, 5.08, W, R1); b(g, 0.15, 0.3, 5.0 - ZA, -0.075, RF, (5.0 + ZA) / 2, W, R1);
      b(g, IX - 1.25, 0.3, 0.15, (IX + 1.25) / 2, RF, ZL - 0.08, W, R1);
      inv(g, IX, 1.0, 0.1, IX / 2, RF, 5.05); inv(g, 0.1, 1.0, 5.0 - ZA + 0.1, -0.05, RF, (5.0 + ZA) / 2);
      inv(g, IX - 1.25, 1.0, 0.1, (IX + 1.25) / 2, RF, ZL - 0.05);
      [-1, 1].forEach(s => { inv(g, 0.1, 1.0, HZ * 2, s * (IX - 0.05), RF, 0); inv(g, HX * 2, 1.0, 0.1, 0, RF, s * (IZ - 0.05)); });
      // ソラリウムの曲面壁（形と色は推定）と、スロープ正面の額縁のような開口
      const SW = 2.5, AZ = 8.9;
      [[-3.4, -1.7], [0.45, 3.6]].forEach(p => bar(g, 'x', p[0], p[1], AZ - 0.075, RF, SW, 0.15, 'savRose', R1));
      b(g, 2.15, 0.95, 0.15, -0.625, RF, AZ - 0.075, 'savRose', R1); b(g, 2.15, SW - 1.95, 0.15, -0.625, RF + 1.95, AZ - 0.075, 'savRose', R1);
      b(g, 2.0, 0.07, 0.6, -0.625, RF + 0.9, AZ - 0.35, 'concS', R1); b(g, 0.1, 0.9, 0.4, -0.625, RF, AZ - 0.35, 'concS', R1);   // 開口の下の卓
      curved(g, 3.6, AZ - 2.3, 2.3, 0, 2.25, RF, SW, 'savRose', R1);
      curved(g, -3.4, AZ - 2.4, 2.4, -PI * 0.8, 0, RF, SW, 'savBlue', R1);
      c(g, 0.11, 1.3, -4.0, RF, 10.0, 'dsteel', { seg: 12, roof: 1 });               // 暖炉の煙突
      b(g, 3.2, 0.4, 0.8, -3.8, RF, -4.5, W, R1); b(g, 3.0, 0.02, 0.6, -3.8, RF + 0.4, -4.5, 'savGrass', R1); [-4.8, -3.8, -2.8].forEach(x => shrub(g, x, RF + 0.4, -4.5, 0.38, R1));
      b(g, 0.8, 0.4, 3.0, 7.6, RF, 8.6, W, R1); b(g, 0.6, 0.02, 2.8, 7.6, RF + 0.4, 8.6, 'savGrass', R1); [7.7, 8.6, 9.5].forEach(z => shrub(g, 7.6, RF + 0.4, z, 0.4, R1));
      b(g, 1.5, 0.3, 13.0, -IX + 1.0, RF, -2.5, W, R1); b(g, 1.3, 0.02, 12.8, -IX + 1.0, RF + 0.3, -2.5, 'savGrass', R1);        // 屋上庭園の植込み（位置は推定）
      [-8.0, -5.6, -3.0, -0.2, 2.6].forEach((z, i) => shrub(g, -IX + 1.0, RF + 0.3, z, 0.42 + 0.08 * (i % 2), R1));
      b(g, 5.5, 0.3, 1.2, 4.5, RF, -IZ + 0.9, W, R1); b(g, 5.3, 0.02, 1.0, 4.5, RF + 0.3, -IZ + 0.9, 'savGrass', R1); [2.6, 4.4, 6.4].forEach(x => shrub(g, x, RF + 0.3, -IZ + 0.9, 0.4, R1));
      b(g, 1.4, 0.5, 1.4, 0.4, RF, -8.8, W, R1); b(g, 1.2, 0.02, 1.2, 0.4, RF + 0.5, -8.8, 'glass', R1);                  // 浴室の天窓

      /* ════ 灯り ════ */
      K.lamp(g, 2.6, SB - 0.12, 3.4, { r: 0.07, i: 0.5 });
      K.lamp(g, -1.95, SB - 0.12, -5.0, { r: 0.05, i: 0.4 });
      K.lamp(g, 3.6, SB - 0.12, -4.5, { r: 0.06, i: 0.5 });
      K.lamp(g, -2.0, CL - 0.12, -3.0, { r: 0.06, i: 0.5 });
      K.lamp(g, -3.7, CL - 0.12, -3.2, { r: 0.05, i: 0.35 });
      K.lamp(g, 0.6, CL - 0.3, -8.8, { r: 0.06, i: 0.5 });

      /* ════ まわり（芝生の中の砂利の車路と木立。配置は推定）════ */
      const X = { ctx: 1 };
      [-1, 1].forEach(s => b(g, 4.2, 0.04, 36, s * 7.6, -0.02, -30, 'savGravel', X));
      b(g, 19.4, 0.04, 5, 0, -0.02, -46, 'savGravel', X);
      [[-24, 14, 13], [-30, -6, 15], [-22, -24, 12], [26, 6, 14], [30, -16, 16], [20, -30, 12], [-12, 34, 13], [6, 40, 15], [28, 30, 12], [-34, 28, 16], [-6, -40, 14], [14, -44, 13], [38, 12, 15], [-40, 4, 14]]
        .forEach((p, i) => K.tree(g, p[0], 0, p[1], p[2], { seed: 40 + i * 7, kind: i % 5 === 4 ? 'conifer' : undefined }));
      K.forest(g, 55, 95, 70, { h: 17, conifer: 0.2, seed: 12 });
    }
  });
})();
