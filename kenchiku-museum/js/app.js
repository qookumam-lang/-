/* ビューア本体: 一棟表示 / テーマ空間 / 断面 / 屋根を外す / 室内を歩く */
(function () {
  const T = THREE, $ = s => document.querySelector(s);
  const stage = $('#stage'), cv = $('#cv');
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  const S = { mode: 'space', theme: K.themes[0].id, bid: K.list[0].id, roofOff: false, ctx: true, cut: 'off', cutv: 0.5, walk: false, floor: 0 };
  const themeOf = id => K.themes.find(t => t.id === id);
  const inTheme = id => K.list.filter(b => b.theme === id);
  const code = d => 'ABCDE'[K.themes.findIndex(t => t.id === d.theme)] + String(inTheme(d.theme).indexOf(d) + 1).padStart(2, '0');

  /* ── three.js の舞台 ── */
  const R = new T.WebGLRenderer({ canvas: cv, antialias: true });
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  R.localClippingEnabled = true;
  R.outputEncoding = T.sRGBEncoding;
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 0.74;
  const scene = new T.Scene();
  const cam = new T.PerspectiveCamera(38, 1, 0.05, 6000);
  cam.rotation.order = 'YXZ';
  scene.add(new T.HemisphereLight(0xe6ebf0, 0x8a8478, 0.22));
  const sun = new T.DirectionalLight(0xffeccf, 2.9);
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

  /* ── 空（背景と映り込み・環境光に使う） ── */
  const skyTex = (() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#3f6ea8'); g.addColorStop(0.3, '#7ea6d0'); g.addColorStop(0.47, '#cfdde8'); g.addColorStop(0.5, '#dfe3e2');
    g.addColorStop(0.505, '#a9a69c'); g.addColorStop(1, '#8b887f');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    let a = 12345;
    const r = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 46; i++) {                       // 薄い雲
      const px = r() * 1024, py = 40 + r() * 190, w = 60 + r() * 160, h = 8 + r() * 22, cg = x.createRadialGradient(px, py, 0, px, py, w);
      cg.addColorStop(0, `rgba(255,255,255,${0.10 + r() * 0.16})`); cg.addColorStop(1, 'rgba(255,255,255,0)');
      x.save(); x.translate(px, py); x.scale(1, h / w); x.translate(-px, -py); x.fillStyle = cg; x.fillRect(px - w, py - w, w * 2, w * 2); x.restore();
    }
    const sg = x.createRadialGradient(330, 150, 0, 330, 150, 150);   // 太陽のまわりの明るさ
    sg.addColorStop(0, 'rgba(255,250,235,0.95)'); sg.addColorStop(0.08, 'rgba(255,246,225,0.5)'); sg.addColorStop(1, 'rgba(255,246,225,0)');
    x.fillStyle = sg; x.fillRect(0, 0, 1024, 512);
    const t = new T.CanvasTexture(c);
    t.mapping = T.EquirectangularReflectionMapping;
    t.encoding = T.sRGBEncoding;
    return t;
  })();
  scene.background = skyTex;
  try { const pm = new T.PMREMGenerator(R); scene.environment = pm.fromEquirectangular(skyTex).texture; pm.dispose(); } catch (e) { /* 環境光なしで続行 */ }

  let dark = false, dirty = true;
  function readTheme() {
    const cs = getComputedStyle(document.documentElement);
    const bg = new T.Color(cs.getPropertyValue('--stage').trim() || '#dfe5ea');
    dark = bg.getHSL({}).l < 0.4;
    scene.fog = new T.Fog(new T.Color(0xcfd9e0).convertSRGBToLinear().getHex(), 100, 1000);
    const gc = new T.Color(themeOf(S.theme).ground);
    gc.lerp(new T.Color(0x77756f), 0.7);
    groundMat.color.copy(gc).convertSRGBToLinear();
    padMat.color.copy(gc).lerp(new T.Color(0xffffff), 0.25).convertSRGBToLinear();
    dirty = true;
  }
  new MutationObserver(readTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', readTheme);

  /* ── 模型の生成（1度つくったら使い回す） ── */
  const built = new Map();
  function model(id) {
    if (!built.has(id)) {
      const g = new T.Group(), bb = new T.Box3(), all = new T.Box3();
      K.byId[id].build(g);
      g.userData.bid = id;
      K.bake(g);
      g.updateMatrixWorld(true);
      g.traverse(o => { if (o.isMesh && !o.userData.ctx) { all.expandByObject(o); if (!o.userData.site) bb.expandByObject(o); } if (o.userData.ctx) g.userData.hasCtx = 1; });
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
    sun.position.copy(center).add(new T.Vector3(-0.55, 1, 0.7).multiplyScalar(rad * 2.2));
    sun.target.position.copy(center);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -rad * 1.5; sc.right = sc.top = rad * 1.5;
    sc.near = rad * 0.2; sc.far = rad * 6;
    sc.updateProjectionMatrix();
  }
  function placeCam() {
    if (S.walk) {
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
      cam.near = Math.max(0.05, O.r / 25); cam.far = O.r * 14 + 300;
      scene.fog.near = O.r * 2.5; scene.fog.far = O.r * 12 + 280;
    }
    cam.updateProjectionMatrix();
  }

  /* ── 並べる ── */
  let anchors = [], curBB = null;
  function addPad(box, x, z) {
    const s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3());
    const m = Math.max(1.2, Math.max(s.x, s.z) * 0.08);
    const p = new T.Mesh(new T.BoxGeometry(s.x + m * 2, 0.06, s.z + m * 2), padMat);
    p.position.set(x + c.x, -0.045, z + c.z);
    p.receiveShadow = true;
    pads.add(p);
  }
  function show() {
    while (world.children.length) world.remove(world.children[0]);
    while (pads.children.length) { pads.children[0].geometry.dispose(); pads.remove(pads.children[0]); }
    anchors = [];
    if (S.mode === 'one') {
      const g = model(S.bid), bb = g.userData.bb;
      g.position.set(0, 0, 0);
      world.add(g);
      addPad(g.userData.all, 0, 0);
      curBB = bb;
      const s = bb.getSize(new T.Vector3()), c = bb.getCenter(new T.Vector3());
      person.visible = true;
      person.position.set(bb.max.x + 1, 0, bb.max.z + 1);
      frame(new T.Vector3(c.x, s.y * 0.42, c.z), Math.max(Math.hypot(s.x, s.z) / 2, s.y * 0.62) * 1.08);
    } else {
      person.visible = false;
      const items = inTheme(S.theme).map(d => { const g = model(d.id), a = g.userData.all, s = a.getSize(new T.Vector3()); return { d, g, a, w: s.x, dp: s.z }; });
      const maxW = Math.max(...items.map(i => i.w)), gap = Math.min(16, Math.max(3, maxW * 0.14));
      const area = items.reduce((n, i) => n + (i.w + gap) * (i.dp + gap), 0);
      const limit = Math.max(maxW + gap, Math.sqrt(area) * 1.55);
      const rows = [[]];
      let rw = 0;
      items.forEach(it => {
        if (rw > 0 && rw + it.w > limit) { rows.push([]); rw = 0; }
        rows[rows.length - 1].push(it);
        rw += it.w + gap;
      });
      const total = new T.Box3();
      let z = 0;
      rows.forEach(row => {
        const depth = Math.max(...row.map(i => i.dp)), width = row.reduce((n, i) => n + i.w, 0) + gap * (row.length - 1);
        let x = -width / 2;
        row.forEach(it => {
          const c = it.a.getCenter(new T.Vector3());
          const px = x + it.w / 2 - c.x, pz = z + depth / 2 - c.z;
          it.g.position.set(px, 0, pz);
          world.add(it.g);
          addPad(it.a, px, pz);
          const bb = it.g.userData.bb;
          anchors.push({ id: it.d.id, p: new T.Vector3(px + (bb.min.x + bb.max.x) / 2, bb.max.y, pz + (bb.min.z + bb.max.z) / 2) });
          total.union(it.a.clone().translate(it.g.position));
          x += it.w + gap;
        });
        z += depth + gap;
      });
      curBB = total;
      const s = total.getSize(new T.Vector3()), c = total.getCenter(new T.Vector3());
      const rad = (Math.hypot(s.x, s.z) / 2) * 1.2;
      frame(new T.Vector3(c.x, s.y * 0.2 + rad * 0.16, c.z), rad);
    }
    applyVis();
    drawLabels();
    dirty = true;
  }
  function applyVis() {
    const one = S.mode === 'one', hide = one && S.roofOff && !S.walk;
    world.traverse(o => { if (o.userData.roof) o.visible = !hide; if (o.userData.ctx) o.visible = one && S.ctx; });
    const n = K.clip.normal, bb = curBB;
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
    dirty = true;
  }
  function setWalk(on) {
    if (on && S.mode !== 'one') { S.mode = 'one'; show(); }
    S.walk = on;
    stage.classList.toggle('walking', on);
    if (on) {
      const d = K.byId[S.bid], s = curBB.getSize(new T.Vector3());
      W.speed = Math.min(14, Math.max(1.2, Math.max(s.x, s.z) / 9));
      const fl = $('#floors');
      fl.textContent = '';
      d.floors.forEach((f, i) => { const b = el('button', 'chip', f.n); b.type = 'button'; b.addEventListener('click', () => gotoFloor(i)); fl.append(b); });
      gotoFloor(0);
    }
    person.visible = !on && S.mode === 'one';
    applyVis();
    syncUI();
  }
  function stepWalk(dt) {
    let mx = joy.x, mz = joy.y;
    if (keys.KeyW || keys.ArrowUp) mz -= 1;
    if (keys.KeyS || keys.ArrowDown) mz += 1;
    if (keys.KeyA) mx -= 1;
    if (keys.KeyD) mx += 1;
    if (keys.ArrowLeft) W.yaw += 1.6 * dt;
    if (keys.ArrowRight) W.yaw -= 1.6 * dt;
    const sn = Math.sin(W.yaw), cs = Math.cos(W.yaw), v = W.speed * dt;
    W.x += (-sn * -mz + cs * mx) * v;
    W.z += (-cs * -mz - sn * mx) * v;
    return mx || mz || keys.ArrowLeft || keys.ArrowRight;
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
    if (S.walk) {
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
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!S.walk) zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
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
  addEventListener('keydown', e => { if (S.walk) { keys[e.code] = 1; if (e.code === 'Escape') setWalk(false); if (e.code.startsWith('Arrow')) e.preventDefault(); } });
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
    S.mode = m;
    if (S.walk) setWalk(false);
    show(); syncUI();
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
      b.addEventListener('click', () => setTheme(t.id));
      tabs.append(b);
    });
    const list = $('#blist');
    list.textContent = '';
    inTheme(S.theme).forEach(x => {
      const b = el('button', 'chip');
      b.type = 'button';
      b.append(el('span', 'tab-code', code(x)), el('span', '', x.name));
      b.setAttribute('aria-pressed', one && x.id === S.bid);
      b.addEventListener('click', () => open(x.id));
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

  /* ── 仕上げ描画: 操作が止まったら、隅の陰（SSAO）とアンチエイリアスをかけて描き直す ── */
  let post = null, hqAt = 0;
  function initPost() {
    if (!T.EffectComposer || !T.SSAOPass || !T.ShaderPass || !T.FXAAShader) return;
    try {
      const w = stage.clientWidth || 300, h = stage.clientHeight || 300;
      const comp = new T.EffectComposer(R), ao = new T.SSAOPass(scene, cam, w, h);
      ao.kernelSize = 24;
      const dt = ao.beautyRenderTarget.depthTexture;      // 既定の16bit深度では遠近の幅に足りず、全体に灰色のむらが出る
      dt.format = T.DepthFormat; dt.type = T.UnsignedIntType;
      ao.beautyRenderTarget.texture.encoding = T.sRGBEncoding;
      ao.normalMaterial.side = T.DoubleSide;
      ao.normalMaterial.clippingPlanes = [K.clip];
      const hide0 = ao.overrideVisibility.bind(ao);
      ao.overrideVisibility = function () { hide0(); scene.traverse(o => { if (o.isMesh && o.material.transparent) o.visible = false; }); };
      const fx = new T.ShaderPass(T.FXAAShader);
      comp.addPass(ao); comp.addPass(fx);
      post = { comp, ao, fx };
      sizePost();
    } catch (e) { post = null; }
  }
  function sizePost() {
    if (!post) return;
    const w = stage.clientWidth, h = stage.clientHeight, pr = R.getPixelRatio();
    post.comp.setPixelRatio(pr);
    post.comp.setSize(w, h);
    post.fx.material.uniforms.resolution.value.set(1 / (w * pr), 1 / (h * pr));
  }
  function renderHQ() {
    const span = cam.far - cam.near, k = S.walk ? 1 : Math.min(6, Math.max(1, (O.rad || 8) / 9));
    post.ao.kernelRadius = 0.55 * k;
    post.ao.minDistance = (0.012 * k) / span;
    post.ao.maxDistance = (0.7 * k) / span;
    try { post.comp.render(); } catch (e) { post = null; R.setRenderTarget(null); R.render(scene, cam); }
  }

  let last = performance.now();
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.walk && stepWalk(dt)) dirty = true;
    if (dirty) {
      dirty = false;
      placeCam();
      R.render(scene, cam);
      if (S.mode === 'space') moveLabels();
      hqAt = now + 220;
    } else if (post && hqAt && now > hqAt && !ptr.size) { hqAt = 0; renderHQ(); }
    requestAnimationFrame(tick);
  }

  function start(saved) {
    const id = location.hash.slice(1);
    if (K.byId[id]) { S.bid = id; S.theme = K.byId[id].theme; S.mode = 'one'; }
    else if (saved && K.byId[saved.bid]) { S.bid = saved.bid; S.theme = K.byId[saved.bid].theme; S.mode = saved.mode === 'one' ? 'one' : 'space'; }
    R.setSize(stage.clientWidth || 300, stage.clientHeight || 300, false);
    cam.aspect = (stage.clientWidth || 300) / (stage.clientHeight || 300);
    initPost();
    readTheme(); show(); syncUI();
    requestAnimationFrame(tick);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => ({ bid: S.bid, mode: S.mode }));
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
  window.__app = { S, open, setMode, setTheme, setWalk, applyVis, syncUI, gotoFloor };
})();
