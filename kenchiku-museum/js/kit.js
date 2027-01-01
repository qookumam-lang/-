/* 模型づくりの部品箱。単位はメートル、y が上、建物の正面は +z。 */
(function () {
  const T = THREE;
  const K = (window.K = { list: [], byId: {}, themes: [] });

  // [色, 粗さ, 金属感, 不透明度]
  const PAL = {
    conc: [0xb8b6ae, 0.9], concd: [0x8f8d86, 0.95], white: [0xf3f1ea, 0.8], plaster: [0xece6d8, 0.9],
    grey: [0xb4b6b8, 0.85], greyd: [0x6f7377, 0.85],
    glass: [0x8fb0b4, 0.04, 0, 0.26], water: [0x5fa3b8, 0.2, 0, 0.78],
    steel: [0xe9e9e6, 0.5, 0.3], dsteel: [0x3a3d42, 0.6, 0.3], stainless: [0xd5d9dc, 0.35, 0.7],
    roofsteel: [0x7f8a8c, 0.6, 0.3], lead: [0x8c9298, 0.7, 0.2], bronze: [0x6f7f6c, 0.6, 0.4],
    gold: [0xd4af37, 0.4, 0.6], corten: [0x6b5246, 0.9],
    wood: [0xb98a55, 0.85], woodd: [0x7a5634, 0.9], woodw: [0xa8794a, 0.9], woodf: [0xc9a36b, 0.8],
    hinoki: [0xd9b97c, 0.85], thatch: [0x8a7a55, 1], bark: [0x5b4636, 1], shingle: [0x7b6a55, 1],
    tileroof: [0x4c5258, 0.8], stone: [0x9b8f7c, 0.95], rock: [0x7d776c, 1], stonefloor: [0xcfc9bb, 0.9],
    marble: [0xe8e2d2, 0.7], trav: [0xe6dfcf, 0.8], ochre: [0xe2cfa6, 0.9], green: [0x39513f, 0.8],
    grass: [0x9db27a, 1], red: [0xc8372d, 0.7], blue: [0x2a5db0, 0.7], yellow: [0xe6c229, 0.7],
    black: [0x26262a, 0.8], verm: [0xa5503a, 0.9], tsuchi: [0xa58f6a, 1], tatami: [0xb9b574, 0.95],
    shoji: [0xf4eed9, 0.9], pebble: [0xaab5a3, 1], brick: [0xb8876c, 0.95], hsred: [0xc79a82, 0.95],
    granite: [0xa7a09a, 0.7], leaf: [0x4f7a45, 0.9], shojip: [0xefe8d2, 0.95], oakd: [0x4a3220, 0.6], enamel: [0xf2f1ec, 0.3], chrome: [0xcfd3d6, 0.25, 0.8], rush: [0xc2a56a, 0.9], blackst: [0x2e3236, 0.5, 0.4], verde: [0x5d7a66, 0.6], person: [0xe0503a, 0.7]
  };
  const SEE = { glass: 1, water: 1 };

  /* ── 質感（キャンバスに描いた模様を実寸で貼る）。uv は模様1枚の実寸[m] ── */
  const TEXPAL = {
    concF: { tex: 'concF', uv: [7.2, 3.6], rough: 0.78, bump: 0.02, size: 2048, sizeY: 1024 },   // 打放し: 型枠パネル 900×1800、Pコン 600×450 ピッチ
    concS: { tex: 'concS', uv: [2, 2], rough: 0.9 },          // 目地のないコンクリート面
    slate: { tex: 'slate', uv: [2.4, 2.4], rough: 0.42, bump: 0.012, size: 1024 },     // 玄昌石 300角
    kawara: { tex: 'kawara', img: 'roof', nor: 'roof_n', uv: [1.5, 1.5], rough: 0.55 },
    boards: { tex: 'boards', img: 'planks', nor: 'planks_n', uv: [1.6, 1.6], rough: 0.8, tint: '#b9a48e' },
    asphalt: { tex: 'asphalt', img: 'asphalt', nor: 'asphalt_n', uv: [3, 3], rough: 0.92 },
    tsuchikabe: { tex: 'tsuchikabe', img: 'plaster', uv: [1, 1], rough: 0.95, tint: '#e9dcbd' },
    floorwood: { tex: 'floorwood', img: 'wood', uv: [1.7, 1.7], rough: 0.5 },
    oak: { tex: 'oak', uv: [1.2, 1.2], rough: 0.6 },
    tile: { tex: 'tile', uv: [0.8, 0.8], rough: 0.35 }
  };
  function rng(seed) { let a = seed >>> 0; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296); }
  /* 実写スキャン素材（Poly Haven, CC0）。起動前に K.preload() で読み込む */
  const IMG = {};
  K.preload = function (base) {
    const names = ['conc', 'roof', 'roof_n', 'planks', 'planks_n', 'asphalt', 'asphalt_n', 'wood', 'plaster', 'g_grass', 'g_gravel', 'g_path', 'g_paving', 'g_earth', 'bark'];
    return Promise.all(names.map(n => new Promise(res => {
      const im = new Image();
      im.onload = () => { IMG[n] = im; res(); };
      im.onerror = () => res();                      // 読めなければ手描きの模様のまま進める
      im.src = base + n + '.jpg';
    })));
  };
  // 写真素材を実寸でタイル状に敷く。U はキャンバス幅が表す長さ(m)、tm は写真1枚の実寸(m)
  function photo(x, w, h, name, U, tm, tint) {
    const im = IMG[name];
    if (!im) return false;
    const n = Math.max(1, Math.round(U / tm)), s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j * s < h; j++) x.drawImage(im, i * s, j * s, s + 0.5, s + 0.5);
    if (name === 'conc') { x.globalCompositeOperation = 'saturation'; x.fillStyle = 'hsl(60,6%,50%)'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }   // 打放しは無彩色に近づける
    if (tint) { x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
    return true;
  }
  const LOWMEM = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  // スマホ: 読み込んだ模型の画像を max 以下に縮める（記憶域の節約）
  K.shrinkTex = (root, max) => { if (!LOWMEM) return; const done = new Set();
    root.traverse(o => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []).forEach(m => { for (const k in m) { const tx = m[k]; if (!tx || !tx.isTexture || !tx.image || done.has(tx.source)) continue; done.add(tx.source);
      const im = tx.image, mx = Math.max(im.width || 0, im.height || 0); if (mx <= max) continue; const c = document.createElement('canvas'), sc = max / mx; c.width = Math.max(1, Math.round(im.width * sc)); c.height = Math.max(1, Math.round(im.height * sc)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); tx.image = c; tx.needsUpdate = true; if (im.close) im.close(); } })); };
  function mkCanvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d', { willReadFrequently: true }), w, h);
    return c;
  }
  function asTex(src, srgb) {
    const sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    if (LOWMEM && Math.max(sw, sh) > 512) { const c2 = document.createElement('canvas'); c2.width = sw >> 1; c2.height = sh >> 1; c2.getContext('2d').drawImage(src, 0, 0, c2.width, c2.height); src = c2; }   // スマホ: 素材の画像は半分の大きさで持つ
    const t = src.getContext ? new T.CanvasTexture(src) : new T.Texture(src);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
    t.anisotropy = 8;
    t.userData.keep = 1;                                   // 共用の素材（街でも模型でも使う）
    t.needsUpdate = true;
    return t;
  }
  // 高さの絵（白＝高い）から法線マップをつくる。k は「1階調の差がつくる傾き」
  function bumpToNormal(c, k) {
    const w = c.width, h = c.height, x = c.getContext('2d'), d = x.getImageData(0, 0, w, h), a = d.data, hgt = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) hgt[i] = a[i * 4] / 255;
    for (let y = 0; y < h; y++) for (let u = 0; u < w; u++) {
      const l = hgt[y * w + ((u + w - 1) % w)], r = hgt[y * w + ((u + 1) % w)], up = hgt[((y + h - 1) % h) * w + u], dn = hgt[((y + 1) % h) * w + u];
      let nx = (l - r) * k, ny = (dn - up) * k, nz = 1;
      const m = 1 / Math.hypot(nx, ny, nz), o = (y * w + u) * 4;
      a[o] = (nx * m * 0.5 + 0.5) * 255; a[o + 1] = (ny * m * 0.5 + 0.5) * 255; a[o + 2] = (nz * m * 0.5 + 0.5) * 255; a[o + 3] = 255;
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  function mottle(x, w, h, r, n, dark, light, size) {
    for (let i = 0; i < n; i++) {
      const px = r() * w, py = r() * h, rad = size * (0.4 + r()), g = x.createRadialGradient(px, py, 0, px, py, rad);
      const c = r() < 0.5 ? dark : light;
      g.addColorStop(0, c); g.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
      x.fillStyle = g;
      for (let dx = -w; dx <= w; dx += w) for (let dy = -h; dy <= h; dy += h) { x.setTransform(1, 0, 0, 1, dx, dy); x.fillRect(px - rad, py - rad, rad * 2, rad * 2); }
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
  }
  function speck(x, w, h, r, n, a) {
    for (let i = 0; i < n; i++) { const v = r() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${a * r()})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  }
  const DRAW = {
    // 打放し: 4×4 枚ぶん（7.2×3.6m）を1枚に描き、パネルごとの色ムラ・雨だれ・気泡を入れる
    concF(x, w, h, bump) {
      const r = rng(7), pw = w / 4, ph = h / 4, m = w / 7.2;
      x.fillStyle = bump ? '#808080' : '#a5a39b'; x.fillRect(0, 0, w, h);
      if (!bump) photo(x, w, h, 'conc', 7.2, 1.5, '#e4e2dc');
      if (!bump) {
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = r(); x.fillStyle = v < 0.5 ? `rgba(60,60,58,${0.03 + r() * 0.07})` : `rgba(240,238,230,${0.02 + r() * 0.06})`; x.fillRect(i * pw, j * ph, pw, ph); }
        mottle(x, w, h, r, 70, 'rgba(70,70,66,0.05)', 'rgba(235,233,225,0.05)', 260);
        for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(60,60,58,${0.015 + r() * 0.03})`; x.fillRect(0, r() * h, w, 1 + r() * 3); }
        for (let i = 0; i < 26; i++) { const sx = r() * w, sy = Math.floor(r() * 4) * ph, len = ph * (0.3 + r() * 0.7), g = x.createLinearGradient(0, sy, 0, sy + len); g.addColorStop(0, `rgba(55,55,52,${0.05 + r() * 0.08})`); g.addColorStop(1, 'rgba(55,55,52,0)'); x.fillStyle = g; x.fillRect(sx, sy, 3 + r() * 14, len); }
        speck(x, w, h, r, 16000, 0.12);
        for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(40,40,38,${0.25 + r() * 0.4})`; x.beginPath(); x.arc(r() * w, r() * h, 0.6 + r() * 1.6, 0, 7); x.fill(); }
      } else speck(x, w, h, r, 9000, 0.06);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const ox = i * pw, oy = j * ph;
        x.fillStyle = bump ? '#303030' : 'rgba(38,38,36,0.6)'; x.fillRect(ox, oy, 2.5, ph); x.fillRect(ox, oy + ph - 2.5, pw, 2.5);
        if (!bump) { x.fillStyle = 'rgba(245,243,236,0.28)'; x.fillRect(ox + 2.5, oy, 1.5, ph); x.fillRect(ox, oy + ph - 4, pw, 1.5); }
        [0.6, 1.2].forEach(u => [0.225, 0.675].forEach(v => {
          const cx = ox + u * m, cy = oy + ph - v * m, rr = 0.016 * m, g = x.createRadialGradient(cx, cy - (bump ? 0 : 1.5), 0.5, cx, cy, rr);
          if (bump) { g.addColorStop(0, '#000'); g.addColorStop(0.75, '#202020'); g.addColorStop(1, '#808080'); }
          else { g.addColorStop(0, 'rgba(22,22,20,0.95)'); g.addColorStop(0.65, 'rgba(58,58,54,0.85)'); g.addColorStop(1, 'rgba(120,120,114,0)'); }
          x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill();
        }));
      }
    },
    concS(x, w, h) {
      const r = rng(11);
      x.fillStyle = '#aeaca5'; x.fillRect(0, 0, w, h);
      photo(x, w, h, 'conc', 2, 1.5, '#e8e6e0');
      mottle(x, w, h, r, 26, 'rgba(70,70,66,0.05)', 'rgba(235,233,225,0.05)', 200);
      speck(x, w, h, r, 3500, 0.10);
    },
    slate(x, w, h, bump) {
      const r = rng(3), n = 8, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = 40 + Math.floor(r() * 24);
        x.fillStyle = bump ? `rgb(${120 + r() * 30 | 0},${120},${120})` : `rgb(${v},${v + 2},${v + 5})`; x.fillRect(i * s, j * s, s, s);
        if (!bump) for (let k = 0; k < 18; k++) { x.fillStyle = `rgba(${r() < 0.5 ? 0 : 200},${r() < 0.5 ? 0 : 200},210,${0.03 + r() * 0.05})`; x.fillRect(i * s + r() * s * 0.6, j * s + r() * s, s * (0.2 + r() * 0.5), 1 + r() * 2); }
        x.strokeStyle = bump ? '#202020' : 'rgba(12,12,13,0.95)'; x.lineWidth = 2.5; x.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
      }
    },
    kawara(x, w, h, bump) {
      const r = rng(21), n = 5, s = w / n;
      x.fillStyle = bump ? '#606060' : '#4a4f54'; x.fillRect(0, 0, w, h);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const ox = i * s, oy = j * s, v = r(), g = x.createLinearGradient(ox, 0, ox + s, 0);
        if (bump) { g.addColorStop(0, '#282828'); g.addColorStop(0.3, '#b0b0b0'); g.addColorStop(0.75, '#707070'); g.addColorStop(1, '#f0f0f0'); }
        else { g.addColorStop(0, '#2c3034'); g.addColorStop(0.3, `rgb(${92 + v * 26 | 0},${98 + v * 26 | 0},${104 + v * 26 | 0})`); g.addColorStop(0.8, '#4d5257'); g.addColorStop(1, '#7c8288'); }
        x.fillStyle = g; x.fillRect(ox, oy, s, s);
        const g2 = x.createLinearGradient(0, oy, 0, oy + s);
        g2.addColorStop(0, bump ? 'rgba(0,0,0,0.7)' : 'rgba(10,12,14,0.75)'); g2.addColorStop(0.16, 'rgba(0,0,0,0)');
        x.fillStyle = g2; x.fillRect(ox, oy, s, s);
      }
    },
    boards(x, w, h, bump) {
      const r = rng(17), n = 10, s = w / n;
      for (let i = 0; i < n; i++) {
        const v = r();
        x.fillStyle = bump ? '#909090' : `rgb(${52 + v * 26 | 0},${40 + v * 20 | 0},${30 + v * 14 | 0})`; x.fillRect(i * s, 0, s, h);
        if (!bump) for (let k = 0; k < 9; k++) { x.fillStyle = `rgba(${r() < 0.5 ? 10 : 120},${r() < 0.5 ? 6 : 90},${r() < 0.5 ? 0 : 60},${0.06 + r() * 0.1})`; x.fillRect(i * s + r() * s, 0, 1 + r() * 2, h); }
        x.fillStyle = bump ? '#101010' : 'rgba(8,6,4,0.85)'; x.fillRect(i * s, 0, 2.5, h);
        x.fillStyle = bump ? '#d0d0d0' : 'rgba(70,56,42,0.9)'; x.fillRect(i * s + s * 0.42, 0, s * 0.16, h);
      }
    },
    asphalt(x, w, h) {
      const r = rng(31);
      x.fillStyle = '#5b5d5f'; x.fillRect(0, 0, w, h);
      mottle(x, w, h, r, 30, 'rgba(30,30,30,0.10)', 'rgba(150,150,150,0.07)', 160);
      for (let i = 0; i < 26000; i++) { const v = 40 + Math.floor(r() * 150); x.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.3})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    },
    tsuchikabe(x, w, h) {
      const r = rng(41);
      x.fillStyle = '#cdbf9f'; x.fillRect(0, 0, w, h);
      mottle(x, w, h, r, 40, 'rgba(90,70,40,0.07)', 'rgba(250,240,215,0.07)', 140);
      speck(x, w, h, r, 9000, 0.12);
    },
    floorwood(x, w, h) {
      const r = rng(5), n = 16, s = w / n;
      for (let i = 0; i < n; i++) {
        let y = -r() * 200;
        while (y < h) {
          const len = 160 + r() * 240, v = r();
          x.fillStyle = `rgb(${150 + v * 34 | 0},${106 + v * 28 | 0},${62 + v * 20 | 0})`; x.fillRect(i * s, y, s, len);
          for (let k = 0; k < 5; k++) { x.fillStyle = `rgba(70,40,15,${0.05 + r() * 0.07})`; x.fillRect(i * s + r() * s, y, 1, len); }
          x.fillStyle = 'rgba(40,22,8,0.6)'; x.fillRect(i * s, y, s, 1.5);
          y += len;
        }
        x.fillStyle = 'rgba(40,22,8,0.55)'; x.fillRect(i * s, 0, 1.5, h);
      }
    },
    oak(x, w, h) {
      const r = rng(9);
      x.fillStyle = '#5a3d22'; x.fillRect(0, 0, w, h);
      for (let k = 0; k < 260; k++) { x.fillStyle = `rgba(${r() < 0.5 ? 20 : 150},${r() < 0.5 ? 10 : 100},${r() < 0.5 ? 0 : 50},${0.05 + r() * 0.08})`; x.fillRect(r() * w, 0, 1 + r() * 2, h); }
    },
    tile(x, w, h) {
      const r = rng(13), n = 8, s = w / n;
      x.fillStyle = '#dcdcd6'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 222 + Math.floor(r() * 14); x.fillStyle = `rgb(${v},${v},${v - 4})`; x.fillRect(i * s + 1.5, j * s + 1.5, s - 3, s - 3); }
    }
  };
  // 建物ごとの一点ものの模様を登録する
  K.defTex = (name, def, draw) => { TEXPAL[name] = Object.assign({ tex: name }, def); DRAW[name] = draw; };
  K.texTools = { rng, mottle, speck, photo };
  const texCache = {};
  function tex(n, bump) {
    const k = n + (bump ? '#b' : ''), t = TEXPAL[n] || {}, w = t.size || 512, h = t.sizeY || t.size || 512;
    if (texCache[k]) return texCache[k];
    if (t.img) return (texCache[k] = bump ? (IMG[t.nor] ? asTex(IMG[t.nor], false) : null) : asTex(mkCanvas(1024, 1024, (x, cw, ch) => { if (!photo(x, cw, ch, t.img, 1, 1, t.tint)) DRAW[t.tex](x, cw, ch); }), true));
    const c = mkCanvas(w, h, (x, cw, ch) => DRAW[t.tex || n](x, cw, ch, bump));
    return (texCache[k] = bump ? asTex(bumpToNormal(c, t.bump / (2 * t.uv[0] / w)), false) : asTex(c, true));
  }

  K.clip = new T.Plane(new T.Vector3(-1, 0, 0), 1e6);
  const cache = {};
  K.m = function (n) {
    if (cache[n]) return cache[n];
    if (TEXPAL[n]) {
      const t = TEXPAL[n], mt = new T.MeshStandardMaterial({ map: tex(n), roughness: t.rough, side: T.DoubleSide, clippingPlanes: [K.clip] });
      if (t.bump || t.nor) { const nm = tex(n, true); if (nm) { mt.normalMap = nm; const ns = t.ns || 1; mt.normalScale = new T.Vector2(ns, ns); } }
      mt.userData.uv = t.uv;
      return (cache[n] = mt);
    }
    const p = PAL[n] || PAL.white;
    const o = { color: new T.Color(p[0]), roughness: p[1], metalness: p[2] || 0, side: T.DoubleSide, clippingPlanes: [K.clip] };
    if (p[3]) { o.transparent = true; o.opacity = p[3]; o.depthWrite = false; }
    return (cache[n] = new T.MeshStandardMaterial(o));
  };

  function fin(me, g, o, mn) {
    o = o || {};
    if (o.rx) me.rotation.x = o.rx;
    if (o.ry) me.rotation.y = o.ry;
    if (o.rz) me.rotation.z = o.rz;
    me.castShadow = !SEE[mn];
    me.receiveShadow = true;
    if (o.roof) me.userData.roof = 1;
    if (o.site) me.userData.site = 1;
    if (o.ctx) me.userData.ctx = 1;
    g.add(me);
    return me;
  }
  const UNIT = new T.BoxGeometry(1, 1, 1);

  // 箱: x,z は中心、y は底面
  K.box = function (g, w, h, d, x, y, z, m, o) {
    const me = new T.Mesh(UNIT, K.m(m));
    me.scale.set(w, h, d);
    me.position.set(x, y + h / 2, z);
    return fin(me, g, o, m);
  };
  // 円柱: y は底面（o.c で中心指定）。o.rt 上端半径、o.open 筒、o.a0/a1 円弧
  K.cyl = function (g, r, h, x, y, z, m, o) {
    o = o || {};
    const a0 = o.a0 || 0, al = o.a1 != null ? o.a1 - a0 : Math.PI * 2;
    const me = new T.Mesh(new T.CylinderGeometry(o.rt != null ? o.rt : r, r, h, o.seg || 20, 1, !!o.open, a0, al), K.m(m));
    me.position.set(x, o.c ? y : y + h / 2, z);
    return fin(me, g, o, m);
  };
  K.arc = (g, r, h, x, y, z, m, o) => K.cyl(g, r, h, x, y, z, m, Object.assign({ open: 1, seg: 40 }, o));
  K.ring = function (g, r0, r1, x, y, z, m, o) {
    const geo = new T.RingGeometry(r0, r1, 48);
    geo.rotateX(-Math.PI / 2);
    const me = new T.Mesh(geo, K.m(m));
    me.position.set(x, y, z);
    return fin(me, g, o, m);
  };
  // 球の一部。y は球の中心。既定は上半球
  K.dome = function (g, r, x, y, z, m, o) {
    o = Object.assign({ roof: 1 }, o);
    const me = new T.Mesh(new T.SphereGeometry(r, o.seg || 40, o.seg ? Math.ceil(o.seg / 2) : 20, o.p0 || 0, o.pl || Math.PI * 2, o.t0 || 0, o.tl || Math.PI / 2), K.m(m));
    me.position.set(x, y, z);
    if (o.sy) me.scale.y = o.sy;
    return fin(me, g, o, m);
  };
  // 壁: m を [材, 窓下, 窓上, 窓材] にすると連続窓になる（窓材 'none' は開口）
  K.wall = function (g, x1, z1, x2, z2, y, h, m, o) {
    o = o || {};
    const t = o.t || 0.2, dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
    const ry = -Math.atan2(dz, dx), cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    const seg = (yy, hh, mm, tt) => {
      if (hh <= 0 || !mm || mm === 'none') return;
      K.box(g, len, hh, tt, cx, yy, cz, mm, { ry, roof: o.roof });
    };
    if (Array.isArray(m)) {
      seg(y, m[1], m[0], t);
      seg(y + m[1], m[2] - m[1], m[3] || 'glass', Math.min(t, 0.06));
      seg(y + m[2], h - m[2], m[0], t);
    } else seg(y, h, m, SEE[m] ? Math.min(t, 0.06) : t);
  };
  // 中空の部屋: n(-z) s(+z) e(+x) w(-x) ごとに材を指定。null で開放。f 床、c 天井（屋根扱い）
  K.room = function (g, w, h, d, x, y, z, s) {
    s = s || {};
    const t = s.t || 0.2, i = t / 2, o = { t };
    const sd = k => (s[k] !== undefined ? s[k] : s.all !== undefined ? s.all : 'white');
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    let m;
    if ((m = sd('n'))) K.wall(g, x0, z0 + i, x1, z0 + i, y, h, m, o);
    if ((m = sd('s'))) K.wall(g, x0, z1 - i, x1, z1 - i, y, h, m, o);
    if ((m = sd('w'))) K.wall(g, x0 + i, z0 + t, x0 + i, z1 - t, y, h, m, o);
    if ((m = sd('e'))) K.wall(g, x1 - i, z0 + t, x1 - i, z1 - t, y, h, m, o);
    if (s.f) K.box(g, w - 0.02, 0.1, d - 0.02, x, y, z, s.f);
    if (s.c) K.box(g, w, 0.2, d, x, y + h, z, s.c, { roof: s.roof === 0 ? 0 : 1 });
  };
  // 上下2枚の四角形を結ぶ立体
  K.frust = function (g, B, Tp, m, o) {
    o = o || {};
    const P = [];
    const q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; q(B[i], B[j], Tp[j], Tp[i]); }
    if (!o.open) { q(Tp[0], Tp[1], Tp[2], Tp[3]); q(B[3], B[2], B[1], B[0]); }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.computeVertexNormals();
    return fin(new T.Mesh(geo, K.m(m)), g, o, m);
  };
  // 屋根: 既定は切妻（棟は x 方向）。tw,td で棟の長さ・幅を変えて寄棟・方形に
  K.roof = function (g, w, d, h, x, y, z, m, o) {
    o = Object.assign({ roof: 1 }, o);
    const tw = (o.tw == null ? w : o.tw) / 2, td = (o.td || 0) / 2, a = w / 2, b = d / 2;
    const me = K.frust(g, [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]], [[-tw, h, -td], [tw, h, -td], [tw, h, td], [-tw, h, td]], m, o);
    me.position.set(x, y, z);
    return me;
  };
  // 片流れ: -z 側の高さ h0、+z 側の高さ h1
  K.shed = function (g, w, d, h0, h1, x, y, z, m, o) {
    o = Object.assign({ roof: 1 }, o);
    const a = w / 2, b = d / 2;
    const me = K.frust(g, [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b]], [[-a, h0, -b], [a, h0, -b], [a, h1, b], [-a, h1, b]], m, o);
    me.position.set(x, y, z);
    return me;
  };
  // 曲面: fn(u,v) -> [x,y,z]
  K.surf = function (g, fn, nu, nv, m, o) {
    const P = [], I = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(...fn(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      I.push(a, c, b, b, c, d);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    geo.setIndex(I);
    geo.computeVertexNormals();
    return fin(new T.Mesh(geo, K.m(m)), g, o, m);
  };
  K.rod = function (g, p, q, r, m, o) {
    const a = new T.Vector3(...p), b = new T.Vector3(...q), d = b.clone().sub(a), L = d.length();
    const me = new T.Mesh(new T.CylinderGeometry(r, r, L, 6), K.m(m));
    me.position.copy(a).addScaledVector(d, 0.5);
    me.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return fin(me, g, o, m);
  };
  // 多角形の床版: pts は [x,z] の列
  K.slab = function (g, pts, y, t, m, o) {
    const sh = new T.Shape(pts.map(p => new T.Vector2(p[0], -p[1])));
    const geo = new T.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const me = new T.Mesh(geo, K.m(m));
    me.position.y = y;
    return fin(me, g, o, m);
  };
  // 階段: (x,y,z) から +z 方向（o.ry で回転）へ H 上がる
  K.stairs = function (g, w, H, L, x, y, z, m, o) {
    o = o || {};
    const n = o.n || Math.max(2, Math.round(H / 0.2)), gg = new T.Group();
    gg.position.set(x, y, z);
    gg.rotation.y = o.ry || 0;
    for (let i = 0; i < n; i++) K.box(gg, w, 0.08, L / n, 0, ((i + 1) * H) / n - 0.08, (i + 0.5) * (L / n), m);
    g.add(gg);
  };
  // 手すり壁つきの床（テラス）。open に含めた辺は手すりなし
  K.tray = function (g, w, d, x, y, z, m, o) {
    o = o || {};
    const th = o.th || 0.4, h = th + (o.h || 0.9), t = 0.18, op = o.open || '';
    K.box(g, w, th, d, x, y, z, m);
    if (!op.includes('n')) K.box(g, w, h, t, x, y, z - d / 2 + t / 2, m);
    if (!op.includes('s')) K.box(g, w, h, t, x, y, z + d / 2 - t / 2, m);
    if (!op.includes('w')) K.box(g, t, h, d, x - w / 2 + t / 2, y, z, m);
    if (!op.includes('e')) K.box(g, t, h, d, x + w / 2 - t / 2, y, z, m);
  };
  K.person = function () {
    const g = new T.Group();
    K.cyl(g, 0.2, 1.42, 0, 0, 0, 'person', { rt: 0.14, seg: 10 });
    const h = new T.Mesh(new T.SphereGeometry(0.14, 12, 8), K.m('person'));
    h.position.y = 1.56;
    h.castShadow = true;
    g.add(h);
    return g;
  };
  // 質感つきの部品に、建物座標の実寸で模様を割り付ける（目地が壁をまたいでそろう）
  K.bake = function (g) {
    g.updateMatrixWorld(true);
    const p = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3();
    g.traverse(o => {
      if (!o.isMesh || !o.material.userData.uv) return;
      const s = o.material.userData.uv, geo = (o.geometry = o.geometry.clone());
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const P = geo.attributes.position, N = geo.attributes.normal, uv = new Float32Array(P.count * 2);
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < P.count; i++) {
        p.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        let u, v;
        if (ay >= ax && ay >= az) { u = p.x; v = p.z; } else if (ax >= az) { u = p.z; v = p.y; } else { u = p.x; v = p.y; }
        uv[i * 2] = u / s[0]; uv[i * 2 + 1] = v / s[1];
      }
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    });
  };
  // x 方向に延びるサッシ（z 一定）。div は方立の x 位置、door は [x0,x1] の扉
  // 歩行時に通り抜けられる扉の範囲を登録する。ax は通り抜ける向き（'x' か 'z'）
  K.door = function (g, x0, x1, y0, y1, z0, z1, ax) { (g.userData.doors = g.userData.doors || []).push([x0, x1, y0, y1, z0, z1, ax]); };
  K.sash = function (g, x0, x1, z, y, h, o) {
    o = o || {};
    const f = o.f || 0.045, d = o.d || 0.06, m = o.m || 'dsteel', w = x1 - x0, cx = (x0 + x1) / 2;
    K.box(g, w, f, d, cx, y, z, m); K.box(g, w, f, d, cx, y + h - f, z, m);
    [x0 + f / 2, x1 - f / 2].concat(o.div || []).forEach(x => K.box(g, f, h, d, x, y, z, m));
    (o.rails || []).forEach(r => K.box(g, w, f, d, cx, y + r, z, m));
    K.box(g, w - f, h - f, 0.012, cx, y + f / 2, z, 'glass');
    if (o.door) {
      const [a, b] = o.door, e = 0.07;
      K.door(g, a, b, y - 0.3, y + h, z - 0.5, z + 0.5, 'z');
      K.box(g, b - a, e, d + 0.01, (a + b) / 2, y + f, z, m); K.box(g, b - a, e, d + 0.01, (a + b) / 2, y + h - f - e, z, m);
      [a + e / 2, b - e / 2].forEach(x => K.box(g, e, h - 2 * f, d + 0.01, x, y + f, z, m));
      K.box(g, 0.03, 0.03, 0.16, (o.hinge === 'a' ? b : a) + (o.hinge === 'a' ? -0.1 : 0.1), y + 1.0, z, 'steel');
    }
  };
  // 室内の灯り（電球＋暖色の点光源）
  K.lamp = function (g, x, y, z, o) {
    o = o || {};
    const bulb = new T.Mesh(new T.SphereGeometry(o.r || 0.05, 12, 8), new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe2b8, emissiveIntensity: 6, clippingPlanes: [K.clip] }));
    bulb.position.set(x, y, z);
    g.add(bulb);
    if (o.cord) K.cyl(g, 0.006, o.cord, x, y, z, 'black', { seg: 5 });
    const L = new T.PointLight(0xffd2a0, (o.i || 0.55) * 14, o.dist || 7, 2);
    L.position.set(x, y - 0.05, z);
    g.add(L);
  };
  // 縦格子（x 方向に並ぶ）
  K.lattice = function (g, x0, x1, z, y, h, o) {
    o = o || {};
    const p = o.pitch || 0.09, m = o.m || 'woodd', n = Math.round((x1 - x0) / p);
    for (let i = 0; i <= n; i++) K.box(g, 0.03, h, 0.03, x0 + (i * (x1 - x0)) / n, y, z, m, o);
    [0, h - 0.04, h * 0.5].forEach(d => K.box(g, x1 - x0 + 0.03, 0.04, 0.025, (x0 + x1) / 2, y + d, z - 0.02, m, o));
  };
  // 鉢植え
  /* 実物をスキャンした鉢植えの3Dモデル（Poly Haven, CC0）。読めなければ下の簡易な形を使う */
  const MODELS = {};
  K.b64 = t => { const b = atob(t), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  // 素材の束（.js に入れた文字列）は文字として取り込んで読む。script 要素で読むと、中の長い文字列が閉じるまで記憶域に残り続けるため
  const scriptTag = src => new Promise(res => { const e = document.createElement('script'); e.src = src; e.onload = e.onerror = () => res(); document.head.append(e); });
  K.script = src => (window.fetch ? fetch(src).then(r => (r.ok ? r.text() : Promise.reject(0))).then(tx => {
    const m = /^\s*(?:\(window\.__P=window\.__P\|\|\{\}\)\["([^"]+)"\]|window\.(__[A-Z_]+))=/.exec(tx.slice(0, 200)); if (!m) throw 0;
    let body = tx.slice(m[0].length).trim(); if (body.endsWith(';')) body = body.slice(0, -1);
    const v = JSON.parse(body); if (m[1]) (window.__P = window.__P || {})[m[1]] = v; else window[m[2]] = v;
  }) : Promise.reject(0)).catch(() => scriptTag(src));
  K.loadModels = function (base) {
    if (!T.GLTFLoader) return Promise.resolve();
    return K.script(base + 'plants.js').then(() => Promise.all(Object.entries(window.__PLANTS || {}).map(([k, data]) => new Promise(res => {
      try {
        new T.GLTFLoader().parse(K.b64(data), '', g => {
          const root = g.scene, bb = new T.Box3(); K.shrinkTex(root, 1024);
          root.traverse(o => {
            if (/_ground$/.test(o.name)) o.visible = false;
            if (o.isMesh) { o.material.clippingPlanes = [K.clip]; o.material.side = T.DoubleSide; o.castShadow = o.receiveShadow = true; }
          });
          root.updateMatrixWorld(true);
          root.traverse(o => { if (o.isMesh && o.visible) bb.expandByObject(o); });
          MODELS[k] = { root, h: bb.max.y - bb.min.y, y0: bb.min.y };
          res();
        }, () => res());
      } catch (e) { res(); }
    })))).then(() => { delete window.__PLANTS; });
  };
  let plantN = 0;
  function plantModel(g, x, y, z, h) {
    const m = h >= 1 ? MODELS.big : MODELS.small;
    if (!m) return false;
    const q = m.root.clone(); q.traverse(o => { o.userData.noCollide = 1; });
    const k = Math.min(h / m.h, h >= 1 ? 1.9 : 3);
    q.scale.setScalar(k);
    q.rotation.y = (plantN++) * 2.1;
    q.position.set(x, y - m.y0 * k, z);
    g.add(q);
    return true;
  }
  // 地面用の実写素材（kind → [画像名, 1枚の実寸m]）
  const GROUND = { asphalt: ['asphalt', 3], grass: ['g_grass', 2], gravel: ['g_gravel', 2], path: ['g_path', 2.2], paving: ['g_paving', 1.8], earth: ['g_earth', 1.5] }, gcache = {};
  K.ground = function (kind) {
    const d = GROUND[kind] || GROUND.grass;
    if (!gcache[kind]) gcache[kind] = { tex: IMG[d[0]] ? asTex(IMG[d[0]], true) : null, size: d[1] };
    if (gcache[kind].tex) gcache[kind].tex.userData.src = 1;   // 地面は場面ごとに写しを作って送り直すので、元の絵を残す
    return gcache[kind];
  };
  /* 樹木: 幹と枝（樹皮の実写素材）に、葉むらを描いた透過の板を数百枚、樹冠の形に散らす。
     板の法線は樹冠の中心から外へ向け、葉のかたまりらしい陰影にする。h 樹高、o.r 樹冠半径、o.kind 'conifer' で針葉樹 */
  let leafMats = null, barkMat = null;
  function leafTex(conifer, seed) {
    const S = 256, cv = document.createElement('canvas'), r = rng(seed);
    cv.width = cv.height = S;
    const x = cv.getContext('2d');
    for (let i = 0; i < (conifer ? 520 : 230); i++) {
      const a = r() * 6.283, d = Math.pow(r(), 0.7) * S * 0.44, px = S / 2 + Math.cos(a) * d, py = S / 2 + Math.sin(a) * d * (conifer ? 0.55 : 1);
      const l = 28 + r() * 30, hue = conifer ? 128 + r() * 22 : 78 + r() * 34, sat = 30 + r() * 28;
      x.save(); x.translate(px, py); x.rotate(conifer ? (r() - 0.5) * 1.2 + (px < S / 2 ? 3.14 : 0) : r() * 6.283);
      x.fillStyle = `hsl(${hue},${sat}%,${l * (conifer ? 0.72 : 1)}%)`;
      x.beginPath();
      if (conifer) x.ellipse(0, 0, 13 + r() * 9, 1.6, 0, 0, 7); else x.ellipse(0, 0, 9 + r() * 7, 4 + r() * 3.5, 0, 0, 7);
      x.fill();
      if (!conifer) { x.strokeStyle = 'rgba(20,40,10,0.35)'; x.lineWidth = 0.8; x.beginPath(); x.moveTo(-9, 0); x.lineTo(9, 0); x.stroke(); }
      x.restore();
    }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  function treeMats() {
    if (leafMats) return;
    const mk = c => new T.MeshStandardMaterial({ map: leafTex(c, c ? 31 : 17), alphaTest: 0.45, side: T.DoubleSide, roughness: 0.9, clippingPlanes: [K.clip] });
    leafMats = { broad: mk(0), conifer: mk(1) };
    [leafMats.broad, leafMats.conifer].forEach(m => { if (m.map) m.map.userData.src = 1; });   // 季節の色へ塗り替えるときに元の絵を読むので、元を残す
    K.leafMats = leafMats;
    const bt = IMG.bark ? asTex(IMG.bark, true) : null;
    if (bt) bt.repeat.set(2, 3);
    barkMat = new T.MeshStandardMaterial({ map: bt, color: bt ? 0xb8ada0 : 0x5a4a3c, roughness: 1, clippingPlanes: [K.clip] });
  }
  K.tree = function (g, x, y, z, h, o) {
    o = o || {};
    treeMats();
    const con = o.kind === 'conifer', R = o.r || h * (con ? 0.2 : 0.32), r = rng(o.seed || Math.round(x * 31 + z * 17 + h * 7) + 99);
    const q = new T.Group(); q.position.set(x, y, z); q.userData.isTree = 1;
    const part = (me, col) => { me.castShadow = true; me.receiveShadow = true; if (!col) me.userData.noCollide = true; if (o.ctx !== 0) me.userData.ctx = 1; q.add(me); };
    const tr = Math.max(0.06, h * (con ? 0.018 : 0.024)), th = h * (con ? 0.96 : 0.62);
    const trunk = new T.Mesh(new T.CylinderGeometry(tr * (con ? 0.15 : 0.5), tr, th, 9), barkMat);
    trunk.position.y = th / 2; part(trunk, 1);
    const cy = con ? 0 : h - R * 0.95, pos = [], nor = [], uv = [], idx = [];
    const card = (px, py, pz, s, nx, ny, nz) => {            // 向きをばらした四角い板を1枚
      const a = r() * 6.283, b = (r() - 0.5) * 1.6, ux = Math.cos(a), uz = Math.sin(a), vy = Math.cos(b), k = Math.sin(b);
      const vx = -uz * k, vz = ux * k, i0 = pos.length / 3;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(c => { pos.push(px + (ux * c[0] + vx * c[1]) * s, py + vy * c[1] * s * (con ? 0.6 : 1), pz + (uz * c[0] + vz * c[1]) * s); nor.push(nx, ny, nz); uv.push((c[0] + 1) / 2, (c[1] + 1) / 2); });
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    };
    if (con) {
      const n = Math.round(Math.min(420, 150 + h * 16) * (o.lite ? 0.4 : 1));
      for (let i = 0; i < n; i++) {
        const t = Math.pow(r(), 0.8), yy = h * (0.28 + 0.72 * t), rr = R * (1 - t) * (0.25 + 0.75 * Math.sqrt(r())) + 0.1, a = r() * 6.283;
        const nx = Math.cos(a), nz = Math.sin(a), l = Math.hypot(nx, 0.5, nz);
        card(nx * rr, yy - rr * 0.25, nz * rr, R * (0.34 + r() * 0.2) * (1.15 - t * 0.6) * (o.lite ? 1.45 : 1), nx / l, 0.5 / l, nz / l);
      }
    } else {
      const lobes = [[0, 0, 0, 1]];                           // いくつかの丸いかたまりを重ねて、いびつな樹冠にする
      for (let i = 0; i < 5; i++) { const a = r() * 6.283; lobes.push([Math.cos(a) * R * 0.55, (r() - 0.4) * R * 0.6, Math.sin(a) * R * 0.55, 0.5 + r() * 0.3]); }
      lobes.slice(1).forEach(l => {                           // かたまりへ伸びる枝
        const me = new T.Mesh(new T.CylinderGeometry(tr * 0.16, tr * 0.42, 1, 6), barkMat), A = new T.Vector3(0, th * 0.78, 0), B = new T.Vector3(l[0], cy + l[1], l[2]), d = B.clone().sub(A);
        me.scale.y = d.length(); me.position.copy(A).addScaledVector(d, 0.5); me.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); part(me, 0);
      });
      const n = Math.round(Math.min(520, 170 + R * R * 26) * (o.lite ? 0.4 : 1));
      for (let i = 0; i < n; i++) {
        const l = lobes[Math.floor(r() * lobes.length)], a = r() * 6.283, u = r() * 2 - 1, k = Math.sqrt(1 - u * u), rr = R * l[3] * (0.55 + 0.45 * Math.cbrt(r()));
        const dx = Math.cos(a) * k, dy = u, dz = Math.sin(a) * k;
        const px = l[0] + dx * rr, py = l[1] + dy * rr * 0.78, pz = l[2] + dz * rr, nl = Math.hypot(px, py + R * 0.3, pz) || 1;
        card(px, cy + py, pz, R * (0.2 + r() * 0.13) * (o.lite ? 1.45 : 1), px / nl, (py + R * 0.3) / nl, pz / nl);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    part(new T.Mesh(geo, leafMats[con ? 'conifer' : 'broad']), 0);
    g.add(q);
    return q;
  };
  // 遠景の木立: 歩いて見学するときだけ現れ、窓の外の地平線（街の背景写真）を隠す。外から眺めるときは出ない
  K.forest = function (g, r0, r1, n, o) {
    o = o || {};
    const r = rng(o.seed || 5), q = new T.Group();
    for (let i = 0; i < n; i++) {
      const a = (i + r() * 0.8) / n * 6.283, d = r0 + (r1 - r0) * r();
      K.tree(q, Math.sin(a) * d, o.y || 0, Math.cos(a) * d, (o.h || 15) * (0.8 + r() * 0.5), r() < (o.conifer == null ? 0.4 : o.conifer) ? { kind: 'conifer' } : { r: (o.h || 15) * 0.3 });
    }
    q.traverse(m => { delete m.userData.ctx; m.userData.noCollide = true; m.userData.far = 1; m.castShadow = false; });
    g.add(q);
  };
  K.plant0 = function (g, x, y, z, h, o) {
    const r = (o && o.r) || 0.16;
    K.cyl(g, r, r * 1.6, x, y, z, 'tsuchi', { rt: r * 1.2, seg: 12 });
    K.cyl(g, 0.02, h * 0.55, x, y + r * 1.6, z, 'woodd', { seg: 6 });
    [[0, 0.62, 0, 0.34], [0.14, 0.5, 0.08, 0.26], [-0.12, 0.52, -0.1, 0.27], [0.05, 0.8, -0.05, 0.24]].forEach(q => {
      const me = new T.Mesh(new T.IcosahedronGeometry(q[3] * h * 0.55, 1), K.m('leaf'));
      me.position.set(x + q[0] * h, y + q[1] * h + r, z + q[2] * h);
      me.castShadow = true; me.receiveShadow = true;
      g.add(me);
    });
  };
  K.plant = function (g, x, y, z, h, o) { if (!plantModel(g, x, y, z, h)) K.plant0(g, x, y, z, h, o); };
  K.lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  K.theme = t => K.themes.push(t);
  // 同じ id を後から登録すると、並び順を保ったまま差し替える（作り込み版で上書きするため）
  K.add = d => { const i = K.list.findIndex(x => x.id === d.id); if (i < 0) K.list.push(d); else K.list[i] = d; K.byId[d.id] = d; };
})();
