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
    granite: [0xa7a09a, 0.7], verde: [0x5d7a66, 0.6], person: [0xe0503a, 0.7]
  };
  const SEE = { glass: 1, water: 1 };

  K.clip = new T.Plane(new T.Vector3(-1, 0, 0), 1e6);
  const cache = {};
  K.m = function (n) {
    if (cache[n]) return cache[n];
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
  K.lp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  K.theme = t => K.themes.push(t);
  K.add = d => { K.list.push(d); K.byId[d.id] = d; };
})();
