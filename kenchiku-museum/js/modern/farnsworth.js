/* ファンズワース邸 作り込み版
   根拠: en.wikipedia「Farnsworth House」の本文（寸法はフィート表記をメートルに換算）。
   座標: 南（フォックス川・階段のある側）が +z、西（ポーチ側）が −x。単位 m。 */
(function () {
  const { box: b, cyl: c } = K;
  const PI = Math.PI, FT = 0.3048;

  // 資料どおりの寸法
  const HX = 77.25 * FT / 2, HZ = 28.67 * FT / 2;   // 床・屋根スラブ 77¼ × 28⅔ ft（23.55 × 8.74m）
  const MOD = 5.5 * FT;                             // 床下の横梁の間隔 5.5ft（1.676m）
  const CXS = [-6 * MOD, -2 * MOD, 2 * MOD, 6 * MOD];   // 柱の位置（柱間 22ft＝6.706m、両端は 5.5ft はね出す）
  const FL = 1.60;                                  // 床の高さ 5ft3in
  const CH = 9.5 * FT, CL = FL + CH;                // 床から屋根スラブ下端まで 9.5ft（2.896m）
  const WX = -3 * MOD;                              // 西のガラス壁（室内の長さ 55ft）
  const TL = 55.25 * FT, TD_ = 22.67 * FT;          // 下段テラス 55¼ × 22⅔ ft
  // 推定の寸法
  const FA = 0.38;                                  // スラブ縁の溝形鋼のせい（推定）
  const CD = 0.205;                                 // 柱（H形鋼）のせい。フランジ幅 8in は資料どおり
  const R = FL / 11, TY = 5 * R;                    // 蹴上げ（下4段＋上5段の踏板 → 11回上がると仮定）、テラスの高さ
  const TRD = 0.40, SW = 2 * MOD, SX = -4 * MOD;    // 踏面の奥行き、階段の幅、階段の中心（ポーチの柱間の中央）
  const TX1 = -MOD, TX0 = TX1 - TL, TZ0 = HZ + CD + 0.005, TZ1 = TZ0 + TD_;
  const ZG = HZ - 0.05, XG = HX - 0.05;             // ガラス面
  // コア 25 × 13 ft（位置は推定）
  const CX0 = 0.4, CX1 = CX0 + 25 * FT, CZ0 = -3.05, CZ1 = CZ0 + 13 * FT, KZ = CZ0 + 0.62;
  const UX0 = 2.9, UX1 = 5.5, H1 = 2.3;
  const D0 = -0.35, D1 = 1.55;                      // 玄関の両開き扉（位置は推定）
  const HID = new THREE.MeshBasicMaterial({ visible: false });

  /* トラバーチン: 1枚 2ft × 2ft9in の板の割付（資料どおり）。模様は手描き */
  K.defTex('farnsTrav', { uv: [4 * 2.75 * FT, 4 * 2 * FT], rough: 0.55, bump: 0.008, size: 1024, sizeY: 744 }, function (x, W, H, bump) {
    const { rng, mottle, speck } = K.texTools, r = rng(51), pw = W / 4, ph = H / 4;
    x.fillStyle = bump ? '#909090' : '#dcd3bf'; x.fillRect(0, 0, W, H);
    if (!bump) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = r() < 0.5 ? `rgba(120,100,70,${0.02 + r() * 0.07})` : `rgba(255,250,236,${0.03 + r() * 0.09})`; x.fillRect(i * pw, j * ph, pw, ph); }
      mottle(x, W, H, r, 50, 'rgba(140,118,84,0.06)', 'rgba(250,244,230,0.07)', 150);
      for (let i = 0; i < 520; i++) {                 // 横に流れる縞（石の層）
        const y = r() * H, x0 = r() * W, len = 40 + r() * 260;
        x.fillStyle = r() < 0.6 ? `rgba(150,128,92,${0.04 + r() * 0.09})` : `rgba(255,252,240,${0.05 + r() * 0.1})`;
        x.fillRect(x0, y, len, 1 + r() * 2.2); if (x0 + len > W) x.fillRect(0, y, x0 + len - W, 1.5);
      }
    }
    for (let i = 0; i < 1500; i++) {                  // 小さな孔
      x.fillStyle = bump ? '#404040' : `rgba(96,80,58,${0.25 + r() * 0.4})`;
      x.beginPath(); x.ellipse(r() * W, r() * H, 1 + r() * 3.5, 0.6 + r() * 1.1, 0, 0, 7); x.fill();
    }
    if (!bump) speck(x, W, H, r, 6000, 0.07);
    for (let i = 0; i < 4; i++) {
      x.fillStyle = bump ? '#303030' : 'rgba(92,82,66,0.75)';
      x.fillRect(i * pw - 1, 0, 2, H); x.fillRect(0, i * ph - 1, W, 2);
      x.fillRect(W - 1, 0, 1, H); x.fillRect(0, H - 1, W, 1);
    }
  });
  const woodDraw = (base, seed) => function (x, W, H) {
    const r = K.texTools.rng(seed);
    x.fillStyle = base; x.fillRect(0, 0, W, H);
    for (let k = 0; k < 420; k++) { x.fillStyle = r() < 0.5 ? `rgba(90,60,20,${0.04 + r() * 0.07})` : `rgba(255,240,200,${0.04 + r() * 0.07})`; x.fillRect(r() * W, 0, 1 + r() * 2.5, H); }
  };
  K.defTex('farnsPrima', { uv: [1.1, 2.6], rough: 0.42, size: 512 }, woodDraw('#dcb87c', 61));   // プリマヴェーラ（明るい金色の木）
  K.defTex('farnsTeak', { uv: [1.1, 2.6], rough: 0.5, size: 512 }, woodDraw('#8a5c34', 67));      // チーク

  function hcol(g, x, zs, y0, y1) {                 // H形鋼の柱。フランジを建物の面に沿わせ、スラブの縁に外から溶接
    const z = zs;
    [-1, 1].forEach(s => b(g, CD, y1 - y0, 0.014, x, y0, z + s * (CD / 2 - 0.007), 'white'));
    b(g, 0.01, y1 - y0, CD - 0.02, x, y0, z, 'white');
    b(g, 0.7, 0.06, 0.7, x, -0.02, z, 'conc');
  }
  function hid(g, w, h, d, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HID); m.position.set(x, y + h / 2, z); g.add(m); return m; }
  function nc(m) { m.userData.noCollide = true; return m; }

  // 家具
  function grp(g, x, y, z, ry) { const q = new THREE.Group(); q.position.set(x, y, z); q.rotation.y = ry || 0; g.add(q); return q; }
  function brno(g, x, z, ry) {                      // ブルーノチェア（平鋼の片持ち）
    const q = grp(g, x, FL, z, ry);
    b(q, 0.5, 0.09, 0.5, 0, 0.38, 0, 'rush');
    b(q, 0.5, 0.3, 0.07, 0, 0.5, 0.26, 'rush', { rx: 0.12 });
    [-0.27, 0.27].forEach(s => {
      b(q, 0.035, 0.012, 0.56, s, 0, 0, 'chrome');
      b(q, 0.035, 0.66, 0.012, s, 0, -0.275, 'chrome', { rx: -0.1 });
      b(q, 0.035, 0.012, 0.56, s, 0.64, 0.02, 'chrome');
    });
  }
  function barcelona(g, x, z, ry) {                 // バルセロナチェア
    const q = grp(g, x, FL, z, ry);
    b(q, 0.74, 0.11, 0.72, 0, 0.32, -0.02, 'rush', { rx: 0.1 });
    b(q, 0.74, 0.56, 0.11, 0, 0.36, 0.34, 'rush', { rx: 0.3 });
    [-0.36, 0.36].forEach(s => {
      b(q, 0.012, 1.0, 0.035, s, -0.08, 0.03, 'chrome', { rx: 0.62 });
      b(q, 0.012, 0.74, 0.035, s, -0.05, -0.03, 'chrome', { rx: -0.85 });
    });
  }
  function stool(g, x, z) {
    const q = grp(g, x, FL, z, 0);
    b(q, 0.58, 0.1, 0.58, 0, 0.3, 0, 'rush');
    [-0.27, 0.27].forEach(s => { b(q, 0.012, 0.5, 0.03, s, 0.02, 0, 'chrome', { rx: 0.75 }); b(q, 0.012, 0.5, 0.03, s, 0.02, 0, 'chrome', { rx: -0.75 }); });
  }
  function drape(g, x, z, alongX) {                 // 束ねたカーテン
    for (let i = 0; i < 5; i++) nc(c(g, 0.05, CH - 0.06, x + (alongX ? (i - 2) * 0.085 : (i % 2) * 0.03), FL + 0.02, z + (alongX ? (i % 2) * 0.03 : (i - 2) * 0.085), 'shoji', { seg: 7 }));
  }
  function wc(g, x, z, ry) {
    const q = grp(g, x, FL, z, ry);
    c(q, 0.18, 0.38, 0, 0, 0.12, 'enamel', { rt: 0.2, seg: 14 });
    b(q, 0.4, 0.42, 0.18, 0, 0.36, -0.2, 'enamel');
  }

  K.add({
    id: 'farnsworth', theme: 'modern', name: 'ファンズワース邸', arch: 'ミース・ファン・デル・ローエ', year: '1951年', place: 'アメリカ・イリノイ州プレイノ', struct: '鉄骨造・平屋（床を地面から持ち上げる）',
    detail: true, solid: true,
    facts: [['床・屋根スラブ', '約23.5m×8.7m（77¼×28⅔フィート）'], ['柱', 'H形鋼8本、柱間約6.7m（22フィート）'], ['床の高さ', '地面から約1.6m'], ['天井高', '約2.9m（9.5フィート）']],
    points: [
      '白く塗った8本のH形鋼の柱で、床と屋根の2枚の水平な板を外側から挟んで支え、四周をすべてガラスで囲んだ週末住宅。',
      '室内に柱も間仕切り壁もない一室空間。浴室・設備・暖炉・台所をまとめた木張りのコアを置くだけで、居間・食事・寝る場所をゆるく分ける。どんな用途にも使える均質な空間（ユニバーサルスペース）の考えを示す。',
      'フォックス川のほとりの氾濫原に建ち、洪水に備えて床を地面から約1.6m持ち上げる。',
      '屋根のかかった西端のポーチと、一段低くずらして置いた屋根のないテラスを、幅の広い階段でつなぐ。床はどこもトラバーチン。',
      '施主は医師のエディス・ファンズワース。「Less is more（より少ないことは、より豊かなこと）」で知られるミースの、アメリカでの代表的な住宅。'
    ],
    basis: [
      'スラブの大きさ（77¼×28⅔ft）、柱8本と柱間22ft・両端5.5ftのはね出し、床の高さ5ft3in、床から屋根まで9.5ft、床下の横梁13本（5.5ft間隔）、テラスの大きさ（55¼×22⅔ft）と支柱6本（うち2本は母屋の柱）、階段の段数（下4段・上5段、最上段だけ奥行き2倍、蹴込み板なし）、室内の長さ55ft、コアの大きさ（25×13ft）、トラバーチンの板の割付（2ft×2ft9in）は、英語版ウィキペディア「Farnsworth House」の記述による。',
      'ガラスの割付（南北面は柱間ごとに正方形に近い2枚、両端は細長い1枚。東面は両端に1枚ずつ、中央は大きなはめ殺しの下に内倒し窓2つ。西面は両開きのガラス扉と大きさの違う袖ガラス）、コアの構成（北に台所、南に暖炉、東西に浴室、中央に設備。木の壁は中央だけ天井に届く）、コアが北寄りにあること、衣装棚が居間と寝る場所を分けることも同記事による。',
      '推定: スラブ縁の鋼材のせい、テラスの高さと階段の蹴上げ・踏面・幅、コアと玄関扉の正確な位置、コアの壁の高さ、浴室内の器具の配置、衣装棚の大きさ、家具の位置と形（ミースの椅子を置いた公開時の様子を想定）、カーテンの位置。日本語版ウィキペディアには記事が見当たらず、図面は参照できていない。',
      'テラス脇の大きな木は、南面に日陰をつくっていた黒カエデ（2013年に伐採）を想定して置いた。川までの距離は「川岸から75ft」という計画時の記述による。ほかの木の位置、川幅は推定。',
      'トラバーチンと木の模様は手描き。草・樹皮・空は、別の場所で撮影された実物スキャン素材（Poly Haven）で、この建物そのものの写真ではない。'
    ],
    floors: [
      { n: '川側の草地から', x: -3, y: 0, z: 21, yaw: 0.12, pitch: 0.05 },
      { n: '下段のテラス', x: -12, y: TY, z: 9.2, yaw: -1.15 },
      { n: 'ポーチ', x: -9.6, y: FL, z: 0.6, yaw: -PI / 2 },
      { n: '食事の場所（入口）', x: -4.2, y: FL, z: 0.6, yaw: -PI / 2 - 0.25 },
      { n: '居間', x: -0.9, y: FL, z: 2.7, yaw: -PI / 2 + 0.12 },
      { n: '台所', x: -0.4, y: FL, z: -3.65, yaw: -PI / 2 },
      { n: '寝る場所', x: 10.9, y: FL, z: 3.4, yaw: 0.75 },
      { n: '浴室', x: 7.45, y: FL, z: -0.45, yaw: 0.75, pitch: -0.2 }
    ],
    build(g) {
      const tv = 'farnsTrav', pv = 'farnsPrima';

      /* ── 床スラブと屋根スラブ ── */
      b(g, 2 * HX - 0.03, 0.15, 2 * HZ - 0.03, 0, FL - 0.15, 0, tv);
      b(g, 2 * HX - 0.03, 0.02, 2 * HZ - 0.03, 0, FL - 0.17, 0, 'conc');
      for (let k = -6; k <= 6; k++) b(g, 0.14, FA - 0.17, 2 * HZ - 0.04, k * MOD, FL - FA, 0, 'white');      // 床下の横梁13本
      b(g, 2 * HX - 0.04, 0.03, 2 * HZ - 0.04, 0, CL, 0, 'plaster', { roof: 1 });                              // しっくいの天井
      b(g, 2 * HX - 0.04, FA - 0.08, 2 * HZ - 0.04, 0, CL + 0.03, 0, 'white', { roof: 1 });
      b(g, 2 * HX - 0.3, 0.02, 2 * HZ - 0.3, 0, CL + FA - 0.05, 0, 'grey', { roof: 1 });
      [[FL - FA, 0], [CL, 1]].forEach(([y, rf]) => {                                                           // 縁の溝形鋼
        [-1, 1].forEach(s => {
          b(g, 2 * HX, FA, 0.016, 0, y, s * (HZ - 0.008), 'white', { roof: rf });
          b(g, 0.016, FA, 2 * HZ, s * (HX - 0.008), y, 0, 'white', { roof: rf });
        });
      });
      b(g, 3.2, 0.45, 2.2, 4.2, CL + FA - 0.05, -1.0, 'grey', { roof: 1 });                                    // 屋根の上の設備の箱
      c(g, 0.2, 0.9, 4.2, CL + FA - 0.05, -0.3, 'dsteel', { roof: 1, seg: 12 });                               // 暖炉の煙突
      c(g, 4 * FT / 2, FL - FA, 4.2, 0, -1.2, 'dsteel', { seg: 20 });                                          // 配管をまとめた床下の筒（直径4ft）

      /* ── 柱8本 ── */
      CXS.forEach(x => [-1, 1].forEach(s => hcol(g, x, s * (HZ + CD / 2), 0, CL + FA - 0.04)));

      /* ── ガラスの壁 ── */
      const fr = 'white', F = 0.05, D = 0.07;
      [-1, 1].forEach(s => {                                             // 南北面
        const z = s * ZG, w = XG - WX;
        b(g, w, F, D, (WX + XG) / 2, FL, z, fr); b(g, w, F, D, (WX + XG) / 2, CL - F, z, fr);
        [WX, CXS[1], 0, CXS[2], 4 * MOD, CXS[3]].forEach(x => b(g, F, CH, D, x, FL, z, fr));
        b(g, w, CH - 2 * F, 0.012, (WX + XG) / 2, FL + F, z, 'glass');
      });
      // 東面: 両端に1枚ずつ、中央は大きなはめ殺し＋下に内倒し窓2つ
      const E3 = 2 * ZG / 6;
      b(g, D, F, 2 * ZG, XG, FL, 0, fr); b(g, D, F, 2 * ZG, XG, CL - F, 0, fr);
      [-E3, E3].forEach(z => b(g, D, CH, F, XG, FL, z, fr));
      b(g, D, F, 2 * E3, XG, FL + 0.6, 0, fr); b(g, D, 0.6, F, XG, FL, 0, fr);
      [-E3 / 2, E3 / 2].forEach(z => { b(g, D + 0.01, 0.035, E3 - F, XG, FL + F, z, fr); b(g, D + 0.01, 0.035, E3 - F, XG, FL + 0.565, z, fr); b(g, 0.02, 0.02, 0.1, XG - 0.05, FL + 0.56, z, 'chrome'); });
      b(g, 0.012, CH - 2 * F, 2 * ZG, XG, FL + F, 0, 'glass');
      // 西面: 両開きのガラス扉と袖ガラス
      b(g, D, F, 2 * ZG, WX, CL - F, 0, fr);
      b(g, D, F, D0 + ZG, WX, FL, (D0 - ZG) / 2, fr); b(g, D, F, ZG - D1, WX, FL, (D1 + ZG) / 2, fr);
      [D0, D1].forEach(z => b(g, D, CH, F, WX, FL, z, fr));
      b(g, 0.012, CH - 2 * F, D0 + ZG, WX, FL + F, (D0 - ZG) / 2, 'glass');
      b(g, 0.012, CH - 2 * F, ZG - D1, WX, FL + F, (D1 + ZG) / 2, 'glass');
      const dm = (D0 + D1) / 2, dw = (D1 - D0 - F) / 2;
      [[D0 + F / 2 + dw / 2, 1], [D1 - F / 2 - dw / 2, -1]].forEach(([z, s]) => {                              // 扉2枚
        [-1, 1].forEach(t => b(g, 0.05, CH - F - 0.02, 0.055, WX, FL + 0.01, z + t * (dw / 2 - 0.03), 'stainless'));
        b(g, 0.05, 0.055, dw, WX, FL + 0.01, z, 'stainless'); b(g, 0.05, 0.055, dw, WX, CL - F - 0.065, z, 'stainless');
        b(g, 0.012, CH - F - 0.1, dw - 0.1, WX, FL + 0.05, z, 'glass');
        b(g, 0.16, 0.025, 0.025, WX, FL + 1.02, z + s * (dw / 2 - 0.03), 'chrome');
      });
      K.door(g, WX - 0.5, WX + 0.5, FL - 0.1, CL, D0 + 0.04, D1 - 0.04, 'x');

      /* ── 下段のテラス ── */
      const tcx = (TX0 + TX1) / 2, tcz = (TZ0 + TZ1) / 2;
      b(g, TL - 0.03, 0.15, TD_ - 0.03, tcx, TY - 0.15, tcz, tv);
      b(g, TL - 0.03, 0.02, TD_ - 0.03, tcx, TY - 0.17, tcz, 'conc');
      for (let k = 1; k <= 9; k++) b(g, 0.14, FA - 0.17, TD_ - 0.04, TX0 + k * MOD, TY - FA, tcz, 'white');     // 横梁9本
      [TZ0 + 0.008, TZ1 - 0.008].forEach(z => b(g, TL, FA, 0.016, tcx, TY - FA, z, 'white'));
      [TX0 + 0.008, TX1 - 0.008].forEach(x => b(g, 0.016, FA, TD_, x, TY - FA, tcz, 'white'));
      [-10 * MOD, CXS[0], CXS[1]].forEach(x => hcol(g, x, TZ1 + CD / 2, 0, TY - 0.03));
      hcol(g, -10 * MOD, TZ0 - CD / 2, 0, TY - 0.03);

      /* ── 階段（踏板だけが浮く。蹴込み板なし）。当たり判定用に見えない段を重ねる ── */
      const tread = (y, z, d) => { b(g, SW, 0.05, d, SX, y - 0.05, z, tv); hid(g, SW, 0.1, d, SX, y - 0.1, z); };
      for (let i = 1; i <= 4; i++) tread(i * R, TZ1 + (4 - i + 0.5) * TRD + 0.01, TRD - 0.02);                   // 下: 4段
      tread(TY + 5 * R, HZ + TRD, 2 * TRD - 0.02);                                                              // 上: 最上段は奥行き2倍
      for (let i = 1; i <= 4; i++) tread(TY + i * R, HZ + 2 * TRD + (4 - i + 0.5) * TRD, TRD - 0.02);
      [-1, 1].forEach(s => {                                                                                    // 奥まった所で踏板を受けるささら桁
        const x = SX + s * (SW / 2 - 0.45), a = Math.atan2(R, TRD);
        nc(b(g, 0.05, 0.14, Math.hypot(4.6 * TRD, 4.6 * R), x, 2.35 * R - 0.16, TZ1 + 2.3 * TRD, 'white', { rx: a }));
        nc(b(g, 0.05, 0.14, Math.hypot(5.6 * TRD, 5.6 * R), x, TY + 2.9 * R - 0.16, HZ + 3.1 * TRD, 'white', { rx: a }));
      });

      /* ── コア（プリマヴェーラ張り）: 北に台所、南に暖炉、東西に浴室、中央に設備 ── */
      const T_ = 0.06;
      // 中央: 天井まで届く設備の箱と暖炉
      b(g, UX1 - UX0, CH, CZ1 - 0.55 - KZ, (UX0 + UX1) / 2, FL, (KZ + CZ1 - 0.55) / 2, pv);
      const fx0 = 3.55, fx1 = 4.85, fh = 0.85;
      b(g, fx0 - UX0, CH, 0.55, (UX0 + fx0) / 2, FL, CZ1 - 0.275, pv);
      b(g, UX1 - fx1, CH, 0.55, (UX1 + fx1) / 2, FL, CZ1 - 0.275, pv);
      b(g, fx1 - fx0, CH - fh, 0.55, (fx0 + fx1) / 2, FL + fh, CZ1 - 0.275, pv);
      b(g, fx1 - fx0, fh, 0.01, (fx0 + fx1) / 2, FL, CZ1 - 0.54, 'black');
      [fx0 + 0.006, fx1 - 0.006].forEach(x => b(g, 0.01, fh, 0.53, x, FL, CZ1 - 0.275, 'black'));
      b(g, fx1 - fx0, 0.01, 0.53, (fx0 + fx1) / 2, FL + fh - 0.011, CZ1 - 0.275, 'black');
      b(g, fx1 - fx0 + 0.08, 0.04, 0.02, (fx0 + fx1) / 2, FL + fh, CZ1 + 0.005, 'dsteel');
      [fx0 - 0.02, fx1 + 0.02].forEach(x => b(g, 0.04, fh, 0.02, x, FL, CZ1 + 0.005, 'dsteel'));
      [[-0.2, 0.07, 0.2], [0.15, 0.07, -0.25], [0, 0.2, 0.1]].forEach(p => nc(c(g, 0.06, 0.7, 4.2 + p[0], FL + p[1], CZ1 - 0.3, 'bark', { c: 1, rz: PI / 2, ry: p[2], seg: 8 })));
      [3.22, 5.18].forEach(x => b(g, 0.006, CH, 0.004, x, FL, CZ1 + 0.002, 'oakd'));                           // 板の目地
      b(g, UX1 - UX0, 0.006, 0.004, (UX0 + UX1) / 2, FL + H1, CZ1 + 0.002, 'oakd');
      // 東西の浴室の箱（壁は天井に届かない）
      const bz0 = -1.0, bz1 = -0.3, ez0 = -2.2, ez1 = -1.5, dh = 2.05;
      [[CX0, UX0], [UX1, CX1]].forEach(([x0, x1]) => {
        b(g, x1 - x0, H1, T_, (x0 + x1) / 2, FL, CZ1 - T_ / 2, pv);                                             // 南の壁
        b(g, x1 - x0, H1, T_, (x0 + x1) / 2, FL, KZ + T_ / 2, pv);                                              // 台所側の壁
        b(g, x1 - x0, 0.05, CZ1 - KZ, (x0 + x1) / 2, FL + H1 - 0.05, (KZ + CZ1) / 2, pv, { roof: 1 });          // ふた
        for (let x = x0 + 0.83; x < x1 - 0.3; x += 0.83) b(g, 0.006, H1, 0.004, x, FL, CZ1 + 0.002, 'oakd');
      });
      [[CX0 + T_ / 2, bz0, bz1, -1], [CX1 - T_ / 2, ez0, ez1, 1]].forEach(([x, a, e, s]) => {                   // 妻側の壁と浴室の扉
        b(g, T_, H1, a - KZ, x, FL, (KZ + a) / 2, pv); b(g, T_, H1, CZ1 - e, x, FL, (e + CZ1) / 2, pv);
        b(g, T_, H1 - dh, e - a, x, FL + dh, (a + e) / 2, pv);
        b(g, 0.035, dh, e - a - 0.01, x, FL, (a + e) / 2, pv);
        [a, e].forEach(z => b(g, T_ + 0.006, dh, 0.006, x, FL, z, 'oakd'));
        b(g, 0.12, 0.025, 0.025, x, FL + 1.0, e - 0.08, 'chrome');
        K.door(g, x - 0.5, x + 0.5, FL - 0.1, FL + dh, a, e, 'x');
      });
      // 台所（コアの北面いっぱいの調理台。天板はステンレス）
      const kcx = (CX0 + CX1) / 2, kw = CX1 - CX0;
      b(g, kw, 0.88, 0.6, kcx, FL, CZ0 + 0.3, pv);
      b(g, kw, 0.03, 0.62, kcx, FL + 0.88, CZ0 + 0.31, 'stainless');
      b(g, kw, 0.1, 0.02, kcx, FL + 0.91, KZ - 0.01, 'stainless');
      b(g, kw, H1 - 1.45, 0.34, kcx, FL + 1.45, KZ - 0.17, pv);                                                 // 吊戸棚
      for (let x = CX0 + 0.635; x < CX1 - 0.3; x += 0.635) { b(g, 0.006, 0.86, 0.004, x, FL + 0.01, CZ0 - 0.002, 'oakd'); b(g, 0.006, H1 - 1.45, 0.004, x, FL + 1.45, KZ - 0.342, 'oakd'); }
      b(g, 0.8, 0.012, 0.42, 2.3, FL + 0.905, CZ0 + 0.31, 'dsteel');                                            // 流し
      c(g, 0.012, 0.28, 2.3, FL + 0.91, CZ0 + 0.56, 'chrome', { seg: 6 }); b(g, 0.02, 0.02, 0.18, 2.3, FL + 1.18, CZ0 + 0.48, 'chrome');
      b(g, 0.75, 0.015, 0.5, 5.9, FL + 0.91, CZ0 + 0.31, 'black');                                              // こんろ
      [5.72, 6.08].forEach(x => [CZ0 + 0.2, CZ0 + 0.43].forEach(z => c(g, 0.075, 0.012, x, FL + 0.925, z, 'dsteel', { seg: 12 })));
      // 西の浴室（来客用・シャワー）
      wc(g, 1.0, -1.95, 0);
      b(g, 0.42, 0.14, 0.5, UX0 - 0.21, FL + 0.7, -0.7, 'enamel'); c(g, 0.025, 0.7, UX0 - 0.12, FL, -0.7, 'chrome', { seg: 8 });
      b(g, 0.01, 0.6, 0.45, UX0 - 0.006, FL + 1.1, -0.7, 'chrome');                                             // 鏡
      b(g, UX0 - CX0 - T_, 0.06, 0.06, (CX0 + UX0) / 2, FL, 0.0, 'tile');                                        // シャワーの立上り
      b(g, UX0 - CX0 - T_, 0.012, CZ1 - T_ - 0.03, (CX0 + UX0) / 2, FL + 0.001, (0.03 + CZ1 - T_) / 2, 'tile');
      c(g, 0.01, 1.9, 1.65, FL, CZ1 - T_ - 0.04, 'chrome', { seg: 6 }); c(g, 0.07, 0.02, 1.65, FL + 1.9, CZ1 - T_ - 0.12, 'chrome', { seg: 10 });
      // 東の浴室（施主用・浴槽）
      b(g, 1.6, 0.52, 0.75, 6.4, FL, CZ1 - T_ - 0.375, 'enamel'); b(g, 1.44, 0.012, 0.6, 6.4, FL + 0.46, CZ1 - T_ - 0.375, 'water');
      wc(g, 6.2, -1.95, 0);
      b(g, 0.42, 0.14, 0.5, UX1 + 0.21, FL + 0.7, -0.9, 'enamel'); c(g, 0.025, 0.7, UX1 + 0.12, FL, -0.9, 'chrome', { seg: 8 });
      b(g, 0.01, 0.6, 0.45, UX1 + 0.006, FL + 1.1, -0.9, 'chrome');
      K.lamp(g, 1.65, FL + H1 - 0.12, -0.9, { r: 0.04, i: 0.35, dist: 5 });
      K.lamp(g, 6.75, FL + H1 - 0.12, -0.9, { r: 0.04, i: 0.35, dist: 5 });

      K.lamp(g, 4.2, FL + 1.4, KZ - 0.2, { r: 0.03, i: 0.35, dist: 6 });                                         // 吊戸棚の下の灯り
      K.lamp(g, -2.3, CL - 0.06, -2.2, { r: 0.04, i: 0.4 });                                                    // 食卓の上の天井灯

      /* ── 衣装棚（チーク）: 居間と寝る場所を分ける ── */
      b(g, 0.6, 1.8, 1.8, 7.7, FL, 2.65, 'farnsTeak');
      [2.05, 2.65, 3.25].forEach(z => b(g, 0.004, 1.78, 0.006, 8.002, FL + 0.01, z, 'oakd'));

      /* ── 家具 ── */
      // 食事の場所（西）
      b(g, 2.0, 0.04, 0.95, -2.3, FL + 0.7, -2.2, 'farnsTeak');
      [[-3.2, -2.55], [-1.4, -2.55], [-3.2, -1.85], [-1.4, -1.85]].forEach(p => b(g, 0.03, 0.7, 0.03, p[0], FL, p[1], 'chrome'));
      brno(g, -2.8, -3.0, PI); brno(g, -1.8, -3.0, PI); brno(g, -2.8, -1.4, 0); brno(g, -1.8, -1.4, 0);
      // 居間（コアの南、暖炉の前）
      b(g, 3.6, 0.015, 2.5, 3.6, FL, 2.75, 'hsred');                                                            // じゅうたん
      barcelona(g, 2.2, 2.2, PI / 2); barcelona(g, 2.2, 3.2, PI / 2);
      b(g, 1.0, 0.018, 1.0, 3.6, FL + 0.43, 2.7, 'glass');                                                      // ガラスの低い卓
      [PI / 4, -PI / 4].forEach(a => b(g, 1.2, 0.43, 0.012, 3.6, FL, 2.7, 'chrome', { ry: a }));
      const bed = grp(g, 5.2, FL, 3.25, 0);                                                                     // 寝椅子（デイベッド）
      b(bed, 1.95, 0.07, 0.95, 0, 0.24, 0, 'woodw'); b(bed, 1.9, 0.13, 0.9, 0, 0.31, 0, 'rush');
      c(bed, 0.09, 0.9, -0.8, 0.53, 0, 'rush', { c: 1, rx: PI / 2, seg: 12 });
      [[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]].forEach(p => c(bed, 0.02, 0.24, p[0], 0, p[1], 'chrome', { seg: 8 }));
      stool(g, 3.3, 3.75); stool(g, 4.0, 3.75);
      c(g, 0.14, 0.02, 6.6, FL, 3.7, 'chrome', { seg: 14 }); c(g, 0.012, 1.45, 6.6, FL, 3.7, 'chrome', { seg: 6 });   // 床置きの灯り
      c(g, 0.17, 0.26, 6.6, FL + 1.4, 3.7, 'shoji', { rt: 0.13, seg: 14, open: 1 });
      K.lamp(g, 6.6, FL + 1.5, 3.7, { r: 0.035, i: 0.4 });
      // 寝る場所（東）: 寝台はコアの東の壁に沿わせ、川（南）を向く
      b(g, 1.15, 0.26, 2.0, CX1 + 0.62, FL, -0.2, 'farnsTeak'); b(g, 1.11, 0.16, 1.96, CX1 + 0.62, FL + 0.26, -0.2, 'shoji');
      b(g, 0.6, 0.1, 0.36, CX1 + 0.62, FL + 0.42, -0.9, 'enamel');
      b(g, 0.45, 0.45, 0.45, CX1 + 1.5, FL, -0.9, 'farnsTeak');
      c(g, 0.11, 0.2, CX1 + 1.5, FL + 0.6, -0.9, 'shoji', { rt: 0.08, seg: 12, open: 1 }); c(g, 0.01, 0.16, CX1 + 1.5, FL + 0.45, -0.9, 'chrome', { seg: 6 });
      K.lamp(g, CX1 + 1.5, FL + 0.68, -0.9, { r: 0.03, i: 0.3, dist: 5 });
      b(g, 1.6, 0.04, 0.75, 10.2, FL + 0.7, 3.55, 'farnsTeak');                                                 // 机
      [[9.45, 3.22], [10.95, 3.22], [9.45, 3.88], [10.95, 3.88]].forEach(p => b(g, 0.03, 0.7, 0.03, p[0], FL, p[1], 'chrome'));
      brno(g, 10.2, 2.85, PI);
      // カーテン（生成りの絹）を束ねた所
      [-4.6, -0.3, 6.4, 11.3].forEach(x => drape(g, x, ZG - 0.14, 1));
      [-4.6, 0.3, 11.3].forEach(x => drape(g, x, -ZG + 0.14, 1));
      [-3.9, 3.9].forEach(z => drape(g, XG - 0.14, z, 0));
      drape(g, WX + 0.14, -3.9, 0); drape(g, WX + 0.14, 3.9, 0);

      /* ── 敷地: 川沿いの草地と木立（配置は推定） ── */
      const o = { ctx: 1 };
      b(g, 136, 0.06, 36, 0, -0.085, 45, 'bark', o);                                   // フォックス川（川岸まで約75ft）
      nc(b(g, 136, 0.03, 36, 0, -0.02, 45, 'water', o));
      K.tree(g, 1.6, 0, 8.4, 17, { r: 6.2, seed: 7 });                                 // テラス脇の黒カエデ
      [[-21, 14, 15, 5.2], [14, 13, 16, 5.5], [-13, 23, 13, 4.6], [6, 24, 14, 5], [22, 21, 15, 5.2], [-27, 3, 16, 5.6],
        [-24, -9, 14, 5], [19, -2, 15, 5.2], [24, -12, 16, 5.6], [-33, 19, 15, 5.2], [33, 8, 14, 5], [-14, -19, 13, 4.5], [9, -22, 15, 5.2]
      ].forEach((t, i) => K.tree(g, t[0], 0, t[1], t[2], { r: t[3], seed: 20 + i }));
      [[-52, 26], [-60, 44], [56, 25], [62, 46], [-46, 8], [48, 4]].forEach((t, i) => K.tree(g, t[0], 0, t[1], 16, { r: 5.6, seed: 60 + i }));
      K.forest(g, 66, 94, 80, { h: 18, conifer: 0.05, seed: 41 });
      // 川のない北・東・西には、歩くときだけ現れる木立をもう一重（地平線の背景写真を隠す）
      const far = new THREE.Group(), fr2 = K.texTools.rng(83);
      for (let i = 0; i < 36; i++) { const a = PI * (0.36 + 1.28 * (i + fr2() * 0.7) / 36), d = 40 + fr2() * 22, h = 15 + fr2() * 6; K.tree(far, Math.sin(a) * d, 0, Math.cos(a) * d, h, { r: h * 0.32, seed: 200 + i }); }
      far.traverse(m => { delete m.userData.ctx; m.userData.noCollide = true; m.userData.far = 1; m.castShadow = false; });
      g.add(far);
    }
  });
})();
