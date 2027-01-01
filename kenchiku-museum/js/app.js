/* ビューア本体: 一棟表示 / テーマ空間 / 断面 / 屋根を外す / 室内を歩く */
(function () {
  const T = THREE, $ = s => document.querySelector(s);
  const stage = $('#stage'), cv = $('#cv');
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const S = { mode: 'space', theme: K.themes[0].id, bid: K.list[0].id, roofOff: false, ctx: true, hq: false, cut: 'off', cutv: 0.5, walk: false, floor: 0 };
  const themeOf = id => K.themes.find(t => t.id === id);
  const inTheme = id => K.list.filter(b => b.theme === id);
  const code = d => 'ABCDE'[K.themes.findIndex(t => t.id === d.theme)] + String(inTheme(d.theme).indexOf(d) + 1).padStart(2, '0');

  /* ── three.js の舞台 ── */
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true });
  const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 2));
  R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); if (TOUCH) setTimeout(() => location.reload(), 300); });   // 描画の接続が切れたら読み込み直す（スマホは形の控えを持たないため）
  if (TOUCH) R.capabilities.maxTextureSize = Math.min(R.capabilities.maxTextureSize, 2048);   // 大きい画像は縮めて送る（記憶域の節約）
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  R.localClippingEnabled = true;
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.62;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(38, 1, 0.05, 6000);
  cam.rotation.order = 'YXZ';
  const fill = new T.HemisphereLight(0xdfe7f0, 0x9a948a, 0.55);   // 通常描画には照り返しがないので、陰を少し起こす
  scene.add(fill);
  const sun = new T.DirectionalLight(0xfff1dc, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 2.5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  const groundMat = new T.MeshStandardMaterial({ color: 0xcccccc, roughness: 1 });
  const ground = new T.Mesh(new T.PlaneGeometry(8000, 8000), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.09;
  ground.receiveShadow = true;
  scene.add(ground);
  const padMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const world = new T.Group(), pads = new T.Group();
  scene.add(world, pads);
  const person = K.person();
  scene.add(person);

  /* ── 空: 実写の全天球画像（Poly Haven "Crosswalk", CC0）を背景・映り込み・光源に使う ── */
  const SUN = new T.Vector3(-0.55, 1, 0.7).normalize();      // 画像が読めないときの太陽の向き
  let hasSky = false;
  function loadSky(base) {
    const hdr = K.script(base + 'sky_hdr.js').then(() => {
      try {
        const px = new T.RGBELoader().setDataType(T.FloatType).parse(K.b64(window.__SKY_HDR));
        delete window.__SKY_HDR;
        const t = new T.DataTexture(px.data, px.width, px.height, T.RGBAFormat, T.FloatType);
        t.colorSpace = T.LinearSRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.flipY = true; t.generateMipmaps = false; t.needsUpdate = true;

          t.mapping = T.EquirectangularReflectionMapping;
          // いちばん明るい画素を太陽とみなし、影を落とす平行光の向きを合わせる
          const d = t.image.data, w = t.image.width, h = t.image.height;
          let best = 0, bi = 0;
          for (let i = 0; i < w * h; i++) { const l = d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]; if (l > best) { best = l; bi = i; } }
          // 太陽そのものは平行光で受け持つ。画像側の極端に明るい画素は抑えて、空の光だけを残す（ざらつきが減る）
          const CAP = 6;
          for (let i = 0; i < w * h; i++) { const m = Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); if (m > CAP) { const k = CAP / m; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; } }
          const u = ((bi % w) + 0.5) / w, v = 1 - (Math.floor(bi / w) + 0.5) / h, lat = (v - 0.5) * Math.PI, lon = (u - 0.5) * 2 * Math.PI;
          SUN.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)).normalize();
          scene.environment = t;
          hasSky = true;
      } catch (e) { /* 空の画像なしで続行 */ }
    });
    const bg = new Promise(res => {
      new T.TextureLoader().load(base + (TOUCH ? 'sky_s.jpg' : 'sky.jpg'), t => { t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; scene.background = t; res(); }, undefined, () => res());
    });
    return Promise.all([hdr, bg]).then(() => {
      if (!scene.background) scene.background = new T.Color(0xbfd3e6);
      if (!hasSky) scene.add(new T.HemisphereLight(0xe6ebf0, 0x8a8478, 0.9));
      scene.environmentIntensity = 1;
    });
  }

  let dark = false, dirty = true;
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const bg = new T.Color(cs.getPropertyValue('--stage').trim() || '#dfe5ea');
    dark = bg.getHSL({}).l < 0.4;
    scene.fog = new T.Fog(0xcfd9e0, 100, 1000);
    const gc = new T.Color(themeOf(S.theme).ground);
    gc.lerp(new T.Color(0x77756f), 0.7);
    const gd = K.ground(S.mode === 'town' ? 'grass' : BASE[S.theme] || 'grass');
    if (gd.tex) { const t = gd.tex.clone(); t.needsUpdate = true; groundMat.userData.size = gd.size; groundMat.map = t; groundMat.color.set(0xffffff); groundMat.needsUpdate = true; } else groundMat.color.copy(gc);
    padMat.color.copy(gc).lerp(new T.Color(0xffffff), 0.25);
    dirty = true;
  }
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);

  /* ── 模型の生成（1度つくったら使い回す） ── */
  const built = new Map();
  const PL = {};
  function model(id) {
    if (!built.has(id)) {
      const g = new T.Group(), bb = new T.Box3(), all = new T.Box3();
      K.byId[id].build(g);
      g.userData.bid = id;
      K.bake(g);
      g.updateMatrixWorld(true);
      g.traverse(o => { if (o.isMesh && !o.userData.ctx && !o.userData.far) { all.expandByObject(o); if (!o.userData.site) bb.expandByObject(o); } if (o.userData.ctx) g.userData.hasCtx = 1; });
      const full = new T.Box3();
      // テーマ空間では、建物のすぐそば（6m以内）にあって建物より高くない文脈だけを見せる
      const lim = bb.clone().expandByVector(new T.Vector3(6, 0, 6)), ob = new T.Box3();
      full.copy(all);
      g.traverse(o => { if (!o.isMesh || !o.userData.ctx) return; if (o.parent.userData.isTree) { const tp = o.parent.getWorldPosition(new T.Vector3()); o.userData.near = tp.x >= lim.min.x && tp.x <= lim.max.x && tp.z >= lim.min.z && tp.z <= lim.max.z; return; } ob.setFromObject(o); o.userData.near = ob.min.x >= lim.min.x && ob.max.x <= lim.max.x && ob.min.z >= lim.min.z && ob.max.z <= lim.max.z && ob.max.y <= bb.max.y * 1.15 + 1; if (o.userData.near) full.union(ob); });
      const pd = K.byId[id].plateau;                 // 実在の街並み（PLATEAU）。読めていれば足し、まだなら読んでから作り直す
      if (pd) {
        if (PL[pd.key]) { const c = PL[pd.key].clone(); c.position.z = pd.z || 0; c.traverse(o => { if (o.isMesh) { o.userData.ctx = 1; o.userData.near = 1; o.castShadow = o.receiveShadow = true; if (o.material.metalness) { o.material.metalness = 0; o.material.roughness = 0.95; } } }); g.add(c); g.updateMatrixWorld(true); g.userData.hasCtx = 1;
          if (pd.cut) { const v3 = new T.Vector3(), q = pd.cut, inb = () => v3.x > q[0] && v3.x < q[2] && v3.z > q[1] && v3.z < q[3];   // 本体と重なる三角形を外す
            c.traverse(o => { if (!o.isMesh) return; const ge = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), P = ge.attributes.position, keep = []; const M = new T.Matrix4().copy(g.matrixWorld).invert().multiply(o.matrixWorld);
              for (let i = 0; i < P.count; i += 3) { let n = 0; for (let k = 0; k < 3; k++) { v3.fromBufferAttribute(P, i + k).applyMatrix4(M); if (inb()) n++; } if (n < 3) keep.push(i, i + 1, i + 2); }
              if (keep.length < P.count) { ge.setIndex(keep); o.geometry = ge; } }); } }
        else if (PL[pd.key] !== 0) { PL[pd.key] = 0; got('assets/', pd.key + '.js', pd.key).then(d => gltf(d)).then(r => { PL[pd.key] = r.scene; built.delete(id); const L = TOWN.lots && TOWN.lots.find(l => l.id === id); if (S.mode === 'town') { if (L && L.g) { drop(L); } } else if (S.bid === id || S.mode === 'space') show(); }).catch(() => { /* 読めなければ本館だけ */ }); }
      }
      const wide = new T.Box3();
      g.traverse(o => { if (o.isMesh && !o.userData.far) wide.expandByObject(o); });
      g.userData.wide = wide;
      g.userData.lights = [];
      g.traverse(o => { if (o.isPointLight) g.userData.lights.push(o); });
      g.userData.full = full;
      batch(g, bb, true);
      g.userData.bb = bb;
      g.userData.all = all;
      built.set(id, g);
    }
    return built.get(id);
  }

  /* ── 視点（軌道） ── */
  const O = { t: new T.Vector3(), r: 50, th: 0.65, ph: 1.12, home: null, max: 500 };
  function frame(center, rad) {
    const asp = stage.clientWidth / Math.max(1, stage.clientHeight);
    const half = (cam.fov * Math.PI) / 360, fit = Math.min(1, asp);
    O.t.copy(center);
    O.r = (rad / Math.tan(half * fit)) * 1.05;
    O.th = 0.65; O.ph = 1.12; O.max = O.r * 3.5;
    O.home = { t: center.clone(), r: O.r };
    O.rad = rad;
    if (groundMat.map) { const k = 8000 / (groundMat.userData.size * Math.max(1, rad / 14)); groundMat.map.repeat.set(k, k); }   // 引いて見るほど模様を大きくして、縞に見えるのを防ぐ
    sun.position.copy(center).addScaledVector(SUN, rad * 3);
    sun.target.position.copy(center);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -rad * 1.5; sc.right = sc.top = rad * 1.5;
    sc.near = rad * 0.2; sc.far = rad * 6;
    sc.updateProjectionMatrix();
  }
  /* 外から眺めるとき、カメラと建物のあいだに立つ隣のビルや木は隠す（どの向きからも建物が見えるように） */
  const stRay = new T.Ray(), stBox = new T.Box3(), stV = new T.Vector3();
  function seeThrough() {
    if (S.mode !== 'one' || !curBB || !S.ctx) return;
    const g = model(S.bid), c = curBB.getCenter(new T.Vector3()), s = curBB.getSize(new T.Vector3());
    const pts = [c, c.clone().setY(curBB.min.y + s.y * 0.15), c.clone().setY(curBB.min.y + s.y * 0.85)];
    const hid = {};
    g.children.forEach(o => {                 // さえぎる物がある側は、その側の文脈をまとめて隠す（壁だけ消えて窓が残らないように）
      if (!o.isMesh || !o.userData.ctx) return;
      if (!o.userData.box) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.userData.box = o.geometry.boundingBox.clone(); o.userData.flat = o.userData.box.max.y < 0.6; }
      if (o.userData.flat || hid[o.userData.cell]) return;
      const B = o.userData.box;
      if (pts.some(p => { stV.copy(p).sub(cam.position); const d = stV.length(); stRay.set(cam.position, stV.normalize()); const h = stRay.intersectBox(B, stBox.min); return h && h.distanceTo(cam.position) < d - 0.5 && !B.containsPoint(p); })) hid[o.userData.cell] = 1;
    });
    g.children.forEach(o => { if (o.isMesh && o.userData.ctx && !o.userData.flat) o.visible = !hid[o.userData.cell]; });
  }
  function placeCam() {
    if (S.mode === 'town') townCam();
    else if (S.walk) {
      cam.fov = 72;
      cam.position.set(W.x, W.y + W.eye, W.z);
      cam.rotation.set(W.pitch, W.yaw, 0);
      cam.near = 0.05; cam.far = 900;
      scene.fog.near = 300; scene.fog.far = 900;
    } else {
      cam.fov = 38;
      const sp = Math.sin(O.ph);
      cam.position.set(O.t.x + O.r * sp * Math.sin(O.th), O.t.y + O.r * Math.cos(O.ph), O.t.z + O.r * sp * Math.cos(O.th));
      cam.lookAt(O.t);
      seeThrough();
      cam.near = Math.max(0.05, O.r / 25); cam.far = O.r * 14 + 300;
      scene.fog.near = O.r * 2.5; scene.fog.far = O.r * 12 + 280;
    }
    cam.updateProjectionMatrix();
  }

  /* ── 並べる ── */
  let anchors = [], curBB = null;
  /* ── 敷地の地面: 建物ごとに合う地面（舗装・芝・玉砂利・林床…）を、縁をぼかした円で敷く。
        となりの敷地やテーマ全体の地面とは境目なしにつながる ── */
  const PRE = { farnsworth: 14, savoye: 14, karuizawa: 12, fallingwater: 12, smt: 11, kanazawa21: 12, nmwa: 12, yoyogi: 12, cathedral: 11, ise: 14, izumo: 12, horyuji: 16, nandaimon: 12, taian: 9, parthenon: 14, pantheon: 16, hagia: 16, nakagin: 11 };   // 名建築の両脇に取る、周辺環境の帯の幅(m)
  const SET = { sumiyoshi: 'asphalt', tounoie: 'asphalt', skyhouse: 'grass', masuzawa: 'grass', karuizawa: 'grass',
    savoye: 'grass', fallingwater: 'grass', farnsworth: 'grass', schroder: 'paving',
    ise: 'gravel', izumo: 'gravel', horyuji: 'gravel', nandaimon: 'gravel', taian: 'grass',
    yoyogi: 'paving', cathedral: 'paving', nmwa: 'paving', smt: 'paving', kanazawa21: 'grass', nakagin: 'asphalt',
    parthenon: 'earth', pantheon: 'paving', hagia: 'paving' };
  const BASE = { modern: 'grass', jhouse: 'grass', trad: 'grass', public: 'paving', west: 'earth' };
  const fadeTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, '#fff'); g.addColorStop(0.62, '#fff'); g.addColorStop(0.8, '#888'); g.addColorStop(1, '#000');
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const t = new T.CanvasTexture(c); t.channel = 1; return t;
  })();
  const gmats = {};
  function gmat(kind, soft) {
    const k = kind + (soft ? '~' : '');
    if (!gmats[k]) {
      const gd = K.ground(kind);
      gmats[k] = new T.MeshStandardMaterial({ map: gd.tex, color: gd.tex ? 0xffffff : 0xb9b4a6, roughness: 1, polygonOffset: true, polygonOffsetFactor: soft ? -1 : -2, polygonOffsetUnits: soft ? -1 : -2 });
      if (soft) Object.assign(gmats[k], { alphaMap: fadeTex, transparent: true, depthWrite: false });
    }
    return gmats[k];
  }
  function flat(geo, kind, soft, x, z, order) {            // 平らな地面の部品。模様は世界座標に合わせて敷く
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, size = K.ground(kind).size, uv = new Float32Array(P.count * 2);
    if (soft) geo.setAttribute('uv1', geo.attributes.uv.clone());
    for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) + x) / size; uv[i * 2 + 1] = -(P.getZ(i) + z) / size; }
    geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
    const m = new T.Mesh(geo, gmat(kind, soft));
    m.position.set(x, soft ? -0.075 : -0.065, z);
    m.receiveShadow = true; m.renderOrder = order;
    pads.add(m);
    return m;
  }
  const addPlot = (x, z, r, kind) => flat(new T.CircleGeometry(r, 56), kind, true, x, z, -2);
  const deco = new T.Group();
  scene.add(deco);
  function show() {
    ptScene = true;
    while (world.children.length) world.remove(world.children[0]);
    while (pads.children.length) { pads.children[0].geometry.dispose(); pads.remove(pads.children[0]); }
    while (deco.children.length) deco.remove(deco.children[0]);
    anchors = [];
    if (TOWN.live) { TOWN.pos = [W.x, W.y, W.z]; TOWN.live = false; cols = null; }
    const town = S.mode === 'town';
    stage.classList.toggle('town', town);
    fill.intensity = town ? 0.95 : 0.55;           // 街では建物の陰になる面が多いので、陰を明るめに起こす
    document.body.classList.toggle('townfull', town); if (!town) document.body.classList.remove('sheet');
    hero.visible = town;
    if (town) scene.add(TOWN.g); else { scene.remove(TOWN.g); built.forEach(g => { g.visible = true; g.userData.lights.forEach(l => { l.visible = true; }); }); }
    const sm = town ? (TOUCH ? 1024 : 2048) : 4096;
    if (sun.shadow.mapSize.x !== sm) { sun.shadow.mapSize.set(sm, sm); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    if (town) {
      buildTown();
      person.visible = false;
      curBB = null;
      W.x = TOWN.pos[0]; W.y = TOWN.pos[1]; W.z = TOWN.pos[2];
      TOWN.lots.forEach(L => { L.g = null; L.cols = null; });
      TOWN.lots.filter(L => lotDist(L) < 45).forEach(ensure);
      TOWN.live = true; TOWN.near = undefined; TOWN.colLot = null;
      if (groundMat.map) { const k = 8000 / groundMat.userData.size; groundMat.map.repeat.set(k, k); }
    } else if (S.mode === 'one') {
      const g = model(S.bid), bb = g.userData.bb;
      g.position.set(0, 0, 0); g.rotation.y = 0;
      world.add(g);
      { const f = g.userData.full, fs = f.getSize(new T.Vector3()), fc = f.getCenter(new T.Vector3()); addPlot(fc.x, fc.z, Math.hypot(fs.x, fs.z) * 0.95 + 4, SET[S.bid] || 'grass'); }
      curBB = bb;
      const s = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
      person.visible = true;
      person.position.set(bb.max.x + 1, 0, bb.max.z + 1);
      frame(new T.Vector3(c.x, s.y * 0.42, c.z), Math.max(Math.hypot(s.x, s.z) / 2, s.y * 0.62) * 1.08);
    } else {
      person.visible = false;
      /* 中央の広場を囲んで建物を並べる。どの建物も広場に正面を向け、環状の園路と枝道でつなぐ */
      const items = inTheme(S.theme).map(d => { const g = model(d.id), f = g.userData.full, s = f.getSize(new T.Vector3()); return { d, g, c: f.getCenter(new T.Vector3()), r: Math.hypot(s.x, s.z) / 2, dp: s.z }; });
      const maxR = Math.max(...items.map(i => i.r)), gap = Math.max(3, (items.reduce((n, i) => n + i.r, 0) / items.length) * 0.3);
      const ARC = 5.3, need = items.reduce((n, i) => n + 2 * i.r + gap, 0);
      const R = Math.max(need / ARC, maxR * 1.25 + 4);
      const pw = Math.min(7, Math.max(1.6, R * 0.035));                       // 園路の幅
      const Rp = Math.max(R * 0.3, R - Math.max(...items.map(i => i.dp / 2)) - pw * 2.2);
      const pathKind = BASE[S.theme] === 'paving' ? 'gravel' : BASE[S.theme] === 'earth' ? 'paving' : 'path';
      const total = new T.Box3();
      let th = Math.PI - need / R / 2;
      items.forEach((it, n) => {
        th += (it.r + gap / 2) / R;
        const sn = Math.sin(th), cs = Math.cos(th), px = R * sn, pz = R * cs, ph = th + Math.PI;
        it.g.rotation.y = ph;
        it.g.position.set(px - (it.c.x * Math.cos(ph) + it.c.z * Math.sin(ph)), 0, pz - (-it.c.x * Math.sin(ph) + it.c.z * Math.cos(ph)));
        world.add(it.g);
        if ((SET[it.d.id] || 'grass') !== BASE[S.theme]) addPlot(px, pz, it.r * 1.25 + 3, SET[it.d.id]);
        const front = R - it.dp / 2, len = front - Rp;                           // 園路から正面までの枝道
        if (len > 0.5) { const sp = flat(new T.PlaneGeometry(pw * 0.8, len + pw), pathKind, false, 0, 0, -1); sp.rotation.y = th; sp.position.set((Rp + len / 2) * sn, -0.06, (Rp + len / 2) * cs); }
        anchors.push({ id: it.d.id, p: new T.Vector3(px, it.g.userData.bb.max.y, pz) });
        total.expandByPoint(new T.Vector3(px - it.r, 0, pz - it.r)).expandByPoint(new T.Vector3(px + it.r, it.g.userData.bb.max.y, pz + it.r));
        th += (it.r + gap / 2) / R;
      });
      flat(new T.RingGeometry(Rp - pw / 2, Rp + pw / 2, 96, 1), pathKind, false, 0, 0, -1);
      total.expandByPoint(new T.Vector3(0, 0, R * 0.9));
      curBB = total;
      const s = total.getSize(new T.Vector3()), c = total.getCenter(new T.Vector3());
      const rad = (Math.hypot(s.x, s.z) / 2) * 0.8;
      frame(new T.Vector3(c.x, s.y * 0.2 + rad * 0.1, c.z), rad);
    }
    applyFx();
    applyVis();
    drawLabels();
    dirty = true;
  }
  /* 描画の軽量化: 同じ素材・同じ表示条件の部品を1つにまとめて描く（部品数が数百→数十になる）。
     もとの部品は画面には出さず、歩行の当たり判定用に取っておく */
  function batch(g, bb, keepCol) {
    const col = [], groups = new Map(), v = new T.Vector3(), nm = new T.Matrix3();
    const list = [], cb = new T.Box3();
    const cell = o => {                       // 文脈は建物のどちら側にあるかで分けてまとめる（視線をさえぎる側だけ隠せるように）
      if (!o.userData.ctx) return 0;
      let top = o; while (top.parent && top.parent !== g) top = top.parent;
      if (top !== o && !top.userData.isTree) return 'g' + top.id;      // まとまり（グループ）で置かれた隣家やビルは、その単位で扱う
      const c = o.parent.userData.isTree ? o.parent.getWorldPosition(new T.Vector3()) : cb.setFromObject(o).getCenter(new T.Vector3());
      return c.x < bb.min.x ? 1 : c.x > bb.max.x ? 2 : c.z < bb.min.z ? 3 : c.z > bb.max.z ? 4 : 5;   // 左・右・奥・手前（横にある物は前後にはみ出していても同じ側として扱う）
    };
    g.traverse(o => { if (o.isMesh && !Array.isArray(o.material) && o.geometry.attributes.position && !o.geometry.attributes.uv1 && !o.isInstancedMesh) list.push(o); });
    const GO = new Map();                                    // 先に頂点数を数え、型つき配列へ直接書く（起動時の記憶域の山を作らない）
    list.forEach(o => {
      const u = o.userData, c0 = cell(o), key = [o.material.uuid, u.roof ? 1 : 0, u.ctx ? 1 : 0, u.near ? 1 : 0, u.far ? 1 : 0, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, o.renderOrder, c0].join('|');
      if (!groups.has(key)) groups.set(key, { src: o, cell: c0, n: 0, i: 0 });
      const G = groups.get(key); G.n += Math.ceil((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * 3; GO.set(o, G);
    });
    const MAPS = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap', 'aoMap'];   // 画像を使わない素材は UV を持たせない（街の形の記憶域を約2割減らす）
    groups.forEach(G => { const m = G.src.material; G.pos = new Float32Array(G.n * 3); G.nor = new Int8Array(G.n * 3); G.uv = (m.userData.uv || m.userData.ground || MAPS.some(k => m[k])) ? new Float32Array(G.n * 2) : null; });
    list.forEach(o => {
      const u = o.userData, G = GO.get(o), geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      if (!geo.attributes.normal) geo.computeVertexNormals();
      const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, M = o.matrixWorld, flip = M.determinant() < 0;
      nm.getNormalMatrix(M);
      for (let t = 0; t < P.count; t += 3) for (let k = 0; k < 3; k++) {
        const i = t + (flip ? 2 - k : k);
        const j = G.i++;
        v.fromBufferAttribute(P, i).applyMatrix4(M); G.pos[j * 3] = v.x; G.pos[j * 3 + 1] = v.y; G.pos[j * 3 + 2] = v.z;
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); G.nor[j * 3] = Math.round(v.x * 127); G.nor[j * 3 + 1] = Math.round(v.y * 127); G.nor[j * 3 + 2] = Math.round(v.z * 127);
        if (U && G.uv) { G.uv[j * 2] = U.getX(i); G.uv[j * 2 + 1] = U.getY(i); }
      }
      o.matrixAutoUpdate = false; o.matrix.copy(M); o.matrixWorld.copy(M);
      o.parent.remove(o);
      if (keepCol && !u.noCollide && !u.far) col.push(o);
    });
    groups.forEach(G => {
      const geo = new T.BufferGeometry(), o = G.src;
      geo.setAttribute('position', new T.BufferAttribute(G.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(G.nor, 3, true)); if (G.uv) geo.setAttribute('uv', new T.BufferAttribute(G.uv, 2)); geo.setDrawRange(0, G.i); geo.userData.merged = 1; G.pos = G.nor = G.uv = null;
      const me = new T.Mesh(geo, o.material);
      me.castShadow = o.castShadow; me.receiveShadow = o.receiveShadow; me.renderOrder = o.renderOrder;
      ['roof', 'ctx', 'near', 'far'].forEach(k => { if (o.userData[k]) me.userData[k] = o.userData[k]; });
      me.userData.cell = G.cell;
      g.add(me);
    });
    g.userData.col = col;
  }
  const _bx = new T.Box3(), _hp = new T.Vector3();
  function boxRay(rc, hits) { _bx.copy(this.geometry.boundingBox).applyMatrix4(this.matrixWorld); if (rc.ray.intersectBox(_bx, _hp)) { const d = rc.ray.origin.distanceTo(_hp); if (d >= rc.near && d <= rc.far) hits.push({ distance: d, point: _hp.clone(), object: this }); } }   // 控えを捨てた形は、箱で当たりを取る（押して選ぶ用）
  function freeCPU(root) {                                  // スマホ: まとめた形は描画用に送ったら手元の控えを捨てる（記憶域の節約）
    if (!TOUCH) return;
    root.traverse(o => { const ge = o.isMesh && o.geometry; if (!ge || !ge.userData.merged || ge.userData.freed) return; ge.userData.freed = 1; ge.computeBoundingSphere(); ge.computeBoundingBox(); o.raycast = boxRay;
      Object.values(ge.attributes).forEach(a => a.onUpload(function () { this.array = null; })); });
  }
  // スマホ: しばらく画面に出ていない物の画像は、描画用の記憶域から下ろす（近づけばまた送られる）
  let texSweepAt = 0;
  function texSweep() {
    const now = performance.now(), all = new Set(); texSweepAt = now + 4000;
    const walk = (o, vis) => { vis = vis && o.visible; const mm = o.material; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(m => { for (const k in m) { const t = m[k]; if (t && t.isTexture) { all.add(t); if (vis) t.userData.seen = now; } } }); const c = o.children; for (let i = 0; i < c.length; i++) walk(c[i], vis); };
    walk(scene, true);
    all.forEach(t => { if (!t.userData.lean && now - (t.userData.seen || 0) > 20000 && R.properties.get(t).__webglTexture) { if (t.userData.seen) t.dispose(); else t.userData.seen = now; } });
    // 街の絵（看板・壁・商品など、描いて作った画像）は、描画用に送ったら描いた元を手放す。名建築の模型と共用の素材は元を残す
    if (TOWN.g && TOWN.g.parent && !TOWN.pend) {
      const tw = new Set(), grab = (root, set) => root.traverse(o => { const mm = o.material; if (mm) (Array.isArray(mm) ? mm : [mm]).forEach(m => { for (const k in m) { const t = m[k]; if (t && t.isTexture) set.add(t); } }); });
      grab(TOWN.g, tw);
      const bySrc = new Map(); all.forEach(t => { const a = bySrc.get(t.source); if (a) a.push(t); else bySrc.set(t.source, [t]); });
      bySrc.forEach((ts, src) => { const im = src.data; if (!im || !(im.getContext || im.close) || !im.width || ts[0].userData.lean || ts.some(t => t.userData.src)) return;       // 同じ元を使う画像が全部送られてから手放す（設定違いの写しが後から送られることがあるため）
        if (!ts.some(t => tw.has(t)) || !ts.every(t => { const pr = R.properties.get(t); return pr.__webglTexture && pr.__version === t.version; })) return;   // 街で使っている画像だけ（街にある限り描画用の側は捨てない）
        if (src.__up !== ts.length) { src.__up = ts.length; return; }                    // 送られたのを見てから一巡（4秒）待つ
        ts.forEach(t => { t.userData.lean = 1; }); if (im.getContext) im.width = im.height = 0; else im.close(); });
    }
  }
  function applyVis() {
    ptScene = true;
    const one = S.mode === 'one', hide = one && S.roofOff && !S.walk;
    world.traverse(o => { if (o.userData.roof) o.visible = !hide; if (o.userData.ctx) o.visible = S.mode === 'town' ? !!(o.parent.userData.tw || o.userData.near) : S.ctx && (S.mode === 'one' || !!o.userData.near); if (o.userData.far) o.visible = S.ctx && S.walk && S.mode === 'one'; });
    const n = K.clip.normal, bb = curBB;
    const deep = one && !S.walk && S.cut !== 'off' && S.cut !== 'y' && model(S.bid).userData.all.min.y < -0.5;   // 地下のある建物は、断面で地面も一緒に切って地下を見せる
    [groundMat].concat(Object.values(gmats)).forEach(m => { if ((m.clippingPlanes || []).length !== (deep ? 1 : 0)) { m.clippingPlanes = deep ? [K.clip] : []; m.needsUpdate = true; } });
    if (!one || S.walk || S.cut === 'off' || !bb) { n.set(-1, 0, 0); K.clip.constant = 1e6; }
    else if (S.cut === 'x') { n.set(-1, 0, 0); K.clip.constant = bb.max.x + (bb.min.x - bb.max.x) * S.cutv; }
    else if (S.cut === 'z') { n.set(0, 0, -1); K.clip.constant = bb.max.z + (bb.min.z - bb.max.z) * S.cutv; }
    else { n.set(0, -1, 0); K.clip.constant = bb.max.y + (bb.min.y - bb.max.y) * S.cutv; }
    dirty = true;
  }

  /* ── テーマ空間の名札 ── */
  const labels = $('#labels');
  function drawLabels() {
    labels.textContent = '';
    anchors.forEach(a => {
      const d = K.byId[a.id], bt = el('button', 'tag');
      bt.type = 'button';
      bt.append(el('span', 'tag-code', code(d)), el('span', '', d.name));
      bt.addEventListener('click', () => open(a.id));
      a.el = bt;
      labels.append(bt);
    });
  }
  const v3 = new T.Vector3();
  function moveLabels() {
    const w = stage.clientWidth, h = stage.clientHeight;
    anchors.forEach(a => {
      v3.copy(a.p).project(cam);
      const on = v3.z < 1 && Math.abs(v3.x) < 1.1 && Math.abs(v3.y) < 1.1;
      a.el.style.display = on ? '' : 'none';
      if (on) a.el.style.transform = `translate(-50%,-100%) translate(${((v3.x + 1) / 2) * w}px,${((1 - v3.y) / 2) * h - 8}px)`;
    });
  }

  /* ── 室内を歩く ── */
  const W = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, eye: 1.5, speed: 2 };
  const keys = {}, joy = { x: 0, y: 0 };
  function gotoFloor(i) {
    const f = K.byId[S.bid].floors[i];
    S.floor = i;
    Object.assign(W, { x: f.x, y: f.y, z: f.z, yaw: f.yaw || 0, pitch: f.pitch || 0, eye: f.eye || 1.5 });
    document.querySelectorAll('#floors button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    { const fl = $('#floors'), cur = fl.children[i]; if (cur) fl.scrollTo({ left: cur.offsetLeft - fl.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' }); }
    { const h = $('#walkhelp'); h.classList.remove('gone'); clearTimeout(h._t); h._t = setTimeout(() => h.classList.add('gone'), 6000); }   // 操作の説明は数秒で消す
    solidOn();
    $('#walkhelp').textContent = cols ? '画面をなぞって見回す ／ 左の丸で歩く（W A S D）。階段は歩いて登れます。扉は通り抜けられます' : '画面をなぞって見回す ／ 左の丸で歩く（キーボードは W A S D）';
    dirty = true;
  }
  function setWalk(on) {
    if (on && S.mode !== 'one') { S.mode = 'one'; show(); }
    S.walk = on;
    applyVis();
    stage.classList.toggle('walking', on);
    if (on) {
      const d = K.byId[S.bid], s = curBB.getSize(new T.Vector3());
      W.speed = d.solid ? 1.5 : Math.min(14, Math.max(1.2, Math.max(s.x, s.z) / 9));
      const fl = $('#floors');
      fl.textContent = '';
      d.floors.forEach((f, i) => { const b = el('button', 'chip', f.n); b.type = 'button'; b.addEventListener('click', () => gotoFloor(i)); fl.append(b); });
      gotoFloor(0);
    }
    person.visible = !on && S.mode === 'one';
    applyVis();
    syncUI();
  }
  /* 「作り込み」の建物では人として歩く: 床に足がつき、段差（35cmまで）は登れ、壁・ガラス・家具は抜けられない。扉は通れる */
  const RC = new T.Raycaster(), rv1 = new T.Vector3(), rv2 = new T.Vector3();
  const BODY = 0.2, STEP0 = 0.35; let STEP = STEP0;
  let cols = null, doors = [];
  function solidOn() {
    const d = K.byId[S.bid];
    if (!S.walk || !d.solid) { cols = null; return; }
    const g = model(S.bid);
    cols = []; doors = g.userData.doors || [];
    g.userData.col.forEach(o => { const u = o.userData; if (!u.noCollide && !u.far && (!u.ctx || S.ctx)) cols.push(o); });
  }
  function probe(x, y, z, dx, dy, dz, len) {
    RC.set(rv1.set(x, y, z), rv2.set(dx, dy, dz)); RC.far = len;
    const h = RC.intersectObjects(cols, false);
    return h.length ? h[0] : null;
  }
  const inDoor = (x, z) => doors.find(d => x >= d[0] && x <= d[1] && W.y + 0.9 >= d[2] && W.y + 0.9 <= d[3] && z >= d[4] && z <= d[5]);
  function slide(dx, dz) {                      // 1軸ずつ動かす（ぶつかった軸だけ止めるので、壁に沿って滑る）
    if (!dx && !dz) return;
    const nx = W.x + dx, nz = W.z + dz, cur = inDoor(W.x, W.z), nxt = inDoor(nx, nz);
    const dz_ = cur || nxt, through = dz_ && ((dx && dz_[6] === 'x') || (dz && dz_[6] === 'z'));   // 扉は、通り抜ける向きにだけ素通しする。横へ動くときは普通に壁で止まる
    if (!through) {
      const l = Math.abs(dx + dz) + BODY, sx = Math.sign(dx), sz = Math.sign(dz);
      const m = Math.abs(dx + dz);                // ひざの高さは短く探る（階段の次の次の段を壁と見なさないため）
      if (probe(W.x, W.y + STEP + 0.07, W.z, sx, 0, sz, m + 0.12)) return;
      for (const h of [Math.max(0.95, STEP + 0.2), Math.max(1.5, STEP + 0.4)]) if (probe(W.x, W.y + h, W.z, sx, 0, sz, l)) return;
    }
    W.x = nx; W.z = nz;
  }
  function stepWalk(dt) {
    STEP = STEP0;
    let mx = joy.x, mz = joy.y;
    if (keys.KeyW || keys.ArrowUp) mz -= 1;
    if (keys.KeyS || keys.ArrowDown) mz += 1;
    if (keys.KeyA) mx -= 1;
    if (keys.KeyD) mx += 1;
    if (keys.ArrowLeft) W.yaw += 1.6 * dt;
    if (keys.ArrowRight) W.yaw -= 1.6 * dt;
    const sn = Math.sin(W.yaw), cs = Math.cos(W.yaw), v = W.speed * dt;
    const dx = (-sn * -mz + cs * mx) * v, dz = (-cs * -mz - sn * mx) * v;
    if (!cols) { W.x += dx; W.z += dz; return mx || mz || keys.ArrowLeft || keys.ArrowRight; }
    slide(dx, 0); slide(0, dz);
    const f = probe(W.x, W.y + STEP + 0.1, W.z, 0, -1, 0, 40), gy = f ? f.point.y : 0, y0 = W.y;
    W.y = gy > W.y ? Math.min(gy, W.y + 2.6 * dt) : Math.max(gy, W.y - 6 * dt);
    return mx || mz || keys.ArrowLeft || keys.ArrowRight || Math.abs(W.y - y0) > 1e-4;
  }

  /* ── 入力 ── */
  const ptr = new Map();
  let tapStart = null, pinch = 0, mid = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tapStart = ptr.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    pinch = 0;
  });
  cv.addEventListener('pointermove', e => {
    const p = ptr.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (S.mode === 'town') {
      if (ptr.size === 1) { TP.yaw += dx * 0.005; TP.pitch = Math.max(-0.55, Math.min(1.25, TP.pitch - dy * 0.004)); }
    } else if (S.walk) {
      if (ptr.size === 1) { W.yaw += dx * 0.005; W.pitch = Math.max(-1.4, Math.min(1.4, W.pitch + dy * 0.005)); }
    } else if (ptr.size === 1) {
      if (e.shiftKey || e.buttons === 2) pan(dx, dy);
      else { O.th -= dx * 0.007; O.ph = Math.max(0.05, Math.min(1.53, O.ph - dy * 0.006)); }
    } else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], dist = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinch) { zoom(pinch / dist); pan(m.x - mid.x, m.y - mid.y); }
      pinch = dist; mid = m;
    }
    dirty = true;
  });
  const up = e => {
    ptr.delete(e.pointerId);
    pinch = 0;
    if (tapStart && S.mode === 'space' && !S.walk && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) < 7 && performance.now() - tapStart.t < 450) pick(e);
    tapStart = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { ptr.delete(e.pointerId); pinch = 0; tapStart = null; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); if (S.mode === 'town') TP.dist = Math.max(2.5, Math.min(14, TP.dist * Math.exp(e.deltaY * 0.0012))); else if (!S.walk) zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  function zoom(k) { O.r = Math.max(O.rad * 0.15, Math.min(O.max, O.r * k)); dirty = true; }
  function pan(dx, dy) {
    const k = (O.r * 2 * Math.tan((cam.fov * Math.PI) / 360)) / stage.clientHeight;
    const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), upv = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    O.t.addScaledVector(right, -dx * k).addScaledVector(upv, dy * k);
    O.t.y = Math.max(0, O.t.y);
    dirty = true;
  }
  const ray = new T.Raycaster();
  function pick(e) {
    const r = cv.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, cam);
    const hit = ray.intersectObjects(world.children, true)[0];
    if (!hit) return;
    let o = hit.object;
    while (o && !o.userData.bid) o = o.parent;
    if (o) open(o.userData.bid);
  }
  addEventListener('keydown', e => { if (S.mode === 'town') { keys[e.code] = 1; if (e.code === 'Space') { jump(); e.preventDefault(); } if (e.code.startsWith('Arrow')) e.preventDefault(); } else if (S.walk) { keys[e.code] = 1; if (e.code === 'Escape') setWalk(false); if (e.code.startsWith('Arrow')) e.preventDefault(); } });
  addEventListener('keyup', e => { keys[e.code] = 0; });

  const pad = $('#joy'), knob = $('#knob');
  let joyId = null;
  const joyMove = e => {
    const r = pad.getBoundingClientRect(), m = r.width / 2;
    let x = (e.clientX - r.left - m) / m, y = (e.clientY - r.top - m) / m;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    joy.x = x; joy.y = y;
    knob.style.transform = `translate(${x * m * 0.6}px,${y * m * 0.6}px)`;
  };
  pad.addEventListener('pointerdown', e => { joyId = e.pointerId; pad.setPointerCapture(joyId); joyMove(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === joyId) joyMove(e); });
  const joyEnd = () => { joyId = null; joy.x = joy.y = 0; knob.style.transform = ''; };
  pad.addEventListener('pointerup', joyEnd);
  pad.addEventListener('pointercancel', joyEnd);

  /* ── 画面まわり ── */
  function open(id) {
    const d = K.byId[id];
    if (!d) return;
    S.bid = id; S.theme = d.theme; S.mode = 'one';
    if (S.walk) setWalk(false);
    readTheme(); show(); syncUI();
  }
  function setTheme(id) {
    S.theme = id;
    if (K.byId[S.bid].theme !== id) S.bid = inTheme(id)[0].id;
    if (S.walk) setWalk(false);
    readTheme(); show(); syncUI();
  }
  function setMode(m) {
    if (S.walk) setWalk(false);
    S.mode = m;
    readTheme(); show(); syncUI();
  }
  function syncUI() {
    const d = K.byId[S.bid], th = themeOf(S.theme), one = S.mode === 'one';
    document.querySelectorAll('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === S.mode));
    const tabs = $('#themes');
    tabs.textContent = '';
    K.themes.forEach((t, i) => {
      const b = el('button', 'tab');
      b.type = 'button';
      b.append(el('span', 'tab-code', 'ABCDE'[i]), el('span', '', t.name));
      b.setAttribute('aria-pressed', t.id === S.theme);
      b.addEventListener('click', () => { if (S.mode === 'town') { S.theme = t.id; syncUI(); } else setTheme(t.id); });
      tabs.append(b);
    });
    const list = $('#blist');
    list.textContent = '';
    inTheme(S.theme).forEach(x => {
      const b = el('button', 'chip');
      b.type = 'button';
      b.append(el('span', 'tab-code', code(x)), el('span', '', x.name));
      b.setAttribute('aria-pressed', one && x.id === S.bid);
      b.addEventListener('click', () => (S.mode === 'town' ? travel(x.id) : open(x.id)));
      list.append(b);
    });
    $('#i-code').textContent = one ? 'THEME ' + code(d)[0] + ' / ' + code(d) : 'THEME ' + 'ABCDE'[K.themes.indexOf(th)];
    $('#i-name').textContent = one ? d.name : th.name;
    if (one) {
      const s = model(d.id).userData.bb.getSize(new T.Vector3()), f = n => (n >= 20 ? Math.round(n) : Math.round(n * 10) / 10);
      $('#i-dims').textContent = `模型の大きさ　間口 約${f(s.x)}m ｜ 奥行 約${f(s.z)}m ｜ 高さ 約${f(s.y)}m`;
    } else $('#i-dims').textContent = th.sub;
    $('#detail').hidden = !one;
    $('#tools').hidden = !one;
    $('#spacehint').hidden = one;
    if (one) {
      $('#d-name').textContent = d.name;
      const facts = $('#facts');
      facts.textContent = '';
      [['設計', d.arch], ['年代', d.year], ['所在地', d.place], ['構造', d.struct]].concat(d.facts || []).forEach(([k, v]) => facts.append(el('dt', '', k), el('dd', '', v)));
      const pts = $('#points');
      pts.textContent = '';
      d.points.forEach(p => pts.append(el('li', '', p)));
      if (d.detail) $('#d-name').append(el('span', 'badge', '作り込み'));
      $('#basisbox').hidden = !d.basis;
      const bs = $('#basis');
      bs.textContent = '';
      (d.basis || []).forEach(p => bs.append(el('li', '', p)));
    }
    document.querySelectorAll('#roofseg button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'off') === S.roofOff));
    document.querySelectorAll('#hqseg button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'on') === S.hq));
    $('#hqbox').hidden = !pt;
    $('#ctxbox').hidden = !(one && model(d.id).userData.hasCtx);
    document.querySelectorAll('#ctxseg button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.v === 'on') === S.ctx));
    document.querySelectorAll('#cutseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.cut));
    $('#cutv').disabled = S.cut === 'off';
    $('#cutv').value = Math.round(S.cutv * 100);
    try { if (location.hash.slice(1) !== (one ? d.id : '')) history.replaceState(null, '', one ? '#' + d.id : location.pathname + location.search); } catch (e) { /* 埋め込み先では無視 */ }
    dirty = true;
  }
  $('#modes').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); });
  $('#roofseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.roofOff = b.dataset.v === 'off'; applyVis(); syncUI(); } });
  $('#hqseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.hq = b.dataset.v === 'on'; dirty = true; syncUI(); } });
  $('#ctxseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.ctx = b.dataset.v === 'on'; applyVis(); syncUI(); } });
  $('#cutseg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.cut = b.dataset.v; applyVis(); syncUI(); } });
  $('#cutv').addEventListener('input', e => { S.cutv = e.target.value / 100; applyVis(); });
  $('#enter').addEventListener('click', () => setWalk(true));
  $('#exit').addEventListener('click', () => setWalk(false));
  $('#zin').addEventListener('click', () => zoom(0.8));
  $('#zout').addEventListener('click', () => zoom(1.25));
  $('#zhome').addEventListener('click', () => { O.t.copy(O.home.t); O.r = O.home.r; O.th = 0.65; O.ph = 1.12; dirty = true; });
  $('#ztop').addEventListener('click', () => { O.ph = O.ph < 0.2 ? 1.12 : 0.06; dirty = true; });
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (K.byId[id] && (id !== S.bid || S.mode !== 'one')) open(id); });

  new ResizeObserver(() => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    R.setSize(w, h, false);
    sizePost();
    cam.aspect = w / h;
    if (O.home && !S.walk) { const k = O.r / O.home.r, th = O.th, ph = O.ph, t = O.t.clone(); frame(O.home.t.clone(), O.rad); O.r = O.home.r * k; O.th = th; O.ph = ph; O.t.copy(t); }
    dirty = true;
  }).observe(stage);

  /* ── 仕上げ描画: 操作が止まったら、光の経路を物理的に計算する描画（パストレーシング）を重ねていく。
        使えない端末や断面表示中は、隅の陰（GTAO）をかけた通常描画にする ── */
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const PTMAX = small ? 160 : 500, PTMIN = small ? 24 : 48;
  let post = null, pt = null, dn = null, ptScene = true, ptOn = false, hqAt = 0;
  function initPost() {
    try {
      const comp = new T.EffectComposer(R), ao = new T.GTAOPass(scene, cam, 4, 4);
      comp.addPass(new T.RenderPass(scene, cam));
      ao.output = T.GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.9;
      comp.addPass(ao); comp.addPass(new T.OutputPass()); comp.addPass(new T.SMAAPass(4, 4));
      post = { comp, ao };
      sizePost();
    } catch (e) { post = null; }
    try {
      if (!R.capabilities.isWebGL2 || !T.WebGLPathTracer || TOUCH) throw 0;   // スマホは形の控えを持たないので、光の追跡はしない
      pt = new T.WebGLPathTracer(R);
      pt.bounces = 5;
      pt.filteredGlossyFactor = 0.5;
      pt.tiles.set(small ? 3 : 2, small ? 3 : 2);
      pt.renderScale = small ? 0.6 : 1;
      pt.renderDelay = 0; pt.renderToCanvas = false;
      dn = new T.FullScreenQuad(new T.DenoiseMaterial());
      pt.dynamicLowRes = false;
      pt.rasterizeScene = false;
      pt.textureSize.set(1024, 1024);
    } catch (e) { pt = null; }
  }
  function sizePost() {
    if (!post) return;
    post.comp.setPixelRatio(R.getPixelRatio());
    post.comp.setSize(stage.clientWidth, stage.clientHeight);
  }
  function renderHQ() {
    const k = S.walk ? 1 : Math.min(6, Math.max(1, (O.rad || 8) / 9));
    post.ao.updateGtaoMaterial({ radius: 0.5 * k, distanceExponent: 1, thickness: 1, scale: 1, samples: 16 });
    try { post.comp.render(); } catch (e) { post = null; R.setRenderTarget(null); R.render(scene, cam); }
  }
  const ptStat = $('#ptstat');
  function ptStart() {
    try {
      const fog = scene.fog;
      scene.fog = null; fill.visible = false;
      const lamps = [];                                     // 外から眺めるときは室内の電球を光源から外す（ざらつきが減る）
      if (!S.walk) scene.traverse(o => { if (o.isPointLight && o.visible) { o.visible = false; lamps.push(o); } });
      if (ptScene) { pt.setScene(scene, cam); ptScene = false; } else { pt.updateCamera(); pt.updateLights(); }
      lamps.forEach(o => { o.visible = true; });
      scene.fog = fog; fill.visible = true;
      pt.reset();
      ptOn = true;
    } catch (e) { pt = null; ptOn = false; fill.visible = true; if (post) renderHQ(); }
  }
  function ptStep() {
    try {
      pt.renderSample();
      if (pt.samples >= PTMIN) {                              // ある程度たまってから、ノイズを均して画面に出す（サンプルが増えるほど均しを弱める）
        const m = dn.material, k = Math.min(1, pt.samples / PTMAX);
        m.map = pt.target.texture;
        m.sigma = 4 - 2.5 * k; m.kSigma = 1; m.threshold = 0.12 - 0.09 * k;
        R.setRenderTarget(null);
        dn.render(R);
      }
    } catch (e) { pt = null; ptOn = false; dirty = true; return; }
    if (ptStat) { ptStat.hidden = false; ptStat.textContent = pt.samples >= PTMAX ? '写実描画 完了' : '写実描画 ' + Math.floor((pt.samples / PTMAX) * 100) + '%'; }
    if (pt.samples >= PTMAX) ptOn = false;
  }

  let last = performance.now();

  /* ══ 街を歩く: 23棟を一つの街に置き、分身の人物を後ろから見ながら歩いて回る ══ */
  const TOWN = { built: false, g: new T.Group(), lots: [], blocks: [], roads: [], npcs: [], found: new Set(), got: new Set(), stars: new Set(), homeR: [-58, -38, 8, 24], hm: { size: 0, roof: 0, wall: 0, win: 0, garden: 0, garage: 0 }, own: new Set(), bought: new Set(), yen: 0, items: [], pos: [3, 0, 16], live: false, vy: 0, air: false, indoor: false, ph: 0 };
  const TP = { yaw: 0, pitch: 0.2, dist: 6, d: 6 };

  /* ── 街の時刻と季節: 昼・夕・夜で空と光と灯りを替え、季節で木の色と舞うもの（花びら・落ち葉・雪）を替える ── */
  const FX = { tod: 0, season: 0 };
  try { const v = JSON.parse(localStorage.getItem('kenchiku-fx') || '{}'); FX.tod = v.tod | 0; FX.season = v.season | 0; } catch (e) { /* 保存なし */ }
  const TOD = [
    { n: '昼', bg: null, env: 1, sun: 0xfff1dc, si: 5, dir: null, fill: 1.5, fc: 0xdfe7f0, fog: 0xcfd9e0, ex: 0.62, em: 0, glow: 0 },
    { n: '夕', bg: [[0, '#2b3566'], [0.36, '#7a5a86'], [0.47, '#f0935a'], [0.5, '#ffc77a'], [0.53, '#8a6a70'], [1, '#3a3440']], env: 0.42, sun: 0xff8d4a, si: 3.4, dir: [-0.82, 0.2, 0.42], fill: 0.55, fc: 0xc9b6d6, fog: 0xd9a488, ex: 0.66, em: 1.1, glow: 0.55 },
    { n: '夜', bg: [[0, '#050814'], [0.42, '#0e1630'], [0.5, '#1c2744'], [0.54, '#0b0f1a'], [1, '#07090f']], env: 0.07, sun: 0x9fb6ff, si: 0.55, dir: [0.35, 0.8, 0.45], fill: 0.32, fc: 0x6f86c8, fog: 0x0c121f, ex: 0.78, em: 2.2, glow: 1, stars: 1 }
  ];
  const SEASON = [
    { n: '夏', gr: [1, 1, 1], p: 0 },
    { n: '秋', lc: [[214, 84, 28], [196, 48, 30], [232, 150, 36], [226, 112, 30]], gr: [1.2, 1.02, 0.78], p: 260, pc: 0xd9641f, ps: 0.16, fall: 1.1, sway: 1.6 },
    { n: '冬', lc: [[236, 240, 246], [222, 228, 238]], cc: [[150, 176, 168], [226, 234, 240], [120, 150, 138]], gr: [2.5, 2.6, 2.9], p: 700, pc: 0xffffff, ps: 0.09, fall: 1.5, sway: 0.7 },
    { n: '春', lc: [[250, 190, 208], [255, 214, 226], [244, 168, 192]], gr: [1.05, 1.1, 1], p: 320, pc: 0xffc4d6, ps: 0.1, fall: 0.7, sway: 1.8 }
  ];
  const skyTex = {};
  function gradSky(t) {
    if (skyTex[t.n]) return skyTex[t.n];
    const cv2 = document.createElement('canvas'); cv2.width = 1024; cv2.height = 512;
    const x = cv2.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
    t.bg.forEach(s => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    if (t.stars) { const r = K.texTools.rng(7); for (let i = 0; i < 900; i++) { const a = 0.35 + r() * 0.65, s = r() < 0.92 ? 1 : 2; x.fillStyle = `rgba(${230 + r() * 25 | 0},${235 + r() * 20 | 0},255,${a})`; x.fillRect(r() * 1024, Math.pow(r(), 1.4) * 250, s, s); } x.fillStyle = '#f4f1e2'; x.beginPath(); x.arc(660, 92, 9, 0, 7); x.fill(); }
    const tx = new T.CanvasTexture(cv2); tx.mapping = T.EquirectangularReflectionMapping; tx.colorSpace = T.SRGBColorSpace;
    return (skyTex[t.n] = tx);
  }
  // 葉の絵を、明るさと抜きはそのままに季節の色へ塗り替える（緑の絵に色を掛けても緑が残るため）
  const leaf0 = {}, leafC = {};
  function leafTint(mat, key, cols) {
    if (!leaf0[key]) leaf0[key] = mat.map;
    if (!cols) { if (mat.map !== leaf0[key]) { mat.map = leaf0[key]; mat.needsUpdate = true; } return; }
    const id = key + cols.join();
    if (!leafC[id]) {
      try {
        const im = leaf0[key].image, c2 = document.createElement('canvas'); c2.width = im.width; c2.height = im.height;
        const x = c2.getContext('2d'); x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, c2.width, c2.height), a = d.data, r = K.texTools.rng(5);
        let m = 0, n = 0; for (let i = 0; i < a.length; i += 4) if (a[i + 3] > 40) { m += a[i] + a[i + 1] + a[i + 2]; n++; }
        m = m / (n * 3) || 128;
        const cell = 16, pick = {};
        for (let i = 0; i < a.length; i += 4) {
          if (a[i + 3] < 8) continue;
          const px = (i / 4) % c2.width, py = Math.floor(i / 4 / c2.width), ck = Math.floor(px / cell) + ',' + Math.floor(py / cell);
          const col = pick[ck] || (pick[ck] = cols[Math.floor(r() * cols.length)]), l = Math.min(1.5, (a[i] + a[i + 1] + a[i + 2]) / 3 / m);
          a[i] = Math.min(255, col[0] * l); a[i + 1] = Math.min(255, col[1] * l); a[i + 2] = Math.min(255, col[2] * l);
        }
        x.putImageData(d, 0, 0);
        const t = new T.CanvasTexture(c2); t.colorSpace = leaf0[key].colorSpace; t.anisotropy = 4; t.wrapS = leaf0[key].wrapS; t.wrapT = leaf0[key].wrapT;
        leafC[id] = t;
      } catch (e) { leafC[id] = leaf0[key]; }
    }
    mat.map = leafC[id]; mat.needsUpdate = true;
  }
  let bg0 = null;
  const SUN0 = new T.Vector3();
  function applyFx() {
    const town = S.mode === 'town', t = TOD[town ? FX.tod : 0], se = SEASON[town ? FX.season : 0];
    if (bg0 === null) { bg0 = scene.background; SUN0.copy(SUN); }
    scene.background = t.bg ? gradSky(t) : bg0;
    scene.environmentIntensity = t.env;
    sun.color.set(t.sun); sun.intensity = t.si;
    if (t.dir) SUN.set(t.dir[0], t.dir[1], t.dir[2]).normalize(); else SUN.copy(SUN0);
    fill.color.set(t.fc); fill.intensity = town ? t.fill : 0.55;
    if (scene.fog) scene.fog.color.set(t.fog);
    R.toneMappingExposure = t.ex;
    const sh = K.m('shojip'); sh.emissive.set(0xffb060); sh.emissiveIntensity = t.em;
    if (FX.winA) { FX.winA.emissive.set(0xffc27a); FX.winA.emissiveIntensity = t.em * 0.75; }
    if (FX.glow) { FX.glow.visible = town && t.glow > 0; FX.glow.material.opacity = t.glow * 0.8; }
    if (FX.lamp) FX.lamp.intensity = town && FX.tod === 2 ? 14 : 0;
    if (K.leafMats) { leafTint(K.leafMats.broad, 'b', se.lc); leafTint(K.leafMats.conifer, 'c', se.cc); }
    Object.keys(gmats).forEach(k => { if (/grass/i.test(k)) gmats[k].color.setRGB(se.gr[0], se.gr[1], se.gr[2]); });
    if (!FX.gr0) FX.gr0 = groundMat.color.clone();
    groundMat.color.setRGB(FX.gr0.r * se.gr[0], FX.gr0.g * se.gr[1], FX.gr0.b * se.gr[2]);
    if (FX.pts) { FX.pts.visible = town && se.p > 0; if (se.p) { FX.pts.geometry.setDrawRange(0, se.p); FX.pts.material.color.set(se.pc); FX.pts.material.size = se.ps; } }
    $('#tod').textContent = TOD[FX.tod].n; $('#season').textContent = SEASON[FX.season].n;
    dirty = true;
  }
  function buildFx() {                                  // 灯りのにじみ（加算の光の粒）と、舞うものの粒
    if (FX.pts) return;
    const dot = (soft) => { const c2 = document.createElement('canvas'); c2.width = c2.height = 64; const x = c2.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(soft ? 0.25 : 0.6, soft ? 'rgba(255,255,255,.45)' : 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c2); };
    const L = K.props.lights, gp = new Float32Array(L.length * 3);
    L.forEach((l, i) => gp.set([l[0], l[1], l[2]], i * 3));
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(gp, 3));
    FX.glow = new T.Points(gg, new T.PointsMaterial({ map: dot(1), color: 0xffb873, size: 3.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    FX.glow.frustumCulled = false; FX.glow.userData.keep = 1; TOWN.g.add(FX.glow);
    const N = 700, pp = new Float32Array(N * 3), r = K.texTools.rng(31);
    FX.seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pp[i * 3] = (r() - 0.5) * 44; pp[i * 3 + 1] = r() * 16; pp[i * 3 + 2] = (r() - 0.5) * 44; FX.seed[i] = r() * 6.283; }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    FX.pts = new T.Points(pg, new T.PointsMaterial({ map: dot(0), size: 0.1, sizeAttenuation: true, transparent: true, depthWrite: false, alphaTest: 0.05 }));
    FX.pts.frustumCulled = false; FX.pts.userData.keep = 1; TOWN.g.add(FX.pts);
    FX.lamp = new T.PointLight(0xffc890, 0, 16, 1.6); FX.lamp.userData.keep = 1; TOWN.g.add(FX.lamp);
  }
  function stepFx(dt, now) {
    if (FX.lamp && FX.lamp.intensity) FX.lamp.position.set(W.x, W.y + 2.3, W.z);
    const se = SEASON[FX.season];
    if (!FX.pts || !se.p) return;
    const P = FX.pts.geometry.attributes.position, a = P.array, t = now / 1000;
    FX.pts.position.set(W.x, W.y, W.z);
    for (let i = 0; i < se.p; i++) {
      const k = i * 3, s = FX.seed[i];
      a[k + 1] -= se.fall * (0.7 + (s % 1) * 0.6) * dt;
      a[k] += Math.sin(t * 0.9 + s) * se.sway * dt * 0.5 + 0.35 * dt; a[k + 2] += Math.cos(t * 0.7 + s * 1.7) * se.sway * dt * 0.5;
      if (a[k + 1] < 0) a[k + 1] += 16;
      if (a[k] > 22) a[k] -= 44; else if (a[k] < -22) a[k] += 44;
      if (a[k + 2] > 22) a[k + 2] -= 44; else if (a[k + 2] < -22) a[k + 2] += 44;
    }
    P.needsUpdate = true;
  }
  const saveFx = () => { try { localStorage.setItem('kenchiku-fx', JSON.stringify({ tod: FX.tod, season: FX.season })); } catch (e) { /* 保存できない環境 */ } };

  /* ── わくわくの仕掛け: 効果音（コードで合成）、次の目的地の矢印と光の柱、発見した建物の試験クイズ、走る車 ── */
  let AC = null;
  function sfx(kind, mul, vol) {
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      if (AC.state === 'suspended') AC.resume();
      const N = { pick: [[880, 0, 0.09], [1320, 0.07, 0.12]], star: [[660, 0, 0.1], [880, 0.09, 0.1], [1320, 0.18, 0.22]], find: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.4]], ok: [[784, 0, 0.1], [1175, 0.1, 0.3]], ng: [[220, 0, 0.18], [175, 0.16, 0.3]], jump: [[300, 0, 0.12]],
        step: [[95, 0, 0.045]], land: [[70, 0, 0.12]], talk: [[520, 0, 0.05], [660, 0.06, 0.06]], door: [[180, 0, 0.07], [120, 0.07, 0.1]], lv: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.12], [784, 0.42, 0.08], [1047, 0.5, 0.5]] }[kind] || [];
      const V = vol || (kind === 'step' ? 0.05 : kind === 'land' ? 0.12 : 0.16);
      N.forEach(n => { const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + n[1]; o.type = kind === 'ng' ? 'sawtooth' : kind === 'step' || kind === 'land' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(n[0] * (mul || 1), t); if (kind === 'jump') o.frequency.exponentialRampToValueAtTime(620 * (mul || 1), t + n[2]); if (kind === 'land') o.frequency.exponentialRampToValueAtTime(40, t + n[2]); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(V, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + n[2]); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + n[2] + 0.03); });
    } catch (e) { /* 音が出せない環境 */ }
  }
  /* 成長: 何をしても経験値が入り、段位が上がる。数字が跳ねて出る */
  const RANK = ['見学者', '建築学生', '製図係', '現場見習い', '二級建築士', '設計担当', '主任設計者', '一級建築士', '巨匠'];
  const lvOf = e => Math.min(RANK.length, Math.floor(Math.sqrt(e / 40)) + 1);
  function pop(t, cls) { const e = document.createElement('span'); e.textContent = t; if (cls) e.className = cls; e.style.marginLeft = ((Math.random() - 0.5) * 60) + 'px'; $('#pop').appendChild(e); setTimeout(() => e.remove(), cls ? 2300 : 1050); }
  function lvHud() { const e = TOWN.exp || 0, l = lvOf(e), a = 40 * (l - 1) * (l - 1), b2 = 40 * l * l; $('#t-lv b').textContent = `Lv${l} ${RANK[l - 1]}`; $('#t-yen').textContent = (TOWN.yen || 0).toLocaleString(); $('#t-lv s').style.width = (l >= RANK.length ? 100 : Math.round(100 * (e - a) / (b2 - a))) + '%'; }
  function gain(n, tag, yen) {
    if (TOWN.fx2 > performance.now()) n *= 2;                 // 珈琲の効き目: 経験値2倍
    if (yen) TOWN.yen = (TOWN.yen || 0) + yen;
    const l0 = lvOf(TOWN.exp || 0); TOWN.exp = (TOWN.exp || 0) + n; pop('+' + n + (tag ? ' ' + tag : '') + (yen ? '　¥' + yen : ''));
    const l1 = lvOf(TOWN.exp);
    if (l1 > l0) setTimeout(() => { sfx('lv'); pop(`レベルアップ！ Lv${l1} ${RANK[l1 - 1]}`, 'lv'); }, 500);
    lvHud(); saveTown();
  }
  /* 話す・乗る: いちばん近い相手に合わせて、緑のボタンの中身が変わる */
  function actTarget() {
    if (TOWN.drive) return { k: 'out', t: '車を降りる' };
    if (TOWN.shops && TOWN.shops.some(B => W.x > B[0] && W.x < B[1] && W.z > B[2] && W.z < B[3])) return { k: 'shop', t: '買い物をする' };
    { const H = TOWN.homeR; if (H && W.x > H[0] - 4 && W.x < H[1] + 4 && W.z > H[2] - 5 && W.z < H[3] + 4) return { k: 'home', t: TOWN.hm.size || (TOWN.plan && TOWN.plan.on) ? '我が家を作り変える' : '家を建てる' }; }
    let best = null, bd = 3.6;
    (TOWN.rides || []).forEach(c => { const d = Math.hypot(c.x - W.x, c.z - W.z); if (d < bd) { bd = d; best = { k: 'car', c, t: '車に乗る' }; } });
    if (best) return best;
    bd = 3.2; TOWN.npcs.forEach(n => { const d = Math.hypot(n.f.position.x - W.x, n.f.position.z - W.z); if (d < bd) { bd = d; best = { k: 'npc', n, t: '話しかける' }; } });
    return best;
  }
  function say(name, text) { $('#say-n').textContent = name; $('#say-t').textContent = text; $('#say').hidden = false; clearTimeout(TOWN.sayT); TOWN.sayT = setTimeout(() => { $('#say').hidden = true; }, 6500); }
  function engine(on) {
    try {
      if (on) { if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), f = AC.createBiquadFilter(), g = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = 45; f.type = 'lowpass'; f.frequency.value = 320; g.gain.value = 0.035; o.connect(f); f.connect(g); g.connect(AC.destination); o.start(); TOWN.eng = { o, g }; }
      else if (TOWN.eng) { TOWN.eng.o.stop(); TOWN.eng = null; }
    } catch (e) { TOWN.eng = null; }
  }
  function act() {
    const a = actTarget();
    if (!a) return;
    if (a.k === 'shop') { store(); return; }
    if (a.k === 'home') { homeMenu(); return; }
    if (a.k === 'car') { TOWN.drive = a.c; a.c.v = 0; sfx('door'); engine(true); toast('丸を前に倒すと走る・左右で曲がる。道路の上を走れます'); }
    else if (a.k === 'out') {
      const c = TOWN.drive, sn = Math.sin(c.h), cs = Math.cos(c.h); TOWN.drive = null; engine(false); sfx('door');
      const hitB = (x, z) => TOWN.blocks.some(B => x > B[0] - 0.3 && x < B[1] + 0.3 && z > B[2] - 0.3 && z < B[3] + 0.3);
      const side = [1.7, -1.7].find(e => !hitB(c.x + cs * e, c.z - sn * e)) || 1.7; W.x = c.x + cs * side; W.z = c.z - sn * side;
    } else {
      const n = a.n, f = n.f.position; n.wait = 5; n.f.rotation.y = Math.atan2(W.x - f.x, W.z - f.z); sfx('talk');
      if (n.line) { say(n.name, n.line); actHud(); return; }
      const un = TOWN.lots.filter(L => !TOWN.found.has(L.id)), dir = L => { const dx = L.front[0] - W.x, dz = L.front[1] - W.z; return Math.abs(dz) > Math.abs(dx) ? (dz < 0 ? '北' : '南') : dx > 0 ? '東' : '西'; };
      const fd = TOWN.lots.filter(L => TOWN.found.has(L.id)), rnd = a2 => a2[Math.floor(Math.random() * a2.length)];
      let t;
      if (un.length && Math.random() < 0.6) { const L = rnd(un), d = K.byId[L.id]; t = `${dir(L)}の方へ${Math.round(Math.hypot(L.front[0] - W.x, L.front[1] - W.z) / 10) * 10}mほど行くと「${d.name}」がありますよ。${d.arch}の設計です。`; }
      else if (fd.length) { const d = K.byId[rnd(fd).id]; t = `「${d.name}」はもう見ました？ ${(d.points && rnd(d.points)) || d.arch + 'の設計です。'}`; }
      else t = '光の柱が立っている所に、試験に出る建物がありますよ。';
      say(n.name || '通りの人', t);
      if (!n.told || Date.now() - n.told > 60000) { n.told = Date.now(); gain(8, '聞き込み'); }
    }
    actHud();
  }
  function actHud() { const a = S.mode === 'town' ? actTarget() : null, e = $('#act'); e.hidden = !a; if (a) e.textContent = a.t; }
  /* お金: 歩いて見つけて稼ぎ、店で使う。買った物には効き目があり、全品そろえる楽しみもある */
  const GOODS = [['おにぎり（鮭）', 150, '経験値 +20', () => gain(20, 'ごちそうさま')], ['お茶 500ml', 160, '90秒 足が速くなる', () => { TOWN.fxRun = performance.now() + 90000; }], ['缶珈琲', 130, '90秒 経験値が2倍', () => { TOWN.fx2 = performance.now() + 90000; }], ['アイス（ソーダ）', 180, '90秒 三段ジャンプ', () => { TOWN.fxJump = performance.now() + 90000; }], ['たまごサンド', 280, '経験値 +40', () => gain(40, 'ごちそうさま')], ['カップ麺', 220, '経験値 +30', () => gain(30, 'ごちそうさま')], ['幕の内弁当', 550, '経験値 +90', () => gain(90, 'ごちそうさま')], ['メロンパン', 140, '経験値 +18', () => gain(18, 'ごちそうさま')], ['牛乳 1L', 240, '120秒 高く跳べる', () => { TOWN.fxHigh = performance.now() + 120000; }], ['週刊けんちく', 700, '未発見の建物を1つ地図に出す', () => { const un = TOWN.lots.filter(L => !TOWN.found.has(L.id) && !L.hint); if (un.length) { const L = un[Math.floor(Math.random() * un.length)]; L.hint = 1; toast(`特集は「${K.byId[L.id].name}」。地図に印が付いた`, 1); } else gain(60, '読破'); }]];
  function store() {
    const box = $('#book-l'); box.innerHTML = ''; $('#book-h b').textContent = 'まちかどマート';
    GOODS.forEach((g, i) => { const bt = document.createElement('button'); bt.type = 'button'; bt.innerHTML = `<b></b><span></span><u>¥${g[1]}${TOWN.bought.has(i) ? '　✓' : ''}</u>`; bt.firstChild.textContent = g[0]; bt.children[1].textContent = g[2]; if (TOWN.yen < g[1]) bt.className = 'no';
      bt.addEventListener('click', () => { if (TOWN.yen < g[1]) { sfx('ng'); toast('お金が足りない。街でかけらや見どころを集めよう'); return; } TOWN.yen -= g[1]; const first = !TOWN.bought.has(i); TOWN.bought.add(i); sfx('ok'); pop('−¥' + g[1]); g[3](); if (first && TOWN.bought.size === GOODS.length) setTimeout(() => gain(200, '全品制覇'), 900); lvHud(); saveTown(); store(); });
      box.appendChild(bt); });
    $('#book-s').textContent = `所持金 ¥${(TOWN.yen || 0).toLocaleString()}　買った品 ${TOWN.bought.size}/${GOODS.length}`;
    $('#book').hidden = false;
  }
  /* 自分の家: 稼いだお金で、規模・屋根・外壁・窓・庭・車庫を好きに選んで作り変える。一度買った仕様は、いつでも無料で切り替えられる */
  const HM = {
    size: ['規模', [['売地', 0], ['小屋', 500], ['平屋', 2000], ['二階建て', 4500], ['邸宅', 12000]]],
    roof: ['屋根', [['切妻・瓦', 0], ['切妻・スレート', 600], ['片流れ・金属', 700], ['陸屋根', 800]]],
    wall: ['外壁', [['白い塗り壁', 0], ['板張り', 400], ['黒い板張り', 700], ['煉瓦', 900], ['コンクリート打放し', 1200]]],
    win: ['窓', [['小窓', 0], ['大きな窓', 1000], ['全面ガラス', 2500]]],
    garden: ['庭', [['土のまま', 0], ['芝と生垣・門', 1500], ['石灯籠と木', 2500], ['プール', 5000]]],
    garage: ['車庫', [['なし', 0], ['カーポート', 2000], ['車つき（紺）', 4500], ['車つき（赤）', 4500]]],
  };
  /* 描いて建てる: 敷地を上から見た図面に壁の線を引き、窓と扉を入れ、高さと素材を決めて立ち上げる（積み木ではなく、線から建てる） */
  const segD = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
  const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const polyA = P => { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return Math.abs(a / 2); };
  if (!TOWN.plan) TOWN.plan = { on: 0, walls: [], ops: [], rooms: [], h: 2.7, mat: 0, floor: 0, roof: 1, n: 0 };
  const PE = { mode: 'wall', chain: null, hist: [] };
  // 家具: 実物の寸法（幅×奥行 m）。図面で置き、もう一度押すと90°回る
  const FURN = { bed: ['ベッド', 600, 1.0, 2.0], sofa: ['ソファ', 500, 1.8, 0.85], table: ['食卓と椅子', 700, 1.4, 0.8], kitchen: ['台所', 1500, 2.4, 0.65], shelf: ['本棚', 400, 0.9, 0.3], desk: ['机と椅子', 450, 1.2, 0.6], tv: ['テレビ台', 800, 1.5, 0.4], bath: ['浴槽', 1200, 1.6, 0.8], toilet: ['便器', 600, 0.4, 0.7], plant: ['観葉植物', 200, 0.4, 0.4], lamp: ['床置きの灯り', 300, 0.3, 0.3], stairs: ['階段', 1800, 1.0, 3.6], stairsU: ['折り返し階段', 2400, 2.0, 2.7] };
  const isSt = k => k === 'stairs' || k === 'stairsU';
  function furnish(g, f, H, y0) {
    const q = new T.Group(), b = K.box, cyl = K.cyl, F = FURN[f.k], w = F[2], d = F[3]; q.position.set(f.x, y0 || 0.16, f.z); q.rotation.y = -f.r * Math.PI / 2; g.add(q);
    if (f.k === 'stairs') {                                   // 直階段: 下が -z、上が +z。踏面と側桁と手すり
      const n = Math.ceil(H / 0.19), rise = H / n, run = d / n;
      for (let i = 0; i < n; i++) b(q, w - 0.06, 0.04, run + 0.02, 0, (i + 1) * rise - 0.2, -d / 2 + (i + 0.5) * run, 'oak');
      const ang = Math.atan2(H, d), len = Math.hypot(H, d);
      [-1, 1].forEach(e => { b(q, 0.04, 0.26, len, e * (w / 2 - 0.02), H / 2 - 0.33, 0, 'white', { rx: -ang }); b(q, 0.04, 0.04, len, e * (w / 2 - 0.02), H / 2 + 0.72, 0, 'oakd', { rx: -ang }); for (let i = 1; i < n; i += 3) b(q, 0.025, 0.86, 0.025, e * (w / 2 - 0.02), (i + 0.5) * rise - 0.16, -d / 2 + (i + 0.5) * run, 'dsteel'); });
    }
    else if (f.k === 'stairsU') {                             // 折り返し階段: 左（-x）を奥（+z）へ上がり、踊り場で折り返して右（+x）を手前へ上がる
      const RUN = 1.7, z0 = -d / 2, zl = z0 + RUN, Hh = H / 2, n = Math.ceil(Hh / 0.19), rise = Hh / n, run = RUN / n, ang = Math.atan2(Hh, RUN), len = Math.hypot(Hh, RUN), zm = z0 + RUN / 2;
      for (let i = 0; i < n; i++) { b(q, 0.94, 0.04, run + 0.02, -0.5, (i + 1) * rise - 0.2, z0 + (i + 0.5) * run, 'oak'); b(q, 0.94, 0.04, run + 0.02, 0.5, Hh + (i + 1) * rise - 0.2, zl - (i + 0.5) * run, 'oak'); }
      b(q, 1.98, 0.05, d - RUN, 0, Hh - 0.21, zl + (d - RUN) / 2, 'oak'); [[-0.93, d / 2 - 0.07], [0.93, d / 2 - 0.07], [0, d / 2 - 0.07], [0, zl + 0.05]].forEach(pp => b(q, 0.07, Hh - 0.2, 0.07, pp[0], 0, pp[1], 'white'));
      [-0.98, -0.02].forEach(x => b(q, 0.04, 0.26, len, x, Hh / 2 - 0.33, zm, 'white', { rx: -ang })); [0.02, 0.98].forEach(x => b(q, 0.04, 0.26, len, x, Hh * 1.5 - 0.33, zm, 'white', { rx: ang }));
      b(q, 0.04, 0.04, len, -0.98, Hh / 2 + 0.72, zm, 'oakd', { rx: -ang }); b(q, 0.04, 0.04, len, 0.98, Hh * 1.5 + 0.72, zm, 'oakd', { rx: ang }); b(q, 0.04, 0.04, len, 0, Hh + 0.72 - Hh / 2 + 0.0, zm, 'oakd', { rx: -ang });
      for (let i = 1; i < n; i += 2) { b(q, 0.025, 0.86, 0.025, -0.98, (i + 0.5) * rise - 0.16, z0 + (i + 0.5) * run, 'dsteel'); b(q, 0.025, 0.86, 0.025, 0.98, Hh + (i + 0.5) * rise - 0.16, zl - (i + 0.5) * run, 'dsteel'); }
      b(q, 2.0, 0.04, 0.04, 0, Hh + 0.72, d / 2 - 0.02, 'oakd'); [-0.98, 0.98].forEach(x => { b(q, 0.04, 0.04, d - RUN, x, Hh + 0.72, zl + (d - RUN) / 2, 'oakd'); b(q, 0.025, 0.9, 0.025, x, Hh - 0.16, d / 2 - 0.03, 'dsteel'); });
    }
    else if (f.k === 'bed') { b(q, w, 0.28, d, 0, 0, 0, 'oakd'); b(q, w - 0.06, 0.2, d - 0.1, 0, 0.28, 0, 'white'); b(q, w, 0.75, 0.06, 0, 0, -d / 2 + 0.03, 'oakd'); b(q, 0.6, 0.1, 0.38, 0, 0.48, -d / 2 + 0.35, 'enamel'); b(q, w - 0.04, 0.06, d * 0.6, 0, 0.47, d * 0.17, 'blue'); }
    else if (f.k === 'sofa') { b(q, w, 0.4, d, 0, 0, 0, 'greyd'); b(q, w, 0.45, 0.2, 0, 0.4, -d / 2 + 0.1, 'greyd'); [-1, 1].forEach(e => b(q, 0.18, 0.22, d, e * (w / 2 - 0.09), 0.4, 0, 'greyd')); [-0.4, 0.4].forEach(x => b(q, 0.7, 0.1, d - 0.3, x, 0.4, 0.08, 'grey')); }
    else if (f.k === 'table') { b(q, w, 0.04, d, 0, 0.68, 0, 'oak'); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(p => b(q, 0.05, 0.68, 0.05, p[0] * (w / 2 - 0.06), 0, p[1] * (d / 2 - 0.06), 'oak')); [[-0.35, -1], [0.35, -1], [-0.35, 1], [0.35, 1]].forEach(p => { b(q, 0.4, 0.04, 0.4, p[0], 0.42, p[1] * (d / 2 + 0.25), 'oakd'); b(q, 0.4, 0.42, 0.03, p[0], 0.46, p[1] * (d / 2 + 0.44), 'oakd'); [[-1, -1], [1, 1], [-1, 1], [1, -1]].forEach(l => b(q, 0.03, 0.42, 0.03, p[0] + l[0] * 0.17, 0, p[1] * (d / 2 + 0.25) + l[1] * 0.17, 'oakd')); }); }
    else if (f.k === 'kitchen') { b(q, w, 0.82, d, 0, 0, 0, 'white'); b(q, w + 0.02, 0.04, d + 0.02, 0, 0.82, 0, 'stainless'); b(q, 0.7, 0.02, 0.42, -0.6, 0.845, 0, 'greyd'); cyl(q, 0.015, 0.25, -0.6, 0.86, -0.22, 'chrome', { seg: 6 }); b(q, 0.6, 0.02, 0.5, 0.6, 0.865, 0, 'black'); b(q, w, 0.7, 0.35, 0, 1.45, -d / 2 + 0.18, 'white'); b(q, 0.6, 0.1, 0.5, 0.6, 1.35, -0.05, 'stainless'); }
    else if (f.k === 'shelf') { b(q, w, 1.8, 0.03, 0, 0, -d / 2 + 0.015, 'oakd'); [-1, 1].forEach(e => b(q, 0.03, 1.8, d, e * (w / 2 - 0.015), 0, 0, 'oakd')); for (let i = 0; i < 6; i++) { b(q, w, 0.025, d, 0, i * 0.355, 0, 'oakd'); if (i < 5) for (let x = -w / 2 + 0.06, k = 0; x < w / 2 - 0.08; k++) { const t = 0.025 + ((k * 7 + i * 3) % 4) * 0.01; b(q, t, 0.2 + ((k + i) % 3) * 0.035, d - 0.08, x + t / 2, i * 0.355 + 0.025, 0.02, ['red', 'blue', 'ochre', 'green', 'white', 'greyd'][(k + i * 2) % 6]); x += t + 0.004; } } }
    else if (f.k === 'desk') { b(q, w, 0.03, d, 0, 0.7, 0, 'oak'); [-1, 1].forEach(e => b(q, 0.03, 0.7, d, e * (w / 2 - 0.02), 0, 0, 'oak')); b(q, 0.34, 0.22, 0.02, 0, 0.83, -0.12, 'black'); b(q, 0.16, 0.1, 0.1, 0, 0.73, -0.12, 'greyd'); b(q, 0.42, 0.05, 0.42, 0, 0.42, d / 2 + 0.3, 'greyd'); b(q, 0.42, 0.45, 0.04, 0, 0.5, d / 2 + 0.5, 'greyd'); cyl(q, 0.03, 0.42, 0, 0, d / 2 + 0.3, 'chrome', { seg: 6 }); }
    else if (f.k === 'tv') { b(q, w, 0.4, d, 0, 0, 0, 'oakd'); b(q, 1.2, 0.68, 0.04, 0, 0.5, 0, 'black'); b(q, 1.14, 0.62, 0.01, 0, 0.53, 0.024, 'blackst').material = FX.winA; b(q, 0.3, 0.1, 0.2, 0, 0.4, 0, 'black'); }
    else if (f.k === 'bath') { b(q, w, 0.55, d, 0, 0, 0, 'white'); b(q, w - 0.16, 0.02, d - 0.16, 0, 0.5, 0, 'water'); cyl(q, 0.015, 0.2, w / 2 - 0.1, 0.55, 0, 'chrome', { seg: 6 }); }
    else if (f.k === 'toilet') { b(q, 0.38, 0.38, 0.5, 0, 0, 0.08, 'white'); b(q, 0.4, 0.04, 0.46, 0, 0.38, 0.1, 'enamel'); b(q, 0.4, 0.42, 0.18, 0, 0.36, -0.24, 'white'); }
    else if (f.k === 'plant') { cyl(q, 0.16, 0.32, 0, 0, 0, 'white', { seg: 10 }); cyl(q, 0.02, 0.6, 0, 0.3, 0, 'bark', { seg: 5 }); for (let i = 0; i < 9; i++) b(q, 0.28, 0.02, 0.1, Math.cos(i * 0.7) * 0.14, 0.7 + (i % 4) * 0.13, Math.sin(i * 0.7) * 0.14, 'leaf', { rx: 0.5 - (i % 3) * 0.4 }).rotation.y = i * 0.7; }
    else if (f.k === 'lamp') { cyl(q, 0.13, 0.02, 0, 0, 0, 'black', { seg: 10 }); cyl(q, 0.012, 1.4, 0, 0, 0, 'black', { seg: 5 }); cyl(q, 0.17, 0.26, 0, 1.36, 0, 'shojip', { seg: 12 }); const l = new T.PointLight(0xffd9a0, 5, 7, 1.6); l.position.set(f.x, 1.6, f.z); g.parent.add(l); }
  }
  const planCost = P => Math.round((P.furn || []).reduce((s2, f) => s2 + FURN[f.k][1], 0) + P.walls.reduce((s2, w) => { const e2 = (u, v) => u[0] === v[0] && u[1] === v[1], rs = w.f ? [] : P.rooms.filter(R => R.some((u, i2) => { const v = R[(i2 + 1) % R.length]; return (e2(u, w.a) && e2(v, w.b)) || (e2(u, w.b) && e2(v, w.a)); })), one = rs.length && rs.every(R => (P.lo || []).includes(R.map(q2 => q2.join(',')).join(';'))); return s2 + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * P.h * (one ? 1 : P.st || 1) * 25; }, 0) + P.ops.reduce((s2, o) => s2 + (o.k === 'win' ? 150 : 200), 0) + P.rooms.reduce((s2, R) => s2 + polyA(R) * (P.roof ? 70 : 30), 0));
  // 歩道橋の歩く面の高さ（面がなければ null）: 橋の上は 5.3、階段は坂
  function bridgeS(x, z) {
    for (const Bd of TOWN.bridges || []) { const dz = z - Bd.zc; if (Math.abs(x) > Bd.hw) continue;
      if (Math.abs(dz) < 1.14) return 5.3;
      if (dz >= 1.14 && dz < 6.85 && Math.abs(Math.abs(x) - (Bd.hw - 1)) < 0.92) return Math.max(0.08, Math.min(5.3, 4.71 - ((dz - 1.36) / 0.3) * 0.272)); }
    return null;
  }
  function homeY(x, z, y) {                                  // 描いた家の床の高さ: 階段は坂、2階は床
    if (!TOWN.plan || !TOWN.plan.on || !TOWN.h2) return 0;
    for (const S2 of TOWN.stairs || []) { const ax = x - S2.x, az = z - S2.z, t = (ax * S2.dx + az * S2.dz) / S2.L + 0.5, e = Math.abs(-ax * S2.dz + az * S2.dx); if (e < S2.W / 2 + 0.1 && t > -0.03 && t < 1.03) { if (!S2.u) return Math.max(0, Math.min(1, t)) * TOWN.h2; const xl = ax * S2.dz - az * S2.dx, zl = (t - 0.5) * S2.L, zt = -S2.L / 2 + 1.7, k = Math.max(0, Math.min(1, (zl + S2.L / 2) / 1.7)); return zl > zt ? TOWN.h2 / 2 : xl < 0 ? k * TOWN.h2 / 2 : (2 - k) * TOWN.h2 / 2; } }
    return y > TOWN.h2 - 1.1 && TOWN.roomsAll && TOWN.roomsAll.some(R => inPoly(x, z, R)) ? TOWN.h2 : 0;
  }
  function buildPlan(q, cx, cz) {
    const P = TOWN.plan, WM = ['white', 'boards', 'blackst', 'brick', 'concF'][P.mat], FM = ['floorwood', 'tile', 'tatami', 'conc'][P.floor], st = P.st || 1, hs = P.h, h = P.h * st, TH = 0.15, segs = [], YB = hs + 0.12;
    const rk = R => R.map(p2 => p2.join(',')).join(';'), LO = new Set(st > 1 ? P.lo || [] : []), isLo = R => LO.has(rk(R)), eq = (u, v) => u[0] === v[0] && u[1] === v[1];   // 2階建てでも平屋のままにする部屋
    const matOf = n => K.box(new T.Group(), 1, 1, 1, 0, 0, 0, n).material;
    P.walls.forEach(w => {
      const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz); if (L < 0.1) return;
      const up = w.f ? 1 : 0, yb = up ? YB + 0.12 : 0.1, wm = up ? 'white' : WM, rs = up ? [] : P.rooms.filter(R => R.some((u, i2) => { const v = R[(i2 + 1) % R.length]; return (eq(u, w.a) && eq(v, w.b)) || (eq(u, w.b) && eq(v, w.a)); })), hw = rs.length && rs.every(isLo) ? hs : h, stw = hw < h ? 1 : st; if (up && (st < 2 || (PE.on && !PE.fl))) return;   // 2階だけの間仕切り
      const wg = new T.Group(); wg.position.set(w.a[0], 0, w.a[1]); wg.rotation.y = -Math.atan2(dz, dx); q.add(wg);
      const ops = P.ops.filter(o => o.w === w.id && !(up && o.k === 'win')).map(o => { const wd = o.k === 'win' ? 1.6 : 0.9, c = Math.max(wd / 2 + 0.15, Math.min(L - wd / 2 - 0.15, o.t * L)); return { k: o.k, s0: c - wd / 2, s1: c + wd / 2 }; }).filter(o => o.s1 - o.s0 < L - 0.2).sort((a2, b2) => a2.s0 - b2.s0);
      let s0 = -TH / 2; const piece = (a2, b2, y0, y1, m) => { if (b2 - a2 > 0.01 && y1 - y0 > 0.01) K.box(wg, b2 - a2, y1 - y0, up ? 0.1 : TH, (a2 + b2) / 2, y0, 0, m || wm); }, W2 = s => [cx + w.a[0] + (dx / L) * s, cz + w.a[1] + (dz / L) * s];
      const solid = (a2, b2) => { if (b2 - a2 > 0.05) { const A = W2(Math.max(0, a2)), B2 = W2(Math.min(L, b2)); segs.push(up ? [A[0], A[1], B2[0], B2[1], 2] : [A[0], A[1], B2[0], B2[1]]); } };
      let last = -1;
      ops.forEach(o => { if (o.s0 < last) return; last = o.s1; piece(s0, o.s0, yb, hw, wm); solid(s0, o.s0);
        if (o.k === 'win') { let y0 = 0.1; for (let k = 0; k < stw; k++) { const sill = 0.9 + k * hs, head = Math.min(2.2, hs - 0.25) + k * hs; piece(o.s0, o.s1, y0, sill); y0 = head; K.box(wg, o.s1 - o.s0, head - sill, 0.03, (o.s0 + o.s1) / 2, sill, 0, 'glass'); [sill - 0.03, head - 0.03].forEach(y => K.box(wg, o.s1 - o.s0 + 0.06, 0.06, TH + 0.06, (o.s0 + o.s1) / 2, y, 0, 'white')); K.box(wg, 0.04, head - sill, 0.05, (o.s0 + o.s1) / 2, sill, 0, 'white'); } piece(o.s0, o.s1, y0, hw); solid(o.s0, o.s1); }
        else { const head = Math.min(yb + 1.95, hw - 0.2); piece(o.s0, o.s1, head, hw); if (stw > 1 && !up) { const A2 = W2(o.s0), B3 = W2(o.s1); segs.push([A2[0], A2[1], B3[0], B3[1], 2]); } [o.s0, o.s1].forEach(x => K.box(wg, 0.06, head - yb + 0.1, TH + 0.06, x, yb, 0, 'oakd')); K.box(wg, 0.04, head - yb + 0.05, o.s1 - o.s0 - 0.08, o.s0 + 0.05, yb + 0.02, (o.s1 - o.s0) / 2, 'oakd'); }
        s0 = o.s1; });
      piece(s0, L + TH / 2, yb, hw, wm); solid(s0, L);
    });
    const slab = (R, y, th, m, grow, holes) => { const sh = new T.Shape(); R.forEach((p2, i) => (i ? sh.lineTo(p2[0], p2[1]) : sh.moveTo(p2[0], p2[1])));
      (holes || []).forEach(S2 => { const hp = new T.Path(), c = (t, e) => [S2.lx + S2.dx * (t - 0.5) * S2.L - S2.dz * e * (S2.W / 2 + 0.05), S2.lz + S2.dz * (t - 0.5) * S2.L + S2.dx * e * (S2.W / 2 + 0.05)]; [c(S2.u ? 0 : 0.12, -1), c(S2.u ? 1 : 1.02, -1), c(S2.u ? 1 : 1.02, 1), c(S2.u ? 0 : 0.12, 1)].forEach((p2, i) => (i ? hp.lineTo(p2[0], p2[1]) : hp.moveTo(p2[0], p2[1]))); sh.holes.push(hp); }); const geo = new T.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false }); geo.rotateX(Math.PI / 2); const me = new T.Mesh(geo, matOf(m)); me.position.y = y; me.castShadow = me.receiveShadow = true; if (grow) { const c = R.reduce((a2, p2) => [a2[0] + p2[0] / R.length, a2[1] + p2[1] / R.length], [0, 0]); me.scale.set(grow, 1, grow); me.position.x = c[0] * (1 - grow); me.position.z = c[1] * (1 - grow); } q.add(me); };
    const Y2 = hs + 0.12, stairs = [];
    (P.furn || []).forEach(f => { if (!isSt(f.k)) return; const ry = -f.r * Math.PI / 2, dx = Math.sin(ry), dz = Math.cos(ry), u = f.k === 'stairsU' ? 1 : 0; stairs.push({ x: cx + f.x, z: cz + f.z, lx: f.x, lz: f.z, dx, dz, L: u ? 2.7 : 3.6, W: u ? 2.0 : 1.0, H: Y2 - 0.16, u }); });
    TOWN.stairs = stairs; TOWN.h2 = st > 1 ? Y2 : 0;
    P.rooms.forEach((R, ri) => {
      const lo = isLo(R), hR = lo ? hs : h; slab(R, 0.16, 0.14, FM); if (st > 1 && !lo && (!PE.on || PE.fl)) slab(R, Y2, 0.14, FM, 0, stairs.filter(S2 => inPoly(S2.lx, S2.lz, R)));
      const xs = R.map(p2 => p2[0]), zs = R.map(p2 => p2[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), c = R.reduce((a2, p2) => [a2[0] + p2[0] / R.length, a2[1] + p2[1] / R.length], [0, 0]);
      if (PE.on) { /* 建築中は屋根を外す */ }
      else if (P.roof === 1) { slab(R, hR + 0.25, 0.2, 'white', 1.06); slab(R, hR + 0.3, 0.04, 'grey', 0.96); }
      else if (P.roof > 1) { slab(R, hR + 0.12, 0.06, 'white');                // 棟は長い辺の向き。妻壁は外壁の材料、その上に軒の出た屋根板。4=寄棟、5=片流れ
        const alongX = x1 - x0 >= z1 - z0, L = alongX ? x1 - x0 : z1 - z0, S = alongX ? z1 - z0 : x1 - x0, rm = P.roof === 3 ? 'slate' : P.roof === 5 ? 'roofsteel' : 'kawara';
        const adj = (ax, v, a0, a1) => P.rooms.some((O, oi) => { if (oi === ri) return false; const ox = O.map(p2 => p2[ax]), oz = O.map(p2 => p2[1 - ax]), o0 = Math.min(...ox), o1 = Math.max(...ox); return o0 < v + 0.3 && o1 > v - 0.3 && Math.min(a1, Math.max(...oz)) - Math.max(a0, Math.min(...oz)) > 0.3; });   // その辺に別の部屋が接していれば軒を出さない
        const OV = 0.55, ov = { x0: adj(0, x0, z0, z1) ? 0.04 : OV, x1: adj(0, x1, z0, z1) ? 0.04 : OV, z0: adj(1, z0, x0, x1) ? 0.04 : OV, z1: adj(1, z1, x0, x1) ? 0.04 : OV };
        const ex0 = alongX ? ov.x0 : ov.z1, ex1 = alongX ? ov.x1 : ov.z0, ez0 = alongX ? ov.z0 : ov.x0, ez1 = alongX ? ov.z1 : ov.x1, th = 0.09;
        const g2 = new T.Group(); g2.position.set((x0 + x1) / 2, hR + 0.1, (z0 + z1) / 2); g2.rotation.y = alongX ? 0 : Math.PI / 2; q.add(g2);
        if (P.roof === 4) { const hh = Math.max(0.9, S * 0.2); K.roof(g2, L + ex0 + ex1, S + ez0 + ez1, hh, (ex1 - ex0) / 2, 0, (ez1 - ez0) / 2, rm, { roof: 0, tw: Math.max(0.5, L - S), td: 0 }); }
        else if (P.roof === 5) { const hh = Math.max(0.7, S * 0.2), a = (L + TH) / 2, b2 = (S + TH) / 2, an = Math.atan(hh / S), run = S + ez0 + ez1;
          K.frust(g2, [[-a, 0, -b2], [a, 0, -b2], [a, 0, b2], [-a, 0, b2]], [[-a, 0.02, -b2], [a, 0.02, -b2], [a, hh, b2], [-a, hh, b2]], WM, { roof: 0 });
          K.box(g2, L + ex0 + ex1, th, run / Math.cos(an), (ex1 - ex0) / 2, hh / 2 + Math.tan(an) * (ez1 - ez0) / 2 + 0.07 - th / 2, (ez1 - ez0) / 2, rm, { rx: -an }); }
        else { const hh = Math.max(0.9, S * 0.24), an = Math.atan(hh / (S / 2)); K.roof(g2, L + TH, S + TH, hh, 0, 0, 0, WM, { roof: 0 });
          [[-1, ez0], [1, ez1]].forEach(sd => { const run = S / 2 + sd[1]; K.box(g2, L + ex0 + ex1, th, run / Math.cos(an) + 0.06, (ex1 - ex0) / 2, hh - Math.tan(an) * run / 2 + 0.07 - th / 2, sd[0] * run / 2, rm, { rx: sd[0] * an }); });
          K.box(g2, L + ex0 + ex1, 0.07, 0.32, (ex1 - ex0) / 2, hh + 0.09, 0, P.roof === 3 ? 'greyd' : 'slate'); } }
      if (st > 1 && !lo && P.roof && ri < 4 && !PE.on) { const l2 = new T.PointLight(0xfff1dc, 8, 11, 1.5); l2.position.set(c[0], h - 0.3, c[1]); q.parent.add(l2); }
      if (P.roof && ri < 4 && !PE.on) { const cy = (st > 1 ? hs - 0.1 : h) + 0.02; K.cyl(q, 0.22, 0.05, c[0], cy - 0.05, c[1], 'shojip', { seg: 14 }); const l = new T.PointLight(0xfff1dc, 9, 11, 1.5); l.position.set(c[0], cy - 0.3, c[1]); q.parent.add(l); }
    });
    (P.furn || []).forEach(f => { if (f.f && (st < 2 || (PE.on && !PE.fl))) return; furnish(q, f, Y2 - 0.16, f.f ? Y2 : 0.16); if (isSt(f.k)) return; const fl2 = f.f ? 2 : 1; const F = FURN[f.k], w2 = (f.r % 2 ? F[3] : F[2]) / 2, d2 = (f.r % 2 ? F[2] : F[3]) / 2; if (F[2] * F[3] > 0.5) segs.push([cx + f.x - w2 + 0.3, cz + f.z, cx + f.x + w2 - 0.3, cz + f.z, fl2], [cx + f.x, cz + f.z - d2 + 0.3, cx + f.x, cz + f.z + d2 - 0.3, fl2]); });
    stairs.forEach(S2 => { const c = (t, e) => [S2.x + S2.dx * (t - 0.5) * S2.L - S2.dz * e * S2.W / 2, S2.z + S2.dz * (t - 0.5) * S2.L + S2.dx * e * S2.W / 2];
      if (S2.u) {                                              // 折り返し階段: 外周は閉じ、上り口（1階・左半分）と下り口（2階・右半分）だけ開ける
        const cl = (t, e) => [S2.lx + S2.dx * (t - 0.5) * S2.L - S2.dz * e * S2.W / 2, S2.lz + S2.dz * (t - 0.5) * S2.L + S2.dx * e * S2.W / 2], ry = Math.atan2(S2.dx, S2.dz), tD = 1.7 / S2.L;
        if (!PE.on && st > 1) { const rail = (pc, len, r) => { K.box(q, 0.04, 0.04, len, pc[0], Y2 + 0.95, pc[1], 'oakd', { ry: r }); K.box(q, 0.02, 0.02, len, pc[0], Y2 + 0.5, pc[1], 'dsteel', { ry: r }); const nn = Math.ceil(len / 0.9); for (let k = 0; k <= nn; k++) { const u = (k / nn - 0.5) * (len - 0.04); K.box(q, 0.03, 0.95, 0.03, pc[0] + Math.sin(r) * u, Y2 + 0.475, pc[1] + Math.cos(r) * u, 'dsteel'); } };
          [-1.07, 1.07].forEach(e => rail(cl(0.5, e), S2.L, ry)); rail(cl(1.02, 0), S2.W + 0.14, ry + Math.PI / 2); rail(cl(0, 0.5), S2.W / 2, ry + Math.PI / 2); }
        [-1, 1].forEach(e => segs.push([...c(0, e), ...c(1, e)])); segs.push([...c(1, -1), ...c(1, 1)], [...c(0, 0), ...c(tD, 0)], [...c(0, -1), ...c(0, 0), 1], [...c(0, 0), ...c(0, 1), 2]); return; }
      if (!PE.on && st > 1) { const ry = Math.atan2(S2.dx, S2.dz), L2 = S2.L * 0.9, mt = 0.57 - 0.5, rail = (lx, lz, len, r) => { K.box(q, 0.04, 0.04, len, lx, Y2 + 0.95, lz, 'oakd', { ry: r }); K.box(q, 0.02, 0.02, len, lx, Y2 + 0.5, lz, 'dsteel', { ry: r }); for (let k = 0; k <= Math.ceil(len / 0.9); k++) { const u = (k / Math.ceil(len / 0.9) - 0.5) * (len - 0.04); K.box(q, 0.03, 0.95, 0.03, lx + Math.sin(r) * u, Y2 + 0.475, lz + Math.cos(r) * u, 'dsteel'); } };
      [-1, 1].forEach(e => rail(S2.lx + S2.dx * mt * S2.L - S2.dz * e * (S2.W / 2 + 0.07), S2.lz + S2.dz * mt * S2.L + S2.dx * e * (S2.W / 2 + 0.07), L2, ry));
      rail(S2.lx + S2.dx * (0.12 - 0.5) * S2.L, S2.lz + S2.dz * (0.12 - 0.5) * S2.L, S2.W + 0.14, ry + Math.PI / 2); segs.push([...c(0.12, -1), ...c(0.12, 1), 2]); } [-1, 1].forEach(e => segs.push([...c(0, e), ...c(1, e)])); segs.push([...c(1, -1), ...c(1, 1), 1]); });   // 階段の横からは入れない。上の端は1階側からは壁
    TOWN.segs = segs; TOWN.roomsAll = P.rooms.filter(R => !isLo(R)).map(R => R.map(p2 => [cx + p2[0], cz + p2[1]])); TOWN.roomsW = P.roof && !PE.on ? P.rooms.map(R => R.map(p2 => [cx + p2[0], cz + p2[1]])) : null;
  }
  /* 建築モード: 敷地を斜め上から見て、地面を直接押して建てる。下の絵つきパレットで道具と仕様を選ぶ。押した瞬間に建ち、お金が減る */
  const icon = (kind, v) => {
    const c = document.createElement('canvas'); c.width = c.height = 104; const x = c.getContext('2d'), S = 104, rr = (a, b2, w, h, col) => { x.fillStyle = col; x.fillRect(a, b2, w, h); }, circ = (a, b2, r2, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b2, r2, 0, 7); x.fill(); };
    rr(0, 0, S, S, '#dfe5ef');
    if (kind === 'pen') { rr(0, 0, S, S, '#cfe3b4'); x.strokeStyle = '#2b3550'; x.lineWidth = 10; x.lineJoin = 'round'; x.beginPath(); x.moveTo(20, 80); x.lineTo(20, 26); x.lineTo(84, 26); x.stroke(); circ(20, 80, 9, '#e2231a'); circ(84, 26, 7, '#2b3550'); }
    else if (kind === 'mat') { const C = ['#f3f1ea', '#b98a55', '#2b2b2e', '#a5482f', '#b4b6b8'][v]; rr(0, 0, S, S, C); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; if (v === 1 || v === 2) for (let k = 13; k < S; k += 13) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, S); x.stroke(); } if (v === 3) for (let r2 = 0; r2 < 8; r2++) { x.strokeStyle = '#e8d8c8'; x.beginPath(); x.moveTo(0, r2 * 13); x.lineTo(S, r2 * 13); x.stroke(); for (let k = r2 % 2 ? 0 : 13; k < S; k += 26) { x.beginPath(); x.moveTo(k, r2 * 13); x.lineTo(k, r2 * 13 + 13); x.stroke(); } } if (v === 4) for (let a = 26; a < S; a += 52) for (let b2 = 20; b2 < S; b2 += 32) circ(a, b2, 3, 'rgba(0,0,0,.3)'); }
    else if (kind === 'h') { rr(0, 0, S, S, '#cfe3b4'); const hh = 22 + (v - 2.4) * 22; rr(38, 90 - hh, 28, hh, '#2b3550'); x.fillStyle = '#1a1f2b'; x.font = 'bold 24px sans-serif'; x.textAlign = 'center'; x.fillText(v + 'm', S / 2, 26); }
    else if (kind === 'win') { rr(0, 0, S, S, '#f3f1ea'); rr(22, 24, 60, 56, '#fff'); rr(27, 29, 50, 46, '#8fd0f5'); rr(50, 29, 4, 46, '#fff'); rr(27, 50, 50, 4, '#fff'); }
    else if (kind === 'door') { rr(0, 0, S, S, '#f3f1ea'); rr(32, 14, 40, 78, '#7a4a25'); rr(37, 20, 30, 30, '#8f5a30'); rr(37, 56, 30, 30, '#8f5a30'); circ(64, 54, 4, '#ffd23c'); }
    else if (kind === 'floor') { const C = ['#b78654', '#e6e6e0', '#b9c486', '#b4b6b8'][v]; rr(0, 0, S, S, C); x.strokeStyle = 'rgba(0,0,0,.22)'; x.lineWidth = 2; if (v === 0) for (let k = 0; k < S; k += 17) { x.beginPath(); x.moveTo(0, k); x.lineTo(S, k); x.stroke(); x.beginPath(); x.moveTo((k * 3) % S, k); x.lineTo((k * 3) % S, k + 17); x.stroke(); } if (v === 1) for (let k = 26; k < S; k += 26) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, S); x.moveTo(0, k); x.lineTo(S, k); x.stroke(); } if (v === 2) { x.strokeStyle = '#2f3b22'; x.lineWidth = 6; x.strokeRect(3, 3, S - 6, S / 2 - 4); x.strokeRect(3, S / 2 + 1, S - 6, S / 2 - 4); } }
    else if (kind === 'roof' || kind === 'st') { rr(0, 0, S, S, '#bfe0f5'); rr(0, 84, S, 20, '#8fbf6a'); const two = kind === 'st' && v === 2, top = two ? 34 : 54; rr(26, top, 52, 84 - top, '#f3f1ea'); rr(44, 64, 14, 20, '#7a4a25'); if (two) { rr(32, 40, 12, 10, '#8fd0f5'); rr(60, 40, 12, 10, '#8fd0f5'); }
      if (kind === 'st' || v === 1) rr(20, top - 8, 64, 8, '#8d9196'); else if (v === 0) { x.setLineDash([6, 5]); x.strokeStyle = '#555'; x.lineWidth = 3; x.strokeRect(22, top - 6, 60, 6); x.setLineDash([]); } else { x.fillStyle = v === 3 ? '#5e6a78' : v === 5 ? '#7d8690' : '#3b4048'; x.beginPath(); if (v === 4) { x.moveTo(14, top); x.lineTo(36, top - 24); x.lineTo(68, top - 24); x.lineTo(90, top); } else if (v === 5) { x.moveTo(14, top); x.lineTo(14, top - 8); x.lineTo(90, top - 30); x.lineTo(90, top); } else { x.moveTo(14, top); x.lineTo(52, top - 30); x.lineTo(90, top); } x.fill(); } }
    else if (kind === 'del') { rr(0, 0, S, S, '#ffe3e0'); x.strokeStyle = '#e2231a'; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(30, 30); x.lineTo(74, 74); x.moveTo(74, 30); x.lineTo(30, 74); x.stroke(); }
    else if (kind === 'clr') { rr(0, 0, S, S, '#ffe3e0'); rr(32, 36, 40, 50, '#b3372f'); rr(26, 26, 52, 8, '#b3372f'); rr(44, 18, 16, 8, '#b3372f'); [42, 52, 62].forEach(a => rr(a - 2, 44, 4, 34, '#ffe3e0')); }
    else if (kind === 'furn') { rr(0, 0, S, S, '#d9b98a'); const W2 = '#7a4a25';
      if (v === 'bed') { rr(30, 12, 44, 80, W2); rr(34, 16, 36, 72, '#fff'); rr(40, 20, 24, 14, '#dfe5ef'); rr(34, 44, 36, 44, '#3f6fb5'); }
      else if (v === 'sofa') { rr(14, 34, 76, 40, '#5a5f68'); rr(14, 34, 76, 10, '#42464d'); rr(14, 34, 9, 40, '#42464d'); rr(81, 34, 9, 40, '#42464d'); rr(26, 48, 24, 22, '#8d9196'); rr(54, 48, 24, 22, '#8d9196'); }
      else if (v === 'table') { [[30, 16], [58, 16], [30, 74], [58, 74]].forEach(p2 => rr(p2[0], p2[1], 16, 14, W2)); rr(18, 32, 68, 40, '#c99a5e'); }
      else if (v === 'kitchen') { rr(8, 34, 88, 30, '#f3f1ea'); rr(8, 34, 88, 5, '#b9bdc2'); circ(30, 50, 9, '#8d9196'); circ(66, 50, 6, '#222'); circ(82, 50, 6, '#222'); }
      else if (v === 'shelf') { rr(16, 38, 72, 22, W2); ['#e2231a', '#1c6fd1', '#f2b90f', '#2a9d4b', '#fff', '#e2231a', '#1c6fd1'].forEach((c2, k) => rr(20 + k * 9.5, 41, 7, 16, c2)); }
      else if (v === 'desk') { rr(18, 26, 68, 30, '#c99a5e'); rr(40, 30, 24, 14, '#222'); circ(52, 74, 13, '#5a5f68'); }
      else if (v === 'tv') { rr(14, 44, 76, 20, W2); rr(22, 38, 60, 8, '#111'); }
      else if (v === 'bath') { rr(14, 30, 76, 44, '#fff'); x.fillStyle = '#7cc7ee'; x.beginPath(); x.roundRect(22, 37, 60, 30, 12); x.fill(); }
      else if (v === 'toilet') { rr(38, 16, 28, 16, '#fff'); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(52, 56, 16, 24, 0, 0, 7); x.fill(); x.fillStyle = '#cfd6df'; x.beginPath(); x.ellipse(52, 58, 9, 15, 0, 0, 7); x.fill(); }
      else if (v === 'plant') { circ(52, 52, 26, '#2f7d3a'); circ(42, 44, 12, '#49a356'); circ(62, 58, 11, '#49a356'); circ(52, 52, 7, '#fff'); }
      else if (v === 'stairsU') { rr(20, 14, 64, 76, '#c99a5e'); rr(20, 14, 64, 22, '#b98a4e'); rr(50, 36, 4, 54, '#7a4a25'); for (let k = 0; k < 6; k++) { rr(20, 36 + k * 9, 30, 2, '#7a4a25'); rr(54, 36 + k * 9, 30, 2, '#7a4a25'); } x.fillStyle = '#1a1f2b'; x.beginPath(); x.moveTo(35, 44); x.lineTo(43, 58); x.lineTo(27, 58); x.fill(); x.beginPath(); x.moveTo(69, 82); x.lineTo(77, 68); x.lineTo(61, 68); x.fill(); }
      else if (v === 'stairs') { rr(34, 8, 36, 88, '#c99a5e'); for (let k = 0; k < 9; k++) rr(34, 8 + k * 9.8, 36, 2, '#7a4a25'); x.fillStyle = '#1a1f2b'; x.beginPath(); x.moveTo(52, 20); x.lineTo(62, 36); x.lineTo(42, 36); x.fill(); }
      else if (v === 'lamp') { circ(52, 52, 34, 'rgba(255,220,120,.55)'); circ(52, 52, 18, '#ffe9a8'); circ(52, 52, 6, '#222'); } }
    return c;
  };
  const TABS = [
    ['壁', 'wall', () => [{ n: '壁を引く', ic: ['pen'], m: 'wall' }, 0].concat(['白い壁', '板張り', '黒い板', '煉瓦', '打放し'].map((n, i) => ({ n, ic: ['mat', i], set: ['mat', i] })), [0], [2.4, 2.7, 3.5, 5].map(v => ({ n: '高さ', ic: ['h', v], set: ['h', v] })))],
    ['窓・扉', 'win', () => [{ n: '窓', ic: ['win'], m: 'win', p: 150 }, { n: '扉', ic: ['door'], m: 'door', p: 200 }]],
    ['床', null, () => ['板', 'タイル', '畳', 'コンクリート'].map((n, i) => ({ n, ic: ['floor', i], set: ['floor', i] }))],
    ['屋根', null, () => [['陸屋根', 1], ['瓦', 2], ['スレート', 3], ['寄棟', 4], ['片流れ', 5], ['なし', 0]].map(o => ({ n: o[0], ic: ['roof', o[1]], set: ['roof', o[1]] })).concat([0, { n: '平屋', ic: ['st', 1], set: ['st', 1] }, { n: '2階建て', ic: ['st', 2], set: ['st', 2] }, { n: '部屋を平屋に', ic: ['st', 1], m: 'lo' }])],
    ['家具', 'furn', () => Object.keys(FURN).map(k => ({ n: FURN[k][0], ic: ['furn', k], m: 'furn', fk: k, p: FURN[k][1] }))],
    ['消す', 'del', () => [{ n: '押して消す', ic: ['del'], m: 'del' }, { n: '全部消す', ic: ['clr'], act: 'clr' }]],
  ];
  function planDraw() {                                   // 上の帯と、敷地の上の目印（方眼・引いている途中の角）を更新
    if (!PE.on) return;
    const P = TOWN.plan, H = TOWN.homeR, cx = (H[0] + H[1]) / 2, cz = (H[2] + H[3]) / 2;
    $('#bld-coin').textContent = (TOWN.yen || 0).toLocaleString();
    const area = P.rooms.reduce((a, R) => a + polyA(R), 0);
    $('#bld-info').textContent = (area ? `${area.toFixed(1)}㎡・${(area / 1.62).toFixed(1)}畳　` : '') + (PE.fl ? '【2階】' : '') + (PE.chain ? (PE.fl ? '次の角へ。同じ角をもう一度で終わり' : '次の角へ。赤い杭で閉じる') : PE.mode === 'wall' ? (PE.fl ? '床を押して間仕切りを引く' : '地面を押して角を打つ') : PE.mode === 'del' ? '消す物を押す' : PE.mode === 'furn' ? '置く・押して回す' : PE.mode === 'lo' ? '平屋にする部屋を押す（もう一度で戻す）' : '壁を押す');
    if (PE.fx) TOWN.g.remove(PE.fx);
    if ((P.st || 1) < 2) PE.fl = 0; { const fb = $('#bld-fl'); fb.hidden = (P.st || 1) < 2; fb.textContent = PE.fl ? '2階' : '1階'; fb.classList.toggle('on', !!PE.fl); }
    const fx = (PE.fx = new T.Group()); fx.userData.keep = 1; fx.position.set(cx, PE.fl ? P.h + 0.12 + 0.05 : 0.2, cz);
    const pts = []; for (let v = -10; v <= 10; v++) pts.push(v, 0, -8, v, 0, 8); for (let v = -8; v <= 8; v++) pts.push(-10, 0, v, 10, 0, v);
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); fx.add(new T.LineSegments(gg, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })));
    (PE.chain || []).forEach((p2, i) => { const m = new T.Mesh(new T.CylinderGeometry(i ? 0.12 : 0.22, i ? 0.12 : 0.22, i ? 1.2 : 1.8, 10), new T.MeshBasicMaterial({ color: i ? 0xffffff : 0xe2231a })); m.position.set(p2[0], i ? 0.6 : 0.9, p2[1]); fx.add(m); });
    TOWN.g.add(fx);
  }
  function bldTray() {
    const tabs = $('#bld-tabs'), box = $('#bld-items'), P = TOWN.plan; tabs.innerHTML = ''; box.innerHTML = '';
    TABS.forEach((t, i) => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = t[0]; if (i === PE.tab) bt.className = 'on'; bt.addEventListener('click', () => { PE.tab = i; if (t[1]) { PE.mode = t[1]; PE.chain = null; } sfx('step', 3, 0.08); bldTray(); planDraw(); }); tabs.appendChild(bt); });
    TABS[PE.tab][2]().forEach(o => {
      if (!o) { const d = document.createElement('div'); d.className = 'sep'; box.appendChild(d); return; }
      const bt = document.createElement('button'); bt.type = 'button'; bt.appendChild(icon(o.ic[0], o.ic[1])); const nm = document.createElement('b'); nm.textContent = o.n; bt.appendChild(nm); if (o.p) { const pr = document.createElement('i'); pr.textContent = o.p.toLocaleString(); bt.appendChild(pr); }
      if ((o.m && PE.mode === o.m && (!o.fk || PE.fk === o.fk)) || (o.set && (P[o.set[0]] || (o.set[0] === 'st' ? 1 : 0)) === o.set[1])) bt.className = 'on';
      bt.addEventListener('click', () => {
        if (o.m) { PE.mode = o.m; if (o.fk) PE.fk = o.fk; PE.chain = null; sfx('step', 3, 0.08); }
        else if (o.set) { const prev = JSON.stringify(P); P[o.set[0]] = o.set[1]; planPay(prev); }
        else if (o.act === 'clr') { PE.hist.push(JSON.stringify(P)); Object.assign(P, { walls: [], ops: [], rooms: [], furn: [] }); PE.chain = null; buildHome(); sfx('land'); }
        bldTray(); planDraw();
      });
      box.appendChild(bt);
    });
  }
  function planPay(prev) {                                // 変えた分の差額をその場で払う。足りなければ元に戻す
    const P = TOWN.plan, tot = planCost(P), need = Math.max(0, tot - (TOWN.planPaid || 0));
    if (need > TOWN.yen) { Object.assign(P, JSON.parse(prev)); PE.hist.pop(); sfx('ng'); toast(`お金が足りない（あと ${(need - TOWN.yen).toLocaleString()}）。街で稼ごう`); return false; }
    if (need) { TOWN.yen -= need; TOWN.planPaid = tot; pop('−' + need.toLocaleString()); sfx('pick', 0.8); }
    buildHome(); lvHud(); saveTown(); return true;
  }
  function planOpen() { const P = TOWN.plan; if (!P.furn) P.furn = []; P.on = 1; PE.on = 1; PE.fl = 0; PE.chain = null; PE.tab = 0; PE.mode = 'wall'; PE.fk = PE.fk || 'bed'; document.body.classList.add('build'); $('#bld').hidden = false; buildHome(); bldTray(); planDraw(); }
  function planClose() { PE.on = 0; PE.chain = null; if (PE.fx) { TOWN.g.remove(PE.fx); PE.fx = null; } document.body.classList.remove('build'); $('#bld').hidden = true; buildHome(); saveTown(); sfx('lv'); pop('完成！', 'lv'); }
  function planTap(mx, mz) {
    const P = TOWN.plan, prev = JSON.stringify(P), snap = v => Math.round(v * 2) / 2, p2 = [Math.max(-9.5, Math.min(9.5, snap(mx))), Math.max(-7.5, Math.min(7.5, snap(mz)))];
    if (Math.abs(mx) > 10.5 || Math.abs(mz) > 8.5) return;
    const FL = (P.st || 1) > 1 && PE.fl ? 1 : 0;
    const nearW = lim => { let best = null, bd = lim; P.walls.forEach(w => { if ((w.f || 0) !== FL) return; const d = segD(mx, mz, w.a[0], w.a[1], w.b[0], w.b[1]); if (d < bd) { bd = d; best = w; } }); return best; };
    const nf = () => { let bi = -1, bd = 0.8; (P.furn || []).forEach((f, i) => { if ((f.f || 0) !== FL) return; const d = Math.hypot(f.x - mx, f.z - mz); if (d < bd) { bd = d; bi = i; } }); return bi; };
    PE.hist.push(prev); if (PE.hist.length > 40) PE.hist.shift();
    let changed = true;
    if (PE.mode === 'furn') { const i = nf(); if (i >= 0) P.furn[i].r = (P.furn[i].r + 1) % 4; else if (FL && isSt(PE.fk)) { toast('階段は1階に置きます'); changed = false; } else if (FL && !P.rooms.some(R => inPoly(mx, mz, R) && !(P.lo || []).includes(R.map(q2 => q2.join(',')).join(';')))) { toast('2階の床の上に置きます'); changed = false; } else { P.furn.push(FL ? { k: PE.fk, x: Math.round(mx * 4) / 4, z: Math.round(mz * 4) / 4, r: 0, f: 1 } : { k: PE.fk, x: Math.round(mx * 4) / 4, z: Math.round(mz * 4) / 4, r: 0 }); if (isSt(PE.fk) && (P.st || 1) < 2) { P.st = 2; toast('階段を置いたので2階建てにしました'); } } }
    else if (PE.mode === 'wall') {
      if (!PE.chain) { PE.chain = [p2]; changed = false; sfx('step', 3, 0.1); }
      else { const l = PE.chain[PE.chain.length - 1]; if (l[0] === p2[0] && l[1] === p2[1]) { PE.chain = null; changed = false; } else { P.walls.push(FL ? { id: ++P.n, a: l, b: p2, f: 1 } : { id: ++P.n, a: l, b: p2 }); if (p2[0] === PE.chain[0][0] && p2[1] === PE.chain[0][1] && PE.chain.length >= 3) { if (!FL) P.rooms.push(PE.chain.slice()); PE.chain = null; setTimeout(() => sfx('ok'), 120); } else PE.chain.push(p2); } }
    } else if (PE.mode === 'del') {
      const fi = nf(); let bo = -1, bd = 0.9; P.ops.forEach((o, i) => { const w = P.walls.find(q2 => q2.id === o.w); if (!w || (w.f || 0) !== FL) return; const d = Math.hypot(w.a[0] + (w.b[0] - w.a[0]) * o.t - mx, w.a[1] + (w.b[1] - w.a[1]) * o.t - mz); if (d < bd) { bd = d; bo = i; } });
      if (fi >= 0) P.furn.splice(fi, 1); else if (bo >= 0) P.ops.splice(bo, 1); else { const w = nearW(0.8); if (w) { P.walls = P.walls.filter(q2 => q2 !== w); P.ops = P.ops.filter(o => o.w !== w.id); const same = (u, v) => u[0] === v[0] && u[1] === v[1]; P.rooms = P.rooms.filter(R => !R.some((u, i) => { const v = R[(i + 1) % R.length]; return (same(u, w.a) && same(v, w.b)) || (same(u, w.b) && same(v, w.a)); })); } else changed = false; }
      if (changed) sfx('land');
    } else if (PE.mode === 'lo') {                         // 押した部屋を平屋のままにする／2階建てに戻す
      const R = P.rooms.find(R2 => inPoly(mx, mz, R2)), key = R && R.map(q2 => q2.join(',')).join(';'); P.lo = (P.lo || []).filter(k2 => P.rooms.some(R2 => R2.map(q2 => q2.join(',')).join(';') === k2));
      if ((P.st || 1) < 2) { toast('先に「2階建て」を選びます'); changed = false; }
      else if (!R) { toast('部屋の中を押します'); changed = false; }
      else if (P.lo.includes(key)) { P.lo = P.lo.filter(k2 => k2 !== key); toast('この部屋を2階建てに戻しました'); }
      else if ((P.furn || []).some(f => (isSt(f.k) || f.f) && inPoly(f.x, f.z, R))) { toast('階段や2階の家具がある部屋は平屋にできません'); changed = false; }
      else if (P.rooms.length - P.lo.length < 2) { toast('2階のある部屋を1つは残します'); changed = false; }
      else { P.lo.push(key); toast('この部屋を平屋にしました'); }
    } else { const w = nearW(1.0); if (w && w.f && PE.mode === 'win') { toast('2階の間仕切りには扉を付けられます'); changed = false; } else if (w) { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], t = Math.max(0, Math.min(1, ((mx - w.a[0]) * dx + (mz - w.a[1]) * dz) / (dx * dx + dz * dz))); P.ops.push({ w: w.id, t, k: PE.mode }); } else changed = false; }
    if (changed) { const ch = PE.chain; if (!planPay(prev)) PE.chain = ch && ch.length > 1 ? ch.slice(0, -1) : ch; } else PE.hist.pop();
    planDraw();
  }
  { let dn = null; const el = R.domElement;                // 3Dの地面を押した位置を、敷地の座標に直す
    el.addEventListener('pointerdown', e => { dn = [e.clientX, e.clientY]; });
    el.addEventListener('pointerup', e => { if (!PE.on || !dn || Math.hypot(e.clientX - dn[0], e.clientY - dn[1]) > 12) return; const r2 = el.getBoundingClientRect(), v = new T.Vector3(((e.clientX - r2.left) / r2.width) * 2 - 1, -((e.clientY - r2.top) / r2.height) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize(); if (v.y > -0.01) return; const t = ((PE.fl && TOWN.h2 ? TOWN.h2 + 0.05 : 0.2) - cam.position.y) / v.y, H = TOWN.homeR; planTap(cam.position.x + v.x * t - (H[0] + H[1]) / 2, cam.position.z + v.z * t - (H[2] + H[3]) / 2); }); }
  $('#bld-fl').addEventListener('click', () => { PE.fl = PE.fl ? 0 : 1; PE.chain = null; sfx('step', 3, 0.1); buildHome(); planDraw(); });
  $('#bld-undo').addEventListener('click', () => { const h = PE.hist.pop(); if (h) { Object.assign(TOWN.plan, JSON.parse(h), { on: 1 }); PE.chain = null; buildHome(); sfx('step', 2, 0.1); bldTray(); planDraw(); } });
  $('#bld-ok').addEventListener('click', planClose);
  function homeMenu() {
    const box = $('#book-l'); box.innerHTML = ''; $('#book-h b').textContent = '我が家';
    { const bt = document.createElement('button'); bt.type = 'button'; bt.style.cssText = 'grid-column:1/-1;background:#1f8a4c;color:#fff'; bt.innerHTML = '<b>間取りを自分で描いて建てる</b><span>壁を引き、窓と扉を入れ、高さと素材を決める</span>'; bt.addEventListener('click', () => { $('#book').hidden = true; planOpen(); }); box.appendChild(bt);
      if (TOWN.plan && TOWN.plan.on) { const b2 = document.createElement('button'); b2.type = 'button'; b2.style.cssText = 'grid-column:1/-1'; b2.innerHTML = '<b>選ぶだけの家に戻す</b><span>描いた間取りは残ります</span>'; b2.addEventListener('click', () => { TOWN.plan.on = 0; buildHome(); saveTown(); homeMenu(); }); box.appendChild(b2); } }
    Object.keys(HM).forEach(key => { const hd = document.createElement('div'); hd.textContent = HM[key][0]; hd.style.cssText = 'grid-column:1/-1;font-weight:700;font-size:12.5px;color:#b88400;margin-top:4px'; box.appendChild(hd);
      HM[key][1].forEach((o, i) => { const id = key + i, have = !o[1] || TOWN.own.has(id), on = TOWN.hm[key] === i, bt = document.createElement('button'); bt.type = 'button'; bt.innerHTML = '<b></b><u></u>'; bt.firstChild.textContent = (on ? '● ' : '') + o[0]; bt.lastChild.textContent = on ? '選択中' : have ? '持っている（切り替え）' : '¥' + o[1].toLocaleString(); if (!have && TOWN.yen < o[1]) bt.className = 'no'; if (on) bt.style.outline = '2px solid #e0a100';
        bt.addEventListener('click', () => { if (on) return; if (!have) { if (TOWN.yen < o[1]) { sfx('ng'); toast(`あと ¥${(o[1] - TOWN.yen).toLocaleString()} 足りない。建物を見つけたり見どころを回ると貯まる`); return; } TOWN.yen -= o[1]; TOWN.own.add(id); pop('−¥' + o[1].toLocaleString()); gain(Math.round(o[1] / 40), '我が家'); sfx('lv'); } else sfx('ok'); TOWN.hm[key] = i; buildHome(); lvHud(); saveTown(); homeMenu(); });
        box.appendChild(bt); }); });
    $('#book-s').textContent = `所持金 ¥${(TOWN.yen || 0).toLocaleString()}　選ぶとすぐ建て替わります`;
    $('#book').hidden = false;
  }
  function buildHome() {
    const H = TOWN.homeR, M = TOWN.hm, b = K.box, cyl = K.cyl, cx = (H[0] + H[1]) / 2, cz = (H[2] + H[3]) / 2;
    if (TOWN.homeG) TOWN.g.remove(TOWN.homeG);
    const g = (TOWN.homeG = new T.Group()), q = new T.Group(); g.userData.keep = 1; g.position.set(cx, 0, cz); g.rotation.y = Math.PI; g.add(q);
    TOWN.segs = null; TOWN.roomsW = null; TOWN.stairs = null; TOWN.h2 = 0; TOWN.roomsAll = null;
    if (TOWN.plan && TOWN.plan.on) { g.rotation.y = 0; b(q, 19.6, 0.05, 15.6, 0, 0.02, 0, 'grass'); buildPlan(q, cx, cz); K.bake(q); q.updateMatrixWorld(true); batch(q, new T.Box3(new T.Vector3(-99, -99, -99), new T.Vector3(99, 99, 99)), false); TOWN.g.add(g); if (!TOWN.homeB) { TOWN.homeB = [0, 0, 0, 0]; TOWN.blocks.push(TOWN.homeB); } TOWN.homeB[1] = TOWN.homeB[0]; return; }
    const S = [[0, 0, 0, 0], [3.4, 3.0, 2.3, 1], [8.4, 5.8, 2.7, 1], [8.6, 7, 5.6, 2], [13.5, 8, 6.2, 2]][M.size], w = S[0], d = S[1], h = S[2], fl = S[3], bz = -1.5, f = bz + d / 2;
    const WM = ['white', 'boards', 'blackst', 'brick', 'concF'][M.wall], glass = (x, y, z, gw, gh, side) => { const m = side ? b(q, 0.06, gh, gw, x, y, z, 'blackst') : b(q, gw, gh, 0.06, x, y, z, 'blackst'); m.material = FX.winA; if (side) b(q, 0.1, 0.06, gw + 0.14, x, y - 0.06, z, 'white'); else b(q, gw + 0.14, 0.06, 0.1, x, y - 0.06, z, 'white'); };
    b(q, 19, 0.05, 15, 0, 0.02, 0, M.garden ? 'grass' : 'tsuchi');
    if (!M.size) { [[-9, -7], [9, -7], [-9, 7], [9, 7], [0, 7], [0, -7], [-9, 0], [9, 0]].forEach(p => cyl(q, 0.04, 0.9, p[0], 0, p[1], 'wood', { seg: 6 })); [[0, 7, 18, 0.03], [0, -7, 18, 0.03], [-9, 0, 0.03, 14], [9, 0, 0.03, 14]].forEach(r2 => b(q, r2[2], 0.03, r2[3], r2[0], 0.7, r2[1], 'yellow')); cyl(q, 0.05, 1.6, 3, 0, 6, 'wood', { seg: 6 }); b(q, 1.4, 0.8, 0.06, 3, 1.3, 6, 'white'); b(q, 1.0, 0.25, 0.07, 3, 1.75, 6, 'red'); }
    else {
      b(q, w + 0.3, 0.25, d + 0.3, 0, 0, bz, 'concd'); b(q, w, h, d, 0, 0.25, bz, WM);
      const top = h + 0.25;
      if (M.roof < 2) K.roof(q, w + 1.2, d + 1.2, Math.max(0.9, w * 0.2), 0, top, bz, M.roof ? 'slate' : 'kawara', { roof: 0 });
      else if (M.roof === 2) { b(q, w + 1.0, 0.14, d + 1.4, 0, top + d * 0.09, bz, 'roofsteel', { rx: 0.17 }); b(q, w, d * 0.17, 0.1, 0, top, bz - d / 2 + 0.05, WM); }
      else { b(q, w + 0.5, 0.3, d + 0.5, 0, top, bz, 'white'); b(q, w - 0.6, 0.06, d - 0.6, 0, top + 0.3, bz, 'grey'); }
      const dx = w > 5 ? -w / 2 + 1.4 : -0.7; b(q, 0.95, 2.05, 0.08, dx, 0.25, f + 0.03, M.wall === 2 ? 'oak' : 'oakd'); b(q, 0.05, 0.12, 0.05, dx + 0.32, 1.25, f + 0.09, 'stainless'); b(q, 1.5, 0.12, 1.0, dx, 0.1, f + 0.5, 'stone'); b(q, 1.8, 0.08, 1.1, dx, 2.45, f + 0.5, 'white');
      for (let k = 0; k < fl; k++) { const y = 0.25 + k * (h / fl), span = w - (k ? 0.8 : dx + w / 2 + 1.2), c0 = k ? 0 : (dx + 0.8 + w / 2) / 2;
        if (M.win === 0) { const n = Math.max(1, Math.floor(span / 2.2)); for (let i = 0; i < n; i++) glass(c0 - span / 2 + (i + 0.5) * span / n, y + 0.95, f + 0.03, 1.1, 1.0); }
        else if (M.win === 1) glass(c0, y + 0.5, f + 0.03, Math.max(1.2, span - 0.8), 1.7);
        else glass(c0, y + 0.12, f + 0.03, Math.max(1.2, span - 0.3), h / fl - 0.4);
        if (w > 5) [-1, 1].forEach(e => glass(e * (w / 2 + 0.03), y + 0.95, bz, M.win ? 2.6 : 1.3, M.win === 2 ? 1.6 : 1.1, 1));
        if (k) { b(q, span * 0.7, 0.1, 1.1, c0, y - 0.05, f + 0.55, 'concd'); b(q, span * 0.7, 0.9, 0.04, c0, y + 0.05, f + 1.08, 'glass'); } }
      if (M.size === 2) { b(q, w, 0.08, 1.1, 0, 0.3, f + 0.6, 'woodf'); }
    }
    if (M.garden) { [[-9.3, 0, 0.5, 15], [9.3, 0, 0.5, 15], [0, -7.3, 19, 0.5]].forEach(r2 => b(q, r2[2], 1.2, r2[3], r2[0], 0, r2[1], 'leaf')); [[-6.6, 7.3, 5.2], [5.6, 7.3, 7]].forEach(r2 => b(q, r2[2], 1.2, 0.5, r2[0], 0, r2[1], 'leaf')); [-3.6, 1.8].forEach(x => { b(q, 0.35, 1.6, 0.35, x, 0, 7.3, 'granite'); b(q, 0.12, 0.12, 0.12, x, 1.6, 7.3, 'shojip'); }); b(q, 1.3, 0.03, 4, -0.9, 0.05, 5.2, 'stonefloor'); }
    if (M.garden >= 2) { if (K.props.toro) K.props.toro(q, -7.2, 5, 0); try { K.tree(q, -6.5, 2.5, { h: 5.5, lite: 1 }); } catch (e) { /* 木を置けない版 */ } [[-5, 5.6], [-4.3, 4.6], [-5.6, 4.4]].forEach(p => b(q, 0.6, 0.25, 0.5, p[0], 0, p[1], 'rock')); }
    if (M.garden === 3) { b(q, 6.6, 0.12, 3.6, 3.4, 0.02, 4.9, 'stonefloor'); b(q, 5.6, 0.1, 2.6, 3.4, 0.09, 4.9, 'water'); [2.2, 3.4].forEach(x => b(q, 0.7, 0.3, 1.9, x, 0.14, 2.7, 'white')); }
    if (M.garage) { const gx = 7.3, gz = -2; [[-1.6, -2.8], [1.6, -2.8], [-1.6, 2.8], [1.6, 2.8]].forEach(p => cyl(q, 0.06, 2.4, gx + p[0], 0, gz + p[1], 'dsteel', { seg: 6 })); b(q, 3.8, 0.08, 6.2, gx, 2.4, gz, 'roofsteel'); b(q, 3.6, 0.04, 6, gx, 0.03, gz, 'conc'); if (M.garage > 1) K.props.car(q, gx, gz, 0, { col: M.garage === 2 ? 'navy' : 'red', type: 'sedan' }); }
    K.bake(q); q.updateMatrixWorld(true); batch(q, new T.Box3(new T.Vector3(-99, -99, -99), new T.Vector3(99, 99, 99)), false);
    TOWN.g.add(g);
    if (!TOWN.homeB) { TOWN.homeB = [0, 0, 0, 0]; TOWN.blocks.push(TOWN.homeB); }
    const B = TOWN.homeB; B[0] = cx - w / 2; B[1] = cx + w / 2; B[2] = cz - bz - d / 2; B[3] = cz - bz + d / 2; if (!M.size) B[1] = B[0];
  }
  function book() {
    const box = $('#book-l'); box.innerHTML = ''; $('#book-h b').textContent = '建築手帳';
    TOWN.lots.forEach(L => { const d = K.byId[L.id], f = TOWN.found.has(L.id), all = TOWN.items.filter(q => q.kind && q.lot === L), bt = document.createElement('button'); bt.type = 'button';
      if (f) { bt.innerHTML = `<b></b><span></span><u>${TOWN.stars.has(L.id) ? '★' : '☆'} 見どころ ${all.filter(q => q.done).length}/${all.length}</u>`; bt.firstChild.textContent = d.name; bt.children[1].textContent = `${d.arch}・${d.year}`; bt.addEventListener('click', () => { $('#book').hidden = true; travel(L.id); }); }
      else { bt.className = 'no'; bt.innerHTML = '<b>？？？</b><span>まだ見つけていない</span>'; }
      box.appendChild(bt); });
    $('#book-s').textContent = `発見 ${TOWN.found.size}/${TOWN.lots.length}　★ ${TOWN.stars.size}　見つけた建物は押すと行けます`;
    $('#book').hidden = false;
  }
  function quiz(id) {
    const d = K.byId[id], pool = K.list.filter(x => x.id !== id), rr = () => Math.random();
    const kinds = [];
    if (d.arch && d.arch.length > 1 && d.arch !== '—') kinds.push(['この建物の設計者は？', d.arch, x => x.arch]);
    if (d.year) kinds.push(['この建物ができたのは？', d.year, x => x.year]);
    if (d.struct) kinds.push(['この建物の構造は？', d.struct, x => x.struct]);
    if (d.place) kinds.push(['この建物があるのは？', d.place, x => x.place]);
    const kq = kinds[Math.floor(rr() * kinds.length)];
    if (!kq) return;
    const wrong = [...new Set(pool.map(kq[2]).filter(v => v && v !== kq[1] && v !== '—'))].sort(() => rr() - 0.5).slice(0, 2);
    const opts = [kq[1]].concat(wrong).sort(() => rr() - 0.5);
    $('#q-h').textContent = (TOWN.stars.has(id) ? '★ 復習クイズ — ' : '★ 発見クイズ — ') + d.name;
    $('#q-q').textContent = kq[0]; $('#q-r').textContent = '';
    const box = $('#q-a'); box.innerHTML = '';
    opts.forEach(o => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = o; bt.addEventListener('click', () => {
      if (box.dataset.done) return; box.dataset.done = 1;
      const ok = o === kq[1];
      [...box.children].forEach(c => { if (c.textContent === kq[1]) c.className = 'ok'; else if (c === bt) c.className = 'ng'; });
      $('#q-t').className = '';
      if (ok) { const first = !TOWN.stars.has(id), sec = (performance.now() - TOWN.qt0) / 1000, fast = Math.max(0, Math.round(20 - sec * 2.5)); TOWN.qs = (TOWN.qs || 0) + 1; TOWN.stars.add(id); sfx('ok', 1 + Math.min(TOWN.qs, 6) * 0.05); gain((first ? 40 : 10) + fast + 5 * Math.min(TOWN.qs - 1, 5), TOWN.qs > 1 ? TOWN.qs + '連続正解' : fast > 10 ? '早押し' : '', first ? 300 : 30); $('#q-r').textContent = (first ? '正解！ ★を手に入れた。' : '正解！ ') + ((d.points && d.points[0]) || ''); } else { TOWN.qs = 0; sfx('ng'); $('#q-r').textContent = '正しくは「' + kq[1] + '」。近くに来ればまた挑戦できます。'; }
      townHud();
    }); box.appendChild(bt); });
    delete box.dataset.done;
    TOWN.qt0 = performance.now(); const qt = $('#q-t'); qt.className = ''; void qt.offsetWidth; qt.className = 'go';
    $('#quiz').hidden = false;
  }
  function nextTarget() {
    let best = null, bd = 1e9;
    TOWN.lots.forEach(L => { if (TOWN.found.has(L.id)) return; const d = Math.hypot(L.front[0] - W.x, L.front[1] - W.z); if (d < bd) { bd = d; best = L; } });
    const e = $('#t-next');
    if (!best) { e.textContent = TOWN.stars.size < TOWN.lots.length ? `★ ${TOWN.stars.size}/${TOWN.lots.length} — クイズで★を集めよう` : '全制覇！'; return; }
    const dx = best.front[0] - W.x, dz = best.front[1] - W.z, sn = Math.sin(TP.yaw), cs = Math.cos(TP.yaw), f = -sn * dx - cs * dz, rt = cs * dx - sn * dz;
    e.innerHTML = `次の目的地<i style="transform:rotate(${Math.atan2(rt, f).toFixed(2)}rad)">↑</i>${Math.round(bd)}m`;
  }
  function buildGame() {                                 // まだ見つけていない建物に立つ光の柱と、大通りを走る車
    const bm = new T.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });
    TOWN.lots.forEach(L => { const me = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 150, 12, 1, true), bm); me.position.set(L.front[0], 75, L.front[1] + (L.q.n ? -6 : 6)); me.userData.keep = 1; me.visible = !TOWN.found.has(L.id); L.beam = me; TOWN.g.add(me); });
    const AV = 7, ST = 5.5, b = K.box;
    TOWN.rides = [];
    [[-1.75, 24, Math.PI]].concat(DIST.map(D => [AV + 3, D.z + ST - 3.2, Math.PI / 2])).forEach(sp => {
      const g = new T.Group(), q = new T.Group(); K.props.car(q, 0, 0, 0, { col: 'yellow', type: 'sedan' }); b(q, 0.42, 0.16, 0.24, 0, 1.46, -0.45, 'shojip'); K.bake(q); q.updateMatrixWorld(true);
      batch(q, new T.Box3(new T.Vector3(-9, -9, -9), new T.Vector3(9, 9, 9)), false); g.add(q); g.userData.keep = 1; g.position.set(sp[0], 0, sp[1]); g.rotation.y = sp[2]; TOWN.g.add(g);
      TOWN.rides.push({ g, x: sp[0], z: sp[1], h: sp[2], v: 0 });
    });
    lvHud(); buildHome();
    TOWN.cars = [];
    const CC = ['white', 'red', 'blue', 'grey', 'black', 'ochre'], B = TOWN.roads[TOWN.roads.length - 1];
    for (let i = 0; i < 6; i++) {
      const g = new T.Group(), q = new T.Group(); K.props.car(q, 0, 0, 0, { col: CC[i], type: (window.__CARPH ? ['pv', 'kw', 'ps', 'sd', 'bk', 'ht', 'pr', 'kb'] : ['sedan', 'kei', 'van', 'hatch'])[i % (window.__CARPH ? 8 : 4)] }); K.bake(q); q.updateMatrixWorld(true);
      batch(q, new T.Box3(new T.Vector3(-9, -9, -9), new T.Vector3(9, 9, 9)), false); g.add(q); g.userData.keep = 1;
      const dir = i % 2 ? 1 : -1; g.rotation.y = dir > 0 ? 0 : Math.PI;
      TOWN.cars.push({ g, dir, x: dir > 0 ? -1.75 : 1.75, z: B[2] + (B[3] - B[2]) * ((i * 0.37) % 1), sp: 7 + (i % 3) * 1.5, z0: B[2] + 4, z1: B[3] - 4 });
      TOWN.g.add(g);
    }
  }
  function stepGame(dt) {
    if (!TOWN.cars) return;
    TOWN.cars.forEach(c => {
      const ahead = (W.z - c.z) * c.dir, near = Math.abs(W.x - c.x) < 2.2 && ahead > 0 && ahead < 9;       // 人が前にいたら止まる
      c.v = (c.v || 0) + ((near ? 0 : c.sp) - (c.v || 0)) * Math.min(1, dt * 3);
      c.z += c.dir * c.v * dt;
      if (c.z > c.z1) c.z = c.z0; else if (c.z < c.z0) c.z = c.z1;
      c.g.position.set(c.x, 0, c.z); c.g.visible = Math.abs(c.z - W.z) < 240;
    });
    if ((TOWN.nt = (TOWN.nt || 0) + dt) > 0.25) { TOWN.nt = 0; nextTarget(); actHud(); if (TOWN.cells) TOWN.cells.forEach(c => { c.visible = Math.hypot(c.userData.cc[0] - W.x, c.userData.cc[1] - W.z) < (c.userData.det ? (TOUCH ? 150 : 215) : TOUCH ? 265 : 325); }); }
  }
  const DIST = [
    { n: '住宅街', ids: ['sumiyoshi', 'tounoie', 'schroder', 'masuzawa', 'skyhouse'], fill: 'house' },
    { n: '文化・官庁街', ids: ['nmwa', 'smt', 'nakagin', 'kanazawa21', 'cathedral', 'yoyogi'], fill: 'city' },
    { n: '社寺の杜', ids: ['taian', 'ise', 'izumo', 'horyuji', 'nandaimon'], fill: 'tree' },
    { n: '古典の丘公園', ids: ['parthenon', 'pantheon', 'hagia'], fill: 'tree' },
    { n: '郊外の森', ids: ['farnsworth', 'savoye', 'karuizawa', 'fallingwater'], fill: 'forest', wide: 1 }
  ];
  try { const sv = JSON.parse(localStorage.getItem('kenchiku-town') || '{}'); (sv.found || []).forEach(i => TOWN.found.add(i)); (sv.got || []).forEach(i => TOWN.got.add(i)); (sv.stars || []).forEach(i => TOWN.stars.add(i)); TOWN.exp = sv.exp || 0; TOWN.yen = sv.yen || 0; if (sv.plan) TOWN.plan = sv.plan; TOWN.planPaid = sv.planPaid || 0; TOWN.hm = Object.assign({ size: 0, roof: 0, wall: 0, win: 0, garden: 0, garage: 0 }, sv.hm || {}); TOWN.own = new Set(sv.own || []); (sv.bought || []).forEach(i => TOWN.bought.add(i)); } catch (e) { /* 保存が使えない環境では毎回はじめから */ }
  const saveTown = () => { try { localStorage.setItem('kenchiku-town', JSON.stringify({ found: [...TOWN.found], got: [...TOWN.got], stars: [...TOWN.stars], exp: TOWN.exp || 0, yen: TOWN.yen || 0, plan: TOWN.plan, planPaid: TOWN.planPaid || 0, hm: TOWN.hm, own: [...(TOWN.own || [])], bought: [...TOWN.bought] })); } catch (e) { /* 同上 */ } };

  // 人物（ヘルメットをかぶった見学者）。腕と脚は付け根で振れる
  function figure(c) {
    const g = new T.Group(), mat = col => new T.MeshStandardMaterial({ color: col, roughness: 0.8 });
    const part = (geo, m, x, y, z, par) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = true; (par || g).add(me); return me; };
    const skin = mat(0xe2b594), top = mat(c[0]), bot = mat(c[1]);
    part(new T.BoxGeometry(0.36, 0.5, 0.2), top, 0, 1.12, 0);
    part(new T.SphereGeometry(0.115, 14, 10), skin, 0, 1.52, 0);
    if (c[2]) { const h = part(new T.SphereGeometry(0.135, 14, 8, 0, 6.3, 0, 1.6), mat(c[2]), 0, 1.545, 0); h.scale.y = 0.85; part(new T.CylinderGeometry(0.15, 0.15, 0.02, 14), mat(c[2]), 0, 1.545, 0.03); }
    else part(new T.SphereGeometry(0.122, 12, 8, 0, 6.3, 0, 1.5), mat(c[3] || 0x2b2320), 0, 1.535, -0.01);
    const limb = (x, y, len, w, m, foot) => { const p = new T.Group(); p.position.set(x, y, 0); part(new T.BoxGeometry(w, len, w), m, 0, -len / 2, 0, p); if (foot) part(new T.BoxGeometry(w + 0.01, 0.06, 0.22), mat(0x30302e), 0, -len + 0.03, 0.05, p); else part(new T.SphereGeometry(w * 0.55, 8, 6), skin, 0, -len, 0, p); g.add(p); return p; };
    g.userData.L = [limb(-0.1, 0.87, 0.84, 0.13, bot, 1), limb(0.1, 0.87, 0.84, 0.13, bot, 1), limb(-0.235, 1.34, 0.52, 0.09, top), limb(0.235, 1.34, 0.52, 0.09, top)];
    return g;
  }
  const swing = (f, ph, amp) => { const L = f.userData.L, a = Math.sin(ph) * amp; L[0].rotation.x = a; L[1].rotation.x = -a; L[2].rotation.x = -a * 0.8; L[3].rotation.x = a * 0.8; };
  const hero = new T.Group(), HERO = { kind: '', fig: null, amp: 0, run: 0, t: 0 };
  hero.visible = false;
  scene.add(hero);
  /* 人物モデル（Microsoft Rocketbox、MIT）。体は .glb、歩き・立ち姿はモーションキャプチャの動き。
     読めるまでは簡易な人物で歩き、読めたら差し替える。通行人はさらにあとから読む */
  const AV = {}, CLIPS = {}, CROWD = [];
  const gltf = d => new Promise((res, rej) => { const L = new T.GLTFLoader(); if (window.MeshoptDecoder) L.setMeshoptDecoder(window.MeshoptDecoder); L.parse(K.b64(d), '', g => { K.shrinkTex(g.scene, 512); res(g); }, rej); });
  function cloneSkinned(src) {
    const dst = src.clone(true), a = [], b = [];
    src.traverse(o => a.push(o)); dst.traverse(o => b.push(o));
    const map = new Map(a.map((o, i) => [o, b[i]]));
    b.forEach((o, i) => { if (o.isSkinnedMesh) { o.skeleton = new T.Skeleton(a[i].skeleton.bones.map(q => map.get(q)), a[i].skeleton.boneInverses); o.bind(o.skeleton, a[i].bindMatrix); } });
    return dst;
  }
  function mkPerson(root, g, npc) {                     // 骨つきの体に、動きの切り替えを持たせる
    const grp = new T.Group(), mixer = new T.AnimationMixer(root), act = {};
    root.traverse(o => { if (o.isMesh) { o.castShadow = !npc; o.frustumCulled = false; } });
    grp.add(root);
    Object.entries(CLIPS[g + '!'] || {}).forEach(([n, c]) => { act[n] = mixer.clipAction(c); });
    const P = { g: grp, root, gender: g, mixer, act, cur: '' };
    P.play = (n, ts) => {
      if (!act[n]) n = 'idle';
      if (n !== P.cur && act[n]) { act[n].reset().play(); if (act[P.cur]) act[n].crossFadeFrom(act[P.cur], 0.25, false); P.cur = n; }
      if (act[n]) act[n].timeScale = ts || 1;
    };
    grp.userData.person = P;
    P.play('idle');
    mixer.update(0);
    return P;
  }
  // アニメ調の人物（VRM）: 動作データは元の骨格で再生し、毎フレーム姿勢をこちらの骨格へ写す
  const VB = { hips: 'Pelvis', spine: 'Spine', chest: 'Spine1', upperChest: 'Spine2', neck: 'Neck', head: 'Head' };
  [['left', 'L'], ['right', 'R']].forEach(o => Object.assign(VB, { [o[0] + 'Shoulder']: o[1] + ' Clavicle', [o[0] + 'UpperArm']: o[1] + ' UpperArm', [o[0] + 'LowerArm']: o[1] + ' Forearm', [o[0] + 'Hand']: o[1] + ' Hand', [o[0] + 'UpperLeg']: o[1] + ' Thigh', [o[0] + 'LowerLeg']: o[1] + ' Calf', [o[0] + 'Foot']: o[1] + ' Foot', [o[0] + 'Toes']: o[1] + ' Toe0' }));
  const VCH = { UpperArm: 'LowerArm', LowerArm: 'Hand', UpperLeg: 'LowerLeg', LowerLeg: 'Foot', Hand: 'MiddleProximal', Foot: 'Toes' };
  ['left', 'right'].forEach((sd, i) => { VB[sd + 'MiddleProximal'] = 'LR'[i] + ' Finger2'; });
  function mkVrm(scene, a, npc, tint) {
    const g = a.g, grp = new T.Group(), holder = new T.Group(), src = CLIPS[g + '@'].clone(true), mixer = new T.AnimationMixer(src), act = {}, mats = [], faces = [], tc = {};
    holder.add(scene); grp.add(holder);
    scene.traverse(o => { if (o.isMesh) { o.castShadow = !npc; o.frustumCulled = false; if (tint && !Array.isArray(o.material) && /CLOTH/i.test(o.material.name)) { const k0 = o.material.uuid; if (!tc[k0]) { tc[k0] = o.material.clone(); tc[k0].userData.b = tint; } o.material = tc[k0]; } (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (mats.indexOf(m) < 0) { m.toneMapped = false; if (/Body_.*SKIN/i.test(m.name)) { m.polygonOffset = true; m.polygonOffsetFactor = 3; m.polygonOffsetUnits = 3; } mats.push(m); } }); if (o.morphTargetDictionary && o.morphTargetDictionary.EYE_Close !== undefined) faces.push(o); } });
    const wq = (o, top, q) => { const ch = []; for (let p2 = o; p2 && p2 !== top; p2 = p2.parent) ch.push(p2); q.set(0, 0, 0, 1); for (let i = ch.length - 1; i >= 0; i--) q.multiply(ch[i].quaternion); return q; };
    const wpos = o => o.getWorldPosition(new T.Vector3());
    const nodeT = k => scene.getObjectByName(a.hb[k]), nodeS = k => src.getObjectByName(('Bip01 ' + VB[k]).replace(/ /g, '_')) || src.getObjectByName('Bip01 ' + VB[k]);
    grp.updateMatrixWorld(true);
    { const f = nodeT('leftFoot'), t2 = nodeT('leftToes'); if (f && t2 && wpos(t2).z < wpos(f).z) { scene.rotation.y = Math.PI; grp.updateMatrixWorld(true); } }   // 顔の向きを +z にそろえる
    src.updateMatrixWorld(true);
    const GS = +(window.__gs || 1); const bones = [], BK = {}, AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1), qe = new T.Quaternion();
    const add = (k, ax, ang) => { if (BK[k]) BK[k].quaternion.multiply(qe.setFromAxisAngle(ax, ang)); };
    const amp = (k, m) => { const q = BK[k] && BK[k].quaternion; if (!q) return; if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); const h = Math.acos(Math.min(1, q.w)), sn = Math.sin(h); if (sn < 1e-4) return; const h2 = h * m, k2 = Math.sin(h2) / sn; q.set(q.x * k2, q.y * k2, q.z * k2, Math.cos(h2)); };
    Object.keys(VB).forEach(k => {
      const t = nodeT(k), s2 = nodeS(k); if (!t || !s2 || k.endsWith('MiddleProximal')) return;
      const Ws0 = wq(s2, null, new T.Quaternion()), Wt0 = wq(t, grp, new T.Quaternion()), A = new T.Quaternion(), ck = Object.keys(VCH).find(c => k.endsWith(c));
      if (ck) { const kc = k.replace(ck, VCH[ck]), tc = nodeT(kc), sc = nodeS(kc); if (tc && sc) A.setFromUnitVectors(wpos(sc).sub(wpos(s2)).normalize(), wpos(tc).sub(wpos(t)).normalize()); }
      bones.push({ t, s: s2, C: Ws0.invert().multiply(A.invert()).multiply(Wt0) }); BK[k] = t;
    });
    const hipT = nodeT('hips'), hipS = nodeS('hips'), ratio = hipT && hipS ? wpos(hipT).y / wpos(hipS).y : 1, flip = scene.rotation.y ? -1 : 1, q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = new T.Vector3();
    // 走りの腕: 脚と逆の腕を前に、肘を約90度に曲げて前後に振る。骨の向きを体の座標で直接決める
    const ARM = [['left', 1], ['right', -1]].map(([sd, e]) => { const U = nodeT(sd + 'UpperArm'), F = nodeT(sd + 'LowerArm'), H = nodeT(sd + 'Hand'); if (!U || !F || !H) return null; const pu = wpos(U), pf = wpos(F), ph = wpos(H); return { e, U, F, H, WU0: wq(U, grp, new T.Quaternion()), WF0: wq(F, grp, new T.Quaternion()), WH0: wq(H, grp, new T.Quaternion()), dU0: pf.clone().sub(pu).normalize(), dF0: ph.clone().sub(pf).normalize() }; }).filter(Boolean);
    const footL = nodeS('leftFoot'), footR = nodeS('rightFoot'), fa = new T.Vector3(), fb = new T.Vector3(), dU = new T.Vector3(), dF = new T.Vector3(), rU = new T.Quaternion(), rF = new T.Quaternion(), qt = new T.Quaternion(), qp = new T.Quaternion();
    const setW = (b, w, k) => { wq(b.parent, grp, qp).invert(); b.quaternion.slerp(qp.multiply(w), k); };
    const FING = []; ['left', 'right'].forEach(sd => ['Index', 'Middle', 'Ring', 'Little'].forEach(f => ['Proximal', 'Intermediate', 'Distal'].forEach(j => { const b = nodeT(sd + f + j); if (b) FING.push([b, b.quaternion.clone(), sd === 'left' ? 1 : -1]); })));
    const grip = w => { if (Math.abs((P.gw || 0) - w) < 0.01) return; P.gw = w; FING.forEach(F2 => F2[0].quaternion.copy(F2[1]).multiply(qe.setFromAxisAngle(AZ, F2[2] * GS * 1.15 * w))); };
    const runArms = rw => {
      if (!footL || !footR) return; footL.getWorldPosition(fa); footR.getWorldPosition(fb);
      const sw = Math.max(-1, Math.min(1, (fa.z - fb.z) / 0.45)); P.sw = (P.sw === undefined ? sw : P.sw + (sw - P.sw) * 0.5);
      ARM.forEach(A => {
        const t2 = -A.e * P.sw, a2 = -0.22 + 0.7 * t2, f2 = 1.38 + 0.87 * t2;          // 上腕は前25度〜後ろ43度。手は前であごの高さ、後ろで腰の後ろ（肘は前で締まり後ろで開く）
        dU.set(A.e * (0.2 + 0.14 * Math.max(0, -t2)), -Math.cos(a2), Math.sin(a2)).normalize(); dF.set(-A.e * 0.3 * Math.max(0, t2), -Math.cos(f2), Math.sin(f2)).normalize();
        rU.setFromUnitVectors(A.dU0, dU); setW(A.U, qt.copy(rU).multiply(A.WU0), rw);
        fa.copy(A.dF0).applyQuaternion(rU); rF.setFromUnitVectors(fa, dF).multiply(rU);
        setW(A.F, qt.copy(rF).multiply(A.WF0), rw); setW(A.H, qt.copy(rF).multiply(A.WH0), rw);
      });
    };
    Object.entries(CLIPS[g + '!'] || {}).forEach(([n, c]) => { act[n] = mixer.clipAction(c); });
    const P = { g: grp, root: holder, gender: g, act, cur: '', vrm: 1, bt: 2 + Math.random() * 3 };
    P.play = (n, ts) => {
      if (!act[n]) n = 'idle';
      if (n !== P.cur && act[n]) { act[n].reset().play(); if (act[P.cur]) act[n].crossFadeFrom(act[P.cur], 0.25, false); P.cur = n; }
      if (act[n]) act[n].timeScale = ts || 1;
    };
    P.mixer = { update: dt => {
      mixer.update(dt); src.updateMatrixWorld(true);
      for (let i = 0; i < bones.length; i++) { const B = bones[i]; wq(B.s, null, q1).multiply(B.C); wq(B.t.parent, grp, q2).invert(); B.t.quaternion.copy(q2.multiply(q1)); }
      if (hipT && hipS) { hipS.getWorldPosition(v1); hipT.position.set(v1.x * ratio * flip, v1.y * ratio, v1.z * ratio * flip); }
      const fs = -flip, rw = P.runW || 0, jw = (P.jw = (P.jw || 0) + ((P.air ? 1 : 0) - (P.jw || 0)) * Math.min(1, dt * 16));
      if (rw > 0.02) {                                                   // 走り: 歩幅を広げ、膝を高く、肘を曲げて腕を振る
        amp('leftUpperLeg', 1 + 0.4 * rw); amp('rightUpperLeg', 1 + 0.4 * rw); amp('leftLowerLeg', 1 + 0.6 * rw); amp('rightLowerLeg', 1 + 0.6 * rw);
        runArms(rw);
      }
      grip(Math.max(rw > 0.02 ? rw : 0, 0)); if (rw > 0.02) {
        add('spine', AX, fs * 0.1 * rw);
      }
      if (jw > 0.02) {                                                   // 跳ぶ: 脚をたたみ、腕を開いて上げる。上りと下りで姿勢を変える
        const up = Math.max(0, Math.min(1, 0.5 + (P.vy || 0) * 0.12)), tk = jw * (0.45 + 0.55 * up);
        add('leftUpperLeg', AX, fs * 1.25 * tk); add('leftLowerLeg', AX, -fs * 1.55 * tk); add('rightUpperLeg', AX, fs * 0.6 * tk); add('rightLowerLeg', AX, -fs * 1.1 * tk);
        add('leftUpperArm', AZ, -flip * (0.8 + 0.2 * (1 - up)) * jw); add('rightUpperArm', AZ, flip * (0.8 + 0.2 * (1 - up)) * jw);
        add('spine', AX, fs * 0.12 * jw); add('leftFoot', AX, -fs * 0.5 * jw); add('rightFoot', AX, -fs * 0.5 * jw);
      }
      if (P.wasAir && !P.air) P.sq = 1; P.wasAir = P.air; P.sq = (P.sq || 0) * Math.exp(-dt * 8);                  // 着地の沈み込み
      holder.scale.set(1 + 0.06 * P.sq, 1 - 0.13 * P.sq + 0.03 * jw, 1 + 0.06 * P.sq);
      P.bt -= dt; const w = P.bt < 0.13 ? 1 : 0; if (P.bt < 0) P.bt = 2.2 + Math.random() * 3.5;                          // まばたき
      for (let i = 0; i < faces.length; i++) faces[i].morphTargetInfluences[faces[i].morphTargetDictionary.EYE_Close] = w;
      const c = FX.tod === 2 ? [0.5, 0.56, 0.74] : FX.tod === 1 ? [1, 0.86, 0.76] : [1, 1, 1]; if (P.tod !== FX.tod) { P.tod = FX.tod; mats.forEach(m => { const b2 = m.userData.b || [1, 1, 1]; m.color.setRGB(c[0] * b2[0], c[1] * b2[1], c[2] * b2[2]); }); }
    } };
    grp.userData.person = P;
    P.play('idle'); P.mixer.update(0);
    return P;
  }
  const got = (base, file, key) => (window.__P && window.__P[key] ? Promise.resolve() : K.script(base + file)).then(() => { const v = (window.__P || {})[key]; if (v) delete window.__P[key]; return v; });
  function clipsFor(base, g) {                      // 立ち姿・歩きなどの動き（男女別）
    if (!CLIPS[g]) CLIPS[g] = got(base, 'p_anim_' + g + '.js', 'anim_' + g).then(d => gltf(d)).then(r => {
      const o = {};
      r.animations.forEach(c => {
        c.tracks.forEach(t => { if (/\.position$/.test(t.name)) { const v = t.values; for (let i = 3; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; } } });   // その場で足踏みさせる（進む分はこちらで動かす）
        o[c.name] = c;
      });
      CLIPS[g + '!'] = o; CLIPS[g + '@'] = r.scene;
    });
    return CLIPS[g];
  }
  function loadHero(base, kind) {
    if (AV[kind] || !T.GLTFLoader || !T.AnimationMixer) return Promise.resolve();
    return got(base, 'p_v_' + kind + '.js', 'v' + kind).then(a => clipsFor(base, a.g).then(() => gltf(a.d)).then(r => { AV[kind] = mkVrm(r.scene, a).g; if (HERO.kind === kind) setHero(kind); })).catch(e => { console.warn('hero', e); });
  }
  const NCROWD = TOUCH ? 5 : 8, TINT = [null, [0.72, 0.8, 1], [1, 0.78, 0.78], [0.8, 1, 0.82], [0.62, 0.62, 0.68], [1, 0.93, 0.72], [0.9, 0.76, 1], [0.78, 0.95, 0.98]];
  function loadPeople(base) {
    loadHero(base, HERO.kind).then(() => new Promise(res => setTimeout(res, 2500))).then(() => {
      let p = Promise.resolve();
      for (let i = 0; i < NCROWD; i++) p = p.then(() => got(base, 'p_n' + i + '.js', 'n' + i)).then(a => a && clipsFor(base, a.g).then(() => gltf(a.d)).then(r => { CROWD.push({ scene: r.scene, g: a.g, a, used: 0 }); dressNpcs(); })).then(() => new Promise(res => setTimeout(res, 400)));
      return p;
    }).catch(() => { /* 通行人は簡易な人物のまま */ });
  }
  function dressNpcs() {                           // 読めた通行人から順に、簡易な人物と入れ替える
    TOWN.npcs.forEach((n, i) => {
      if (n.P || !CROWD.length) return;
      const c = CROWD[i % CROWD.length];
      if (i >= CROWD.length && CROWD.length < NCROWD) return;
      const k = c.used++; n.P = mkVrm(k ? cloneSkinned(c.scene) : c.scene, c.a, 1, TINT[(k + i) % TINT.length && k ? (k * 3 + i) % TINT.length : 0]);
      const pp = n.f.position.clone(), pr = n.f.rotation.y;
      n.P.play(n.st ? 'idle' : i % 3 ? 'walk' : 'stroll'); n.P.g.position.copy(pp); n.P.g.rotation.y = pr;
      n.sp = n.P.cur === 'walk' ? 1.15 : 0.85;
      n.f.parent.add(n.P.g); n.f.parent.remove(n.f); n.f = n.P.g;
    });
  }
  function setHero(kind) {
    if (HERO.fig) hero.remove(HERO.fig);
    HERO.kind = kind;
    if (!AV[kind] && TOWN.built) loadHero('assets/', kind);
    HERO.fig = AV[kind] || (K.character ? K.character(kind) : figure([0x2a5db0, 0x3a3f4a, 0xf2c230]));
    hero.add(HERO.fig);
    try { localStorage.setItem('kenchiku-hero', kind); } catch (e) { /* 保存できなくても動く */ }
    dirty = true;
  }
  let savedHero = 'girl';
  try { savedHero = localStorage.getItem('kenchiku-hero') === 'boy' ? 'boy' : 'girl'; } catch (e) { /* 同上 */ }
  setHero(savedHero);
  function heroAnim(dt, moving, run, sp) {
    HERO.t += dt;
    HERO.amp += ((moving ? 1 : 0) - HERO.amp) * Math.min(1, dt * 9);
    HERO.run += ((moving && run ? 1 : 0) - HERO.run) * Math.min(1, dt * 6);
    const P = HERO.fig.userData.person;
    if (P) { P.air = !!TOWN.air; P.vy = TOWN.vy || 0; P.runW = HERO.run; P.play(moving ? 'walk' : 'idle', moving ? Math.min(P.vrm ? 1.2 + 0.75 * HERO.run : 2.4, sp / (P.gender === 'male' ? 1.01 : 1.21)) : 1); P.mixer.update(dt); P.root.rotation.x = HERO.run * (P.vrm ? 0.2 : 0.12); }
    else if (HERO.fig.userData.pose) HERO.fig.userData.pose(TOWN.ph, HERO.amp, HERO.run, HERO.t); else swing(HERO.fig, TOWN.ph, moving ? 0.6 : 0);
  }
  function buildTown() {
    if (TOWN.built) return;
    TOWN.built = true;
    FX.winA = K.m('blackst').clone(); FX.winB = K.m('blackst').clone();
    const tg = TOWN.g, AV = 7, ST = 5.5, r = K.texTools.rng(2024), b = K.box;
    const strip = (w, l, kind, x, z, y) => {          // 道路や敷地の地面
      const geo = new T.PlaneGeometry(w, l); geo.rotateX(-Math.PI / 2);
      const P = geo.attributes.position, size = K.ground(kind).size, uv = new Float32Array(P.count * 2);
      for (let i = 0; i < P.count; i++) { uv[i * 2] = (P.getX(i) + x) / size; uv[i * 2 + 1] = -(P.getZ(i) + z) / size; }
      geo.setAttribute('uv', new T.BufferAttribute(uv, 2));
      const m = new T.Mesh(geo, gmat(kind, false)); m.position.set(x, y, z); m.receiveShadow = true; m.userData.keep = 1; tg.add(m);
    };
    const used = new Set();
    DIST.forEach(D => { D.ids = D.ids.filter(id => K.byId[id]); D.ids.forEach(id => used.add(id)); });
    K.list.forEach(d => { if (!used.has(d.id)) DIST[1].ids.push(d.id); });
    let z = 0, prevN = 0, X = 0;
    DIST.forEach((D, di) => {
      const B3 = a => new T.Box3(new T.Vector3(a[0], a[1], a[2]), new T.Vector3(a[3], a[4], a[5]));
      const lots = D.ids.filter(id => K.townLots[id]).map(id => { const z0 = K.townLots[id], bx = B3(D.wide ? z0.wide : z0.full); return { id, g: null, hb: B3(z0.bb), D, bx, wide: D.wide ? 1 : 0, w: bx.max.x - bx.min.x + 5, d: bx.max.z - bx.min.z + 5, solid: !!K.byId[id].solid }; });
      const Q = [{ sx: -1, n: 1 }, { sx: 1, n: 1 }, { sx: -1, n: 0 }, { sx: 1, n: 0 }];
      const GAP = D.fill === 'city' ? 32 : D.fill === 'house' ? 20 : 8, LEAD = D.fill === 'city' ? 22 : 0;      // 名建築どうしの間をあけ、その間を街並みで埋める
      Q.forEach(q => { q.x = AV + 5 + LEAD; q.items = []; });
      lots.slice().sort((a, c) => c.w - a.w).forEach(L => { const q = Q.reduce((a, c) => (a.x <= c.x ? a : c)); q.items.push(L); L.q = q; L.pad = PRE[L.id] || 0; L.off = q.x + L.pad; q.x += L.w + L.pad * 2 + GAP; });
      const depth = n => Math.max(12, ...lots.filter(L => L.q.n === n).map(L => L.d)) + 4;
      const Dn = depth(1), Ds = depth(0);
      if (di) z -= prevN + ST + 12 + Ds + ST;
      prevN = Dn; D.z = z;
      lots.forEach(L => {
        const q = L.q, cx = q.sx * (L.off + L.w / 2), bx = L.bx, mx = (bx.min.x + bx.max.x) / 2;
        if (q.n) { L.rot = 0; L.px = cx - mx; L.pz = z - ST - 2.5 - bx.max.z; } else { L.rot = Math.PI; L.px = cx + mx; L.pz = z + ST + 2.5 + bx.max.z; }
        L.cs = Math.cos(L.rot); L.sn = Math.sin(L.rot);
        const zc = q.n ? z - ST - L.d / 2 : z + ST + L.d / 2;
        L.rect = [cx - L.w / 2, cx + L.w / 2, zc - L.d / 2, zc + L.d / 2]; L.zone = [L.rect[0] - L.pad, L.rect[1] + L.pad, L.rect[2], L.rect[3]];
        L.cx = cx; L.cz = zc; L.rad = Math.hypot(L.w, L.d) / 2;
        const hb = L.hb, hx = (hb.min.x + hb.max.x) / 2;
        L.front = [L.px + hx * L.cs, q.n ? z - ST + 1.2 : z + ST - 1.2, q.n ? 0 : Math.PI];
        L.box = bx.clone().expandByScalar(0.4);
        const kind = SET[L.id] || 'grass';
        if (kind !== 'grass' && !L.wide) strip(L.w, L.d, kind, cx, zc, -0.062);
        TOWN.lots.push(L);
      });
      // 空いた区画を、街なみ（ビル・家）や木で埋める
      const filler = (kind, cx, zf, north, w, d, h) => { { const H = TOWN.homeR, z2 = zf + (north ? -d : d); if (cx - w / 2 < H[1] + 2 && cx + w / 2 > H[0] - 2 && Math.min(zf, z2) < H[3] + 2 && Math.max(zf, z2) > H[2] - 2) return; }
        const q = new T.Group(), s = north ? -1 : 1, cz = zf + (s * d) / 2, f = -s * (d / 2 + 0.03);
        q.position.set(cx, 0, cz);
        if (kind === 'city') {
          b(q, w, h, d, 0, 0, 0, ['white', 'grey', 'concS', 'hsred'][Math.floor(r() * 4)]);
          b(q, w - 1.6, 2.5, 0.08, 0, 0.25, f, 'blackst').material = FX.winA;
          for (let y = 3.6; y + 1.7 < h; y += 3.2) { b(q, w - 1.2, 1.5, 0.08, 0, y, f, 'blackst').material = r() < 0.55 ? FX.winA : FX.winB; [-1, 1].forEach(e => { b(q, 0.08, 1.5, d - 1.2, e * (w / 2 + 0.03), y, 0, 'blackst').material = r() < 0.4 ? FX.winA : FX.winB; }); }
        } else {
          b(q, w, h, d, 0, 0, 0, r() < 0.5 ? 'tsuchikabe' : 'boards');
          K.roof(q, w + 0.9, d + 0.9, 1.5 + r(), 0, h, 0, 'kawara', { roof: 0 });
          b(q, 0.9, 2, 0.06, -w * 0.2, 0.1, f, 'woodd'); b(q, 1.6, 1.1, 0.06, w * 0.2, 1.0, f, 'blackst').material = r() < 0.7 ? FX.winA : FX.winB;
          if (h > 4.5) b(q, w * 0.6, 1.1, 0.06, 0, 3.6, f, 'blackst').material = r() < 0.5 ? FX.winA : FX.winB;
        }
        tg.add(q);
        TOWN.blocks.push([cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2]);
      };
      Q.forEach(q => {
        const n = D.fill === 'city' ? 5 : D.fill === 'house' ? 7 : 0;
        for (let i = 0; i < n; i++) {
          const w = D.fill === 'city' ? 14 + r() * 12 : 7 + r() * 4, d = D.fill === 'city' ? 14 + r() * 8 : 7 + r() * 3, h = D.fill === 'city' ? 12 + r() * 26 : 3.2 + r() * 3;
          filler(D.fill, q.sx * (q.x + w / 2), q.n ? z - ST - 1.5 : z + ST + 1.5, q.n, w, d, h);
          q.x += w + (D.fill === 'city' ? 5 : 2.5);
        }
        if (D.fill === 'house' || D.fill === 'city') {                                   // 名建築の間と、大通りとの間は、あとで店やビルを並べる
          if (LEAD) (TOWN.gaps = TOWN.gaps || []).push([q.sx, AV + 5, AV + 5 + LEAD - 1.5, z, q.n, D.fill]);
          q.items.forEach(L => (TOWN.gaps = TOWN.gaps || []).push([q.sx, L.off + L.w + L.pad + 1.5, L.off + L.w + L.pad + GAP - 1.5, z, q.n, D.fill]));
        }
      });
      D.x1 = Math.max(...Q.map(q => q.x)) + 6;
      X = Math.max(X, D.x1);
      TOWN.roads.push([-D.x1, D.x1, z - ST, z + ST]);
    });
    const z0 = 26, z1 = z - prevN - ST - 14;
    TOWN.homeR = [-58, -38, 8, 24];                      // 自分の家の敷地（ここには他の建物を置かない）
    TOWN.roads.push([-AV, AV, z1, z0]);
    TOWN.bounds = [-X - 20, X + 20, z1 - 20, z0 + 20];
    TOWN.roads.forEach(R => {
      const w = R[1] - R[0], l = R[3] - R[2], cx = (R[0] + R[1]) / 2, cz = (R[2] + R[3]) / 2, ns = l > w;
      strip(w, l, 'paving', cx, cz, -0.058);
      strip(ns ? w - 4.4 : w, ns ? l : l - 4.4, 'asphalt', cx, cz, -0.05);
      const n = Math.floor((ns ? l : w) / 9);                                          // 中央の破線
      for (let i = 0; i < n; i++) { const t = -(ns ? l : w) / 2 + 4.5 + i * 9; b(tg, ns ? 0.14 : 3, 0.012, ns ? 3 : 0.14, cx + (ns ? 0 : t), -0.045, cz + (ns ? t : 0), 'white'); }
    });
    // 街なみを密に: 大通り沿いに店とビルを並べ、路肩に車を停め、入れる店を1軒つくる
    {
      const Pp = K.props, PIh = Math.PI / 2, COL = ['red', 'blue', 'green', 'ochre', 'verm', 'yellow'], BODY_ = ['white', 'grey', 'concS', 'hsred', 'plaster', 'brick', 'concd'];
      const world = (cx, cz, ry, lx, lz, w, d) => { const sn = Math.sin(ry), cs = Math.cos(ry), x = cx + lx * cs + lz * sn, zz = cz - lx * sn + lz * cs, sw = Math.abs(sn) > 0.5; return [x - (sw ? d : w) / 2, x + (sw ? d : w) / 2, zz - (sw ? w : d) / 2, zz + (sw ? w : d) / 2]; };
      const okAt = (B, m) => !(B[0] < TOWN.homeR[1] + 2 && B[1] > TOWN.homeR[0] - 2 && B[2] < TOWN.homeR[3] + 2 && B[3] > TOWN.homeR[2] - 2) && !TOWN.lots.some(L => B[0] < L.zone[1] + m && B[1] > L.zone[0] - m && B[2] < L.zone[3] + m && B[3] > L.zone[2] - m) && !TOWN.roads.some(R => B[0] < R[1] && B[1] > R[0] && B[2] < R[3] && B[3] > R[2]) && !TOWN.blocks.some(K2 => B[0] < K2[1] && B[1] > K2[0] && B[2] < K2[3] && B[3] > K2[2]);
      const win = p => (r() < p ? FX.winA : FX.winB);
      const bldg = (cx, cz, ry, w, d, h, low, simple) => {                   // 正面は +z。1階は店、上は窓、屋上に設備
        const q = new T.Group(); q.position.set(cx, 0, cz); q.rotation.y = ry;
        const f = d / 2, ac = COL[Math.floor(r() * COL.length)];
        b(q, w, h, d, 0, 0, 0, low ? (r() < 0.5 ? 'tsuchikabe' : 'boards') : BODY_[Math.floor(r() * BODY_.length)]);
        if (simple) {                                            // 裏の街区: 窓は帯でまとめた軽い作り
          if (low) { K.roof(q, w + 0.8, d + 0.8, 1.3 + r(), 0, h, 0, 'kawara', { roof: 0 }); b(q, w * 0.6, 1.1, 0.06, 0, 1.0, f + 0.03, 'blackst').material = win(0.6); if (h > 4.6) b(q, w * 0.6, 1.1, 0.06, 0, 3.7, f + 0.03, 'blackst').material = win(0.5); }
          else { for (let y = 1.2; y + 1.6 < h; y += 3.1) { b(q, w - 1.2, 1.45, 0.06, 0, y, f + 0.03, 'blackst').material = win(0.5); b(q, w - 1.2, 1.45, 0.06, 0, y, -f - 0.03, 'blackst').material = win(0.4); } b(q, w + 0.1, 0.5, d + 0.1, 0, h, 0, 'grey'); if (r() < 0.4) Pp.tank(q, (r() - 0.5) * (w - 3), h + 0.5, 0); }
          tg.add(q); return;
        }
        b(q, w - 0.8, 2.3, 0.06, 0, 0.3, f + 0.03, 'blackst').material = FX.winA;                       // 店の硝子
        b(q, 1.0, 2.2, 0.08, -w / 2 + 1.1, 0.1, f + 0.04, 'dsteel');                                     // 入口
        b(q, w - 0.2, 0.08, 1.1, 0, 2.75, f + 0.5, ac, { rx: 0.2 });                                     // 日よけ
        b(q, w - 0.3, 0.7, 0.1, 0, 2.95, f + 0.06, r() < 0.5 ? 'white' : ac); b(q, w * 0.5, 0.28, 0.12, -w * 0.1, 3.16, f + 0.07, r() < 0.5 ? 'black' : 'white');
        if (r() < (low ? 0.6 : 0.9)) { const sh = Math.min(low ? 2.2 : 5.5, h - 3.6), S2 = sgs(); b(q, 0.14, sh, 0.8, w / 2 - 0.3, 3.6, f + 0.5, ac); b(q, 0.17, sh - 0.2, 0.68, w / 2 - 0.3, 3.7, f + 0.5, 'shojip').material = S2.v[Math.floor(r() * S2.v.length)]; }   // 袖看板（文字入り）
        if (!low && h > 9 && r() < 0.55) { const S2 = sgs(), sw = Math.min(w - 0.6, 5.5); b(q, sw, 1.1, 0.12, -w / 2 + sw / 2 + 0.3, 6.1 + Math.floor(r() * 2) * 3.1, f + 0.1, 'white').material = S2.h[Math.floor(r() * S2.h.length)]; }      // 壁面の横看板
        if (!low && h > 14 && r() < 0.4) { const S2 = sgs(), sw = Math.min(w - 1, 6.5); b(q, sw, 2.6, 0.16, 0, h + 1.6, f - 0.5, 'white').material = S2.h[Math.floor(r() * S2.h.length)]; [-1, 1].forEach(e => { b(q, 0.1, 1.6, 0.1, e * (sw / 2 - 0.4), h, f - 0.7, 'dsteel'); b(q, 0.08, 3.2, 0.08, e * (sw / 2 - 0.4), h, f - 1.4, 'dsteel', { rx: -0.45 }); }); }   // 屋上広告塔
        if (r() < 0.5) Pp.aboard(q, w * 0.25, f + 1.0, (r() - 0.5) * 0.6, r() < 0.5 ? 'white' : ac);
        if (low) { K.roof(q, w + 0.8, d + 0.8, 1.4 + r(), 0, h, 0, 'kawara', { roof: 0 }); if (h > 5) { const n = Math.max(1, Math.floor(w / 2.6)); for (let i = 0; i < n; i++) b(q, 1.5, 1.2, 0.06, -w / 2 + (i + 0.5) * w / n, 4.0, f + 0.03, 'blackst').material = win(0.6); } }
        else {
          const n = Math.max(1, Math.floor((w - 0.8) / 1.9));
          for (let y = 4.3; y + 1.6 < h; y += 3.1) {
            for (let i = 0; i < n; i++) b(q, 1.25, 1.45, 0.06, -w / 2 + 0.4 + (i + 0.5) * (w - 0.8) / n, y, f + 0.03, 'blackst').material = win(0.5);
            if (r() < 0.35) Pp.ac(q, w / 2 - 0.8, y - 0.75, f + 0.2, 0);
            [-1, 1].forEach(e => { b(q, 0.06, 1.45, d - 1.6, e * (w / 2 + 0.03), y, 0, 'blackst').material = win(0.35); });
            b(q, w, 0.12, 0.1, 0, y - 0.35, f + 0.05, 'grey');
          }
          [f, -f].forEach(zz => b(q, w, 0.6, 0.18, 0, h, zz - Math.sign(zz) * 0.09, 'grey')); [-1, 1].forEach(e => b(q, 0.18, 0.6, d, e * (w / 2 - 0.09), h, 0, 'grey'));
          if (r() < 0.6) Pp.tank(q, (r() - 0.5) * (w - 3), h, -d * 0.2);
          for (let i = 0; i < 2; i++) if (r() < 0.7) Pp.ac(q, (r() - 0.5) * (w - 2), h, (r() - 0.3) * (d - 2), r() * 3);
          if (r() < 0.3 && h > 12) { b(q, w * 0.7, 2.2, 0.2, 0, h + 1.1, f - 0.6, ac); b(q, w * 0.62, 1.7, 0.22, 0, h + 1.35, f - 0.6, 'shojip'); [-1, 1].forEach(e => b(q, 0.1, 1.1, 0.1, e * w * 0.3, h, f - 0.6, 'dsteel')); }
        }
        tg.add(q);
      };
      // 入れる店（コンビニ）: 硝子の正面、棚3列、奥の冷蔵棚、レジ台。壁と棚に当たり判定、入口は開けてある
      const cv = (w, h, draw, lit) => { const cn = document.createElement('canvas'); cn.width = w; cn.height = h; draw(cn.getContext('2d'), w, h); const t = new T.CanvasTexture(cn); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshStandardMaterial({ map: t, roughness: 0.55 }); if (lit) { m.emissive = new T.Color(0xffffff); m.emissiveMap = t; m.emissiveIntensity = lit; } return m; };
      const HUE = ['#d8232a', '#f2b90f', '#1c6fd1', '#2a9d4b', '#f47b20', '#7b3fa0', '#e84a8a', '#22b8c4', '#8a5a2b', '#f5f1e6', '#16181c', '#c8102e', '#f7d9a0', '#9bd0e8'];
      const goods = (seed, kind) => cv(512, 256, (x, w, h) => {              // 商品がぎっしり並んだ棚の面（値札の帯つき）
        const q = K.texTools.rng(seed), rows = kind === 'cig' ? 8 : kind === 'mag' ? 3 : 5, rh = h / rows;
        x.fillStyle = kind === 'drink' ? '#eef4f7' : '#dcd9cf'; x.fillRect(0, 0, w, h);
        for (let row = 0; row < rows; row++) {
          const y1 = (row + 1) * rh - (kind === 'cig' ? 3 : 8);
          x.fillStyle = kind === 'drink' ? '#cfdde4' : '#a9a69c'; x.fillRect(0, row * rh, w, rh * 0.3);
          for (let px = 2; px < w - 6;) {
            const pw = kind === 'drink' ? 9 + q() * 4 : kind === 'cig' ? 11 : kind === 'mag' ? 30 + q() * 8 : 10 + q() * 24, ph = rh * (kind === 'drink' ? 0.8 : kind === 'mag' ? 0.86 : kind === 'cig' ? 0.78 : 0.5 + q() * 0.34), col = HUE[Math.floor(q() * HUE.length)], n = kind === 'drink' || kind === 'cig' ? 1 + Math.floor(q() * 4) : 1;
            for (let k = 0; k < n && px < w - 6; k++, px += pw) {
              x.fillStyle = col; x.fillRect(px, y1 - ph, pw - 1.5, ph);
              if (kind === 'drink') { x.fillStyle = '#f4f4f4'; x.fillRect(px + pw * 0.28, y1 - ph - 3, pw * 0.36, 4); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(px + 1, y1 - ph * 0.62, pw - 3.5, ph * 0.3); }
              else if (kind === 'mag') { x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(px + 3, y1 - ph + 4, pw - 8, 9); x.fillStyle = HUE[Math.floor(q() * HUE.length)]; x.fillRect(px + 5, y1 - ph * 0.62, pw - 12, ph * 0.42); }
              else { x.fillStyle = 'rgba(255,255,255,.82)'; x.fillRect(px + 1.5, y1 - ph * 0.64, pw - 4.5, ph * 0.28); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(px + 3, y1 - ph * 0.55, Math.max(2, (pw - 8) * q()), 1.6); }
              x.fillStyle = 'rgba(255,255,255,.22)'; x.fillRect(px, y1 - ph, 1.6, ph); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(px + pw - 3, y1 - ph, 1.5, ph);
            }
          }
          x.fillStyle = '#f7f7f3'; x.fillRect(0, y1, w, 8);
          if (kind !== 'cig') for (let px = 4; px < w; px += 24 + q() * 16) { x.fillStyle = q() < 0.22 ? '#ffd400' : q() < 0.1 ? '#e2231a' : '#fff'; x.fillRect(px, y1 + 1, 16, 6); x.fillStyle = '#222'; x.fillRect(px + 2, y1 + 3, 9, 1.5); }
        }
      }, kind === 'drink' ? 0.45 : 0.12);
      const signM = () => cv(1024, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#f08300'; x.fillRect(0, 0, w, 16); x.fillStyle = '#12924a'; x.fillRect(0, 16, w, 22); x.fillStyle = '#1b64b5'; x.fillRect(0, h - 16, w, 16); x.fillStyle = '#12924a'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('まちかどマート', w / 2, 76); x.fillStyle = '#f08300'; x.beginPath(); x.arc(w / 2 - 250, 76, 26, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText('24', w / 2 - 250, 78); }, 0.85);
      const poster = (bg, big, small) => cv(256, 340, (x, w, h) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(12, 150, w - 24, 150); x.fillStyle = '#fff'; x.font = 'bold 60px sans-serif'; x.textAlign = 'center'; x.fillText(big, w / 2, 100); x.fillStyle = '#c8102e'; x.font = 'bold 76px sans-serif'; x.fillText(small, w / 2, 250); }, 0.25);
      // 入れる店（コンビニ）: 実際の店の並び（窓ぎわに雑誌、中央に棚3列、奥に飲料の冷蔵、左に弁当の冷蔵、右にレジと煙草棚、店先にごみ箱とのぼり）
      const shop = (cx, cz, ry) => {
        const q = new T.Group(), w = 12, d = 9, h = 3.2, f = d / 2, cyl = K.cyl; q.position.set(cx, 0, cz); q.rotation.y = ry;
        const blk = (lx, lz, bw, bd) => TOWN.blocks.push(world(cx, cz, ry, lx, lz, bw, bd));
        const lm = (col, e) => new T.MeshStandardMaterial({ color: col, roughness: 0.35, emissive: new T.Color(col), emissiveIntensity: e });
        const WALL = lm(0xf4f3ee, 0.32), FLOOR = lm(0xe9e8e2, 0.22), STEEL = 'stainless';
        const mb = (m, ...a) => { const me = b(q, ...a, 'white'); me.material = m; return me; };
        // 売り物: 一つずつ形とラベルを作る（名前入り）
        const LAB = {}, lab = (key, draw, W2, H2) => LAB[key] || (LAB[key] = (() => { const m = cv(W2 || 128, H2 || 128, draw, 0.22); m.roughness = 0.45; return m; })());
        const txt = (x, t, cx2, cy, px, col, wgt) => { x.fillStyle = col; x.font = (wgt || 'bold ') + px + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx2, cy); };
        // 包装の印刷: 地の濃淡、帯、品名、絵柄（品ごと）、内容量、バーコード、光沢
        const art = (x, name, cx2, cy, R2) => {
          const e = (px, py, rx, ry, c2, rot) => { x.fillStyle = c2; x.beginPath(); x.ellipse(px, py, rx, ry, rot || 0, 0, 7); x.fill(); };
          if (/ポテト|堅あげ|いも|コーン|えび|えだ豆/.test(name)) { for (let k = 0; k < 7; k++) { e(cx2 + Math.cos(k * 2.4) * R2 * 0.5, cy + Math.sin(k * 1.7) * R2 * 0.32, R2 * 0.36, R2 * 0.2, k % 2 ? '#f6d57a' : '#e9b949', k); e(cx2 + Math.cos(k * 2.4) * R2 * 0.5 - 3, cy + Math.sin(k * 1.7) * R2 * 0.32 - 2, R2 * 0.16, R2 * 0.06, 'rgba(255,255,255,.5)', k); } }
          else if (/チョコ|キャラメル/.test(name)) { x.fillStyle = '#4a2a14'; x.fillRect(cx2 - R2 * 0.7, cy - R2 * 0.4, R2 * 1.4, R2 * 0.8); x.strokeStyle = '#2c170a'; x.lineWidth = 2; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(cx2 - R2 * 0.7 + k * R2 * 0.35, cy - R2 * 0.4); x.lineTo(cx2 - R2 * 0.7 + k * R2 * 0.35, cy + R2 * 0.4); x.stroke(); } x.beginPath(); x.moveTo(cx2 - R2 * 0.7, cy); x.lineTo(cx2 + R2 * 0.7, cy); x.stroke(); }
          else if (/ラーメン|うどん|そば|担々麺|みそ|シーフード|カレー/.test(name)) { e(cx2, cy + R2 * 0.1, R2 * 0.75, R2 * 0.42, '#f3ead2'); e(cx2, cy + R2 * 0.05, R2 * 0.62, R2 * 0.3, /カレー|担々/.test(name) ? '#b9571c' : '#d9a441'); x.strokeStyle = '#f7e7a8'; x.lineWidth = 2.5; for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(cx2 - R2 * 0.4 + k * R2 * 0.2, cy + R2 * 0.05, R2 * 0.16, 0, 3.4); x.stroke(); } e(cx2 + R2 * 0.3, cy - R2 * 0.02, R2 * 0.13, R2 * 0.09, '#3f8f3a'); e(cx2 - R2 * 0.28, cy, R2 * 0.14, R2 * 0.1, '#f4c8c0'); }
          else if (/パン|クリーム/.test(name)) { e(cx2, cy, R2 * 0.7, R2 * 0.45, '#c98a3a'); e(cx2 - R2 * 0.15, cy - R2 * 0.12, R2 * 0.4, R2 * 0.2, '#e6b566'); }
          else if (/ビスケ|クッキー|せんべい|ガム|飴/.test(name)) { for (let k = 0; k < 3; k++) { e(cx2 - R2 * 0.5 + k * R2 * 0.5, cy, R2 * 0.27, R2 * 0.27, '#d9a55b'); e(cx2 - R2 * 0.5 + k * R2 * 0.5, cy, R2 * 0.19, R2 * 0.19, '#e8c07a'); } }
          else e(cx2, cy, R2 * 0.55, R2 * 0.35, 'rgba(255,255,255,.85)');
        };
        const barcode = (x, px, py, bw, bh) => { x.fillStyle = '#fff'; x.fillRect(px, py, bw, bh); x.fillStyle = '#111'; for (let k = 2; k < bw - 2; k += 1 + ((k * 7) % 3)) x.fillRect(px + k, py + 2, 1 + (k % 2), bh - 6); };
        const pack = (bg, name, sub, fg) => lab('p' + bg + name + sub, (x, W3, H3) => {
          const g2 = x.createLinearGradient(0, 0, W3, H3); g2.addColorStop(0, bg); g2.addColorStop(1, bg === '#f5f1e6' ? '#d9d2bd' : '#000'); x.fillStyle = bg; x.fillRect(0, 0, W3, H3); x.globalAlpha = 0.28; x.fillStyle = g2; x.fillRect(0, 0, W3, H3); x.globalAlpha = 1;
          const ink = fg || '#fff', dark = bg === '#f5f1e6' || bg === '#f2b90f';
          x.fillStyle = dark ? '#c8102e' : 'rgba(255,255,255,.92)'; x.fillRect(0, H3 * 0.07, W3, H3 * 0.2); txt(x, name, W3 / 2, H3 * 0.175, name.length > 4 ? 30 : name.length > 3 ? 38 : 46, dark ? '#fff' : bg);
          art(x, name, W3 / 2, H3 * 0.52, W3 * 0.36);
          if (sub) { x.fillStyle = '#ffd400'; x.beginPath(); x.ellipse(W3 * 0.5, H3 * 0.8, W3 * 0.36, H3 * 0.075, 0, 0, 7); x.fill(); txt(x, sub, W3 / 2, H3 * 0.8, 24, '#c8102e'); }
          txt(x, '内容量 ' + (60 + (name.length * 37) % 140) + 'g', W3 * 0.3, H3 * 0.94, 12, dark ? '#333' : ink, ''); barcode(x, W3 * 0.66, H3 * 0.89, W3 * 0.28, H3 * 0.09);
          const sh = x.createLinearGradient(0, 0, W3, 0); sh.addColorStop(0.05, 'rgba(255,255,255,0)'); sh.addColorStop(0.16, 'rgba(255,255,255,.35)'); sh.addColorStop(0.27, 'rgba(255,255,255,0)'); x.fillStyle = sh; x.fillRect(0, 0, W3, H3);
        }, 256, 256);
        const band = (bg, name, liq) => lab('b' + bg + name, (x, W3, H3) => {
          x.fillStyle = liq; x.fillRect(0, 0, W3, H3); const sh = x.createLinearGradient(0, 0, W3, 0); for (let k = 0; k < 2; k++) { sh.addColorStop(k * 0.5 + 0.04, 'rgba(255,255,255,0)'); sh.addColorStop(k * 0.5 + 0.1, 'rgba(255,255,255,.45)'); sh.addColorStop(k * 0.5 + 0.16, 'rgba(255,255,255,0)'); sh.addColorStop(k * 0.5 + 0.4, 'rgba(0,0,0,.18)'); sh.addColorStop(k * 0.5 + 0.49, 'rgba(0,0,0,0)'); }
          x.fillStyle = bg; x.fillRect(0, H3 * 0.26, W3, H3 * 0.46); x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(0, H3 * 0.26, W3, 4); x.fillRect(0, H3 * 0.7, W3, 4);
          for (let k = 0; k < 2; k++) { const c0 = W3 * (0.25 + k * 0.5); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(c0, H3 * 0.45, W3 * 0.17, H3 * 0.11, 0, 0, 7); x.fill(); txt(x, name, c0, H3 * 0.45, name.length > 3 ? 22 : name.length > 2 ? 28 : 40, bg); txt(x, '500ml', c0, H3 * 0.63, 14, '#fff', ''); barcode(x, c0 + W3 * 0.13, H3 * 0.56, W3 * 0.09, H3 * 0.12); }
          x.fillStyle = sh; x.fillRect(0, 0, W3, H3);
        }, 256, 256);
        const GEO = {}, geo = (k, mk) => GEO[k] || (GEO[k] = mk());
        const put = (g2, m, x, y, z, ry2, rx2) => { const me = new T.Mesh(g2, m); me.position.set(x, y, z); me.rotation.set(rx2 || 0, ry2 || 0, 0, 'YXZ'); q.add(me); return me; };
        const BOX = (bw, bh, bd) => geo('x' + bw + bh + bd, () => new T.BoxGeometry(bw, bh, bd));
        const tri = geo('tri', () => { const sh = new T.Shape(); sh.moveTo(-0.045, 0); sh.lineTo(0.045, 0); sh.quadraticCurveTo(0.052, 0.004, 0.046, 0.014); sh.lineTo(0.008, 0.08); sh.quadraticCurveTo(0, 0.088, -0.008, 0.08); sh.lineTo(-0.046, 0.014); sh.quadraticCurveTo(-0.052, 0.004, -0.045, 0); const g2 = new T.ExtrudeGeometry(sh, { depth: 0.034, bevelEnabled: false, curveSegments: 3 }); const P2 = g2.attributes.position, U = g2.attributes.uv; for (let i = 0; i < P2.count; i++) U.setXY(i, (P2.getX(i) + 0.052) / 0.104, P2.getY(i) / 0.088); g2.translate(0, 0, -0.017); return g2; });
        const WHITE = lm(0xfbfbf8, 0.3), CAPS = [lm(0xffffff, 0.2), lm(0x2a9d4b, 0.2), lm(0xe2231a, 0.2), lm(0x1c6fd1, 0.2), lm(0xf2b90f, 0.2)];
        const CANTOP = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.3, metalness: 0.85 });
        const T_BAG = [['#e2231a', 'ポテト', 'うすしお'], ['#f2b90f', 'ポテト', 'コンソメ'], ['#2a9d4b', 'えだ豆', 'スナック'], ['#f47b20', 'コーン', 'チーズ味'], ['#7b3fa0', 'いも', 'けんぴ'], ['#16181c', '堅あげ', 'ブラック'], ['#e84a8a', 'えび', 'せんべい']];
        const T_BOX = [['#8a5a2b', 'チョコ', 'ミルク'], ['#c8102e', 'ビスケ', 'バター'], ['#1c6fd1', 'ガム', 'ミント'], ['#f5f1e6', 'のど飴', 'はちみつ'], ['#16181c', 'チョコ', 'ビター'], ['#2a9d4b', '抹茶', 'クッキー'], ['#f2b90f', 'キャラメル', '']];
        const T_CUP = [['#e2231a', 'ラーメン', 'しょうゆ'], ['#f2b90f', 'カレー', 'うどん'], ['#2a9d4b', 'そば', '天ぷら'], ['#16181c', '担々麺', '辛口'], ['#f47b20', 'みそ', 'ラーメン'], ['#1c6fd1', 'シーフード', '']];
        const T_BREAD = [['#d9a55b', 'メロンパン', ''], ['#b9793a', 'カレーパン', ''], ['#e8c98a', '食パン', '6枚切'], ['#c98a4a', 'あんぱん', ''], ['#e6c07a', 'クリーム', 'パン']];
        const T_DAILY = [['#f5f1e6', '洗剤', ''], ['#1c6fd1', 'シャンプー', ''], ['#22b8c4', '歯みがき', ''], ['#e84a8a', '石けん', ''], ['#16181c', '電池', '単3'], ['#f2b90f', 'ティッシュ', '']];
        const T_DRINK = [['#2a9d4b', 'お茶', '#6b8f3a'], ['#1c6fd1', '水', '#dff1fa'], ['#c8102e', 'コーラ', '#2a120a'], ['#f2b90f', 'レモン', '#f7e98a'], ['#f47b20', 'オレンジ', '#f6a531'], ['#22b8c4', '乳酸', '#f4f1e6'], ['#3b2416', '珈琲', '#2b1a10'], ['#1553a0', 'スポーツ', '#e9f3f7'], ['#8a5a2b', '麦茶', '#7a4a1c'], ['#7b3fa0', 'ぶどう', '#4a1d5c'], ['#e84a8a', 'もも', '#f8d3da'], ['#16181c', '無糖', '#1c120b']];
        const T_ONI = [['鮭', '#f47b20'], ['梅', '#c8102e'], ['ツナマヨ', '#1c6fd1'], ['昆布', '#2a9d4b'], ['明太子', '#e84a8a'], ['おかか', '#8a5a2b']];
        const oniM = t => lab('o' + t[0], (x, W3, H3) => { x.fillStyle = '#1b2016'; x.fillRect(0, 0, W3, H3); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(0, 0, W3, H3 * 0.12); x.fillStyle = '#fbfaf4'; x.fillRect(W3 * 0.24, H3 * 0.24, W3 * 0.52, H3 * 0.5); x.fillStyle = t[1]; x.fillRect(W3 * 0.24, H3 * 0.24, W3 * 0.52, H3 * 0.12); txt(x, t[0], W3 / 2, H3 * 0.52, t[0].length > 2 ? 17 : 30, '#222'); x.fillStyle = t[1]; x.fillRect(W3 * 0.3, H3 * 0.66, W3 * 0.4, 4); x.fillStyle = '#e2231a'; x.fillRect(W3 * 0.485, 0, W3 * 0.03, H3 * 0.24); });
        const bentoM = k => lab('bento' + k, (x, W3, H3) => { x.fillStyle = '#1a1a1a'; x.fillRect(0, 0, W3, H3); x.fillStyle = '#f8f7f0'; x.fillRect(6, 6, W3 * 0.5, H3 - 12); x.fillStyle = k === 1 ? '#3a2a16' : '#c8102e'; x.beginPath(); x.arc(W3 * 0.28, H3 / 2, k === 1 ? 22 : 7, 0, 7); x.fill(); [['#8a4a1c', 0.2], ['#f2c230', 0.5], ['#3f8f3a', 0.8]].forEach((c2, i2) => { x.fillStyle = k === 2 && i2 === 0 ? '#d98a3a' : c2[0]; x.fillRect(W3 * 0.58, 8 + i2 * (H3 - 16) / 3, W3 * 0.36, (H3 - 22) / 3); }); x.fillStyle = '#fff'; x.fillRect(W3 * 0.1, H3 * 0.72, W3 * 0.5, H3 * 0.2); txt(x, ['幕の内', 'のり弁', 'から揚げ'][k], W3 * 0.35, H3 * 0.82, 16, '#222'); });
        const sandM = t => lab('s' + t[0], (x, W3, H3) => { x.fillStyle = '#f7f3e6'; x.fillRect(0, 0, W3, H3); for (let k = 0; k < 3; k++) { x.fillStyle = t[1]; x.fillRect(0, 22 + k * 26, W3, 9); x.fillStyle = '#7fbf4a'; x.fillRect(0, 31 + k * 26, W3, 3); } x.fillStyle = '#2a9d4b'; x.fillRect(0, H3 * 0.74, W3, H3 * 0.26); txt(x, t[0], W3 / 2, H3 * 0.87, 20, '#fff'); });
        const magM = k => lab('m' + k, (x, W3, H3) => { const c2 = HUE[(k * 5 + 2) % HUE.length]; x.fillStyle = c2; x.fillRect(0, 0, W3, H3); x.fillStyle = 'rgba(255,255,255,.92)'; x.fillRect(0, 6, W3, 30); txt(x, ['週刊けんちく', 'ファッション', 'まんが', '旅と宿', 'くるま', '料理', 'パズル', '住まい'][k % 8], W3 / 2, 21, 17, '#111'); x.fillStyle = HUE[(k * 3 + 7) % HUE.length]; x.fillRect(14, 48, W3 - 28, H3 - 80); x.fillStyle = '#fff'; x.fillRect(10, H3 - 24, W3 * 0.6, 5); x.fillRect(10, H3 - 14, W3 * 0.4, 4); }, 128, 168);
        const BUN = {}, bunM = t => BUN[t[1]] || (BUN[t[1]] = cv(128, 128, (x, W3, H3) => { x.fillStyle = t[0]; x.fillRect(0, 0, W3, H3); const g2 = x.createLinearGradient(0, 0, 0, H3); g2.addColorStop(0, 'rgba(110,60,15,.55)'); g2.addColorStop(0.45, 'rgba(160,95,30,.15)'); g2.addColorStop(1, 'rgba(255,240,200,.35)'); x.fillStyle = g2; x.fillRect(0, 0, W3, H3);
          if (/メロン/.test(t[1])) { x.strokeStyle = 'rgba(150,110,40,.6)'; x.lineWidth = 2; for (let k2 = -8; k2 < 16; k2++) { x.beginPath(); x.moveTo(k2 * 16, 0); x.lineTo(k2 * 16 + 70, 70); x.stroke(); x.beginPath(); x.moveTo(k2 * 16, 0); x.lineTo(k2 * 16 - 70, 70); x.stroke(); } }
          else if (/あん/.test(t[1])) { x.fillStyle = '#2a1a10'; for (let k2 = 0; k2 < 60; k2++) x.fillRect((k2 * 53) % 128, (k2 * 7) % 14, 2, 2); }
          else if (/カレー/.test(t[1])) { x.fillStyle = 'rgba(255,225,150,.55)'; for (let k2 = 0; k2 < 260; k2++) x.fillRect((k2 * 37) % 128, (k2 * 61) % 128, 2, 2); } }, 0.12));
        const sealM = (t, k2) => lab('seal' + t[1], (x, W3, H3) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, W3, H3); x.fillStyle = '#c8102e'; x.fillRect(0, 0, W3, 14); txt(x, t[1], W3 / 2, 34, t[1].length > 4 ? 15 : 19, '#2a1a10'); txt(x, (118 + (t[1].length * 23) % 60) + '円', W3 * 0.34, 58, 15, '#c8102e'); barcode(x, W3 * 0.58, 48, W3 * 0.36, 20); }, 128, 80);
        const canM = t => lab('can' + t[1], (x, W3, H3) => { const lite = /水|乳酸|スポーツ|もも|レモン/.test(t[1]); x.fillStyle = t[0]; x.fillRect(0, 0, W3, H3); x.fillStyle = '#c9ccd0'; x.fillRect(0, 0, W3, 7); x.fillRect(0, H3 - 7, W3, 7);
          for (let k2 = 0; k2 < 2; k2++) { const c0 = W3 * (0.25 + k2 * 0.5); x.fillStyle = 'rgba(255,255,255,.16)'; x.beginPath(); x.moveTo(c0 - 58, H3 - 7); x.lineTo(c0 + 20, 7); x.lineTo(c0 + 58, 7); x.lineTo(c0 - 20, H3 - 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(c0 - 52, 30, 104, 3); x.fillRect(c0 - 52, 84, 104, 3); txt(x, t[1], c0, 59, t[1].length > 3 ? 19 : t[1].length > 2 ? 25 : t[1].length > 1 ? 34 : 44, '#fff'); txt(x, lite ? '果汁入り' : /珈琲|無糖/.test(t[1]) ? 'BLACK' : 'SPARKLING', c0, 97, 11, 'rgba(255,255,255,.9)', ''); txt(x, '350ml', c0, 111, 11, '#fff', ''); }
          const sh = x.createLinearGradient(0, 0, W3, 0); for (let k2 = 0; k2 < 2; k2++) { sh.addColorStop(k2 * 0.5 + 0.02, 'rgba(0,0,0,.22)'); sh.addColorStop(k2 * 0.5 + 0.14, 'rgba(255,255,255,.3)'); sh.addColorStop(k2 * 0.5 + 0.26, 'rgba(255,255,255,0)'); sh.addColorStop(k2 * 0.5 + 0.48, 'rgba(0,0,0,.22)'); } x.fillStyle = sh; x.fillRect(0, 0, W3, H3); }, 256, 128);
        const cigM = k2 => lab('cig' + k2, (x, W3, H3) => { const c2 = ['#c8102e', '#1c6fd1', '#16181c', '#2a9d4b', '#f5f1e6', '#c9a227', '#7b3fa0', '#22b8c4', '#8a5a2b', '#e84a8a'][k2 % 10], lt = c2 === '#f5f1e6'; x.fillStyle = k2 % 3 ? '#fbfbf6' : c2; x.fillRect(0, 0, W3, H3); x.fillStyle = c2; x.fillRect(0, 0, W3, H3 * (k2 % 2 ? 0.34 : 0.22)); x.strokeStyle = lt ? '#999' : '#c9a227'; x.lineWidth = 3; x.beginPath(); x.ellipse(W3 / 2, H3 * 0.52, W3 * 0.26, H3 * 0.13, 0, 0, 7); x.stroke(); txt(x, String.fromCharCode(65 + (k2 * 7) % 26) + String.fromCharCode(65 + (k2 * 11 + 3) % 26), W3 / 2, H3 * 0.52, 20, k2 % 3 ? c2 === '#f5f1e6' ? '#333' : c2 : '#fff'); x.fillStyle = '#fff'; x.fillRect(4, H3 * 0.74, W3 - 8, H3 * 0.22); x.strokeStyle = '#111'; x.lineWidth = 2; x.strokeRect(4, H3 * 0.74, W3 - 8, H3 * 0.22); x.fillStyle = '#111'; for (let j2 = 0; j2 < 3; j2++) x.fillRect(9, H3 * 0.79 + j2 * 8, W3 - 18 - j2 * 9, 3); }, 64, 100);
        const item = (kind, k, x, y, z, ry2) => {
          if (kind === 'bag') { const t = T_BAG[k % T_BAG.length]; put(geo('bag', () => { const g2 = new T.BoxGeometry(0.16, 0.23, 0.06, 4, 4, 1), P2 = g2.attributes.position; for (let i = 0; i < P2.count; i++) { const u = P2.getX(i) / 0.08, v = P2.getY(i) / 0.115; P2.setZ(i, P2.getZ(i) * (0.12 + 0.88 * (1 - u * u) * (1 - v * v * v * v))); } g2.computeVertexNormals(); return g2; }), pack(t[0], t[1], t[2]), x, y + 0.115, z, ry2, -0.1); }
          else if (kind === 'box') { const t = T_BOX[k % T_BOX.length]; put(BOX(0.12, 0.15, 0.035), pack(t[0], t[1], t[2]), x, y + 0.075, z, ry2); }
          else if (kind === 'daily') { const t = T_DAILY[k % T_DAILY.length]; put(BOX(0.11, 0.2, 0.06), pack(t[0], t[1], t[2], '#fff'), x, y + 0.1, z, ry2); }
          else if (kind === 'bread') { const t = T_BREAD[k % T_BREAD.length]; if (t[1] === '食パン') put(BOX(0.12, 0.12, 0.13), pack(t[0], t[1], t[2], '#fff8e6'), x, y + 0.06, z, ry2); else { const long = /カレー|クリーム/.test(t[1]); put(geo('bun' + long, () => { const g2 = new T.SphereGeometry(0.062, 10, 6); g2.scale(long ? 1.18 : 1, 0.56, long ? 0.78 : 0.98); return g2; }), bunM(t), x, y + 0.036, z, ry2); put(geo('seal', () => new T.BoxGeometry(0.062, 0.002, 0.04)), sealM(t, k), x, y + 0.071, z, ry2); } }
          else if (kind === 'cup') { const t = T_CUP[k % T_CUP.length]; put(geo('cup', () => new T.CylinderGeometry(0.05, 0.037, 0.105, 10, 1, true)), pack(t[0], t[1], t[2]), x, y + 0.053, z, ry2); put(geo('lid', () => new T.CylinderGeometry(0.052, 0.052, 0.006, 10)), WHITE, x, y + 0.108, z); }
          else if (kind === 'pet' || kind === 'pet2') { const t = T_DRINK[k % T_DRINK.length], sc = kind === 'pet2' ? 1.55 : 1;       // 500ml: 径65・高さ205mm、2L: 径100・高さ310mm
            put(geo(kind, () => { const g2 = new T.LatheGeometry([[0.001, 0], [0.029, 0], [0.0325, 0.012], [0.0325, 0.128], [0.03, 0.15], [0.0135, 0.183], [0.0135, 0.2]].map(v => new T.Vector2(v[0] * sc, v[1] * sc)), 8); return g2; }), band(t[0], t[1], t[2]), x, y, z, ry2);
            put(geo('cap' + kind, () => new T.CylinderGeometry(0.015 * sc, 0.015 * sc, 0.016, 6)), CAPS[k % CAPS.length], x, y + 0.2 * sc + 0.006, z); }
          else if (kind === 'can') { const t = T_DRINK[k % T_DRINK.length]; put(geo('can', () => new T.CylinderGeometry(0.033, 0.033, 0.122, 10, 1, true)), canM(t), x, y + 0.061, z, ry2 + 1.2); put(geo('ctop', () => new T.CylinderGeometry(0.027, 0.033, 0.006, 10)), CANTOP, x, y + 0.125, z); }   // 350ml缶: 径66・高さ122mm
          else if (kind === 'milk') { const t = [['#1c6fd1', '牛乳', '成分無調整'], ['#e2231a', '牛乳', '低脂肪'], ['#8a5a2b', 'カフェオレ', ''], ['#2a9d4b', '豆乳', '調製'], ['#f47b20', '野菜', 'ジュース']][k % 5], m = pack(t[0], t[1], t[2]); put(BOX(0.07, 0.195, 0.07), m, x, y + 0.0975, z, ry2); put(geo('gable', () => { const g2 = new T.CylinderGeometry(0.004, 0.0495, 0.04, 4, 1); g2.rotateY(Math.PI / 4); g2.scale(1, 1, 1); return g2; }), WHITE, x, y + 0.215, z, ry2); }   // 1Lパック: 70×70×235mm
          else if (kind === 'cig') put(BOX(0.056, 0.088, 0.022), cigM(k), x, y + 0.044, z, ry2);
          else if (kind === 'oni') put(tri, oniM(T_ONI[k % T_ONI.length]), x, y, z, ry2);
          else if (kind === 'bento') put(BOX(0.22, 0.045, 0.16), bentoM(k % 3), x, y + 0.03, z, ry2, 0.25);
          else if (kind === 'sand') put(geo('sandg', () => { const sh = new T.Shape(); sh.moveTo(-0.062, 0); sh.lineTo(0.062, 0); sh.lineTo(-0.062, 0.105); sh.lineTo(-0.062, 0); const g2 = new T.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }); const P2 = g2.attributes.position, U = g2.attributes.uv; for (let i = 0; i < P2.count; i++) U.setXY(i, (P2.getX(i) + 0.062) / 0.124, P2.getY(i) / 0.105); g2.translate(0, 0, -0.035); return g2; }), sandM([['たまご', '#f2d24a'], ['ハム', '#e79a9a'], ['ツナ', '#d9c7a0'], ['カツ', '#b9793a']][k % 4]), x, y, z, ry2);
          else if (kind === 'mag') put(BOX(0.2, 0.27, 0.012), magM(k), x, y + 0.135, z, ry2, -0.22);
        };
        const RAIL = cv(1024, 16, (x, W3, H3) => { x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, W3, H3); const q2 = K.texTools.rng(5); for (let px = 6; px < W3 - 30; px += 30 + Math.floor(q2() * 8)) { const sale = q2() < 0.16; x.fillStyle = sale ? '#ffd400' : '#fff'; x.fillRect(px, 1, 26, 14); x.strokeStyle = '#9a9a94'; x.lineWidth = 1; x.strokeRect(px + 0.5, 1.5, 25, 13); x.fillStyle = sale ? '#c8102e' : '#1a1a1a'; x.font = 'bold 10px sans-serif'; x.textBaseline = 'middle'; x.fillText(String(98 + Math.floor(q2() * 30) * 10), px + 3, 9); x.fillStyle = '#555'; x.fillRect(px + 20, 4, 1, 8); x.fillRect(px + 22, 4, 2, 8); } }, 0.2);
        const RAILS = RAIL.clone(); RAILS.map = RAIL.map.clone(); RAILS.map.needsUpdate = true; RAILS.map.repeat.set(0.195, 1); RAILS.emissiveMap = RAILS.map;
        const RAILL = RAIL.clone(); RAILL.map = RAIL.map.clone(); RAILL.map.wrapS = T.RepeatWrapping; RAILL.map.needsUpdate = true; RAILL.map.repeat.set(2.15, 1); RAILL.emissiveMap = RAILL.map;
        const PITCH = { cig: 0.062, bag: 0.175, box: 0.13, daily: 0.125, bread: 0.15, cup: 0.115, pet: 0.072, pet2: 0.108, can: 0.073, milk: 0.078, oni: 0.11, bento: 0.24, sand: 0.135, mag: 0.215 };
        // 棚の1段に売り物を並べる。同じ品を3〜4個ずつ面で並べる（実際の陳列と同じ）
        const row = (kind, a0, a1, y, fix, alongZ, face, seed, deep) => { const pt = PITCH[kind]; let k = seed; for (let v = a0 + pt / 2, n = 0; v < a1 - pt / 2; v += pt, n++) { if (n % (/pet|can|milk/.test(kind) ? 4 : 3) === 0) k++; for (let dd = 0; dd < (deep || 1); dd++) { const off = fix - face * dd * (kind === 'pet2' ? 0.11 : /pet|can|milk/.test(kind) ? 0.075 : 0.1); if (alongZ) item(kind, k, off, y, v, face * PIh); else item(kind, k, v, y, off, face > 0 ? 0 : Math.PI); } } };
        mb(FLOOR, w, 0.17, d, 0, 0, 0); b(q, w + 5, 0.14, 3.2, 0, 0, f + 1.6, 'stonefloor'); mb(lm(0xffffff, 0.7), w - 0.2, 0.05, d - 0.2, 0, h, 0); b(q, w + 0.4, 0.3, d + 0.4, 0, h + 0.75, 0, 'grey');
        for (let i = -1; i <= 1; i++) for (let k = 0; k < 4; k++) b(q, 0.22, 0.03, 1.5, -2.4 + i * 2.4 + 1.2, h - 0.04, -3.1 + k * 2.05, 'shojip');   // 天井の蛍光灯
        mb(WALL, w, h + 0.75, 0.15, 0, 0, -f + 0.07); blk(0, -f + 0.07, w, 0.3);
        [-1, 1].forEach(e => { mb(WALL, 0.15, h + 0.75, d, e * (w / 2 - 0.07), 0, 0); blk(e * (w / 2 - 0.07), 0, 0.3, d); });
        // 正面: 硝子、桟、自動扉（開いている）、看板の帯
        [-1, 1].forEach(e => {
          const gw = w / 2 - 1.15, gx = e * (1.15 + gw / 2);
          b(q, gw, 2.45, 0.03, gx, 0.3, f - 0.06, 'glass'); b(q, gw, 0.3, 0.12, gx, 0, f - 0.06, 'white'); b(q, gw, 0.08, 0.1, gx, 2.72, f - 0.06, STEEL);
          for (let k = 0; k <= 3; k++) b(q, 0.06, 2.8, 0.1, e * (1.15 + k * gw / 3), 0, f - 0.06, STEEL);
          b(q, 0.95, 2.6, 0.03, e * 1.65, 0.1, f - 0.14, 'glass'); b(q, 0.05, 2.6, 0.05, e * 1.2, 0.1, f - 0.14, STEEL);
          blk(gx, f - 0.06, gw, 0.3);
        });
        b(q, 2.3, 0.14, 0.2, 0, 2.72, f - 0.06, STEEL); b(q, 2.2, 0.02, 1.0, 0, 0.07, f + 0.3, 'greyd');
        mb(signM(), w + 0.4, 0.95, 0.3, 0, h - 0.1, f + 0.1);
        [-1, 1].forEach(e => { b(q, 0.32, 0.95, d + 0.4, e * (w / 2 + 0.04), h - 0.1, 0, 'white'); b(q, 0.34, 0.2, d + 0.42, e * (w / 2 + 0.04), h + 0.05, 0, 'verde'); });
        for (let i = 0; i < 5; i++) b(q, 0.9, 0.03, 0.16, -4.6 + i * 2.3, h - 0.14, f + 0.45, 'shojip');
        b(q, w + 0.4, 0.06, 0.9, 0, h - 0.12, f + 0.4, 'white');
        [[-4.9, '#e2231a', 'セール', '100円'], [-3.2, '#f2b90f', '新発売', 'おにぎり'], [4.2, '#1c6fd1', 'ATM', '24時間']].forEach(pz => mb(poster(pz[1], pz[2], pz[3]), 0.6, 0.8, 0.02, pz[0], 1.5, f - 0.02));
        // 窓ぎわの雑誌棚、複写機、ATM
        mb(goods(11, 'mag'), 3.6, 1.3, 0.34, -3.7, 0.12, f - 0.42);
        [0.2, 0.58, 0.96].forEach((y, i) => { b(q, 3.6, 0.02, 0.1, -3.7, y - 0.02, f - 0.66 - i * 0.0, 'enamel'); row('mag', -5.45, -1.95, y, f - 0.64, false, -1, i * 3); }); b(q, 3.7, 0.04, 0.4, -3.7, 1.42, f - 0.42, 'enamel'); blk(-3.7, f - 0.42, 3.6, 0.45);
        b(q, 0.75, 1.0, 0.65, 2.3, 0.12, f - 0.55, 'enamel'); b(q, 0.7, 0.1, 0.6, 2.3, 1.12, f - 0.55, 'greyd'); b(q, 0.24, 0.16, 0.03, 2.45, 1.2, f - 0.3, 'shojip'); blk(2.3, f - 0.55, 0.8, 0.7);
        b(q, 0.6, 1.55, 0.6, 4.0, 0.12, f - 0.55, 'greyd'); b(q, 0.4, 0.3, 0.03, 4.0, 1.1, f - 0.86, 'shojip'); b(q, 0.6, 0.18, 0.62, 4.0, 1.5, f - 0.55, 'blue'); blk(4.0, f - 0.55, 0.7, 0.7);
        // 中央の棚3列: 芯の板の両側に4段、売り物を一つずつ置く
        const AISLE = [['bag', 'bag', 'box', 'box'], ['cup', 'cup', 'bag', 'box'], ['bread', 'bread', 'box', 'cup'], ['daily', 'daily', 'box', 'can'], ['cup', 'box', 'bag', 'bag'], ['bread', 'can', 'box', 'daily']];
        [-3.6, -1.2, 1.2].forEach((lx, i) => {
          mb(WALL, 0.06, 1.5, 4.0, lx, 0.14, 0); b(q, 0.8, 0.14, 4.06, lx, 0.02, 0, 'greyd'); b(q, 0.8, 0.04, 4.06, lx, 1.62, 0, 'enamel');
          [-1, 1].forEach((e, si) => [0.18, 0.54, 0.9, 1.26].forEach((y, lv) => {
            b(q, 0.34, 0.02, 4.0, lx + e * 0.2, y - 0.02, 0, 'enamel'); mb(RAIL, 0.012, 0.042, 4.0, lx + e * 0.372, y - 0.04, 0);
            row(AISLE[i * 2 + si][lv], -1.98, 1.98, y, lx + e * 0.3, true, e, i * 11 + si * 5 + lv * 3, 2);
          }));
          [-1, 1].forEach((e, si) => { mb(WALL, 0.78, 1.5, 0.05, lx, 0.14, e * 2.03); [0.18, 0.54, 0.9, 1.26].forEach((y, lv) => { b(q, 0.78, 0.02, 0.27, lx, y - 0.02, e * 2.17, 'enamel'); mb(RAILS, 0.78, 0.042, 0.012, lx, y - 0.04, e * 2.305);
            row([['pet', 'pet', 'can', 'can'], ['bag', 'bag', 'box', 'box'], ['cup', 'cup', 'cup', 'box'], ['box', 'daily', 'daily', 'bag'], ['bread', 'bread', 'can', 'pet'], ['bag', 'box', 'cup', 'cup']][i * 2 + si][lv], lx - 0.37, lx + 0.37, y, e * 2.22, false, e, 60 + i * 13 + si * 7 + lv * 3, 2); }); });
          b(q, 0.6, 0.22, 0.03, lx, 2.5, 0, 'verde'); cyl(q, 0.01, 0.5, lx, 2.72, 0, 'greyd', { seg: 4 });
          blk(lx, 0, 0.8, 4.7);
        });
        // 奥: 飲料の冷蔵棚（扉つき）
        mb(lm(0xf1f5f7, 0.45), 8.6, 2.0, 0.2, -1.5, 0.15, -f + 0.3);
        [0.25, 0.62, 0.99, 1.36, 1.73].forEach((y, lv) => { mb(WHITE, 8.6, 0.02, 0.42, -1.5, y - 0.02, -f + 0.6); row(lv === 0 ? 'pet2' : lv < 3 ? 'pet' : 'can', -5.75, 2.75, y, -f + 0.74, false, 1, lv * 7, lv === 0 ? 2 : 3); mb(RAILL, 8.6, 0.036, 0.012, -1.5, y - 0.038, -f + 0.805); }); b(q, 8.7, 0.35, 0.7, -1.5, 2.15, -f + 0.5, 'greyd'); b(q, 8.4, 0.05, 0.05, -1.5, 2.1, -f + 0.82, 'shojip');
        for (let i = 0; i <= 11; i++) { b(q, 0.05, 2.0, 0.05, -5.8 + i * 0.782, 0.15, -f + 0.83, STEEL); if (i < 11) b(q, 0.03, 0.4, 0.05, -5.8 + i * 0.782 + 0.1, 1.0, -f + 0.86, 'greyd'); }
        b(q, 8.6, 1.95, 0.02, -1.5, 0.18, -f + 0.82, 'glass'); blk(-1.5, -f + 0.5, 8.7, 0.8);
        // 販促の札の帯（実店舗の冷蔵棚の上に並ぶ黄・赤の札）
        const popM = cv(1024, 64, (x, W3, H3) => { x.fillStyle = '#fff'; x.fillRect(0, 0, W3, H3); const q2 = K.texTools.rng(5); for (let px = 6; px < W3 - 60;) { const pw = 60 + q2() * 90, c2 = ['#ffd400', '#e2231a', '#fff', '#12924a', '#ffd400'][Math.floor(q2() * 5)]; x.fillStyle = c2; x.fillRect(px, 6, pw, H3 - 12); x.strokeStyle = '#999'; x.strokeRect(px, 6, pw, H3 - 12); txt(x, ['新発売', '20円引', 'おすすめ', '2個で', '期間限定', 'お買得'][Math.floor(q2() * 6)], px + pw / 2, H3 / 2, 20, c2 === '#fff' || c2 === '#ffd400' ? '#c8102e' : '#fff'); px += pw + 8; } }, 0.4);
        mb(popM, 8.6, 0.26, 0.02, -1.5, 2.2, -f + 0.87); mb(popM, 0.02, 0.24, 4.6, -w / 2 + 0.93, 1.88, -0.6);
        // アイスの平型冷凍庫: 白い仕切りかごに、棒アイス・カップ・袋を分けて入れる
        { const fx = 1.9, fz = 2.9; b(q, 1.8, 0.78, 0.9, fx, 0.1, fz, 'white'); b(q, 1.84, 0.06, 0.94, fx, 0.86, fz, 'stainless'); mb(lm(0xdfe9ee, 0.5), 1.66, 0.02, 0.76, fx, 0.62, fz); b(q, 1.8, 0.12, 0.02, fx, 0.45, fz - 0.46, 'verde'); blk(fx, fz, 1.9, 1.0);
          for (let i = 0; i <= 4; i++) b(q, 0.012, 0.2, 0.76, fx - 0.83 + i * 0.415, 0.64, fz, 'white'); b(q, 1.66, 0.2, 0.012, fx, 0.64, fz, 'white');
          const ICE = [['#e2231a', 'いちご', 'バー'], ['#8a5a2b', 'チョコ', 'モナカ'], ['#f5f1e6', 'バニラ', 'カップ'], ['#2a9d4b', '抹茶', 'アイス'], ['#1c6fd1', 'ソーダ', 'バー'], ['#f2b90f', 'レモン', '氷'], ['#e84a8a', 'もも', 'バー'], ['#16181c', 'クッキー', 'サンド']];
          for (let i = 0; i < 4; i++) for (let j2 = 0; j2 < 2; j2++) { const t = ICE[i * 2 + j2], m = pack(t[0], t[1], t[2]), bx = fx - 0.62 + i * 0.415, bz = fz - 0.19 + j2 * 0.38, cup = t[2] === 'カップ' || t[2] === 'アイス';
            for (let n = 0; n < 6; n++) { if (cup) put(geo('icup', () => new T.CylinderGeometry(0.045, 0.036, 0.06, 12)), m, bx - 0.1 + (n % 3) * 0.1, 0.67 + Math.floor(n / 3) * 0.0 , bz - 0.08 + Math.floor(n / 3) * 0.16); else put(BOX(0.34, 0.035, 0.075), m, bx + (r() - 0.5) * 0.03, 0.655 + (n % 2) * 0.036, bz - 0.12 + Math.floor(n / 2) * 0.115, (r() - 0.5) * 0.25, 0); } } }
        // 左: 弁当・おにぎりの冷蔵棚
        mb(WHITE, 0.12, 1.7, 4.6, -w / 2 + 0.22, 0.15, -0.6);
        [['bento', 0.3], ['sand', 0.68], ['oni', 1.02], ['oni', 1.3], ['milk', 1.56]].forEach((sv, lv) => { mb(WHITE, 0.5, 0.02, 4.6, -w / 2 + 0.52, sv[1] - 0.02, -0.6); mb(RAIL, 0.012, 0.042, 4.6, -w / 2 + 0.775, sv[1] - 0.04, -0.6); row(sv[0], -2.88, 1.68, sv[1], -w / 2 + 0.66, true, 1, lv * 5, sv[0] === 'bento' ? 1 : 2); }); b(q, 0.8, 0.3, 4.7, -w / 2 + 0.5, 1.85, -0.6, 'white'); b(q, 0.05, 0.04, 4.5, -w / 2 + 0.86, 1.83, -0.6, 'shojip'); b(q, 0.82, 0.14, 4.7, -w / 2 + 0.5, 0.02, -0.6, 'greyd'); blk(-w / 2 + 0.5, -0.6, 0.8, 4.7);
        // 右: レジ台、揚げ物の保温棚、珈琲の機械、うしろに煙草棚
        b(q, 0.7, 0.95, 4.4, 3.6, 0.1, -1.6, 'white'); b(q, 0.76, 0.05, 4.46, 3.6, 1.05, -1.6, 'enamel'); b(q, 0.02, 0.2, 4.4, 3.24, 0.75, -1.6, 'verde'); b(q, 0.02, 0.08, 4.4, 3.24, 0.62, -1.6, 'ochre'); blk(3.6, -1.6, 0.8, 4.5);
        [-2.6, -1.0].forEach(lz => { b(q, 0.36, 0.3, 0.4, 3.7, 1.1, lz, 'black'); b(q, 0.03, 0.24, 0.32, 3.5, 1.42, lz, 'shojip'); b(q, 0.2, 0.02, 0.3, 3.4, 1.1, lz + 0.5, 'greyd'); });
        b(q, 0.5, 0.55, 0.9, 3.6, 1.1, 0.1, 'glass'); b(q, 0.44, 0.03, 0.84, 3.6, 1.12, 0.1, 'shojip'); for (let k = 0; k < 8; k++) b(q, 0.14, 0.07, 0.08, 3.5 + (k % 2) * 0.2, 1.17 + Math.floor(k / 4) * 0.22, -0.2 + (k % 4) * 0.2, 'ochre'); b(q, 0.52, 0.05, 0.92, 3.6, 1.65, 0.1, STEEL);
        b(q, 0.45, 0.7, 0.5, 3.6, 1.1, -3.5, 'black'); b(q, 0.03, 0.2, 0.3, 3.36, 1.5, -3.5, 'shojip');
        mb(WALL, 0.08, 1.3, 3.8, w / 2 - 0.26, 1.22, -1.6); for (let lv = 0; lv < 7; lv++) { const y = 1.27 + lv * 0.175; b(q, 0.1, 0.012, 3.8, w / 2 - 0.35, y - 0.012, -1.6, 'enamel'); mb(RAIL, 0.008, 0.03, 3.8, w / 2 - 0.402, y - 0.036, -1.6); row('cig', -3.5, 0.3, y, w / 2 - 0.36, true, -1, lv * 4, 1); } b(q, 0.4, 1.15, 3.9, w / 2 - 0.36, 0.1, -1.6, 'enamel'); b(q, 0.26, 0.25, 3.9, w / 2 - 0.3, 2.5, -1.6, 'verde');
        TOWN.statics.push([world(cx, cz, ry, 4.45, -1.8, 0, 0)[0], world(cx, cz, ry, 4.45, -1.8, 0, 0)[2], ry - PIh, '店員', 'いらっしゃいませ。奥の冷蔵棚に飲み物、窓ぎわに雑誌があります。']);
        // 店先: ごみ箱、のぼり、自販機、柱の看板
        [3.0, 3.75, 4.5].forEach((lx, i) => { b(q, 0.6, 0.95, 0.5, lx, 0, f + 0.42, 'greyd'); b(q, 0.62, 0.1, 0.52, lx, 0.95, f + 0.42, ['blue', 'yellow', 'red'][i]); b(q, 0.3, 0.12, 0.02, lx, 0.7, f + 0.68, 'black'); }); blk(3.75, f + 0.42, 2.2, 0.6);
        [-5.2, -4.2].forEach((lx, i) => { cyl(q, 0.015, 2.4, lx, 0, f + 1.3, 'white', { seg: 5 }); b(q, 0.5, 1.6, 0.015, lx + 0.26, 0.75, f + 1.3, i ? 'blue' : 'red'); b(q, 0.3, 0.16, 0.3, lx, 0, f + 1.3, 'greyd'); });
        Pp.vending(q, -2.2, f + 0.5, 0, { col: 'white' }); blk(-2.2, f + 0.5, 1.2, 0.8);
        cyl(q, 0.08, 5.2, w / 2 + 1.4, 0, f + 1.2, 'dsteel', { seg: 8 }); mb(signM(), 2.6, 0.9, 0.25, w / 2 + 1.4, 5.2, f + 1.2);
        tg.add(q);
        TOWN.shops.push(world(cx, cz, ry, 0, 0, w, d));
        K.props.lights.push([cx + Math.sin(ry) * (f + 0.4), 3.1, cz + Math.cos(ry) * (f + 0.4), 2]);
      };
      TOWN.statics = [];
      TOWN.shops = [];
      const zs = [z0].concat(DIST.map(D => D.z), [z1]);
      // 看板の文字（店の種類だけ。実在の屋号は使わない）
      let SG = null;
      const sgs = () => {
        if (SG) return SG;
        const BG = [['#c8102e', '#fff'], ['#fff', '#c8102e'], ['#0b4ea2', '#fff'], ['#1f7a3d', '#fff'], ['#f2b90f', '#1a1a1a'], ['#111', '#ffd23c'], ['#fff', '#0b4ea2'], ['#e96a12', '#fff'], ['#f6f1e4', '#3a2a18'], ['#6a2c91', '#fff']];
        const V = ['喫茶', '居酒屋', '中華料理', '書店', '薬局', '歯科', '学習塾', 'カラオケ', '不動産', '理容室', 'ラーメン', 'クリーニング', 'そば処', '美容室', '焼肉', '整骨院', '花屋', '眼鏡', '文具', '寿司'];
        const H = ['貸店舗あります', '駅前不動産', '本と文具', '学習塾 生徒募集', '歯科・矯正', '24時間 駐車場', '中華料理 定食', '珈琲とケーキ', '囲碁・将棋', '音楽教室', '旅行案内', '設計事務所'];
        SG = { v: V.map((t, i) => cv(64, 64 * Math.max(4, t.length + 1), (x, W3, H3) => { const c = BG[i % BG.length]; x.fillStyle = c[0]; x.fillRect(0, 0, W3, H3); x.strokeStyle = c[1]; x.lineWidth = 3; x.strokeRect(4, 4, W3 - 8, H3 - 8); x.fillStyle = c[1]; x.font = 'bold 46px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const st = (H3 - 20) / t.length; [...t].forEach((ch, k) => x.fillText(ch === 'ー' ? '｜' : ch, W3 / 2, 10 + st * (k + 0.5))); }, 0.3)),
          h: H.map((t, i) => cv(512, 128, (x, W3, H3) => { const c = BG[(i * 3 + 1) % BG.length]; x.fillStyle = c[0]; x.fillRect(0, 0, W3, H3); x.fillStyle = c[1]; x.fillRect(0, H3 - 14, W3, 6); x.font = `bold ${Math.min(74, (W3 - 40) / t.length)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, W3 / 2, H3 / 2 - 4); }, 0.3)) };
        return SG;
      };
      shop(0, z0 + 7, Math.PI);                                   // 大通りの南の突き当たりに、入れる店
      for (let i = 0; i < zs.length - 1; i++) {
        const di = Math.min(DIST.length - 1, i), D = DIST[Math.max(0, i - 1)], fillK = (i === 0 ? DIST[0] : r() < 0.5 ? D : DIST[di]).fill;
        if (fillK === 'forest') continue;
        const low = fillK !== 'city', top = zs[i] - (i ? ST + 2 : 2), bot = zs[i + 1] + (i < zs.length - 2 ? ST + 2 : 2);
        [-1, 1].forEach(e => {
          for (let zz = top; zz - 6 > bot;) {
            const w = low ? 6 + r() * 4 : 8 + r() * 8, d = low ? 7 + r() * 3 : 10 + r() * 6, h = low ? (fillK === 'tree' ? 3.4 + r() * 1.2 : 5.5 + r() * 3) : 11 + r() * 24;
            if (zz - w < bot) break;
            const cx = e * (AV + 4.6 + d / 2), cz = zz - w / 2, B = world(cx, cz, -e * PIh, 0, 0, w, d);
            if (okAt(B, 1) && (fillK !== 'tree' || r() < 0.55)) { bldg(cx, cz, -e * PIh, w, d, h, low); TOWN.blocks.push(B); TOWN.nAve = (TOWN.nAve || 0) + 1; } else TOWN.nSkip = (TOWN.nSkip || 0) + 1;
            zz -= w + (low ? 0.2 + r() * 0.5 : 0.25 + r() * 0.7);
          }
        });
      }
      // 名建築の周辺環境: 敷地の両脇の帯に、その建物が実際に置かれている場所の要素を建てる（当たり判定つき）
      TOWN.lots.forEach(L => {
        const pd = L.pad; if (!pd || window.__nopre) return;
        const n = L.q.n, sg = n ? -1 : 1, zf = n ? L.rect[3] : L.rect[2], hw = L.w / 2, Dp = L.d, fr = n ? 0 : Math.PI;
        const X = u => L.cx + u, Z = v => zf + sg * v; let sd = Math.abs(Math.round(L.cx * 13)) + 7; const rr = () => { sd = (sd * 16807 + 11) % 2147483647; return (sd % 10000) / 10000; };
        const bx = (w, h, d, u, y, v, m, o) => b(tg, w, h, d, X(u), y, Z(v), m, o), cy = (rad, h, u, y, v, m, o) => K.cyl(tg, rad, h, X(u), y, Z(v), m, o);
        const blk = (u0, u1, v0, v1) => TOWN.blocks.push([Math.min(X(u0), X(u1)), Math.max(X(u0), X(u1)), Math.min(Z(v0), Z(v1)), Math.max(Z(v0), Z(v1))]);
        const tree = (u, v, h, o) => K.tree(tg, X(u), 0, Z(v), h, Object.assign({ lite: 1, seed: Math.round(u * 7 + v * 3 + 50) }, o));
        const surf = (me, kind, len, h) => {                             // 板目・石の目地を描いた面（のっぺりした壁を避ける）
          const SF = (TOWN.sf = TOWN.sf || {}), T0 = kind === 'ishi' ? 2.4 : 1.6;
          if (!SF[kind]) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); let q0 = 7; const rn = () => { q0 = (q0 * 16807 + 3) % 2147483647; return (q0 % 1000) / 1000; };
            if (kind === 'ishi') { x.fillStyle = '#4c4a46'; x.fillRect(0, 0, 256, 256); let y = 0; while (y < 256) { const rh = y > 200 ? 256 - y : 34 + Math.floor(rn() * 30); let xx = -Math.floor(rn() * 40); while (xx < 256) { const rw = 38 + Math.floor(rn() * 52), g2 = 118 + Math.floor(rn() * 46); x.fillStyle = `rgb(${g2 + 6},${g2 + 3},${g2 - 6})`; x.beginPath(); x.roundRect(xx + 2, y + 2, rw - 4, rh - 4, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.1)'; x.fillRect(xx + 5, y + 4, rw - 12, 3); x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(xx + 5, y + rh - 8, rw - 10, 4); xx += rw; } y += rh; } }
            else { const dk = kind === 'itad'; x.fillStyle = dk ? '#4d3725' : '#d8b87a'; x.fillRect(0, 0, 256, 256); for (let k = 0; k < 8; k++) { const g2 = Math.floor(rn() * 22) - 11; x.fillStyle = dk ? `rgb(${77 + g2},${55 + g2},${37 + g2})` : `rgb(${216 + g2},${184 + g2},${122 + g2})`; x.fillRect(k * 32 + 1, 0, 30, 256); for (let j = 0; j < 5; j++) { x.fillStyle = 'rgba(70,40,10,.13)'; x.fillRect(k * 32 + 4 + Math.floor(rn() * 24), 0, 1, 256); } x.fillStyle = dk ? '#231509' : '#7d5f33'; x.fillRect(k * 32, 0, 2, 256); } }
            const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; SF[kind] = t; }
          const ru = Math.max(1, Math.round(len / T0)), rv = kind === 'ishi' ? Math.max(1, Math.round(h / T0 * 2) / 2) : 1, key = kind + ru + '_' + rv;
          if (!SF[key]) { const t = SF[kind].clone(); t.needsUpdate = true; t.repeat.set(ru, rv); SF[key] = new T.MeshStandardMaterial({ map: t, roughness: 0.95 }); }
          me.material = SF[key]; return me; };
        const stoneW = (u0, v0, u1, v1, h) => { const hz = Math.abs(v1 - v0) > Math.abs(u1 - u0), len = hz ? Math.abs(v1 - v0) : Math.abs(u1 - u0); surf(bx(hz ? 0.5 : len, h, hz ? len : 0.5, (u0 + u1) / 2, 0, (v0 + v1) / 2, 'stone'), 'ishi', len, h); bx(hz ? 0.6 : len + 0.06, 0.08, hz ? len + 0.06 : 0.6, (u0 + u1) / 2, h, (v0 + v1) / 2, 'granite'); };
        const wallU = (u0, u1, v, h, th, m, cap) => { const me = bx(Math.abs(u1 - u0), h, th, (u0 + u1) / 2, 0, v, m); if (TXW) surf(me, TXW, Math.abs(u1 - u0), h); if (cap) bx(Math.abs(u1 - u0) + 0.2, 0.22, th + 0.7, (u0 + u1) / 2, h, v, cap); blk(u0, u1, v - th / 2, v + th / 2); };
        const wallV = (u, v0, v1, h, th, m, cap) => { const me = bx(th, h, Math.abs(v1 - v0), u, 0, (v0 + v1) / 2, m); if (TXW) surf(me, TXW, Math.abs(v1 - v0), h); if (cap) bx(th + 0.7, 0.22, Math.abs(v1 - v0) + 0.2, u, h, (v0 + v1) / 2, cap); blk(u - th / 2, u + th / 2, v0, v1); };
        let TXW = '';
        const ring = (h, th, m, cap, gate) => { TXW = m === 'hinoki' ? 'ita' : 'itad'; const o = hw + pd - 0.6; [-1, 1].forEach(e => { wallV(e * o, 1.6, Dp - 0.6, h, th, m, cap); wallU(e * gate, e * o, 1.6, h, th, m, cap); }); wallU(-o, o, Dp - 0.6, h, th, m, cap);
          const post = (u, v) => bx(0.17, h + 0.12, 0.17, u, 0, v, m === 'hinoki' ? 'wood' : m), run = (u0, v0, u1, v1) => { const len = Math.hypot(u1 - u0, v1 - v0), nn = Math.max(1, Math.round(len / 1.8)); for (let k = 0; k <= nn; k++) post(u0 + (u1 - u0) * k / nn, v0 + (v1 - v0) * k / nn); bx(Math.abs(u1 - u0) + 0.06, 0.09, Math.abs(v1 - v0) + 0.06, (u0 + u1) / 2, h * 0.55, (v0 + v1) / 2, m); bx(Math.abs(u1 - u0) + 0.06, 0.09, Math.abs(v1 - v0) + 0.06, (u0 + u1) / 2, 0.25, (v0 + v1) / 2, m); };
          TXW = ''; [-1, 1].forEach(e => { run(e * o, 1.6, e * o, Dp - 0.6); run(e * gate, 1.6, e * o, 1.6); }); run(-o, Dp - 0.6, o, Dp - 0.6); };
        const ground = kind => [-1, 1].forEach(e => strip(pd, Dp, kind, X(e * (hw + pd / 2)), (L.rect[2] + L.rect[3]) / 2, -0.061));
        const gate = (u, v, w, m, shin) => { [-1, 1].forEach(e => { cy(0.2, 4.3, u + e * w / 2, 0, v, m, { seg: 12 }); blk(u + e * w / 2 - 0.25, u + e * w / 2 + 0.25, v - 0.25, v + 0.25); }); bx(w + 1.7, 0.3, 0.3, u, 4.3, v, m); bx(w + (shin ? 0 : 0.9), 0.2, 0.14, u, 3.4, v, m); };
        const hut = (u, v, w, d, h, m, rm) => { bx(w, h, d, u, 0.5, v, m); [-1, 1].forEach(e => [-1, 1].forEach(f => bx(0.14, 0.5, 0.14, u + e * (w / 2 - 0.1), 0, v + f * (d / 2 - 0.1), m))); K.roof(tg, w + 1.2, d + 1.6, h * 0.55, X(u), h + 0.5, Z(v), rm, { roof: 0 }); blk(u - w / 2, u + w / 2, v - d / 2, v + d / 2); };
        const lump = (u, v, rad, m, sy) => { const me = K.dome(tg, rad, X(u), -rad * 0.28 * sy, Z(v), m, { roof: 0, seg: rad > 1.2 ? 16 : 12 }); if (me && me.scale) { me.scale.set(0.8 + rr() * 0.7, sy * (0.75 + rr() * 0.5), 0.8 + rr() * 0.6); me.rotation.y = rr() * 6.3; me.rotation.z = (rr() - 0.5) * 0.35; } return me; };
        const rock = (u, v, rad) => { lump(u, v, rad, 'rock', 0.62); if (rad > 0.85) blk(u - rad * 0.75, u + rad * 0.75, v - rad * 0.75, v + rad * 0.75); }, bush = (u, v, rad) => { lump(u, v, rad, 'masuHedge', 0.85); lump(u + rad * 0.7, v + rad * 0.3, rad * 0.7, 'masuHedge', 0.9); };
        const id = L.id, sides = f => [-1, 1].forEach(e => f(e, e * hw, e * (hw + pd)));
        if (id === 'ise') {                                              // 板垣と神明鳥居、杉の大木、東に古殿地（次の遷宮の敷地）と覆屋
          ground('gravel'); ring(1.9, 0.1, 'hinoki', 'hinoki', 2.8); gate(0, 1.6, 4.6, 'hinoki', 1);
          const cu = hw + pd / 2; strip(pd - 4, Dp - 9, 'path', X(cu), (L.rect[2] + L.rect[3]) / 2, -0.058);
          hut(cu, Dp / 2, 1.0, 1.0, 1.1, 'hinoki', 'hinoki');
          for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.78; bx(0.1, 0.7, 0.1, cu + Math.cos(a) * 2.2, 0, Dp / 2 + Math.sin(a) * 2.2, 'hinoki'); }
          [[0.25, 0.2], [0.75, 0.25], [0.3, 0.55], [0.7, 0.62], [0.45, 0.86]].forEach(q2 => { const u = -(hw + pd * q2[0]), v = 3 + (Dp - 6) * q2[1]; tree(u, v, 17 + rr() * 5, { kind: 'conifer' }); blk(u - 0.5, u + 0.5, v - 0.5, v + 0.5); });
        } else if (id === 'izumo') {                                     // 瑞垣と鳥居、両脇の摂社、松、手水舎と灯籠
          ground('gravel'); ring(2.1, 0.12, 'woodd', 'slate', 3); gate(0, 1.6, 5, 'woodd', 0);
          sides((e, a, o) => { const u = (a + o) / 2; hut(u, Dp * 0.62, 3.2, 4, 3.4, 'woodd', 'slate'); bx(1.4, 0.5, 1.6, u, 0, Dp * 0.62 - 2.9, 'woodd'); tree(u + e * 2, Dp * 0.25, 9, { r: 3 }); tree(u - e * 2.5, Dp * 0.9, 10, { r: 3.2 }); K.props.toro(tg, X(a + e * 2.2), Z(4.5), fr); });
          K.props.chozuya(tg, X(-(hw + pd / 2)), Z(6), fr); blk(-(hw + pd / 2) - 1.5, -(hw + pd / 2) + 1.5, 5, 7);
        } else if (id === 'horyuji') {                                   // 西院伽藍: 塔の東に金堂、まわりを回廊が囲む
          ground('gravel'); const o = hw + pd - 2.2;
          const cor = (u0, u1, v0, v1) => { const hz = Math.abs(v1 - v0) > Math.abs(u1 - u0), len = hz ? Math.abs(v1 - v0) : Math.abs(u1 - u0), um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
            hz ? wallV(um + Math.sign(um) * 1.7, v0, v1, 3, 0.25, 'plaster') : wallU(u0, u1, vm + 1.7, 3, 0.25, 'plaster');
            for (let k = 0; k <= Math.round(len / 3.2); k++) { const t = k / Math.round(len / 3.2) - 0.5; cy(0.2, 3, hz ? um - Math.sign(um) * 1.5 : um + t * len, 0, hz ? vm + t * len : vm - 1.5, 'woodd', { seg: 10 }); }
            K.roof(tg, hz ? 4.6 : len + 1, hz ? len + 1 : 4.6, 1.25, X(um), 3, Z(vm), 'kawara', hz ? { roof: 0, tw: 0, td: len + 1 } : { roof: 0 }); };
          [-1, 1].forEach(e => { cor(e * o, e * o, 3, Dp - 3); cor(e * 4, e * o, 3, 3); }); cor(-o, o, Dp - 3, Dp - 3);
          const ku = hw + pd * 0.45, kv = Dp * 0.5;                        // 金堂（二重の入母屋）
          bx(14, 1.1, 11.5, ku, 0, kv, 'granite'); bx(10.2, 4, 7.8, ku, 1.1, kv, 'plaster'); for (let k = 0; k < 6; k++) [-1, 1].forEach(f => cy(0.24, 4, ku - 5.4 + k * 2.16, 1.1, kv + f * 4.2, 'woodd', { seg: 10 }));
          K.roof(tg, 15, 12.4, 2.3, X(ku), 5.1, Z(kv), 'kawara', { roof: 0, tw: 9.6, td: 7 }); bx(8.4, 2.4, 6, ku, 7.2, kv, 'plaster'); K.roof(tg, 12, 9.4, 3, X(ku), 9.6, Z(kv), 'kawara', { roof: 0, tw: 6, td: 0 }); blk(ku - 7, ku + 7, kv - 5.75, kv + 5.75);
          [[-(hw + pd * 0.4), Dp * 0.3], [-(hw + pd * 0.5), Dp * 0.72]].forEach(q2 => { tree(q2[0], q2[1], 9, { r: 3 }); blk(q2[0] - 0.4, q2[0] + 0.4, q2[1] - 0.4, q2[1] + 0.4); }); K.props.toro(tg, X(-(hw + 3)), Z(6), fr, { s: 1.3 });
        } else if (id === 'nandaimon') {                                 // 門の両脇にのびる築地塀、参道の松と灯籠
          ground('gravel');
          sides((e, a, o) => { wallU(a - e * 2.5, o, Dp / 2, 3.4, 0.9, 'plaster', 'kawara'); for (let k = 0; k < 4; k++) bx(Math.abs(o - a) + 2.5, 0.05, 0.92, (a - e * 2.5 + o) / 2, 0.6 + k * 0.62, Dp / 2, 'tsuchikabe'); [0.3, 0.75].forEach(t => { const u = a + (o - a) * t, v = Dp / 2 + 4 + rr() * 3; tree(u, v, 10 + rr() * 2, { r: 3.4 }); blk(u - 0.4, u + 0.4, v - 0.4, v + 0.4); }); K.props.toro(tg, X(a + e * 1.8), Z(3.2), fr, { s: 1.4 }); });
        } else if (id === 'taian') {                                     // 露地: 飛石、蹲踞、灯籠、竹垣と植込み
          ground('grass'); const o = hw + pd - 0.5; [-1, 1].forEach(e => { K.props.hedge(tg, X(e * o), Z(1.5), X(e * o), Z(Dp - 0.5), 1.7); blk(e * o - 0.3, e * o + 0.3, 1.5, Dp - 0.5); }); K.props.hedge(tg, X(-o), Z(Dp - 0.5), X(o), Z(Dp - 0.5), 1.7); blk(-o, o, Dp - 0.8, Dp - 0.2);
          K.props.fence(tg, X(-o), Z(1.5), X(-2), Z(1.5), { m: 'hinoki' }); K.props.fence(tg, X(2), Z(1.5), X(o), Z(1.5), { m: 'hinoki' }); blk(-o, -2, 1.3, 1.7); blk(2, o, 1.3, 1.7);
          for (let k = 0; k < 9; k++) cy(0.26 + rr() * 0.1, 0.06, -(hw + 1.2 + k * 0.25) + Math.sin(k * 1.7) * 0.25, 0, 1.2 + k * 0.72, 'granite', { seg: 7 });
          const tu = -(hw + 3.6), tv = Dp * 0.55; cy(0.34, 0.42, tu, 0, tv, 'granite', { seg: 9 }); cy(0.22, 0.02, tu, 0.42, tv, 'water', { seg: 9 }); [[0.6, 0.1], [-0.5, 0.35], [0.1, -0.6]].forEach(q2 => cy(0.24, 0.12, tu + q2[0], 0, tv + q2[1], 'granite', { seg: 6 })); blk(tu - 0.4, tu + 0.4, tv - 0.4, tv + 0.4);
          K.props.toro(tg, X(tu - 1.1), Z(tv + 0.9), fr, { s: 0.8 });
          [[-(hw + 6), 0.3], [-(hw + 5), 0.8], [hw + 3, 0.25], [hw + 6, 0.6], [hw + 3.5, 0.88]].forEach(q2 => { const v = 2 + (Dp - 4) * q2[1]; tree(q2[0], v, 4.5 + rr() * 1.5, { r: 1.9 }); blk(q2[0] - 0.25, q2[0] + 0.25, v - 0.25, v + 0.25); });
        } else if (id === 'parthenon') {                                 // アクロポリスの丘: 岩盤、倒れた円柱の太鼓石、大理石の部材、オリーブと糸杉
          ground('earth');
          sides((e, a, o) => {
            for (let k = 0; k < 9; k++) { const u = a + (o - a) * (0.12 + rr() * 0.8), v = 2 + rr() * (Dp - 4), w = 0.8 + rr() * 1.6; bx(w, 0.35 + rr() * 0.5, 0.6 + rr() * 0.8, u, 0, v, 'marble', { ry: rr() * 3 }); if (w > 1.7) blk(u - 0.7, u + 0.7, v - 0.5, v + 0.5); }
            for (let k = 0; k < 3; k++) { const u = a + (o - a) * (0.25 + k * 0.25), v = Dp * (0.2 + 0.3 * k) + rr() * 2, nn = 1 + Math.floor(rr() * 3); for (let j = 0; j < nn; j++) cy(0.85, 0.75, u + (rr() - 0.5) * 0.12, j * 0.76, v, 'marble', { seg: 20 }); blk(u - 0.9, u + 0.9, v - 0.9, v + 0.9); }
            const cu = a + (o - a) * 0.6, cv = Dp * 0.72; for (let j = 0; j < 7 - (e > 0 ? 3 : 0); j++) cy(0.8 - j * 0.012, 0.9, cu, j * 0.9, cv, 'marble', { seg: 20 }); blk(cu - 0.9, cu + 0.9, cv - 0.9, cv + 0.9);
            [[0.3, 0.12, 4.5, 0], [0.75, 0.45, 5, 0], [0.4, 0.9, 9, 1]].forEach(q2 => { const u = a + (o - a) * q2[0], v = 2 + (Dp - 4) * q2[1]; tree(u, v, q2[2], q2[3] ? { kind: 'conifer', r: 0.9 } : { r: 2.2 }); blk(u - 0.3, u + 0.3, v - 0.3, v + 0.3); });
            stoneW(o - e * 0.4, 2, o - e * 0.4, Dp - 1, 0.9); blk(o - e * 0.4 - 0.3, o - e * 0.4 + 0.3, 2, Dp - 1);
          });
        } else if (id === 'pantheon' || id === 'nakagin') {              // ロトンダ広場を囲むローマの建物と噴水 ／ 隣に建て込むオフィスビル
          ground(id === 'pantheon' ? 'paving' : 'asphalt');
          const pal = (u0, u1, v0, v1, h, m) => { const w = Math.abs(u1 - u0), d = Math.abs(v1 - v0), um = (u0 + u1) / 2, vm = (v0 + v1) / 2; bx(w, h, d, um, 0, vm, m); bx(w + 0.5, 0.35, d + 0.5, um, h, vm, 'plaster'); bx(w + 0.16, 0.2, d + 0.16, um, 4.2, vm, 'plaster'); blk(u0, u1, v0, v1);
            [[0, 1, v0 - 0.06, w], [1, 0, 0, d]].forEach((F2, fi) => { const len = F2[3], nn = Math.max(2, Math.floor(len / 2.6)); for (let k = 0; k < nn; k++) { const t = (k + 0.5) / nn - 0.5;
              const put = (ww, hh, y, mm, dz) => fi ? [u0, u1].forEach((uu, ui) => bx(0.1, hh, ww, uu + (ui ? 1 : -1) * Math.sign(u1 - u0) * (0.05 + (dz || 0)), y, vm + t * len, mm)) : bx(ww, hh, 0.1, um + t * len, y, v0 - 0.05 - (dz || 0), mm);
              put(1.5, 2.9, 0.1, 'blackst'); for (let y = 5.2; y + 2 < h; y += 3.3) { put(1.0, 1.7, y, 'blackst'); put(1.5, 0.12, y - 0.14, 'plaster', 0.06); put(0.28, 1.7, y, 'green', 0.04); } } }); };
          if (id === 'pantheon') { sides((e, a, o) => { const i0 = a + e * 0.6, o0 = o - e * 0.3; if (e < 0) { pal(i0, o0, 1.5, Dp * 0.42, 17, 'ochre'); pal(i0, o0, Dp * 0.42 + 0.3, Dp - 1, 14.5, 'tsuchikabe'); } else { pal(i0, o0, 13, Dp * 0.55, 15.5, 'tsuchikabe'); pal(i0, o0, Dp * 0.55 + 0.3, Dp - 1, 18, 'ochre'); } });
            const fu = hw + pd * 0.5, fv = 6.5; cy(3.4, 0.25, fu, 0, fv, 'marble', { seg: 28 }); cy(3, 0.6, fu, 0.25, fv, 'marble', { seg: 28 }); cy(2.75, 0.04, fu, 0.84, fv, 'water', { seg: 28 }); cy(1.3, 1.5, fu, 0.3, fv, 'rock', { seg: 9, rt: 0.9 }); bx(0.9, 1, 0.9, fu, 1.8, fv, 'marble'); cy(0.36, 5.4, fu, 2.8, fv, 'hsred', { seg: 4, rt: 0.2 }); cy(0.2, 0.3, fu, 8.2, fv, 'hsred', { seg: 4, rt: 0.01 }); blk(fu - 3.4, fu + 3.4, fv - 3.4, fv + 3.4);
          } else sides((e, a, o) => { const w = pd - 0.8, d = Math.min(Dp - 2, 15), h = e < 0 ? 30 : 23; bldg(X(a + e * (0.4 + w / 2)), Z(1.2 + d / 2), fr, w, d, h, 0); blk(a + e * 0.4, a + e * (0.4 + w), 1.2, 1.2 + d); });
        } else if (id === 'smt') {                                       // 定禅寺通: ケヤキの大木の並木と、隣り合う中層のビル
          ground('paving');
          sides((e, a, o) => { const w = pd - 1, d = Math.min(Dp - 12, 18), h = e < 0 ? 24 : 19; bldg(X(a + e * (0.5 + w / 2)), Z(9 + d / 2), fr, w, d, h, 0); blk(a + e * 0.5, a + e * (0.5 + w), 9, 9 + d);
            [0.25, 0.75].forEach(t => { const u = a + (o - a) * t; tree(u, 4, 15 + rr() * 3, { r: 5.2 }); blk(u - 0.5, u + 0.5, 3.5, 4.5); cy(1.1, 0.05, u, 0, 4, 'dsteel', { seg: 16 }); }); K.props.bench(tg, X((a + o) / 2), Z(6.3), fr); });
        } else if (id === 'kanazawa21') {                                // 芝生の広場: 桜、ベンチ、低い植込み、園路
          ground('grass');
          sides((e, a, o) => { const um = (a + o) / 2; strip(2.4, Dp - 4, 'path', X(um), (L.rect[2] + L.rect[3]) / 2, -0.057);
            for (let k = 0; k < 5; k++) { const v = 6 + k * (Dp - 12) / 4, u = um + (k % 2 ? 1 : -1) * 3.6; tree(u, v, 6 + rr() * 2, { r: 2.8 }); blk(u - 0.3, u + 0.3, v - 0.3, v + 0.3); if (k % 2) K.props.bench(tg, X(um - e * 1.9), Z(v), fr + e * Math.PI / 2); }
            K.props.hedge(tg, X(o - e * 0.6), Z(2), X(o - e * 0.6), Z(Dp - 2), 0.8); blk(o - e * 0.9, o - e * 0.3, 2, Dp - 2); K.props.lamp(tg, X(um + e * 1.6), Z(Dp * 0.5), fr); });
        } else if (id === 'nmwa') {                                      // 前庭: 台座にのる彫刻、砂利敷き、公園の高木と鉄柵
          ground('gravel');
          sides((e, a, o) => { const um = (a + o) / 2;
            [0.28, 0.6].forEach((t, k) => { const v = Dp * t; bx(2.2, 1.3, 1.6, um, 0, v, 'granite'); bx(2.4, 0.12, 1.8, um, 1.3, v, 'granite'); cy(0.42, 1.5, um, 1.42, v, 'bronze', { seg: 8, rt: 0.3 }); cy(0.34, 0.5, um, 2.9, v, 'bronze', { seg: 8, rt: 0.24 }); bx(1.1, 0.34, 0.4, um, 2.2, v, 'bronze', { ry: 0.5 + k }); blk(um - 1.2, um + 1.2, v - 0.9, v + 0.9); });
            [0.12, 0.45, 0.8].forEach(t => { const u = o - e * 2, v = Dp * t + 2; tree(u, v, 13 + rr() * 3, { r: 4 }); blk(u - 0.4, u + 0.4, v - 0.4, v + 0.4); });
            K.props.fence(tg, X(a + e * 0.5), Z(1.4), X(o - e * 0.5), Z(1.4), { m: 'dsteel' }); blk(a, o, 1.2, 1.6); });
        } else if (id === 'yoyogi') {                                    // 石垣で囲んだ広場、ケヤキ、旗のポール
          ground('paving');
          sides((e, a, o) => { stoneW(o - e * 0.5, 2, o - e * 0.5, Dp - 2, 1.6); blk(o - e * 0.8, o - e * 0.2, 2, Dp - 2); stoneW(a + e * 3, 2, o - e * 0.5, 2, 1.2); blk(a + e * 3, o, 1.7, 2.3);
            for (let k = 0; k < 4; k++) { const u = (a + o) / 2 + (k % 2 ? 2.6 : -2.6), v = 8 + k * (Dp - 16) / 3; tree(u, v, 12 + rr() * 3, { r: 4.2 }); blk(u - 0.4, u + 0.4, v - 0.4, v + 0.4); }
            for (let k = 0; k < 3; k++) { const u = a + e * (1.2 + k * 0.9); cy(0.07, 9, u, 0, 3.4, 'stainless', { seg: 8 }); cy(0.12, 0.12, u, 9, 3.4, 'gold', { seg: 8 }); bx(1.3, 0.8, 0.02, u + 0.72, 7.9, 3.4, ['white', 'blue', 'red'][k]); blk(u - 0.15, u + 0.15, 3.25, 3.55); } });
        } else if (id === 'cathedral') {                                 // ルルドの洞窟を模した岩屋、植込み、駐車の車
          ground('paving');
          const gu = -(hw + pd * 0.5), gv = Dp * 0.45; [[0, 0, 4.2, 3.4], [-2.6, 0.6, 2.6, 2.3], [2.7, 0.4, 2.8, 2.6], [0.4, 1.8, 3.2, 2.9]].forEach(q2 => K.dome(tg, q2[2], X(gu + q2[0]), 0, Z(gv + q2[1]), 'rock', { roof: 0 })); bx(2.2, 2.4, 0.3, gu, 0, gv - 3.9, 'blackst'); bx(0.5, 1.2, 0.4, gu + 1.9, 2.3, gv - 3.3, 'white'); blk(gu - 5, gu + 5, gv - 4, gv + 4.5);
          K.props.bench(tg, X(gu), Z(gv - 6.5), fr + Math.PI); [[gu - 3.5, gv + 6.5], [gu + 3, gv + 7.5], [gu, 4]].forEach(q2 => { tree(q2[0], q2[1], 8 + rr() * 2, { r: 3 }); blk(q2[0] - 0.3, q2[0] + 0.3, q2[1] - 0.3, q2[1] + 0.3); });
          const pu = hw + pd * 0.5; for (let k = 0; k < 4; k++) { const v = 6 + k * 5.6; if (v > Dp - 5) break; if (k !== 2) { K.props.car(tg, X(pu), Z(v), fr + Math.PI / 2, { seed: k + 3 }); blk(pu - 2.3, pu + 2.3, v - 1, v + 1); } bx(pd - 3, 0.02, 0.12, pu, 0.005, v + 2.8, 'white'); }
          K.props.hedge(tg, X(hw + pd - 0.6), Z(2), X(hw + pd - 0.6), Z(Dp - 2), 1.2); blk(hw + pd - 0.9, hw + pd - 0.3, 2, Dp - 2);
        } else if (id === 'farnsworth') {                                // 川沿いの氾濫原: 草地、カエデの大木、砂利道、丸太の柵、川岸の茂み
          ground('grass');
          sides((e, a, o) => { const um = (a + o) / 2; strip(1.8, Dp - 3, 'path', X(a + e * 2), (L.rect[2] + L.rect[3]) / 2, -0.057);
            [[0.55, 0.15, 14], [0.7, 0.42, 17], [0.45, 0.68, 13], [0.75, 0.9, 16]].forEach(q2 => { const u = a + (o - a) * q2[0], v = 2 + (Dp - 4) * q2[1]; tree(u, v, q2[2] + rr() * 2, { r: 4.6 }); blk(u - 0.45, u + 0.45, v - 0.45, v + 0.45); });
            for (let k = 0; k < 7; k++) { const u = a + (o - a) * (0.3 + rr() * 0.65), v = 3 + rr() * (Dp - 6); bush(u, v, 0.7 + rr() * 0.6); }
            K.props.fence(tg, X(o - e * 0.5), Z(1.5), X(o - e * 0.5), Z(Dp - 1), { m: 'wood' }); blk(o - e * 0.7, o - e * 0.3, 1.5, Dp - 1); });
        } else if (id === 'savoye') {                                    // 入口の門番小屋（白い箱をピロティで持ち上げた小住宅）、砂利の車路、敷地の塀、並木
          ground('grass');
          const lu = -(hw + pd * 0.5), lv = 7;                              // 門番小屋
          bx(7.2, 2.5, 4.2, lu, 2.4, lv, 'white'); bx(7.3, 0.12, 4.3, lu, 4.9, lv, 'white'); bx(5.6, 0.95, 0.06, lu, 3.3, lv - 2.11, 'blackst').material = FX.winA; bx(5.6, 0.95, 0.06, lu, 3.3, lv + 2.11, 'blackst').material = FX.winB;
          [[-3, -1.6], [0, -1.6], [3, -1.6], [-3, 1.6], [3, 1.6]].forEach(q2 => { cy(0.11, 2.4, lu + q2[0], 0, lv + q2[1], 'white', { seg: 10 }); blk(lu + q2[0] - 0.15, lu + q2[0] + 0.15, lv + q2[1] - 0.15, lv + q2[1] + 0.15); });
          bx(2.2, 2.4, 2.6, lu + 0.6, 0, lv + 0.6, 'white'); bx(0.85, 2, 0.05, lu + 0.6, 0, lv - 0.72, 'green'); blk(lu - 0.5, lu + 1.7, lv - 0.7, lv + 1.9);
          for (let k = 0; k < 8; k++) bx(0.9, 0.05, 0.28, lu - 2.6, 0.28 + k * 0.28, lv + 1.2 - k * 0.3, 'white'); blk(lu - 3.1, lu - 2.1, lv - 1.2, lv + 1.4);
          strip(3, Dp - 2, 'gravel', X(hw + pd * 0.35), (L.rect[2] + L.rect[3]) / 2, -0.057);
          sides((e, a, o) => { wallV(o - e * 0.4, 1.5, Dp - 0.6, 2.1, 0.3, 'plaster', 'white'); [0.3, 0.55, 0.8].forEach(t => { const u = o - e * 2.6, v = Dp * t + (e < 0 ? 4 : 0); tree(u, v, 11 + rr() * 3, { r: 3.6 }); blk(u - 0.4, u + 0.4, v - 0.4, v + 0.4); }); });
        } else if (id === 'karuizawa') {                                 // カラマツの林、薪の山、石の小道、苔むした岩
          ground('earth');
          sides((e, a, o) => {
            for (let k = 0; k < 7; k++) { const u = a + (o - a) * (0.15 + rr() * 0.8), v = 2 + rr() * (Dp - 4); tree(u, v, 14 + rr() * 6, { kind: 'conifer', r: 2.2 }); blk(u - 0.35, u + 0.35, v - 0.35, v + 0.35); }
            for (let k = 0; k < 5; k++) { const u = a + (o - a) * (0.2 + rr() * 0.7), v = 3 + rr() * (Dp - 6), rad = 0.5 + rr() * 0.7; rock(u, v, rad); }
            if (e < 0) { const wu = a - 2.2, wv = 5; for (let j = 0; j < 4; j++) for (let k = 0; k < 7 - j; k++) cy(0.13, 0.9, wu - 0.9 + k * 0.27 + j * 0.13, 0.13 + j * 0.24, wv, 'wood', { seg: 7, rx: Math.PI / 2 }); bx(2.3, 0.06, 1.2, wu, 1.25, wv, 'slate'); [-1, 1].forEach(f => bx(0.08, 1.25, 0.08, wu + f * 1.05, 0, wv, 'woodd')); blk(wu - 1.2, wu + 1.2, wv - 0.6, wv + 0.6); }
            else for (let k = 0; k < 8; k++) cy(0.3 + rr() * 0.12, 0.06, a + 1.6 + Math.sin(k * 1.3) * 0.3, 0, 1.5 + k * 0.85, 'granite', { seg: 7 }); });
        } else if (id === 'fallingwater') {                              // 滝つぼから蛇行して流れ出す沢（石の川床と岸の岩）、茂み、広葉樹とツガの森
          ground('earth');
          const v0 = (L.pz + 9 * L.cs - zf) / sg, u0 = L.px - L.cx, WM2 = K.m('water').clone(); WM2.transparent = false; WM2.opacity = 1; WM2.depthWrite = true; WM2.color.multiplyScalar(0.62);           // 模型の滝つぼの位置
          sides((e, a, o) => { const pts = [], N = 9, us = u0 + e * 11.5, ue = o; for (let k = 0; k <= N; k++) { const t = k / N; pts.push([us + (ue - us) * t, v0 + Math.sin(t * 5.2 + (e > 0 ? 0 : 1.4)) * 3.2 * Math.min(1, t * 2.2) - (e > 0 ? 0 : Math.sin(1.4) * 0)]); }
            const vAt = u => { const t = Math.max(0, Math.min(1, (u - us) / (ue - us))) * N, k = Math.min(N - 1, Math.floor(t)); return pts[k][1] + (pts[k + 1][1] - pts[k][1]) * (t - k); };
            for (let k = 0; k < N; k++) { const A = pts[k], B = pts[k + 1], dx = X(B[0]) - X(A[0]), dz = Z(B[1]) - Z(A[1]), len = Math.hypot(dx, dz), ry = -Math.atan2(dz, dx), um = (A[0] + B[0]) / 2, vm = (A[1] + B[1]) / 2;
              b(tg, len + 2.4, 0.11, 6.4, X(um), 0, Z(vm), 'stone', { ry }); b(tg, len + 0.4, 0.13, 3.1, X(um), 0.005, Z(vm), 'water', { ry }).material = WM2; cy(1.55, 0.13, B[0], 0.005, B[1], 'water', { seg: 14 }).material = WM2;
              for (let j = 0; j < 5; j++) { const t = rr(), f = rr() < 0.5 ? -1 : 1, uu = A[0] + (B[0] - A[0]) * t, vv = A[1] + (B[1] - A[1]) * t + f * (1.7 + rr() * 1.3); rock(uu, vv, 0.45 + rr() * 0.75); }
              if (rr() < 0.7) rock(um + (rr() - 0.5) * 2, vm + (rr() - 0.5) * 1.6, 0.3 + rr() * 0.3); }
            for (let k = 0; k < 7; k++) { const u = a + (o - a) * (0.12 + rr() * 0.82), v = 2 + rr() * (Dp - 4); if (Math.abs(v - vAt(u)) < 5.5) continue; tree(u, v, 12 + rr() * 7, rr() < 0.4 ? { kind: 'conifer', r: 2.4 } : { r: 4 }); blk(u - 0.4, u + 0.4, v - 0.4, v + 0.4); }
            for (let k = 0; k < 7; k++) { const u = a + (o - a) * (0.1 + rr() * 0.85), v = 2 + rr() * (Dp - 4); if (Math.abs(v - vAt(u)) < 3.6) continue; bush(u, v, 0.9 + rr() * 0.5); } });
        } else if (id === 'hagia') {                                     // 庭園: 泉亭（シャドゥルヴァン）、霊廟、糸杉、植込みとベンチ
          ground('grass');
          const su = hw + pd * 0.5, sv = 9; cy(3.6, 0.3, su, 0, sv, 'marble', { seg: 8 }); cy(2, 1.1, su, 0.3, sv, 'marble', { seg: 16 }); for (let k = 0; k < 8; k++) { const a2 = k * Math.PI / 4 + 0.39; cy(0.16, 3, su + Math.cos(a2) * 3.1, 0.3, sv + Math.sin(a2) * 3.1, 'marble', { seg: 10 }); } cy(4.3, 0.3, su, 3.3, sv, 'grey', { seg: 8 }); K.dome(tg, 2.6, X(su), 3.6, Z(sv), 'grey', { roof: 0 }); blk(su - 3.3, su + 3.3, sv - 3.3, sv + 3.3);
          const tu = -(hw + pd * 0.5), tv = Dp * 0.3; cy(5.2, 6.5, tu, 0, tv, 'hsred', { seg: 8 }); cy(5.5, 0.4, tu, 6.5, tv, 'plaster', { seg: 8 }); K.dome(tg, 5, X(tu), 6.9, Z(tv), 'grey', { roof: 0 }); bx(2.2, 3.4, 0.2, tu, 0, tv - 4.85, 'blackst'); blk(tu - 5.2, tu + 5.2, tv - 5.2, tv + 5.2);
          sides((e, a, o) => { [0.55, 0.7, 0.85].forEach((t, k) => { const u = a + (o - a) * (0.25 + (k % 2) * 0.5), v = Dp * t; tree(u, v, 11 + rr() * 3, { kind: 'conifer', r: 1.0 }); blk(u - 0.35, u + 0.35, v - 0.35, v + 0.35); }); K.props.hedge(tg, X(a + e * 1), Z(Dp * 0.48), X(o - e * 1), Z(Dp * 0.48), 0.9); blk(a + e, o - e, Dp * 0.48 - 0.3, Dp * 0.48 + 0.3); K.props.bench(tg, X((a + o) / 2), Z(Dp * 0.48 - 1.2), fr); });
        }
      });
      (TOWN.gaps || []).forEach(G => {                               // 名建築の間の街並み（通りに面した店・ビル・家）
        const low = G[5] !== 'city';
        for (let x = G[1]; x < G[2] - 4;) {
          const w = Math.min(G[2] - x, low ? 6.5 + r() * 3.5 : 8 + r() * 7), d = low ? 7 + r() * 3 : 11 + r() * 6, h = low ? 4.2 + r() * 3 : 10 + r() * 22, cx = G[0] * (x + w / 2), cz = G[4] ? G[3] - ST - 1.5 - d / 2 : G[3] + ST + 1.5 + d / 2, B = [cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2];
          if (okAt(B, 0.4)) { bldg(cx, cz, G[4] ? 0 : Math.PI, w, d, h, low); TOWN.blocks.push(B); TOWN.nGap = (TOWN.nGap || 0) + 1; }
          x += w + 0.3 + r() * 0.5;
        }
      });
      // 裏の街区: 住宅街と官庁街は、通りの奥の空き地も建物で埋める（3列まで）
      DIST.forEach(D => {
        if (D.fill !== 'house' && D.fill !== 'city') return;
        const low = D.fill === 'house';
        [-1, 1].forEach(sd => {
          let zrow = D.z + sd * (ST + 2);
          for (let row = 0; row < (low ? 5 : 4); row++) {
            const dep = low ? 8 + r() * 2 : 13 + r() * 5;
            for (let x = -D.x1 - 6; x < D.x1 + 6;) {
              const w = low ? 6.5 + r() * 4 : 11 + r() * 10, h = low ? 3.4 + r() * 3.2 : 9 + r() * 30, cx = x + w / 2, cz = zrow + sd * dep / 2, B = [cx - w / 2, cx + w / 2, cz - dep / 2, cz + dep / 2];
              if (Math.abs(cx) > AV + 4 + w / 2 && okAt(B, 1.5)) { bldg(cx, cz, sd > 0 ? Math.PI : 0, w, dep, h, low, row > 0); TOWN.blocks.push(B); TOWN.nAve = (TOWN.nAve || 0) + 1; }
              x += w + (r() < 0.12 ? 3.5 : 0.4);
            }
            zrow += sd * (dep + (row % 2 ? 4.5 : 1.5));
          }
        });
      });
      // 遠景の高層ビル群（街区の外側を囲む）
      DIST.forEach(D => {
        if (D.fill !== 'house' && D.fill !== 'city') return;
        const city = D.fill === 'city', put = (cx, cz, ry) => { const w = 15 + r() * 11, dp = 15 + r() * 10, h = (city ? 50 : 30) + r() * r() * 85, sw = ry % Math.PI ? dp : w, sd2 = ry % Math.PI ? w : dp, B = [cx - sw / 2, cx + sw / 2, cz - sd2 / 2, cz + sd2 / 2]; if (okAt(B, 5)) { bldg(cx, cz, ry, w, dp, h, false, true); TOWN.blocks.push(B); TOWN.nTow = (TOWN.nTow || 0) + 1; } };
        [-1, 1].forEach(sd => { for (let x = -D.x1 - 70; x < D.x1 + 70; x += 20 + r() * 12) put(x, D.z + sd * (city ? 105 : 78) + (r() - 0.5) * 26, sd > 0 ? Math.PI : 0); });
        [-1, 1].forEach(e => { for (let k = 0; k < 7; k++) put(e * (D.x1 + 22 + r() * 60), D.z + (r() - 0.5) * 150, -e * PIh); });
      });
      // 大通り: 建物際まで歩道を舗装、外側線、ガードレール、交差点の停止線、歩道橋
      {
        const lane = AV - 2.2, mk = (w, l, x, zz, c2) => b(tg, w, 0.012, l, x, -0.045, zz, c2 || 'white');
        for (let i = 0; i < zs.length - 1; i++) {
          const top = zs[i] - (i ? ST : 0), bot = zs[i + 1] + (i < zs.length - 2 ? ST : 0), L = top - bot, cz = (top + bot) / 2; if (L < 6) continue;
          const urban = DIST[Math.min(DIST.length - 1, Math.max(0, i - 1))].fill !== 'forest' || i === 0;
          [-1, 1].forEach(e => {
            if (urban) strip(4.8, L, 'paving', e * (AV + 2.4), cz, -0.056);
            mk(0.15, L - 9, e * (lane - 0.3), cz);
            if (urban) for (let zz = top - 7; zz - 5.6 > bot + 7; zz -= 8.2) {                            // ガードレール（5.6m ごとに 2.6m の切れ目）
              const x = e * (lane + 0.18); for (let k = 0; k < 4; k++) b(tg, 0.07, 0.82, 0.07, x, -0.05, zz - k * 1.85, 'white'); [0.42, 0.7].forEach(y => b(tg, 0.05, 0.09, 5.6, x, y - 0.05, zz - 2.8, 'white'));
              TOWN.blocks.push([x - 0.06, x + 0.06, zz - 5.6, zz]);
            }
          });
          if (urban && L > 70 && i > 0) {                                                               // 歩道橋
            const zc = cz + 4, hw = AV + 4.2, G = 'concS', Rl = 'enamel';
            b(tg, hw * 2, 0.4, 2.4, 0, 4.9, zc, G); (TOWN.bridges = TOWN.bridges || []).push({ zc, hw }); [-1, 1].forEach(e2 => b(tg, 0.06, 1.1, 2.4, e2 * (hw - 0.03), 5.3, zc, Rl)); [-1, 1].forEach(e => { b(tg, e > 0 ? hw * 2 - 4 : hw * 2, 1.1, 0.06, 0, 5.3, zc + e * 1.17, Rl); [-1, 1].forEach(e2 => K.cyl(tg, 0.32, 4.9, e2 * (lane + 1.0), 0, zc + e * 0.7, G, { seg: 10 })); });
            [-1, 1].forEach(e => { const x = e * (hw - 1.0); for (let k = 0; k < 18; k++) b(tg, 1.9, 0.08, 0.32, x, 4.9 - (k + 1) * 0.272, zc + 1.2 + k * 0.3 + 0.16, G); [-1, 1].forEach(e2 => { b(tg, 0.1, 0.5, 6.6, x + e2 * 0.95, 2.2, zc + 3.9, G, { rx: 0.737 }); b(tg, 0.05, 0.08, 6.6, x + e2 * 0.95, 3.5, zc + 3.9, Rl, { rx: 0.737 }); }); K.cyl(tg, 0.2, 2.4, x, 0, zc + 3.9, G, { seg: 8 }); TOWN.blocks.push([e * (lane + 1.0) - 0.35, e * (lane + 1.0) + 0.35, zc - 1.05, zc + 1.05]); });
            const D2 = DIST[Math.min(DIST.length - 1, i)], gm = cv(512, 256, (x, W3, H3) => { x.fillStyle = '#0b4ea2'; x.fillRect(0, 0, W3, H3); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(8, 8, W3 - 16, H3 - 16); x.fillStyle = '#fff'; x.font = 'bold 60px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('↑ ' + D2.n, W3 / 2, H3 * 0.36); x.font = 'bold 34px sans-serif'; x.fillText('大通り', W3 / 2, H3 * 0.72); });
            b(tg, 4.2, 2.1, 0.08, -lane / 2, 5.4, zc + 1.26, 'blue').material = gm;
          }
        }
        DIST.forEach(D => {
          const hw = ST - 2.2;
          [-1, 1].forEach(e => { [-1, 1].forEach(s2 => mk(D.x1 - AV - 6, 0.15, s2 * (AV + 6 + (D.x1 - AV - 6) / 2), D.z + e * (hw - 0.3))); });
          mk(lane - 0.4, 0.45, -lane / 2, D.z + ST + 4.7); mk(lane - 0.4, 0.45, lane / 2, D.z - ST - 4.7);
          mk(0.45, hw - 0.3, -(AV + 4.7), D.z - hw / 2); mk(0.45, hw - 0.3, AV + 4.7, D.z + hw / 2);
        });
      }
      DIST.forEach((D, i) => { if (D.fill === 'forest') return; [[1, 1], [-1, -1], [1, -1]].slice(0, D.fill === 'city' ? 3 : 2).forEach((e, k) => TOWN.statics.push([e[0] * (AV + 1.4), D.z + e[1] * (ST + 1.3), r() * 6.28, '待ち合わせの人', ''])); });
      // 路肩に停めた車（大通りと各通り）
      const CC = ['white', 'grey', 'black', 'blue', 'red', 'enamel', 'greyd', 'stainless'];
      TOWN.frontFree = (x, z) => !TOWN.lots.some(L => L.front && Math.abs(L.front[0] - x) < 3.5 && Math.abs(L.front[1] - z) < 4);   // 名建築の到着地点のそばには柱を立てない
      for (let zz = z0 - 8; zz > z1 + 8; zz -= 7.5) [-1, 1].forEach(e => { if (r() < 0.38 && !DIST.some(D => Math.abs(D.z - zz) < ST + 6)) { const x = e * (AV - 3.2), col = CC[Math.floor(r() * CC.length)]; if (Math.hypot(x - W.x, zz - W.z) < 6 || Math.hypot(x - 3, zz - 16) < 6) return;   // 出発地点・現在地には停めない
        Pp.car(tg, x, zz, e > 0 ? Math.PI : 0, { col }); TOWN.blocks.push([x - 0.9, x + 0.9, zz - 2.2, zz + 2.2]); } });
      DIST.forEach(D => { if (D.fill === 'forest') return; for (let x = -D.x1 + 8; x < D.x1 - 8; x += 7.5) [-1, 1].forEach(e => { if (Math.abs(x) > AV + 9 && r() < (D.fill === 'tree' ? 0.12 : 0.34)) { const zz = D.z + e * (ST - 3.2), col = CC[Math.floor(r() * CC.length)]; if (TOWN.lots.some(L => L.front && Math.abs(L.front[0] - x) < 6.5 && Math.abs(L.front[1] - zz) < 10)) return;   // 名建築の前（到着地点）には停めない
        Pp.car(tg, x, zz, e > 0 ? -PIh : PIh, { col }); TOWN.blocks.push([x - 2.2, x + 2.2, zz - 0.9, zz + 0.9]); } }); });
    }
    // 木: 並木・社寺の杜・公園・郊外の森
    const free = (x, zz, m) => !(x > TOWN.homeR[0] - m - 6 && x < TOWN.homeR[1] + m + 6 && zz > TOWN.homeR[2] - m - 2 && zz < TOWN.homeR[3] + m + 6) && !TOWN.lots.some(L => x > L.zone[0] - m && x < L.zone[1] + m && zz > L.zone[2] - m && zz < L.zone[3] + m) && !TOWN.roads.some(R => x > R[0] - 1 && x < R[1] + 1 && zz > R[2] - 1 && zz < R[3] + 1) && !TOWN.blocks.some(B => x > B[0] - 2 && x < B[1] + 2 && zz > B[2] - 2 && zz < B[3] + 2);
    for (let zz = z0 - 6; zz > z1 + 6; zz -= 17) [-1, 1].forEach(e => { const x = e * (AV + 2.6); if (free(x, zz, 1)) K.tree(tg, x, 0, zz, 7 + r() * 2, { r: 2.4, seed: Math.round(zz * 3 + e), lite: 1 }); });
    DIST.forEach(D => {
      const n = D.fill === 'forest' ? 90 : D.fill === 'tree' ? 34 : 8;
      for (let i = 0, k = 0; i < n && k < n * 6; k++) {
        const x = (r() * 2 - 1) * (D.x1 + 14), zz = D.z + (r() * 2 - 1) * 46;
        if (!free(x, zz, D.fill === 'forest' ? 0.5 : 3)) continue;
        i++;
        const h = D.fill === 'forest' ? 11 + r() * 8 : 6 + r() * 6;
        K.tree(tg, x, 0, zz, h, r() < (D.fill === 'forest' ? 0.45 : 0.15) ? { kind: 'conifer', seed: i * 7 + 1, lite: 1 } : { r: h * 0.3, seed: i * 7 + 2, lite: 1 });
      }
    });
    // 小物: 街区ごとに通り沿いへ（住宅街=電柱と電線・自販機・ポスト・自転車、官庁街=街路灯・ベンチ・植えます・バス停、社寺=鳥居・石灯籠・手水舎、公園=石積み・太鼓石、森=木柵）
    {
      const Pp = K.props, PIh = Math.PI / 2, solid = (x, zz, w, d) => TOWN.blocks.push([x - w / 2, x + w / 2, zz - d / 2, zz + d / 2]);
      const fronts = TOWN.lots.map(L => L.front);
      const clear = (x, zz) => Math.abs(x) > AV + 2.5 && !fronts.some(f => Math.abs(f[0] - x) < 3 && Math.abs(f[1] - zz) < 7);
      for (let zz = z0 - 14, i = 0; zz > z1 + 8; zz -= 34, i++) [-1, 1].forEach(e => {            // 大通りの街路灯
        if (!DIST.some(D => Math.abs(D.z - zz) < ST + 3)) Pp.lamp(tg, e * (AV - 1.9), zz, -e * PIh);
        if (i % 2 === 0 && !DIST.some(D => Math.abs(D.z - zz - 9) < ST + 3)) Pp.bench(tg, e * (AV - 0.6), zz + 9, -e * PIh);
      });
      DIST.forEach((D, di) => {
        const zN = D.z - ST + 1.9, zS = D.z + ST - 1.9, bN = D.z - ST + 0.45, bS = D.z + ST - 0.45, x1 = D.x1 - 3;
        [-1, 1].forEach(e => { Pp.zebra(tg, e * (AV + 2.4), D.z, ST * 2 - 4.6, 3, false); });             // 交差点の横断歩道
        [-1, 1].forEach(e => Pp.zebra(tg, 0, D.z + e * (ST + 2.4), AV * 2 - 4.6, 3, true));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(k => { Pp.bollard(tg, k[0] * (AV + 0.7), D.z + k[1] * (ST - 1.7)); Pp.bollard(tg, k[0] * (AV - 1.7), D.z + k[1] * (ST + 0.7)); });
        for (let x = -x1 + 9; x < x1; x += 37) if (Math.abs(x) > AV + 4) Pp.manhole(tg, x, D.z + 1.4);
        if (D.fill === 'house') {
          let prev = null;
          for (let x = -x1, i = 0; x <= x1; x += 27, i++) {                                        // 北側の歩道に電柱、電線でつなぐ
            const px = Math.abs(x) < AV + 2 ? (x < 0 ? -AV - 2 : AV + 2) : x;
            if (TOWN.frontFree(px, zN)) { Pp.pole(tg, px, zN, 0, { tr: i % 3 === 1 }); solid(px, zN, 0.3, 0.3); }
            if (prev != null) Pp.wires(tg, [prev, zN + 0.13], [px, zN + 0.13]);
            prev = px;
          }
          let k = 0;
          for (let x = -x1 + 6; x < x1; x += 19 + r() * 9) {
            const south = k % 2 === 0, bz = south ? bS : bN, ry = south ? Math.PI : 0;
            if (!clear(x, bz)) continue;
            const t = k++ % 4;
            if (t === 0) { Pp.vending(tg, x, bz, ry, { col: ['white', 'red', 'blue'][Math.floor(r() * 3)] }); solid(x + (south ? -0.3 : 0.3), bz, 1.7, 0.8); }
            else if (t === 1) Pp.bike(tg, x, bz + (south ? -0.1 : 0.1), PIh + (r() - 0.5) * 0.5, { col: ['blue', 'red', 'green', 'grey'][Math.floor(r() * 4)] });
            else if (t === 2) { Pp.post(tg, x, bz, ry); solid(x, bz, 0.6, 0.5); }
            else Pp.planter(tg, x, bz, ry);
          }
        } else if (D.fill === 'city') {
          for (let x = -x1; x <= x1; x += 24) if (Math.abs(x) > AV + 3) { if (TOWN.frontFree(x, zN)) Pp.lamp(tg, x, zN, 0); if (TOWN.frontFree(x + 12, zS)) Pp.lamp(tg, x + 12, zS, Math.PI); }
          let k = 0;
          for (let x = -x1 + 8; x < x1; x += 15 + r() * 8) {
            const south = k % 2 === 1, bz = south ? bS : bN, ry = south ? Math.PI : 0;
            if (!clear(x, bz)) continue;
            const t = k++ % 5;
            if (t === 0 || t === 3) Pp.bench(tg, x, bz, ry);
            else if (t === 1) { Pp.planter(tg, x, bz, ry); solid(x, bz, 1.4, 0.6); }
            else if (t === 2) Pp.sign(tg, x, bz, ry);
            else { Pp.vending(tg, x, bz, ry, { col: 'white' }); solid(x + (south ? -0.3 : 0.3), bz, 1.7, 0.8); }
          }
          Pp.busstop(tg, AV + 16, zS, Math.PI); Pp.busstop(tg, -AV - 16, zN, 0);
          for (let x = AV + 12; x < AV + 21; x += 1.5) if (Math.abs(x - AV - 16) > 1) Pp.bollard(tg, x, zS - 0.1);
        } else if (di === 2) {                                                                      // 社寺の杜
          [-1, 1].forEach(e => { Pp.torii(tg, e * (AV + 6), D.z, PIh, { w: ST * 2 - 3.4 }); solid(e * (AV + 6), D.z - ST + 1.7, 0.6, 0.6); solid(e * (AV + 6), D.z + ST - 1.7, 0.6, 0.6); });
          for (let x = AV + 12; x < x1; x += 9) [-1, 1].forEach(e => { [bN, bS].forEach((bz, j) => { if (clear(e * x, bz)) { Pp.toro(tg, e * x, bz, 0, { s: 1.15 }); solid(e * x, bz, 0.7, 0.7); } }); });
          TOWN.lots.filter(L => L.D === D).forEach((L, i) => {
            const sx = L.front[0] + (i % 2 ? 4.2 : -4.2), sz = L.front[1] + (L.q.n ? -3.2 : 3.2);
            if (i % 2 === 0) { Pp.chozuya(tg, sx, sz + (L.q.n ? -2 : 2), L.q.n ? PIh : -PIh); solid(sx, sz + (L.q.n ? -2 : 2), 1.2, 2.2); }
            Pp.kosatsu(tg, L.front[0] + (i % 2 ? -3.4 : 3.4), sz, L.q.n ? 0 : Math.PI);
            [-1, 1].forEach(e => { Pp.toro(tg, L.front[0] + e * 2.3, sz, 0, { s: 1.3 }); solid(L.front[0] + e * 2.3, sz, 0.8, 0.8); });
          });
        } else if (di === 3) {                                                                      // 古典の丘公園
          for (let x = AV + 8; x < x1 - 6; x += 21) [-1, 1].forEach(e => {
            if (clear(e * x, bN)) { Pp.stonewall(tg, e * x - 5, bN, e * x + 5, bN); solid(e * x, bN, 10, 0.5); Pp.bench(tg, e * x, bN + 0.75, 0); }
            if (clear(e * x + 10, bS)) { Pp.drum(tg, e * x + 10, bS, r() * 3, { two: r() < 0.5 }); solid(e * x + 10, bS, 1.1, 1.1); Pp.drum(tg, e * x + 12.2, bS - 0.2, r() * 3, { lie: 1, r: 0.5 }); }
          });
          TOWN.lots.filter(L => L.D === D).forEach(L => Pp.sign(tg, L.front[0] + 4, L.front[1] + (L.q.n ? -2.6 : 2.6), L.q.n ? 0 : Math.PI));
          for (let x = -x1; x <= x1; x += 30) if (Math.abs(x) > AV + 3 && TOWN.frontFree(x, zN)) Pp.lamp(tg, x, zN, 0);
        } else {                                                                                    // 郊外の森
          for (let x = AV + 5; x < x1; x += 14.4) [-1, 1].forEach(e => [bN - 0.6, bS + 0.6].forEach(bz => { if (clear(e * x + 7, bz)) Pp.fence(tg, e * x, bz, e * x + 12.6, bz); }));
          TOWN.lots.filter(L => L.D === D).forEach(L => Pp.kosatsu(tg, L.front[0] + 3.2, L.front[1] + (L.q.n ? -2.4 : 2.4), L.q.n ? 0 : Math.PI));
          for (let x = -x1 + 10; x <= x1; x += 46) if (Math.abs(x) > AV + 3 && TOWN.frontFree(x, zN)) Pp.lamp(tg, x, zN, 0);
        }
      });
    }
    buildFx(); buildGame();
    tg.updateMatrixWorld(true);
    const keep = tg.children.filter(o => o.userData.keep);
    keep.forEach(o => { K.bake(o); tg.remove(o); });
    {                                                         // 100m四方ごとにまとめる（視界の外と遠くを描かずに済む）
      const cells = new Map(), bx = new T.Box3(), cv3 = new T.Vector3(), CS = 100;
      tg.children.slice().forEach(o => { bx.setFromObject(o); if (bx.isEmpty()) return; bx.getCenter(cv3); const sz = bx.getSize(new T.Vector3()), det = !o.userData.isTree && sz.y < 3.2 && Math.max(sz.x, sz.z) < 6 && bx.max.y > 0.12;   // 小物（車・ベンチ・柵の柱など）は近くだけ描く
        const k = Math.floor(cv3.x / CS) + ',' + Math.floor(cv3.z / CS) + (det ? 'd' : ''); if (!cells.has(k)) { const cg = new T.Group(); cg.userData.det = det ? 1 : 0; cg.userData.cc = [(Math.floor(cv3.x / CS) + 0.5) * CS, (Math.floor(cv3.z / CS) + 0.5) * CS]; cells.set(k, cg); } cells.get(k).attach(o); });
      TOWN.cells = [...cells.values()];
      // 区画ごとに「素材の柄合わせ（部品ごとに形の写しを作る）→まとめる」を済ませる。街全体の写しを一度に抱えないため（読み込み時の記憶域の山を下げる）
      TOWN.cells.forEach(cg => { tg.add(cg); cg.updateMatrixWorld(true); K.bake(cg); batch(cg, new T.Box3(new T.Vector3(-1e5, -1e5, -1e5), new T.Vector3(1e5, 1e5, 1e5)), false); freeCPU(cg); });
    }
    keep.forEach(o => tg.add(o));
    // 集めるもの: 作り込んだ建物の各部屋に「見どころの印」、通りに「かけら」
    const put = (x, y, zz, kind, lot, name) => TOWN.items.push({ x, y, z: zz, kind, lot, name });
    TOWN.lots.forEach(L => { if (L.solid) (K.byId[L.id].floors || []).forEach((f, i) => { if (i) put(L.px + f.x * L.cs + f.z * L.sn, f.y + 1.0, L.pz - f.x * L.sn + f.z * L.cs, 1, L, f.n); }); });
    TOWN.roads.forEach(R => { const w = R[1] - R[0], l = R[3] - R[2], ns = l > w, n = Math.floor((ns ? l : w) / 24); for (let i = 1; i < n; i++) { const t = (ns ? R[2] : R[0]) + i * 24; put(ns ? (i % 2 ? 5.9 : -5.9) : t, 1.0, ns ? t : (R[2] + R[3]) / 2 + (i % 2 ? 4.4 : -4.4), 0); } });
    const dummy = new T.Object3D();
    TOWN.inst = [0, 1].map(k => {
      const list = TOWN.items.filter(it => it.kind === k);
      const im = new T.InstancedMesh(new T.OctahedronGeometry(k ? 0.2 : 0.16), new T.MeshStandardMaterial({ color: k ? 0xffd34a : 0x62c8ff, emissive: k ? 0xffb300 : 0x1e90ff, emissiveIntensity: 2.2, roughness: 0.3 }), list.length);
      list.forEach((it, i) => { it.im = im; it.i = i; it.key = k + ':' + i; dummy.position.set(it.x, it.y, it.z); dummy.scale.setScalar(TOWN.got.has(it.key) ? 0 : 1); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); if (TOWN.got.has(it.key)) it.done = 1; });
      im.frustumCulled = false; tg.add(im);
      return im;
    });
    // 通りを歩く人
    const cols = [[0x8a4b3a, 0x2d3440], [0x4d6b52, 0x51463c], [0xc9c3b4, 0x394a63], [0x6b5b8a, 0x2f2f33], [0xb98a2e, 0x3b3b3b], [0x3f6f8c, 0x6a6258]];
    TOWN.roads.forEach((R, ri) => { const w = R[1] - R[0], l = R[3] - R[2], ns = l > w; [-1, 1].forEach((e, k0) => { for (let m = 0, nn = Math.max(1, Math.min(TOUCH ? 3 : 5, Math.round(Math.max(w, l) / 70))); m < nn; m++) { const k = k0 + m; const f = figure(cols[(ri * 2 + k) % cols.length].concat([0, [0x2b2320, 0x5a4636, 0x8c8c8c][(ri + k) % 3]])); tg.add(f); TOWN.npcs.push({ f, ns, a: ns ? R[2] + 3 : R[0] + 3, b: ns ? R[3] - 3 : R[1] - 3, c: ns ? e * (AV - 1.1) : (R[2] + R[3]) / 2 + e * (ST - 1.1), t: r(), dir: e, sp: 1.1 + r() * 0.5, ph: r() * 6 }); } }); });
    (TOWN.statics || []).forEach((st, i) => { const f = figure(cols[i % cols.length].concat([0, 0x2b2320])); f.position.set(st[0], 0, st[1]); f.rotation.y = st[2]; tg.add(f); TOWN.npcs.push({ f, st: 1, name: st[3], line: st[4] }); });
  }

  // 建物は近づいたときに作り、遠く離れたら手放す（起動を軽く、記憶域を小さく保つ）
  const lotDist = L => Math.hypot(Math.max(L.rect[0] - W.x, 0, W.x - L.rect[1]), Math.max(L.rect[2] - W.z, 0, W.z - L.rect[3]));
  function ensure(L) {
    if (L.g) return;
    const g = model(L.id);
    g.position.set(L.px, 0, L.pz); g.rotation.y = L.rot; g.userData.tw = L.wide;
    world.add(g); g.updateMatrixWorld(true); freeCPU(g);
    L.g = g;
    L.cols = g.userData.col.filter(o => { const u = o.userData; return !u.ctx || L.wide || u.near; });
    L.doors = g.userData.doors || [];
    applyVis();
  }
  function drop(L) {
    if (!L.g) return;
    world.remove(L.g);
    // 画像も手放す。ほかで使っている画像は残す（描画用の記憶域がたまり続けないように）
    const texOf = (root, set) => { root.traverse(o => (o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []).forEach(m => { for (const k in m) { const t = m[k]; if (t && t.isTexture) set.add(t); } })); return set; };
    const mine = texOf(L.g, new Set()), used = texOf(scene, new Set());
    L.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    mine.forEach(t => { if (!used.has(t) && !t.userData.lean) t.dispose(); });
    built.delete(L.id);
    L.g = null; L.cols = null;
  }
  const lotAt = (x, z) => TOWN.lots.find(L => { const dx = x - L.px, dz = z - L.pz, lx = L.cs * dx - L.sn * dz, lz = L.sn * dx + L.cs * dz; return lx > L.box.min.x && lx < L.box.max.x && lz > L.box.min.z && lz < L.box.max.z; });
  function jump() { if (TOWN.drive) return; if (!TOWN.air) { TOWN.air = true; TOWN.vy = (TOWN.run ? 5.6 : 4.7) * (TOWN.fxHigh > performance.now() ? 1.3 : 1); TOWN.j2 = TOWN.fxJump > performance.now() ? 2 : 1; sfx('jump'); } else if (TOWN.j2) { TOWN.j2--; TOWN.vy = 4.6; sfx('jump', 1.4); } }
  function travel(id) {
    document.body.classList.remove('sheet');
    const L = TOWN.lots.find(l => l.id === id);
    if (!L) return;
    W.x = L.front[0]; W.z = L.front[1]; W.y = 0; TP.yaw = L.front[2]; TP.pitch = 0.15; TOWN.air = false; hero.rotation.y = TP.yaw + Math.PI; ensure(L);
  }
  let toastT = 0;
  function toast(t, big) { const e = $('#toast'); e.textContent = t; e.className = big ? 'show big' : 'show'; clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, big ? 4200 : 2200); }
  function stepTown(dt) {
    let mx = joy.x, mz = joy.y;
    if (keys.KeyW || keys.ArrowUp) mz -= 1;
    if (keys.KeyS || keys.ArrowDown) mz += 1;
    if (keys.KeyA) mx -= 1;
    if (keys.KeyD) mx += 1;
    if (Math.abs(joy.x) > 0.25 && !TOWN.drive) TP.yaw -= joy.x * 1.5 * dt;          // 丸を横に倒すと向きも変わる（親指1本で歩ける）
    if (keys.ArrowLeft) TP.yaw += 1.8 * dt;
    if (keys.ArrowRight) TP.yaw -= 1.8 * dt;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const car = TOWN.drive;
    if (car) {                                              // 車: 道路の上だけ走れる。ぶつかると跳ね返る
      car.v = Math.max(-5, Math.min(17, (car.v + -mz * 10 * dt) * Math.pow(0.5, dt)));
      car.h -= mx * 1.7 * dt * Math.max(-1, Math.min(1, car.v / 5));
      const nx = car.x + Math.sin(car.h) * car.v * dt, nz = car.z + Math.cos(car.h) * car.v * dt;
      if (TOWN.roads.some(R => nx > R[0] + 1 && nx < R[1] - 1 && nz > R[2] + 1 && nz < R[3] - 1) && !TOWN.blocks.some(B => nx > B[0] - 0.7 && nx < B[1] + 0.7 && nz > B[2] - 0.7 && nz < B[3] + 0.7)) { car.x = nx; car.z = nz; }
      else { if (Math.abs(car.v) > 3) sfx('land'); car.v *= -0.3; }
      car.g.position.set(car.x, 0, car.z); car.g.rotation.y = car.h; W.x = car.x; W.z = car.z;
      let da = car.h + Math.PI - TP.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); TP.yaw += da * Math.min(1, dt * 2.5);
      if (TOWN.eng) TOWN.eng.o.frequency.value = 45 + Math.abs(car.v) * 7;
      mx = mz = 0;
    } else { TOWN.sx = (TOWN.sx || 0) + (mx - (TOWN.sx || 0)) * Math.min(1, dt * 9); TOWN.sz = (TOWN.sz || 0) + (mz - (TOWN.sz || 0)) * Math.min(1, dt * 9); mx = TOWN.sx; mz = TOWN.sz; }
    const run = keys.ShiftLeft || keys.ShiftRight || TOWN.run, sp = (TOWN.indoor ? (run ? 2.6 : 1.5) : run ? 6.5 : 2.4) * (TOWN.fxRun > performance.now() ? 1.35 : 1);
    const sn = Math.sin(TP.yaw), cs = Math.cos(TP.yaw), dx = (sn * mz + cs * mx) * sp * dt, dz = (cs * mz - sn * mx) * sp * dt;
    const L = lotAt(W.x, W.z);
    let gy = 0;
    TOWN.act = L;
    if (L && L.g) {
      cols = L.cols; doors = L.doors;
      STEP = L.solid ? STEP0 : 1.25;                // 概略モデルは基壇に段が無いので、高い段差も上がれるようにする
      const ox = W.x - L.px, oz = W.z - L.pz;
      W.x = L.cs * ox - L.sn * oz; W.z = L.sn * ox + L.cs * oz;
      slide(L.cs * dx - L.sn * dz, 0); slide(0, L.sn * dx + L.cs * dz);
      const f = probe(W.x, W.y + STEP + 0.1, W.z, 0, -1, 0, 40);
      gy = f ? f.point.y : 0;
      TOWN.indoor = !!probe(W.x, W.y + 1.2, W.z, 0, 1, 0, 9);
      TOWN.lx = W.x; TOWN.lz = W.z;
      const nx = W.x, nz = W.z;
      W.x = L.px + nx * L.cs + nz * L.sn; W.z = L.pz - nx * L.sn + nz * L.cs;
    } else {
      STEP = STEP0; cols = null; TOWN.indoor = !!(TOWN.shops && TOWN.shops.some(B => W.x > B[0] && W.x < B[1] && W.z > B[2] && W.z < B[3])) || !!(TOWN.roomsW && TOWN.roomsW.some(R => inPoly(W.x, W.z, R)));
      const up2 = !!TOWN.h2 && W.y > TOWN.h2 * 0.6; gy = homeY(W.x, W.z, W.y);
      const inB = (B, x, z) => x > B[0] - 0.3 && x < B[1] + 0.3 && z > B[2] - 0.3 && z < B[3] + 0.3;
      const bs0 = bridgeS(W.x, W.z), onB = bs0 != null && Math.abs(bs0 - W.y) < 0.9;   // 歩道橋: 段差0.65までは上がれる。下は頭がつかえなければくぐれる。上からは手すりで落ちない
      const hitBr = (x, z) => { const sf = bridgeS(x, z); if (sf == null) return onB && W.y > 0.9 && !TOWN.air; if (Math.abs(sf - W.y) <= 0.65) return false; return W.y < sf ? sf - W.y < 2.6 : !TOWN.air; };
      if (bs0 != null && (onB || (TOWN.air && W.y >= bs0 - 0.1 && W.y < bs0 + 2.5))) gy = Math.max(gy, bs0);
      if (onB && !TOWN.air) W.y = bs0;
      const hit = (x, z) => hitBr(x, z) || (!(onB && W.y > 2.6) && TOWN.blocks.some(B => inB(B, x, z) && !inB(B, W.x, W.z))) || (TOWN.segs   /* いま中に埋まっている物は当たりから外す（動けなくならないように。出れば元どおり当たる） */ && TOWN.segs.some(g2 => !(g2[4] === 1 && up2) && !(g2[4] === 2 && !up2) && segD(x, z, g2[0], g2[1], g2[2], g2[3]) < 0.32));
      const B = TOWN.bounds;
      if (!hit(W.x + dx, W.z)) W.x = Math.max(B[0], Math.min(B[1], W.x + dx));
      if (!hit(W.x, W.z + dz)) W.z = Math.max(B[2], Math.min(B[3], W.z + dz));
    }
    if (TOWN.air) { TOWN.vy -= 14 * dt; W.y += TOWN.vy * dt; if (W.y <= gy && TOWN.vy < 0) { W.y = gy; TOWN.air = false; sfx('land'); } }
    else W.y = gy > W.y ? Math.min(gy, W.y + 2.8 * dt) : Math.max(gy, W.y - 7 * dt);
    // 人物の向きと歩く動き
    hero.position.set(W.x, W.y, W.z);
    if (len > 0.05) { const a = Math.atan2(dx, dz); let d = a - hero.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); hero.rotation.y += d * Math.min(1, dt * 12); const p0 = Math.floor(TOWN.ph / Math.PI); TOWN.ph += dt * (2.2 + sp * 1.15); if (!TOWN.air && !car && Math.floor(TOWN.ph / Math.PI) !== p0) sfx('step', 0.9 + Math.random() * 0.3); }
    heroAnim(dt, len > 0.05, run && !TOWN.indoor, sp);
    const fx0 = -Math.sin(TP.yaw), fz0 = -Math.cos(TP.yaw), seen = (x, z) => { const ax = x - W.x, az = z - W.z, d2 = ax * ax + az * az; return d2 < 64 || (d2 < (TOUCH ? 58 * 58 : 75 * 75) && ax * fx0 + az * fz0 > -5); };   // 遠い人・背後の人は描かない
    TOWN.npcs.forEach(n => { if (n.st) { if (n.P) { const on = seen(n.f.position.x, n.f.position.z); n.f.visible = on; if (on) n.P.mixer.update(dt); } return; } if (n.wait > 0) { n.wait -= dt; return; } n.t += (n.dir * n.sp * dt) / (n.b - n.a); if (n.t > 1) { n.t = 1; n.dir = -1; } else if (n.t < 0) { n.t = 0; n.dir = 1; } const p = n.a + (n.b - n.a) * n.t; n.f.position.set(n.ns ? n.c : p, 0, n.ns ? p : n.c); n.f.rotation.y = n.ns ? (n.dir > 0 ? 0 : Math.PI) : n.dir > 0 ? Math.PI / 2 : -Math.PI / 2; if (n.P) { const on = seen(n.f.position.x, n.f.position.z); n.f.visible = on; if (on) n.P.mixer.update(dt); } else { n.ph += dt * n.sp * 2.3; swing(n.f, n.ph, 0.5); } });
    if (TOUCH && performance.now() > texSweepAt) texSweep();
    // 遠い建物は描かない。灯りは今いる建物だけ
    let near = null, nd = 1e9;
    let want = null, wd = 1e9;
    const rank = TOUCH ? TOWN.lots.map(l => [lotDist(l), l]).sort((a, b) => a[0] - b[0]) : null;       // スマホ: 抱える名建築は近い順に4棟まで（5番目より遠いものは手放す）
    if (rank) rank.forEach((r, i) => { r[1].rk = i; });
    TOWN.lots.forEach(l => {
      const d = lotDist(l), vis = TOUCH ? Math.min(190, Math.max(105, l.rad * 7)) : 250;   // スマホ: 見える距離の少し手前で作り、離れたら早めに手放す（見えない建物を抱えない）
      if (d < nd) { nd = d; near = l; }
      if (!l.g) { if (d < (TOUCH ? vis + 20 : 210) && d < wd && !(TOUCH && l.rk > 3)) { wd = d; want = l; } return; }
      if (d > (TOUCH ? vis + 70 : 360) || (TOUCH && l.rk > 4 && l !== L)) { drop(l); return; }
      l.g.visible = d < vis;   // 霧の向こうの建物は描かない。小さい建物ほど手前で打ち切る
      const on = l === L || d < 6;
      l.g.userData.lights.forEach(q => { if (q.visible !== on) q.visible = on; });
    });
    // 1こまに1棟だけ。作る前のこまで「読み込み中」を出しておく
    const tl = $('#tload');
    if (TOWN.pend && !TOWN.pend.g) { ensure(TOWN.pend); TOWN.pend = null; }
    else if (want && (TOWN.cool = (TOWN.cool || 0) - dt) <= 0) { TOWN.pend = want; TOWN.cool = 0.25; }
    tl.hidden = !TOWN.pend;
    if (nd > 9) near = null;
    if (near !== TOWN.near) {
      TOWN.near = near;
      $('#quiz').hidden = true;
      if (near) {
        const d = K.byId[near.id];
        S.bid = near.id; S.theme = d.theme;
        if (!TOWN.found.has(near.id)) { TOWN.found.add(near.id); saveTown(); toast(TOWN.found.size === TOWN.lots.length ? '全23棟を発見！ 街を歩き尽くした' : `発見！ ${d.name}（${d.arch}・${d.year}）`, 1); sfx('find'); gain(50, '発見', 500); if (near.beam) near.beam.visible = false; }
        syncUI();
      }
      townHud();
    }
    // 印を集める
    for (const it of TOWN.items) {
      if (it.done || Math.abs(it.x - W.x) > 1.5 || Math.abs(it.z - W.z) > 1.5 || Math.abs(it.y - W.y - 1) > 1.3) continue;
      it.done = 1; TOWN.got.add(it.key);
      if (it.kind) { sfx('star'); gain(20, '見どころ', 100); } else { const nw = performance.now(); TOWN.combo = nw - (TOWN.comboT || 0) < 3500 ? TOWN.combo + 1 : 1; TOWN.comboT = nw; sfx('pick', 1 + Math.min(TOWN.combo - 1, 12) * 0.06); gain(4 + Math.min(TOWN.combo, 10), TOWN.combo > 1 ? '×' + TOWN.combo : '', 10 * Math.min(TOWN.combo, 5)); }
      const m = new T.Matrix4().makeScale(0, 0, 0); it.im.setMatrixAt(it.i, m); it.im.instanceMatrix.needsUpdate = true;
      if (it.kind) { const all = TOWN.items.filter(q => q.lot === it.lot), n = all.filter(q => q.done).length; toast(n === all.length ? `制覇！ ${K.byId[it.lot.id].name} の見どころを全部回った` : `「${it.name}」 ${n}/${all.length}`, n === all.length); }
      townHud();
    }
    if ((TOWN.mt = (TOWN.mt || 0) + dt) > 0.15) { TOWN.mt = 0; drawMini(); }
  }
  function townCam() {
    const L = TOWN.act, hy = W.y + 1.5, cp = Math.cos(TP.pitch), ex = Math.sin(TP.yaw) * cp, ey = Math.sin(TP.pitch), ez = Math.cos(TP.yaw) * cp;
    let want = TOWN.drive ? Math.max(TP.dist, 9) : TOWN.indoor ? (cols ? Math.min(TP.dist, 2.8) : 0) : TP.dist;
    if (L && L.g && cols) { const h = probe(TOWN.lx, hy, TOWN.lz, L.cs * ex - L.sn * ez, ey, L.sn * ex + L.cs * ez, want + 0.3); if (h) want = Math.max(0, h.distance - 0.3); }
    TP.d += (want - TP.d) * (want < TP.d ? 1 : 0.12);
    const fp = TP.d < 0.9;                          // 壁が近い室内では、自分の目線に切り替わる
    hero.visible = !fp && !TOWN.drive;
    cam.fov = fp ? 72 : 58 + (TOWN.drive ? Math.min(14, Math.abs(TOWN.drive.v)) : HERO.run * 7);
    if (fp) cam.position.set(W.x, hy + 0.02, W.z); else cam.position.set(W.x + ex * TP.d, Math.max(W.y + 0.3, hy + ey * TP.d), W.z + ez * TP.d);
    cam.rotation.set(-TP.pitch, TP.yaw, 0);
    cam.near = fp ? 0.05 : 0.15; cam.far = 700;
    scene.fog.near = TOUCH ? 70 : 90; scene.fog.far = TOUCH ? 190 : 250;   // スマホは霧を少し手前にして、描く街区を減らす
    sun.position.set(W.x, W.y, W.z).addScaledVector(SUN, 160);
    sun.target.position.set(W.x, W.y, W.z);
    const sc = sun.shadow.camera;
    if (sc.right !== 48) { sc.left = sc.bottom = -48; sc.right = sc.top = 48; sc.near = 20; sc.far = 420; sc.updateProjectionMatrix(); }
    if (PE.on) { const H = TOWN.homeR, cx = (H[0] + H[1]) / 2, cz = (H[2] + H[3]) / 2, hf = Math.atan(Math.tan(29 * Math.PI / 180) * cam.aspect), dist = Math.max(20, 10.4 / Math.tan(hf)); cam.fov = 58; cam.position.set(cx, dist * 0.84, cz + 3 + dist * 0.54); cam.lookAt(cx, 0, cz + (cam.aspect < 1 ? 3.5 : 1.5)); cam.near = 0.5; hero.visible = false; scene.fog.near = 300; scene.fog.far = 600; }
    cam.updateProjectionMatrix();
  }
  function townHud() {
    const n = TOWN.near, d = n && K.byId[n.id], D = DIST.find(q => W.z > q.z - 60 && W.z < q.z + 60) || DIST[0];
    $('#t-where').textContent = d ? d.name : D.n;
    $('#t-sub').textContent = d ? `${d.arch}・${d.year}` : '建物に近づくと名前が出ます';
    const k1 = TOWN.items.filter(i => i.kind), k0 = TOWN.items.filter(i => !i.kind);
    $('#tquiz').hidden = !TOWN.near; if (TOWN.near) $('#tquiz').textContent = TOWN.stars.has(TOWN.near.id) ? '★ 復習クイズ' : '★ クイズに挑戦';
    $('#t-prog').textContent = `★ ${TOWN.stars.size}　発見 ${TOWN.found.size}/${TOWN.lots.length}　見どころ ${k1.filter(i => i.done).length}/${k1.length}　かけら ${k0.filter(i => i.done).length}/${k0.length}`;
    $('#tlook').hidden = !n;
  }
  function drawMini() {                                     // 円形の地図: 自分が中心、北が上。押すと街全体の地図になる
    const c = $('#mini'), B = TOWN.bounds;
    if (!B) return;
    const big = c.classList.contains('big'), w = c.width, h = c.height, x = c.getContext('2d'), RAD = 95;
    const k = big ? Math.min(w / (B[1] - B[0]), h / (B[3] - B[2])) : w / (RAD * 2), X = big ? v => (v - B[0]) * k + (w - (B[1] - B[0]) * k) / 2 : v => (v - W.x) * k + w / 2, Z = big ? v => (v - B[2]) * k + (h - (B[3] - B[2]) * k) / 2 : v => (v - W.z) * k + h / 2;
    x.clearRect(0, 0, w, h); x.save();
    if (!big) { x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.clip(); }
    x.fillStyle = '#1b2231'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#56617a'; TOWN.roads.forEach(R => x.fillRect(X(R[0]), Z(R[2]), (R[1] - R[0]) * k, (R[3] - R[2]) * k));
    if (!big) { x.fillStyle = 'rgba(255,255,255,.16)'; TOWN.blocks.forEach(K2 => { if (K2[1] - K2[0] > 3 && Math.abs((K2[0] + K2[1]) / 2 - W.x) < RAD && Math.abs((K2[2] + K2[3]) / 2 - W.z) < RAD) x.fillRect(X(K2[0]), Z(K2[2]), (K2[1] - K2[0]) * k, (K2[3] - K2[2]) * k); }); }
    if (TOWN.homeR) { const H = TOWN.homeR; x.fillStyle = '#4fd06f'; x.fillRect(X(H[0]), Z(H[2]), (H[1] - H[0]) * k, (H[3] - H[2]) * k); }
    TOWN.lots.forEach(L => {
      const col = TOWN.found.has(L.id) ? '#ffd23c' : L.hint ? '#ff9a3c' : '#9fb0cc', dx = L.cx - W.x, dz = L.cz - W.z, dd = Math.hypot(dx, dz); x.fillStyle = col;
      if (!big && dd > RAD - 8) { if (TOWN.found.has(L.id)) return; const a = Math.atan2(dz, dx), rr = w / 2 - 9; x.beginPath(); x.arc(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr, 5, 0, 7); x.fill(); return; }
      const s2 = Math.max(big ? 7 : 12, Math.min(L.w, L.d) * k); x.fillRect(X(L.cx) - s2 / 2, Z(L.cz) - s2 / 2, s2, s2);
    });
    x.translate(X(W.x), Z(W.z)); x.rotate(-hero.rotation.y + Math.PI); x.fillStyle = '#fff'; x.strokeStyle = '#e2231a'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -13); x.lineTo(9, 9); x.lineTo(0, 4); x.lineTo(-9, 9); x.closePath(); x.fill(); x.stroke();
    x.restore();
    if (!big) { x.fillStyle = '#ffd23c'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText('N', w / 2, 24); }
  }
  { const gm = $('#gm'); ['tod', 'season', 'who', 'bookb', 'list'].forEach(id => gm.appendChild($('#' + id)));   // 設定はメニューにまとめる
    [['one', '一棟ずつ見学する'], ['space', 'テーマ空間を見る']].forEach(o => { const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'go'; bt.textContent = o[1]; bt.addEventListener('click', () => { const t = document.querySelector(`#modes [data-m="${o[0]}"]`); if (t) t.click(); }); gm.appendChild(bt); });
    const pg = document.createElement('div'); pg.id = 'gm-prog'; gm.appendChild(pg);
    $('#gmenu').addEventListener('click', () => { document.body.classList.toggle('menu'); pg.textContent = $('#t-prog').textContent.replace(/　/g, ' ・ '); });
    gm.addEventListener('click', e => { const id = e.target.closest('button') && e.target.closest('button').id; if (id !== 'tod' && id !== 'season') document.body.classList.remove('menu'); });
    R.domElement.addEventListener('pointerdown', () => document.body.classList.remove('menu')); }
  $('#jump').addEventListener('click', jump);
  $('#who').addEventListener('click', () => setHero(HERO.kind === 'girl' ? 'boy' : 'girl'));
  $('#run').addEventListener('click', e => { TOWN.run = !TOWN.run; e.currentTarget.setAttribute('aria-pressed', !!TOWN.run); });
  $('#act').addEventListener('click', act);
  $('#bookb').addEventListener('click', book);
  $('#book-x').addEventListener('click', () => { $('#book').hidden = true; });
  addEventListener('keydown', e => { if (S.mode === 'town' && e.code === 'KeyE') act(); });
  $('#q-x').addEventListener('click', () => { $('#quiz').hidden = true; });
  $('#tquiz').addEventListener('click', () => { if (TOWN.near) quiz(TOWN.near.id); });
  $('#tod').addEventListener('click', () => { FX.tod = (FX.tod + 1) % 3; applyFx(); saveFx(); toast(['昼', '夕暮れ', '夜'][FX.tod]); });
  $('#season').addEventListener('click', () => { FX.season = (FX.season + 1) % 4; applyFx(); saveFx(); toast(['夏', '秋 — 紅葉', '冬 — 雪', '春 — 桜'][FX.season]); });
  $('#list').addEventListener('click', () => document.body.classList.toggle('sheet'));
  $('#sheetx').addEventListener('click', () => document.body.classList.remove('sheet'));
  $('#mini').addEventListener('click', e => e.currentTarget.classList.toggle('big'));
  $('#tlook').addEventListener('click', () => { if (TOWN.near) open(TOWN.near.id); });

  let fpsN = 0, fpsT = 0, fpsL = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.mode === 'town') {
      stepTown(dt); stepFx(dt, now); stepGame(dt); dirty = true;
      // 重い端末では、こま落ちが続いたら描く細かさ（解像度）だけを段階的に下げる
      fpsN++; fpsT += Math.min(250, now - fpsL); fpsL = now;
      if (fpsT > 2500) { const ms = fpsT / fpsN, pr = R.getPixelRatio(); fpsN = fpsT = 0; if (ms > 40 && pr > 0.8 && !TOWN.pend) { R.setPixelRatio(Math.max(0.75, pr - 0.25)); if (ms > 60 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } } }
    } else if (S.walk && stepWalk(dt)) dirty = true;
    if (dirty) {
      dirty = false;
      placeCam();
      R.render(scene, cam);
      if (S.mode === 'space') moveLabels();
      hqAt = S.mode === 'town' ? 0 : now + 350; ptOn = false;
      if (ptStat) ptStat.hidden = true;
    } else if (ptOn) ptStep();
    else if (hqAt && now > hqAt && !ptr.size) {
      hqAt = 0;
      if (pt && S.hq && S.cut === 'off') ptStart(); else if (post) renderHQ();
    }
    requestAnimationFrame(tick);
  }

  function start(saved) {
    const id = location.hash.slice(1);
    if (K.byId[id]) { S.bid = id; S.theme = K.byId[id].theme; S.mode = 'one'; }
    else if (saved && K.byId[saved.bid]) { S.bid = saved.bid; S.theme = K.byId[saved.bid].theme; S.mode = saved.mode === 'one' ? 'one' : saved.mode === 'space' ? 'space' : 'town'; }
    else S.mode = 'town';
    R.setSize(stage.clientWidth || 300, stage.clientHeight || 300, false);
    cam.aspect = (stage.clientWidth || 300) / (stage.clientHeight || 300);
    initPost();
    readTheme(); show(); syncUI();
    requestAnimationFrame(tick);
    loadPeople('assets/');
    const bt = $('#boot'); if (bt) bt.remove();
    window.__app.ready = true;
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ bid: S.bid, mode: S.mode }));
  window.__meshCount = () => { let n = 0; world.traverse(o => { if (o.isMesh && o.visible) n++; }); return n; };
  window.__app = { planCost, R, TOWN, TP, travel, HERO, AV, CROWD, setHero, tstep: stepTown, act, book, store, buildHome, homeMenu, planOpen, planTap, planClose, PE, jump, gain, O, S, open, setMode, setTheme, setWalk, applyVis, syncUI, gotoFloor, pt: () => pt && pt.samples, W, keys, step: dt => stepWalk(dt), hq: v => { S.hq = v; dirty = true; }, redraw: () => { dirty = true; } };
  const T0 = performance.now(), tm = window.__tm = {};
  const boot = saved => Promise.all([K.preload('assets/').then(() => { tm.img = performance.now() - T0; }), K.loadModels('assets/').then(() => { tm.plants = performance.now() - T0; }), loadSky('assets/').then(() => { tm.sky = performance.now() - T0; })]).then(() => { start(saved); tm.start = performance.now() - T0; });
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
})();
