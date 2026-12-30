/* 増沢洵自邸（最小限住居・吹抜けのある家）作り込み版
   根拠: ja.wikipedia「増沢洵」「9坪ハウス」「狭小住宅」の記述（3間×3間、3坪の吹抜け、切妻屋根、丸柱、
   正面の全面開口、1952年竣工）。原図・写真は参照できていないため、間取りの細部・高さ・建具割付は
   910mm グリッドと当時の木造住宅の常識による推定（basis に明記）。
   座標: 正面（南・庭側）が +z、東が +x。単位 m。 */
(function () {
  const { box: b, cyl: c, frust } = K;
  const PI = Math.PI;

  const U = 0.91, H = 2.73;            // 半間、外周の通り芯（3間 = 5,460 の半分）
  const FL1 = 0.40, FL2 = 2.65;        // 1階床・2階床（階高 2,250。推定）
  const EV = 4.38;                     // 軒桁の天端（推定）
  const S = 0.2, RG = EV + 0.10 + S * H;   // 屋根勾配 2寸（推定）、棟での垂木天端
  const yr = z => RG - S * Math.abs(z);    // 垂木の天端（＝野地板の下面）
  const ZE = H + 0.6, XR = H + 0.35;   // 軒の出・けらばの出（推定）
  // 階段: 蹴上げ 225×10、踏面 220×9。東から西へ上る
  const RISE = (FL2 - FL1) / 10, TR = 0.22, SX1 = -0.70, SX0 = SX1 + TR * 9;

  /* 外壁の縦板張り（一点もの）: 幅 130mm の板、木目と雨じみ */
  K.defTex('masuWall', { uv: [1.82, 1.82], rough: 0.86, bump: 0.012, size: 1024 }, function (x, W, Hh, bump) {
    const { rng, mottle, speck } = K.texTools, r = rng(52), n = 14, s = W / n;
    for (let i = 0; i < n; i++) {
      const v = r();
      x.fillStyle = bump ? '#909090' : `rgb(${156 + v * 30 | 0},${124 + v * 24 | 0},${90 + v * 18 | 0})`; x.fillRect(i * s, 0, s + 1, Hh);
      if (!bump) for (let k = 0; k < 26; k++) { x.fillStyle = r() < 0.55 ? `rgba(70,45,22,${0.04 + r() * 0.09})` : `rgba(225,195,150,${0.04 + r() * 0.08})`; x.fillRect(i * s + r() * s, 0, 1 + r() * 2.2, Hh); }
      if (!bump && r() < 0.5) { const ky = r() * Hh, kx = i * s + s * (0.3 + r() * 0.4); x.fillStyle = 'rgba(70,44,22,0.5)'; x.beginPath(); x.ellipse(kx, ky, 4 + r() * 4, 7 + r() * 8, 0, 0, 7); x.fill(); }
      x.fillStyle = bump ? '#181818' : 'rgba(30,20,10,0.8)'; x.fillRect(i * s, 0, 3, Hh);
      if (!bump) { x.fillStyle = 'rgba(245,225,190,0.22)'; x.fillRect(i * s + 3, 0, 1.5, Hh); }
    }
    if (!bump) { mottle(x, W, Hh, r, 40, 'rgba(60,50,40,0.07)', 'rgba(240,225,200,0.06)', 180); speck(x, W, Hh, r, 9000, 0.08); }
  });
  K.defTex('masuPlaster', { uv: [1.3, 1.3], rough: 0.95, size: 512 }, function (x, W, Hh) {      // しっくい: 実写の地肌を白く持ち上げる
    x.fillStyle = '#ebe5d6'; x.fillRect(0, 0, W, Hh);
    if (K.texTools.photo(x, W, Hh, 'plaster', 1.3, 1.3)) { x.fillStyle = 'rgba(246,241,230,0.62)'; x.fillRect(0, 0, W, Hh); }
  });
  K.defTex('masuPly', { uv: [1.82, 1.82], rough: 0.7, size: 512 }, function (x, W, Hh) {     // 合板（シナ・ラワン）の面
    const { rng, speck } = K.texTools, r = rng(8);
    x.fillStyle = '#cdb088'; x.fillRect(0, 0, W, Hh);
    for (let k = 0; k < 500; k++) { x.fillStyle = r() < 0.5 ? `rgba(120,85,45,${0.02 + r() * 0.05})` : `rgba(245,225,185,${0.02 + r() * 0.05})`; x.fillRect(r() * W, 0, 1 + r() * 3, Hh); }
    speck(x, W, Hh, r, 2500, 0.05);
    x.fillStyle = 'rgba(70,50,25,0.55)'; x.fillRect(0, 0, 2, Hh); x.fillRect(W / 2, 0, 2, Hh);
  });
  K.defTex('masuHedge', { uv: [1.5, 1.5], rough: 1, bump: 0.03, size: 512 }, function (x, W, Hh, bump) {
    const { rng } = K.texTools, r = rng(77);
    x.fillStyle = bump ? '#606060' : '#3f5f35'; x.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 9000; i++) {
      const v = r();
      x.fillStyle = bump ? `rgba(${v < 0.5 ? 0 : 255},${v < 0.5 ? 0 : 255},${v < 0.5 ? 0 : 255},0.35)` : `rgba(${40 + v * 80 | 0},${70 + v * 90 | 0},${30 + v * 50 | 0},0.7)`;
      x.beginPath(); x.ellipse(r() * W, r() * Hh, 2 + r() * 4, 1 + r() * 3, r() * 3, 0, 7); x.fill();
    }
  });

  /* ── 部品 ── */
  // 壁: ax='x' は x=cc の面（z 方向に延びる）、'z' は z=cc の面。out=±1 は外側の向き（外＝縦板、内＝しっくい）、0 は間仕切り
  function wall(g, ax, cc, out, a0, a1, y0, y1, holes, o) {
    const P = (p0, p1, q0, q1) => {
      if (p1 - p0 < 0.005 || q1 - q0 < 0.005) return;
      const L = p1 - p0, h = q1 - q0, m = (p0 + p1) / 2;
      const lay = (t, off, mat) => { if (ax === 'x') b(g, t, h, L, cc + off, q0, m, mat, o); else b(g, L, h, t, m, q0, cc + off, mat, o); };
      if (out) { lay(0.03, out * 0.045, 'masuWall'); lay(0.09, -out * 0.015, 'masuPlaster'); } else lay(0.06, 0, 'masuPlaster');
    };
    let cur = a0;
    (holes || []).slice().sort((p, q) => p[0] - q[0]).forEach(h => { P(cur, h[0], y0, y1); P(h[0], h[1], y0, Math.min(h[2], y1)); P(h[0], h[1], Math.max(h[3], y0), y1); cur = h[1]; });
    P(cur, a1, y0, y1);
  }
  // 木枠の窓（n 枚の引違い）
  function win(g, ax, cc, h0, h1, yb, yt, n) {
    const L = h1 - h0, hh = yt - yb, m = (h0 + h1) / 2, D = 0.17;
    const bx = (l, h, t, pos, y, mat) => (ax === 'x' ? b(g, t, h, l, cc, y, pos, mat) : b(g, l, h, t, pos, y, cc, mat));
    bx(L, 0.04, D, m, yb, 'wood'); bx(L, 0.04, D, m, yt - 0.04, 'wood');
    bx(0.04, hh - 0.08, D, h0 + 0.02, yb + 0.04, 'wood'); bx(0.04, hh - 0.08, D, h1 - 0.02, yb + 0.04, 'wood');
    bx(L - 0.08, hh - 0.08, 0.01, m, yb + 0.04, 'glass');
    for (let i = 1; i < (n || 2); i++) bx(0.035, hh - 0.08, 0.05, h0 + (L * i) / (n || 2), yb + 0.04, 'wood');
  }
  // 木製のガラス引戸（n 枚。1枚おきに前後へずらす）
  function panels(g, x0, x1, y0, h, z, n, o) {
    o = o || {};
    const w = (x1 - x0) / n, made = [];
    const p = (...a) => { const me = b(g, ...a); if (o.pass) me.userData.noCollide = true; made.push(me); };
    for (let i = 0; i < n; i++) {
      const xa = x0 + i * w - (i ? 0.02 : 0), xb = x0 + (i + 1) * w, zz = z + (i % 2 ? -0.022 : 0.022), cx = (xa + xb) / 2;
      p(0.045, h, 0.034, xa + 0.0225, y0, zz, 'wood'); p(0.045, h, 0.034, xb - 0.0225, y0, zz, 'wood');
      p(xb - xa - 0.09, 0.05, 0.034, cx, y0 + h - 0.05, zz, 'wood'); p(xb - xa - 0.09, o.low || 0.09, 0.034, cx, y0, zz, 'wood');
      if (o.mid) p(xb - xa - 0.09, 0.035, 0.03, cx, y0 + o.mid, zz, 'wood');
      p(xb - xa - 0.09, h - 0.05 - (o.low || 0.09), 0.008, cx, y0 + (o.low || 0.09), zz, 'glass');
    }
  }
  // 障子（紙＋框＋組子）
  function shoji(g, xa, xb, y0, h, z) {
    const w = xb - xa, cx = (xa + xb) / 2, rows = Math.max(2, Math.round(h / 0.3));
    b(g, w - 0.05, h - 0.07, 0.004, cx, y0 + 0.04, z, 'shojip');
    b(g, 0.03, h, 0.028, xa + 0.015, y0, z, 'hinoki'); b(g, 0.03, h, 0.028, xb - 0.015, y0, z, 'hinoki');
    b(g, w - 0.06, 0.035, 0.028, cx, y0 + h - 0.035, z, 'hinoki'); b(g, w - 0.06, 0.05, 0.028, cx, y0, z, 'hinoki');
    for (let i = 1; i < rows; i++) b(g, w - 0.06, 0.012, 0.016, cx, y0 + (h * i) / rows, z, 'hinoki');
    [1, 2].forEach(i => b(g, 0.012, h - 0.08, 0.016, xa + (w * i) / 3, y0 + 0.05, z, 'hinoki'));
  }
  // 手すり（横桟 3 本）。人の腰とひざの高さに桟が来るので歩行時に止まる
  const RAILINV = new THREE.MeshBasicMaterial({ visible: false });
  function rail(g, ax, cc, a0, a1, y) {
    const L = a1 - a0, m = (a0 + a1) / 2, n = Math.max(1, Math.ceil(L / 0.95));
    const bx = (l, h, t, pos, yy) => (ax === 'x' ? b(g, t, h, l, cc, yy, pos, 'hinoki') : b(g, l, h, t, pos, yy, cc, 'hinoki'));
    for (let i = 0; i <= n; i++) bx(0.04, 0.93, 0.04, a0 + (L * i) / n, y);
    { const me = bx(L, 0.93, 0.02, m, y); me.material = RAILINV; me.castShadow = false; }   // 階段の途中からも桟の下をくぐれないよう、見えない当たり板を入れる
    bx(L + 0.04, 0.05, 0.06, m, y + 0.93); bx(L, 0.04, 0.025, m, y + 0.40); bx(L, 0.04, 0.025, m, y + 0.66);
  }
  function chair(g, x, y, z, ry, m) {
    const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry; m = m || 'wood';
    b(q, 0.4, 0.03, 0.4, 0, 0.42, 0, 'rush');
    [[-0.18, -0.18], [0.18, -0.18]].forEach(p => b(q, 0.03, 0.42, 0.03, p[0], 0, p[1], m));
    [[-0.18, 0.18], [0.18, 0.18]].forEach(p => b(q, 0.03, 0.8, 0.03, p[0], 0, p[1], m));
    b(q, 0.36, 0.1, 0.02, 0, 0.68, 0.18, m); b(q, 0.36, 0.03, 0.02, 0, 0.56, 0.18, m);
    g.add(q);
  }
  // 低い安楽椅子（木の枠＋布張り）
  function lounge(g, x, y, z, ry) {
    const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry;
    b(q, 0.56, 0.1, 0.56, 0, 0.26, 0, 'shoji');
    b(q, 0.56, 0.42, 0.09, 0, 0.34, 0.3, 'shoji', { rx: 0.25 });
    [-0.31, 0.31].forEach(sx => { b(q, 0.04, 0.5, 0.04, sx, 0, -0.27, 'wood'); b(q, 0.04, 0.5, 0.04, sx, 0, 0.3, 'wood'); b(q, 0.05, 0.03, 0.66, sx, 0.5, 0.01, 'wood'); b(q, 0.03, 0.05, 0.6, sx, 0.2, 0.01, 'wood'); });
    g.add(q);
  }
  // 棚（箱＋棚板）。ax='x' は壁が x 側（奥行き d が x 方向）
  function shelf(g, x, y, z, w, h, d, ax, n, m) {
    m = m || 'masuPly';
    const W_ = ax === 'x' ? d : w, D_ = ax === 'x' ? w : d;
    b(g, W_, 0.025, D_, x, y + h - 0.025, z, m); b(g, W_, 0.05, D_, x, y, z, m);
    if (ax === 'x') { [-1, 1].forEach(s => b(g, d, h, 0.025, x, y, z + s * (w / 2 - 0.0125), m)); b(g, 0.012, h, w, x + d / 2 * Math.sign(x), y, z, m); }
    else { [-1, 1].forEach(s => b(g, 0.025, h, d, x + s * (w / 2 - 0.0125), y, z, m)); b(g, w, h, 0.012, x, y, z + d / 2 * Math.sign(z), m); }
    for (let i = 1; i < n; i++) b(g, W_ - 0.02, 0.02, D_ - 0.02, x, y + (h * i) / n, z, m);
  }
  function books(g, x, y, z, len, ax, seed) {
    const r = K.texTools.rng(seed), cols = ['verm', 'green', 'ochre', 'blue', 'oakd', 'shoji', 'bronze'];
    let p = -len / 2;
    while (p < len / 2 - 0.25) {
      const l = 0.18 + r() * 0.22, h = 0.19 + r() * 0.07, m = cols[Math.floor(r() * cols.length)];
      const me = ax === 'x' ? b(g, 0.16, h, l, x, y, z + p + l / 2, m) : b(g, l, h, 0.16, x + p + l / 2, y, z, m);
      me.userData.noCollide = true; p += l + 0.03 + (r() < 0.25 ? 0.15 : 0);
    }
  }
  function tree(g, x, z, h, seed) { K.tree(g, x, 0, z, h * 1.25, { seed }); }
  function house(g, x, z, w, d, ry) {
    const q = new THREE.Group(); q.position.set(x, 0, z); q.rotation.y = ry || 0;
    const o = { ctx: 1 };
    b(q, w, 0.3, d, 0, 0, 0, 'concS', o);
    b(q, w, 1.0, d, 0, 0.3, 0, 'boards', o); b(q, w - 0.04, 1.6, d - 0.04, 0, 1.3, 0, 'tsuchikabe', o);
    b(q, w * 0.45, 1.3, 0.04, -w * 0.12, 0.9, d / 2 + 0.01, 'shojip', o);
    K.roof(q, w + 1.0, d + 1.2, 1.5, 0, 2.9, 0, 'kawara', { roof: 0, ctx: 1 });
    g.add(q);
  }

  K.add({
    id: 'masuzawa', theme: 'jhouse', name: '増沢洵自邸（最小限住居）', arch: '増沢洵', year: '1952年', place: '東京都（小田急線 東北沢駅付近）', struct: '木造2階建',
    detail: true, solid: true,
    facts: [['規模', '1階 3間×3間＝9坪、2階 6坪、延べ15坪'], ['吹抜け', '3坪（南面に面する）'], ['別称', '吹抜けのある家。「9坪ハウス」の原型']],
    points: [
      '3間×3間（9坪）の正方形平面に2階6坪を載せ、残り3坪を吹抜けとした延べ15坪の木造住宅。増沢洵がレーモンド事務所の所員だった時期の自邸。',
      '南面を全面開口とし、吹抜けを介して1階と2階をひとつの空間につなぐことで、小さな家に広がりを与える。',
      '屋根は緩い勾配の切妻。丸柱の軸組をそのまま現す、簡素で合理的な構成。',
      '戦後の資材・資金が乏しい時代に、住宅金融公庫の融資で建てられた最小限住宅の代表例。池辺陽の「立体最小限住宅」と並んで出題される。',
      '後年、この家の骨格（3間角・3坪の吹抜け・切妻・丸柱・正面の大開口）を踏襲した「9坪ハウス」として、多くの建築家がリメイクした。'
    ],
    basis: [
      '3間×3間（5,460mm角）、2階6坪＋吹抜け3坪、切妻屋根、丸柱、正面（南）の全面開口、1952年竣工・東北沢付近という点は ja.wikipedia「増沢洵」「9坪ハウス」「狭小住宅」の記述による。',
      '「9坪ハウス」の原則にある「外形は14.8尺（約4.48m）」を軒の高さと解釈して全体の高さを決めた（解釈は推定）。階高 2,250、屋根勾配2寸、軒の出 600 は推定。',
      '原図・写真は参照できていない。吹抜けの位置（南東の2間×1.5間）、階段の位置と向き、玄関・台所・浴室・便所の配置、2階の使い方（寝室・書斎）、窓の位置と大きさは、910mm グリッドに乗せた推定で、実物と異なる可能性が高い。',
      '南面の建具（1間ごとにガラス引戸2枚、上部に欄間、2階も引違い）と内側の障子、縁先の踏み板、階段の腰板、家具・器具はすべて当時の木造住宅の一般的な納まりによる推定。',
      '庭・生垣・物干し・前面道路・隣家は雰囲気を示すための創作で、実際の敷地の状況ではない。',
      '外壁の縦板と合板の模様は描いたもの。しっくい・床板・瓦・舗装・草地・空は、別の場所で撮影された実物スキャン素材（Poly Haven）で、この建物そのものの写真ではない。'
    ],
    floors: [
      { n: '前の道から（門の前）', x: -4.0, y: 0, z: 10.5, yaw: -0.4, pitch: 0.08 },
      { n: '庭から南面を見る', x: 1.0, y: 0, z: 6.6, yaw: 0, pitch: 0.12 },
      { n: '居間（吹抜けの下）', x: 1.6, y: FL1, z: 2.0, yaw: 0.45, pitch: 0.2 },
      { n: '食事・台所', x: -1.3, y: FL1, z: 2.3, yaw: 0.12 },
      { n: '玄関（北側）', x: -0.45, y: 0, z: -5.2, yaw: PI },
      { n: '浴室', x: 2.1, y: FL1 - 0.04, z: -1.3, yaw: 0.45, pitch: -0.3 },
      { n: '2階 書斎', x: 2.0, y: FL2, z: -1.5, yaw: 1.2 },
      { n: '2階 寝室から吹抜け', x: -1.25, y: FL2, z: -0.3, yaw: PI * 1.12, pitch: -0.15 }
    ],
    build(g) {
      const R1 = { roof: 1 };

      /* ── 基礎・土台 ── */
      [-H, H].forEach(x => { b(g, 0.15, 0.3, 2 * H + 0.15, x, 0, 0, 'concS'); b(g, 0.12, 0.1, 2 * H + 0.12, x, 0.3, 0, 'wood'); });
      b(g, 2 * H, 0.3, 0.15, 0, 0, H, 'concS'); b(g, 2 * H, 0.06, 0.12, 0, 0.3, H, 'wood');
      b(g, 1.87, 0.3, 0.15, -1.795, 0, -H, 'concS'); b(g, 2.79, 0.3, 0.15, 1.335, 0, -H, 'concS');
      b(g, 1.87, 0.1, 0.12, -1.795, 0.3, -H, 'wood'); b(g, 2.79, 0.1, 0.12, 1.335, 0.3, -H, 'wood');

      /* ── 1階の床 ── */
      const I = H - 0.06;
      b(g, 2 * I, FL1, I + U, 0, 0, (I - U) / 2, 'floorwood');                       // 居間・食事・階段まわり
      b(g, I - U, FL1, I - U, -(I + U) / 2, 0, -(I + U) / 2, 'floorwood');           // 台所
      b(g, U, FL1, U, -U / 2, 0, -1.365, 'floorwood');                              // 玄関ホール
      b(g, U, FL1, I - U, U / 2, 0, -(I + U) / 2, 'tile');                           // 便所
      b(g, U, 0.15, U - 0.06 + 0.14, -U / 2, 0, -2.275 - 0.04, 'concS');             // 玄関土間
      b(g, I - U, FL1 - 0.04, I - U, (I + U) / 2, 0, -(I + U) / 2, 'tile');          // 浴室（4cm 下げる）

      /* ── 外壁（北・東・西）: 外は縦板張り、内はしっくい。1階と2階に分けて開口を抜く ── */
      const W1 = [[-0.86, -0.06, 0.15, 2.15], [-2.45, -1.15, FL1 + 0.95, FL1 + 1.75], [0.24, 0.7, FL1 + 1.3, FL1 + 1.75], [1.3, 2.4, FL1 + 1.3, FL1 + 1.8]];
      const N2 = [[-2.3, -1.3, FL2 + 0.75, FL2 + 1.4], [-0.65, 1.15, FL2 + 0.75, FL2 + 1.4]];
      wall(g, 'z', -H, -1, -H - 0.06, H + 0.06, FL1, FL2, W1);
      wall(g, 'z', -H, -1, -H - 0.06, H + 0.06, FL2, EV, N2);
      b(g, 2 * H + 0.12, 0.1, 0.03, 0, EV, -H - 0.045, 'masuWall'); b(g, 2 * H, 0.1, 0.03, 0, EV, -H + 0.04, 'wood', R1);   // 面戸
      win(g, 'z', -H, -2.45, -1.15, FL1 + 0.95, FL1 + 1.75, 2);
      win(g, 'z', -H, 0.24, 0.7, FL1 + 1.3, FL1 + 1.75, 1);
      win(g, 'z', -H, 1.3, 2.4, FL1 + 1.3, FL1 + 1.8, 2);
      win(g, 'z', -H, -2.3, -1.3, FL2 + 0.75, FL2 + 1.4, 2);
      win(g, 'z', -H, -0.65, 1.15, FL2 + 0.75, FL2 + 1.4, 3);
      const Wh1 = [[0.55, 1.95, FL1 + 0.85, FL1 + 1.8]], Wh2 = [[-1.75, -0.55, FL2 + 0.75, FL2 + 1.4]];
      const Eh1 = [[-2.2, -1.5, FL1 + 1.3, FL1 + 1.8]], Eh2 = [[-2.1, -1.1, FL2 + 0.75, FL2 + 1.4]];
      wall(g, 'x', -H, -1, -H + 0.06, H - 0.03, FL1, FL2, Wh1); wall(g, 'x', -H, -1, -H + 0.06, H - 0.03, FL2, EV + 0.1, Wh2);
      wall(g, 'x', H, 1, -H + 0.06, H - 0.03, FL1, FL2, Eh1); wall(g, 'x', H, 1, -H + 0.06, H - 0.03, FL2, EV + 0.1, Eh2);
      win(g, 'x', -H, 0.55, 1.95, FL1 + 0.85, FL1 + 1.8, 2); win(g, 'x', -H, -1.75, -0.55, FL2 + 0.75, FL2 + 1.4, 2);
      win(g, 'x', H, -2.2, -1.5, FL1 + 1.3, FL1 + 1.8, 1); win(g, 'x', H, -2.1, -1.1, FL2 + 0.75, FL2 + 1.4, 2);
      // 妻壁の三角部分
      [[-H, -1], [H, 1]].forEach(([x, s]) => [[0.03, s * 0.045, 'masuWall'], [0.09, -s * 0.015, 'masuPlaster']].forEach(([t, off, m]) => {
        const xa = x + off - t / 2, xb = x + off + t / 2, y0 = EV + 0.1, zz = H + 0.06;
        frust(g, [[xa, y0, -zz], [xb, y0, -zz], [xb, y0, zz], [xa, y0, zz]], [[xa, RG, 0], [xb, RG, 0], [xb, RG, 0], [xa, RG, 0]], m, { open: 1 });
      }));

      /* ── 南面: 丸柱4本のあいだをすべて建具にする ── */
      [-H, -U, U, H].forEach(x => c(g, 0.065, EV - 0.48, x, 0.3, H, 'wood', { seg: 14 }));
      b(g, 2 * H, 0.045, 0.14, 0, FL1 - 0.04, H, 'wood');                           // 敷居
      b(g, 2 * H, 0.2, 0.105, 0, 2.45, H, 'wood');                                   // 胴差
      b(g, 2 * H + 0.5, 0.18, 0.105, 0, EV - 0.18, H, 'wood');                       // 軒桁
      b(g, 2 * H + 0.5, 0.18, 0.105, 0, EV - 0.18, -H + 0.11, 'wood', R1);
      b(g, 2 * H, 0.1, 0.03, 0, EV, H, 'wood', R1);                                  // 面戸
      [-1, 0, 1].forEach(i => {
        const xc = i * 2 * U, x0 = xc - U + 0.065, x1 = xc + U - 0.065;
        b(g, x1 - x0, 0.045, 0.1, xc, FL1 + 1.8, H, 'wood');                         // 鴨居
        b(g, x1 - x0, 2.45 - FL1 - 1.845, 0.008, xc, FL1 + 1.845, H, 'glass');       // 欄間
        b(g, 0.03, 2.45 - FL1 - 1.845, 0.04, xc, FL1 + 1.845, H, 'wood');
        panels(g, x0, x1, FL1 + 0.005, 1.795, H, 2, { mid: 0.75, pass: i >= 0 });
        b(g, x1 - x0, 0.04, 0.1, xc, FL2, H, 'wood');
        panels(g, x0, x1, FL2 + 0.04, EV - 0.18 - FL2 - 0.04, H, 2, { low: 0.06 });
      });
      K.door(g, -0.78, 0.78, 0, 2.4, H - 0.45, H + 0.45, 'z');
      K.door(g, 1.04, 2.6, 0, 2.4, H - 0.45, H + 0.45, 'z');
      [0.45, 0.85].forEach(h => b(g, 1.7, 0.035, 0.035, -2 * U, FL2 + h, H + 0.08, 'wood'));   // 寝室の窓の手すり
      // 内側の障子（一部を引いた状態）
      shoji(g, -H + 0.07, -2 * U + 0.01, FL1 + 0.005, 1.795, H - 0.085);
      shoji(g, -H + 0.07, -2 * U + 0.01, FL2 + 0.04, EV - 0.22 - FL2, H - 0.085);
      shoji(g, -U + 0.07, 0.01, FL2 + 0.04, EV - 0.22 - FL2, H - 0.085);
      shoji(g, 2 * U - 0.01, H - 0.07, FL2 + 0.04, EV - 0.22 - FL2, H - 0.085);
      // 縁先の踏み板
      b(g, 3.9, 0.04, 0.62, U - 0.05, 0.16, H + 0.42, 'woodw');
      [-0.7, 0.86, 2.5].forEach(x => b(g, 0.09, 0.16, 0.55, x, 0, H + 0.42, 'woodd'));

      /* ── 内部の柱・梁（現し） ── */
      [-U, U].forEach(x => c(g, 0.065, RG - 0.28 - FL1, x, FL1, 0, 'hinoki', { seg: 14 }));    // 吹抜け際の通し柱（棟木まで）
      b(g, 2 * XR, 0.18, 0.105, 0, RG - 0.28, 0, 'hinoki', R1);                               // 棟木
      b(g, H + U, 0.21, 0.105, U, 2.41, 0, 'hinoki');                                         // 吹抜け際の梁（東西）
      b(g, 0.105, 0.21, 2 * H, -U, 2.41, 0, 'hinoki');                                        // 同（南北）
      b(g, H + U, 0.21, 0.105, U, 2.41, -U, 'hinoki');
      b(g, 0.105, 0.16, H, U, EV - 0.16, H / 2, 'hinoki');                                    // 吹抜けを渡る小屋梁
      for (let z = -2.275; z < 2.5; z += 0.455) b(g, H - U - 0.1, 0.105, 0.045, -(H + U) / 2, 2.515, z, 'hinoki');
      for (let x = -0.455; x < 2.5; x += 0.455) b(g, 0.045, 0.105, H - U - 0.1, x, 2.515, -(H + U) / 2, 'hinoki');
      [1.5, 1.95, 2.4].forEach(x => b(g, 0.045, 0.105, U - 0.1, x, 2.515, -U / 2, 'hinoki'));

      /* ── 2階の床（L字。南東の2間×1.5間が吹抜け、その北に階段の穴） ── */
      const FT = 0.03, XB = SX0 - 0.18;      // XB: 階段の穴の東端
      b(g, H - U + 0.05, FT, 2 * I, -(H + U) / 2 + 0.025 - 0.03, FL2 - FT, 0, 'floorwood');
      b(g, I + U, FT, I - 0.87, (I - U) / 2, FL2 - FT, -(I + 0.87) / 2, 'floorwood');
      b(g, I - XB, FT, 0.87 + 0.05, (I + XB) / 2, FL2 - FT, -0.41, 'floorwood');
      b(g, SX1 + U, FT, 0.87 + 0.05, (SX1 - U) / 2, FL2 - FT, -0.41, 'floorwood');             // 階段の上がり口
      rail(g, 'x', -U - 0.02, 0.09, H - 0.12, FL2);                                           // 寝室と吹抜けの境
      rail(g, 'z', -0.03, XB, H - 0.1, FL2);
      rail(g, 'z', -0.87, SX1, XB, FL2);
      rail(g, 'x', XB, -0.87, -0.03, FL2);

      /* ── 階段（吹抜けの北脇。東から西へ上る） ── */
      for (let k = 1; k <= 9; k++) b(g, TR, k * RISE, 0.8, SX0 - TR * (k - 0.5), FL1, -0.46, 'floorwood');
      frust(g, [[SX0, FL1, -0.06], [SX1, FL1, -0.06], [SX1, FL1, -0.03], [SX0, FL1, -0.03]],
        [[SX0, FL1 + 0.95, -0.06], [SX1, FL2 + 0.93, -0.06], [SX1, FL2 + 0.93, -0.03], [SX0, FL1 + 0.95, -0.03]], 'masuPly');   // 腰板
      K.rod(g, [SX0 + 0.02, FL1 + 0.97, -0.045], [SX1 - 0.02, FL2 + 0.955, -0.045], 0.028, 'wood');
      b(g, 0.05, 0.97, 0.05, SX0 + 0.01, FL1, -0.045, 'hinoki');
      K.rod(g, [SX0, FL1 + 1.05, -0.84], [SX1, FL2 + 1.03, -0.84], 0.02, 'wood').userData.noCollide = true;   // 壁側の手すり
      wall(g, 'z', -0.895, 0, SX1, XB, 2.41, FL2 + 0.0);                                       // 階段北側の壁の立上り

      /* ── 1階の間仕切り ── */
      wall(g, 'z', -U, 0, -U, I, FL1 - 0.05, 2.42, [[1.6, 2.3, 0, FL1 + 1.8]]);                // 階段・浴室の壁
      wall(g, 'x', -U, 0, -I, 0, 0.1, 2.42, [[-1.78, -0.97, 0, FL1 + 1.85]]);                  // 台所との境（ホールへの出入口）
      wall(g, 'x', 0, 0, -I, -U, 0.1, 2.62, [[-1.72, -1.02, 0, FL1 + 1.8]]);                   // 便所
      wall(g, 'x', U, 0, -I, -U, 0.3, 2.62);
      // 建具: 玄関戸、便所の戸、浴室の戸、階段下物入
      b(g, 0.8, 0.05, 0.16, -0.46, 2.15, -H, 'wood'); [-0.86, -0.06].forEach(x => b(g, 0.045, 2.0, 0.16, x, 0.15, -H, 'wood'));
      b(g, 0.71, 1.98, 0.036, -0.46, 0.16, -H, 'woodw'); b(g, 0.3, 0.5, 0.04, -0.46, 1.35, -H, 'glass');
      b(g, 0.03, 0.03, 0.14, -0.74, 1.1, -H, 'chrome');
      K.door(g, -0.83, -0.09, 0, 2.4, -H - 0.5, -H + 0.5, 'z');
      b(g, 0.036, 1.78, 0.68, 0, FL1, -1.37, 'masuPly'); b(g, 0.09, 0.03, 0.03, 0, FL1 + 0.95, -1.1, 'chrome');
      K.door(g, -0.45, 0.45, 0, 2.4, -1.7, -1.04, 'x');
      b(g, 0.68, 1.78, 0.036, 1.95, FL1, -U, 'masuPly'); b(g, 0.03, 0.03, 0.09, 1.68, FL1 + 0.95, -U, 'chrome');
      K.door(g, 1.63, 2.27, 0, 2.4, -U - 0.45, -U + 0.45, 'z');
      [[-1.78], [-0.97]].forEach(p => b(g, 0.08, 1.85, 0.04, -U, FL1, p[0], 'hinoki'));
      b(g, 0.08, 0.04, 0.85, -U, FL1 + 1.85, -1.375, 'hinoki');
      b(g, 0.012, 1.5, 0.6, -U - 0.036, FL1 + 0.05, -0.47, 'masuPly'); b(g, 0.03, 0.03, 0.03, -U - 0.05, FL1 + 0.8, -0.25, 'chrome');   // 階段下物入の戸
      // 玄関: ポーチと小庇
      b(g, 1.3, 0.12, 0.85, -0.46, 0, -H - 0.5, 'concS');
      b(g, 1.3, 0.04, 0.7, -0.46, 2.3, -H - 0.38, 'wood', { rx: -0.12 });

      /* ── 居間（吹抜けの下） ── */
      shelf(g, I - 0.15, FL1, 1.2, 2.0, 1.15, 0.3, 'x', 3);                                    // 東壁の造付け棚
      books(g, I - 0.16, FL1 + 0.05, 1.2, 1.7, 'x', 3); books(g, I - 0.16, FL1 + 0.40, 1.2, 1.7, 'x', 5); books(g, I - 0.16, FL1 + 0.78, 1.2, 1.2, 'x', 9);
      lounge(g, 0.05, FL1, 1.35, -PI / 2); lounge(g, 1.3, FL1, 0.55, PI);
      b(g, 0.8, 0.03, 0.5, 1.15, FL1 + 0.33, 1.45, 'masuPly');                                 // 低い卓
      [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.2], [0.34, 0.2]].forEach(p => b(g, 0.03, 0.33, 0.03, 1.15 + p[0], FL1, 1.45 + p[1], 'wood'));
      b(g, 2.2, 0.012, 1.5, 0.95, FL1, 1.25, 'rush').userData.noCollide = true;                // 敷物

      /* ── 食事（2階の下）・台所 ── */
      b(g, 0.75, 0.035, 1.2, -1.8, FL1 + 0.67, 1.25, 'masuPly');
      [[-0.32, -0.54], [0.32, -0.54], [-0.32, 0.54], [0.32, 0.54]].forEach(p => b(g, 0.04, 0.67, 0.04, -1.8 + p[0], FL1, 1.25 + p[1], 'wood'));
      chair(g, -2.36, FL1, 0.95, -PI / 2); chair(g, -2.36, FL1, 1.6, -PI / 2); chair(g, -1.22, FL1, 1.25, PI / 2); chair(g, -1.8, FL1, 0.42, PI);
      b(g, I - U - 0.02, 0.8, 0.55, -(I + U) / 2, FL1, -I + 0.275, 'masuPly');                 // 流し台（北の窓の下）
      b(g, I - U - 0.02, 0.03, 0.57, -(I + U) / 2, FL1 + 0.8, -I + 0.285, 'granite');
      b(g, 0.6, 0.012, 0.4, -1.75, FL1 + 0.832, -I + 0.28, 'greyd');                           // 流し（人造石研ぎ出しを想定）
      c(g, 0.012, 0.22, -1.75, FL1 + 0.83, -I + 0.07, 'chrome', { seg: 8 }); b(g, 0.02, 0.02, 0.14, -1.75, FL1 + 1.04, -I + 0.13, 'chrome');
      b(g, 0.5, 0.07, 0.36, -2.33, FL1 + 0.83, -I + 0.28, 'black');                            // ガスこんろ
      [-2.44, -2.22].forEach(x => c(g, 0.07, 0.02, x, FL1 + 0.9, -I + 0.28, 'dsteel', { seg: 12 }));
      c(g, 0.11, 0.13, -2.22, FL1 + 0.92, -I + 0.28, 'stainless', { seg: 14 });                // 鍋
      [-2.2, -1.75, -1.3].forEach(x => b(g, 0.006, 0.7, 0.01, x, FL1 + 0.05, -I + 0.553, 'woodd'));
      shelf(g, -I + 0.2, FL1, -1.5, 0.95, 1.75, 0.4, 'x', 5);                                  // 食器棚（西壁）
      [0.38, 0.73, 1.08].forEach((h, i) => [-1.75, -1.55, -1.3].forEach((z, j) => { const me = c(g, 0.07 - j * 0.012, 0.05 + i * 0.02, -I + 0.22, FL1 + h, z, i === 1 ? 'enamel' : 'shoji', { seg: 10 }); me.userData.noCollide = true; }));
      b(g, 1.5, 0.025, 0.2, -(I + U) / 2, FL1 + 1.95, -I + 0.1, 'masuPly');                    // 窓上の棚

      /* ── 玄関ホール・便所 ── */
      [-2.3, -2.1, -1.9].forEach(z => b(g, 0.03, 0.03, 0.03, -U + 0.05, 1.75, z, 'woodd'));    // 帽子掛け
      c(g, 0.12, 0.5, -0.14, 0.15, -1.98, 'tsuchi', { open: 1, seg: 12 });                     // 傘立て
      const ben = c(g, 0.15, 0.06, 0.48, FL1, -2.2, 'enamel', { seg: 16 }); ben.scale.z = 1.9; // 和式便器
      const ben2 = c(g, 0.1, 0.062, 0.48, FL1, -2.2, 'greyd', { seg: 16 }); ben2.scale.z = 2.0;
      c(g, 0.15, 0.2, 0.48, FL1, -2.5, 'enamel', { seg: 16, a0: PI / 2, a1: PI * 1.5, open: 1 });
      b(g, 0.3, 0.12, 0.24, 0.72, FL1 + 0.7, -1.15, 'enamel'); c(g, 0.01, 0.12, 0.8, FL1 + 0.82, -1.15, 'chrome', { seg: 6 });   // 手洗い
      c(g, 0.05, 0.12, 0.14, FL1 + 0.75, -2.5, 'shoji', { seg: 10, rz: PI / 2 });              // ちり紙

      /* ── 浴室（木の浴槽と洗い場） ── */
      const BF = FL1 - 0.04;
      [[1.9, 0.04, -I + 0.03], [1.9, 0.04, -1.87]].forEach(p => b(g, 1.3, 0.62, 0.035, 1.98, BF, p[2], 'hinoki'));
      [1.345, 2.615].forEach(x => b(g, 0.035, 0.62, 0.77, x, BF, -2.255, 'hinoki'));
      b(g, 1.24, 0.03, 0.74, 1.98, BF + 0.08, -2.255, 'hinoki');
      b(g, 1.24, 0.012, 0.74, 1.98, BF + 0.5, -2.255, 'water');
      [BF + 0.12, BF + 0.48].forEach(y => { b(g, 1.32, 0.015, 0.005, 1.98, y, -1.85, 'bronze'); });   // たが
      b(g, 0.32, 0.03, 0.55, 2.45, BF + 0.62, -2.255, 'hinoki');                               // ふた（半分）
      c(g, 0.14, 0.13, 1.2, BF, -1.45, 'hinoki', { seg: 14, open: 1 }); b(g, 0.3, 0.2, 0.22, 1.65, BF, -1.25, 'hinoki');   // 桶・腰掛
      b(g, 0.4, 0.14, 0.3, 2.45, BF + 0.7, -1.2, 'enamel'); c(g, 0.01, 0.14, 2.6, BF + 0.84, -1.2, 'chrome', { seg: 6 });  // 洗面器
      b(g, 0.3, 0.4, 0.012, 2.45, BF + 1.15, -U - 0.04, 'stainless');                          // 鏡（戸の脇の壁）
      [[(I + U) / 2, -I + 0.062, I - U, 0.006], [(I + U) / 2, -U - 0.032, I - U, 0.006]].forEach(p => b(g, p[2], 1.25, p[3], p[0], BF, p[1], 'tile'));   // 腰のタイル
      [[U + 0.032], [I - 0.002]].forEach(p => b(g, 0.006, 1.25, I - U, p[0], BF, -(I + U) / 2, 'tile'));

      /* ── 2階 寝室（西側の1間幅） ── */
      b(g, 1.2, 0.3, 1.95, -I + 0.62, FL2, 1.5, 'masuPly');                                    // 寝台
      b(g, 1.16, 0.14, 1.9, -I + 0.62, FL2 + 0.3, 1.5, 'shoji');
      b(g, 1.16, 0.06, 1.25, -I + 0.62, FL2 + 0.44, 1.2, 'ochre'); b(g, 0.5, 0.09, 0.32, -I + 0.62, FL2 + 0.44, 2.22, 'white');
      b(g, 0.4, 0.45, 0.4, -I + 0.22, FL2, 0.25, 'masuPly'); c(g, 0.09, 0.2, -I + 0.22, FL2 + 0.45, 0.25, 'shoji', { rt: 0.05, seg: 10 });
      b(g, 1.1, 1.55, 0.55, -I + 0.56, FL2, -I + 0.28, 'masuPly');                             // 洋服だんす
      b(g, 0.008, 1.5, 0.01, -I + 0.56, FL2 + 0.03, -I + 0.558, 'woodd'); [-0.06, 0.06].forEach(d => b(g, 0.02, 0.1, 0.02, -I + 0.56 + d, FL2 + 0.8, -I + 0.565, 'chrome'));

      /* ── 2階 書斎（北側）・家事の机 ── */
      b(g, 1.7, 0.035, 0.6, 0.25, FL2 + 0.68, -I + 0.3, 'masuPly');                            // 北窓下の机
      [-0.55, 1.05].forEach(x => b(g, 0.03, 0.68, 0.56, x, FL2, -I + 0.3, 'masuPly'));
      b(g, 0.4, 0.5, 0.56, 0.83, FL2 + 0.18, -I + 0.3, 'masuPly');
      chair(g, 0.1, FL2, -1.95, 0);
      b(g, 0.3, 0.02, 0.22, -0.1, FL2 + 0.716, -I + 0.3, 'white').userData.noCollide = true;   // 図面・本
      b(g, 0.2, 0.05, 0.15, 0.5, FL2 + 0.716, -I + 0.22, 'verm').userData.noCollide = true;
      c(g, 0.07, 0.02, -0.4, FL2 + 0.716, -I + 0.18, 'black', { seg: 10 }); K.rod(g, [-0.4, FL2 + 0.73, -I + 0.18], [-0.28, FL2 + 1.05, -I + 0.22], 0.008, 'black'); c(g, 0.07, 0.09, -0.25, FL2 + 1.0, -I + 0.23, 'green', { rt: 0.03, seg: 10 });   // 卓上灯
      shelf(g, I - 0.14, FL2, -1.6, 1.9, 0.7, 0.28, 'x', 2);
      books(g, I - 0.15, FL2 + 0.05, -1.6, 1.6, 'x', 21); books(g, I - 0.15, FL2 + 0.38, -1.6, 1.3, 'x', 23);
      b(g, 0.7, 0.03, 0.42, 2.25, FL2 + 0.68, -0.52, 'masuPly');                               // 家事の机（ミシン）
      [[1.93, -0.69], [2.57, -0.69], [1.93, -0.35], [2.57, -0.35]].forEach(p => b(g, 0.03, 0.68, 0.03, p[0], FL2, p[1], 'wood'));
      b(g, 0.36, 0.2, 0.16, 2.25, FL2 + 0.71, -0.52, 'black'); c(g, 0.07, 0.03, 2.47, FL2 + 0.8, -0.52, 'chrome', { seg: 10, rx: PI / 2 });

      /* ── 屋根: 緩い切妻（棟は東西）。垂木と野地板を現し、2階の天井とする ── */
      [1, -1].forEach(s => {
        const q = (x, z, dy) => [x, yr(z) + dy, s * z];
        frust(g, [q(-XR, 0, 0), q(XR, 0, 0), q(XR, ZE, 0), q(-XR, ZE, 0)], [q(-XR, 0, 0.02), q(XR, 0, 0.02), q(XR, ZE, 0.02), q(-XR, ZE, 0.02)], 'woodf', R1);
        frust(g, [q(-XR - 0.03, 0, 0.02), q(XR + 0.03, 0, 0.02), q(XR + 0.03, ZE + 0.04, 0.02), q(-XR - 0.03, ZE + 0.04, 0.02)],
          [q(-XR - 0.03, 0, 0.06), q(XR + 0.03, 0, 0.06), q(XR + 0.03, ZE + 0.04, 0.06), q(-XR - 0.03, ZE + 0.04, 0.06)], 'roofsteel', R1);
        const L = ZE * Math.sqrt(1 + S * S);
        for (let x = -XR + 0.045; x < XR; x += (2 * XR - 0.09) / 14) b(g, 0.045, 0.1, L, x, yr(ZE / 2) - 0.1, s * ZE / 2, 'hinoki', { rx: s * Math.atan(S), roof: 1 });
        for (let x = -XR + 0.5; x < XR; x += 0.455 * 1.0) if (Math.abs(x) < XR) { const me = b(g, 0.03, 0.022, L + 0.04, x, yr(ZE / 2) + 0.058, s * (ZE + 0.04) / 2, 'roofsteel', { rx: s * Math.atan(S), roof: 1 }); me.userData.noCollide = true; }   // 瓦棒
        b(g, 2 * XR + 0.06, 0.07, 0.08, 0, yr(ZE) - 0.06, s * (ZE + 0.09), 'lead', R1);          // 軒樋
      });
      b(g, 2 * XR + 0.06, 0.05, 0.22, 0, RG + 0.04, 0, 'roofsteel', R1);                         // 棟包み
      [-1, 1].forEach(s => { c(g, 0.03, yr(ZE) - 0.1, s * (H + 0.12), 0, -H - 0.1, 'lead', { seg: 8 }); K.rod(g, [s * (H + 0.12), yr(ZE) - 0.1, -H - 0.1], [s * (H + 0.2), yr(ZE) - 0.04, -ZE - 0.09], 0.03, 'lead', R1); });

      /* ── 灯り（6個） ── */
      K.lamp(g, 0.9, FL1 + 2.3, 1.35, { cord: yr(1.35) - FL1 - 2.3, r: 0.07, i: 0.7 });          // 吹抜けの下げ灯
      K.lamp(g, -1.8, FL1 + 1.62, 1.25, { cord: 2.62 - FL1 - 1.62, i: 0.5 });
      K.lamp(g, -1.5, 2.3, -1.6, { r: 0.045, i: 0.5 });
      K.lamp(g, 1.8, 2.42, -1.7, { r: 0.045, i: 0.45 });
      K.lamp(g, 0.6, FL2 + 1.75, -1.6, { cord: yr(1.6) - FL2 - 1.75, i: 0.45 });
      K.lamp(g, -1.8, FL2 + 1.75, 0.6, { cord: yr(0.6) - FL2 - 1.75, i: 0.45 });

      /* ── 庭・前の道・隣家（配置は創作） ── */
      const o = { ctx: 1 };
      b(g, 34, 0.09, 5, 0, -0.09, 13.2, 'asphalt', o);
      b(g, 34, 0.14, 0.3, 0, -0.09, 10.55, 'concS', o);
      b(g, 2.6, 1.0, 0.5, -6.1, 0, 10.1, 'masuHedge', o); b(g, 10.4, 1.0, 0.5, 2.0, 0, 10.1, 'masuHedge', o);   // 生垣（門の所で切れる）
      [-4.75, -3.25].forEach(x => { b(g, 0.14, 1.35, 0.14, x, 0, 10.1, 'woodd', o); b(g, 0.2, 0.03, 0.2, x, 1.35, 10.1, 'woodd', o); });
      b(g, 0.5, 1.0, 17.6, -7.15, 0, 1.55, 'masuHedge', o);
      for (let z = -7; z < 10.3; z += 1.82) b(g, 0.09, 1.6, 0.09, 7.2, 0, z, 'woodd', o);
      b(g, 0.025, 1.45, 17.6, 7.2, 0.12, 1.55, 'boards', o); b(g, 14.4, 1.45, 0.025, 0, 0.12, -7.25, 'boards', o);   // 板塀
      b(g, 1.3, 0.1, 15.3, -4.0, -0.09, 3.25, 'tsuchi', o);                                    // 門から北の玄関へ回る土の道
      b(g, 4.4, 0.1, 1.3, -2.45, -0.09, -3.75, 'tsuchi', o);
      [[-3.1, 6.2], [-2.3, 5.5], [-1.5, 4.9], [-0.7, 4.3], [0.0, 3.75]].forEach((p, i) => c(g, 0.26, 0.05, p[0], -0.03, p[1], 'stone', { seg: 9, ctx: 1, ry: i }));   // 飛石
K.forest(g, 30, 42, 26, { h: 9, conifer: 0.15, seed: 8 });
      tree(g, 6.0, 8.6, 4.6, 11); tree(g, -5.6, 6.6, 3.4, 12); tree(g, 5.6, -4.4, 5.2, 13); tree(g, -5.4, -5.2, 3.0, 14);
      [[3.6, 4.2, 0.9], [4.6, 3.4, 0.7], [-5.9, 2.0, 0.8], [5.9, 0.6, 1.0]].forEach((p, i) => { const me = new THREE.Mesh(new THREE.IcosahedronGeometry(p[2] * 0.6, 1), K.m('masuHedge')); me.position.set(p[0], p[2] * 0.4, p[1]); me.scale.y = 0.75; me.castShadow = me.receiveShadow = true; me.userData.ctx = 1; g.add(me); });
      [-1, 1].forEach(s => { c(g, 0.035, 2.0, 4.6 + s * 1.5, 0, 5.7, 'woodd', { seg: 6, ctx: 1 }); b(g, 0.3, 0.03, 0.03, 4.6 + s * 1.5, 1.85, 5.7, 'woodd', o); });   // 物干し
      K.rod(g, [2.9, 1.9, 5.7], [6.3, 1.9, 5.7], 0.018, 'hinoki', o);
      b(g, 0.9, 0.7, 0.012, 4.2, 1.2, 5.7, 'white', o).userData.noCollide = true; b(g, 0.5, 0.5, 0.012, 5.3, 1.4, 5.7, 'shoji', o).userData.noCollide = true;
      house(g, 13.2, 1.0, 7.3, 9.1, PI / 2); house(g, -13.4, 2.5, 7.3, 8.2, PI / 2); house(g, 1.5, -13.0, 9.1, 6.4, 0); house(g, -9.5, 20.5, 9.1, 6.4, 0); house(g, 6.5, 20.8, 8.2, 6.4, 0);
      c(g, 0.13, 7.6, -8.6, 0, 10.8, 'woodd', { ctx: 1, rt: 0.09, seg: 8 }); b(g, 1.4, 0.08, 0.08, -8.6, 6.9, 10.8, 'woodd', o);   // 木の電柱
      K.plant(g, -0.2, 0.2, H + 0.5, 0.6); K.plant(g, 2.55, 0, H + 1.0, 0.9);
    }
  });
})();
