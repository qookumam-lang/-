/* 模型づくりの部品箱。単位はメートル、y が上、建物の正面は +z。 */
(function () {
  const T = THREE;
  const K = (window.K = { list: [], byId: {}, themes: [] });

  // [色, 粗さ, 金属感, 不透明度]
  const PAL = {
    conc: [0xb8b6ae, 0.9], concd: [0x8f8d86, 0.95], white: [0xf3f1ea, 0.8], plaster: [0xece6d8, 0.9],
    grey: [0xb4b6b8, 0.85], greyd: [0x6f7377, 0.85],
    glass: [0x9cc7d8, 0.1, 0, 0.3], water: [0x5fa3b8, 0.2, 0, 0.78],
    steel: [0xe9e9e6, 0.5, 0.3], dsteel: [0x3a3d42, 0.6, 0.3], stainless: [0xd5d9dc, 0.35, 0.7],
    roofsteel: [0x7f8a8c, 0.6, 0.3], lead: [0x8c9298, 0.7, 0.2], bronze: [0x6f7f6c, 0.6, 0.4],
    gold: [0xd4af37, 0.4, 0.6], corten: [0x6b5246, 0.9],
    wood: [0xb98a55, 0.85], woodd: [0x7a5634, 0.9], woodw: [0xa8794a, 0.9], woodf: [0xc9a36b, 0.8],
    hinoki: [0xd9b97c, 0.85], thatch: [0x8a7a55, 1], bark: [0x5b4636, 1], shingle: [0x7b6a55, 1],
    tileroof: [0x4c5258, 0.8], stone: [0x9b8f7c, 0.95], rock: [0x7d776c, 1], stonefloor: [0xcfc9bb, 0.9],
    marble: [0xe8e2d2, 0.7], trav: [0xe6dfcf, 0.8], ochre: [0xe2cfa6, 0.9], green: [0x39513f, 0.8],
    grass: [0x9db27a, 1], red: [0xc8372d, 0.7], blue: [0x2a5db0, 0.7], yellow: [0xe6c229, 0.7],
    black: [0x26262a, 0.8], verm: [0xa5503a, 0.9], tsuchi: [0xa58f6a, 1], tatami: [0xb9b574, 0.95],
    shoji: [0xf4eed9, 0.9], pebble: [0x8d9a86, 1], brick: [0xb8876c, 0.95], hsred: [0xc79a82, 0.95],
    granite: [0xa7a09a, 0.7], leaf: [0x4f7a45, 0.9], oakd: [0x4a3220, 0.6], enamel: [0xf2f1ec, 0.3], chrome: [0xcfd3d6, 0.25, 0.8], rush: [0xc2a56a, 0.9], blackst: [0x2e3236, 0.5, 0.4], verde: [0x5d7a66, 0.6], person: [0xe0503a, 0.7]
  };
  const SEE = { glass: 1, water: 1 };

  /* ── 質感（キャンバスに描いた模様を実寸で貼る）。uv は模様1枚の実寸[m] ── */
  const TEXPAL = {
    concF: { tex: 'concF', uv: [1.8, 0.9], rough: 0.82 },   // 打放し: 型枠パネル 900×1800、Pコン 600×450 ピッチ
    concS: { tex: 'concS', uv: [2, 2], rough: 0.9 },          // 目地のないコンクリート面
    slate: { tex: 'slate', uv: [1.2, 1.2], rough: 0.55 },     // 玄昌石 300角
    floorwood: { tex: 'floorwood', uv: [1.44, 1.44], rough: 0.6 },
    oak: { tex: 'oak', uv: [1.2, 1.2], rough: 0.6 },
    tile: { tex: 'tile', uv: [0.8, 0.8], rough: 0.35 }
  };
  function rng(seed) { let a = seed >>> 0; return () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.encoding = T.sRGBEncoding;
    t.anisotropy = 8;
    return t;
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
    concF(x, w, h) {
      const r = rng(7);
      x.fillStyle = '#b6b4ad'; x.fillRect(0, 0, w, h);
      mottle(x, w, h, r, 34, 'rgba(70,70,66,0.045)', 'rgba(235,233,225,0.05)', 260);
      for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(60,60,58,${0.02 + r() * 0.03})`; x.fillRect(0, r() * h, w, 1 + r() * 3); }
      speck(x, w, h, r, 5000, 0.10);
      x.fillStyle = 'rgba(40,40,38,0.55)'; x.fillRect(0, 0, 3, h); x.fillRect(0, h - 3, w, 3);
      x.fillStyle = 'rgba(245,243,236,0.30)'; x.fillRect(3, 0, 2, h); x.fillRect(0, h - 5, w, 2);
      const m = w / 1.8;
      [0.6, 1.2].forEach(u => [0.225, 0.675].forEach(v => {
        const cx = u * m, cy = h - v * m, g = x.createRadialGradient(cx, cy - 2, 1, cx, cy, 10);
        g.addColorStop(0, 'rgba(30,30,28,0.95)'); g.addColorStop(0.7, 'rgba(60,60,56,0.8)'); g.addColorStop(1, 'rgba(120,120,114,0)');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fill();
      }));
    },
    concS(x, w, h) {
      const r = rng(11);
      x.fillStyle = '#aeaca5'; x.fillRect(0, 0, w, h);
      mottle(x, w, h, r, 26, 'rgba(70,70,66,0.05)', 'rgba(235,233,225,0.05)', 200);
      speck(x, w, h, r, 3500, 0.10);
    },
    slate(x, w, h) {
      const r = rng(3), n = 4, s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = 44 + Math.floor(r() * 22);
        x.fillStyle = `rgb(${v},${v + 2},${v + 5})`; x.fillRect(i * s, j * s, s, s);
        for (let k = 0; k < 14; k++) { x.fillStyle = `rgba(${r() < 0.5 ? 0 : 200},${r() < 0.5 ? 0 : 200},210,${0.03 + r() * 0.04})`; x.fillRect(i * s + r() * s * 0.6, j * s + r() * s, s * (0.2 + r() * 0.5), 1 + r() * 2); }
        x.strokeStyle = 'rgba(15,15,16,0.9)'; x.lineWidth = 2; x.strokeRect(i * s + 1, j * s + 1, s - 2, s - 2);
      }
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
  const texCache = {};
  function tex(n) { return texCache[n] || (texCache[n] = canvasTex(n === 'concF' ? 1024 : 512, 512, DRAW[n])); }

  K.clip = new T.Plane(new T.Vector3(-1, 0, 0), 1e6);
  const cache = {};
  K.m = function (n) {
    if (cache[n]) return cache[n];
    if (TEXPAL[n]) {
      const t = TEXPAL[n], mt = new T.MeshStandardMaterial({ map: tex(t.tex), roughness: t.rough, side: T.DoubleSide, clippingPlanes: [K.clip] });
      mt.userData.uv = t.uv;
      return (cache[n] = mt);
    }
    const p = PAL[n] || PAL.white;
    const o = { color: new T.Color(p[0]).convertSRGBToLinear(), roughness: p[1], metalness: p[2] || 0, side: T.DoubleSide, clippingPlanes: [K.clip] };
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
    const me = new T.Mesh(new T.SphereGeometry(r, 40, 20, o.p0 || 0, o.pl || Math.PI * 2, o.t0 || 0, o.tl || Math.PI / 2), K.m(m));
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
  K.sash = function (g, x0, x1, z, y, h, o) {
    o = o || {};
    const f = o.f || 0.045, d = o.d || 0.06, m = o.m || 'dsteel', w = x1 - x0, cx = (x0 + x1) / 2;
    K.box(g, w, f, d, cx, y, z, m); K.box(g, w, f, d, cx, y + h - f, z, m);
    [x0 + f / 2, x1 - f / 2].concat(o.div || []).forEach(x => K.box(g, f, h, d, x, y, z, m));
    (o.rails || []).forEach(r => K.box(g, w, f, d, cx, y + r, z, m));
    K.box(g, w - f, h - f, 0.012, cx, y + f / 2, z, 'glass');
    if (o.door) {
      const [a, b] = o.door, e = 0.07;
      K.box(g, b - a, e, d + 0.01, (a + b) / 2, y + f, z, m); K.box(g, b - a, e, d + 0.01, (a + b) / 2, y + h - f - e, z, m);
      [a + e / 2, b - e / 2].forEach(x => K.box(g, e, h - 2 * f, d + 0.01, x, y + f, z, m));
      K.box(g, 0.03, 0.03, 0.16, (o.hinge === 'a' ? b : a) + (o.hinge === 'a' ? -0.1 : 0.1), y + 1.0, z, 'steel');
    }
  };
  // 鉢植え
  K.plant = function (g, x, y, z, h, o) {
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
  K.lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  K.theme = t => K.themes.push(t);
  // 同じ id を後から登録すると、並び順を保ったまま差し替える（作り込み版で上書きするため）
  K.add = d => { const i = K.list.findIndex(x => x.id === d.id); if (i < 0) K.list.push(d); else K.list[i] = d; K.byId[d.id] = d; };
})();
