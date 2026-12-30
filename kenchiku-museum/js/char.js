/* 街を歩く人物（自作）。頭身・顔・髪・服と、肩・ひじ・股・ひざの関節を持つ。
   K.character('girl' | 'boy') → Group。userData.pose(ph, amp, run, t) で歩き・走り・立ち姿をつける。足もとが原点、+z が正面 */
(function () {
  const T = THREE;
  function faceTex(o) {
    const cv = document.createElement('canvas'), W = 1024, H = 512;
    cv.width = W; cv.height = H;
    const x = cv.getContext('2d'), cx = 256, e = (px, py, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(px, py, rx, ry, 0, 0, 6.3); x.fill(); };
    x.fillStyle = o.hair; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 420; i++) {                      // 髪の流れ
      const px = Math.random() * W, c = 20 + Math.random() * 40;
      x.strokeStyle = `rgba(${o.light ? 255 : 0},${o.light ? 235 : 0},${o.light ? 200 : 0},${0.03 + Math.random() * 0.06})`; x.lineWidth = 1 + Math.random() * 2;
      x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + c - 30, H * 0.3, px - c + 30, H * 0.6, px + (Math.random() - 0.5) * 30, H); x.stroke();
    }
    const g = x.createRadialGradient(cx, 300, 30, cx, 300, 215);       // 顔の肌
    g.addColorStop(0, o.skin); g.addColorStop(0.8, o.skin); g.addColorStop(1, o.skinD);
    x.fillStyle = g; x.beginPath(); x.ellipse(cx, 318, o.boy ? 150 : 158, 205, 0, 0, 6.3); x.fill();
    e(cx - 92, 338, 34, 20, 'rgba(240,120,120,' + (o.boy ? 0.1 : 0.26) + ')'); e(cx + 92, 338, 34, 20, 'rgba(240,120,120,' + (o.boy ? 0.1 : 0.26) + ')');
    [-1, 1].forEach(s => {                                // 目
      const ex = cx + s * 62, ey = 286, rx = o.boy ? 26 : 30, ry = o.boy ? 19 : 31;
      e(ex, ey, rx, ry, '#fdfdfb');
      const ig = x.createLinearGradient(0, ey - ry, 0, ey + ry);
      ig.addColorStop(0, o.eyeD); ig.addColorStop(0.55, o.eye); ig.addColorStop(1, o.eyeL);
      e(ex, ey + 2, rx * 0.68, ry * 0.92, ig);
      e(ex, ey + 3, rx * 0.3, ry * 0.42, '#15100e');
      e(ex - 7, ey - ry * 0.42, 7.5, 9, '#fff'); e(ex + 8, ey + ry * 0.4, 3.5, 4, 'rgba(255,255,255,.85)');
      x.strokeStyle = '#231815'; x.lineWidth = o.boy ? 6 : 8; x.lineCap = 'round';          // 上まぶた
      x.beginPath(); x.moveTo(ex - rx - 5, ey - ry * 0.45); x.quadraticCurveTo(ex, ey - ry - 12, ex + rx + 5, ey - ry * 0.45); x.stroke();
      if (!o.boy) { x.lineWidth = 3.5; x.beginPath(); x.moveTo(ex + s * (rx + 4), ey - ry * 0.5); x.lineTo(ex + s * (rx + 15), ey - ry * 0.85); x.stroke(); }
      x.strokeStyle = 'rgba(120,70,50,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(ex - rx * 0.7, ey + ry + 1); x.quadraticCurveTo(ex, ey + ry + 5, ex + rx * 0.7, ey + ry + 1); x.stroke();
      x.strokeStyle = o.brow; x.lineWidth = o.boy ? 8 : 5;                                  // 眉
      x.beginPath(); x.moveTo(ex - s * 30, ey - ry - (o.boy ? 26 : 34)); x.quadraticCurveTo(ex, ey - ry - (o.boy ? 36 : 46), ex + s * 34, ey - ry - (o.boy ? 30 : 34)); x.stroke();
    });
    x.strokeStyle = 'rgba(150,90,70,.55)'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx - 3, 352); x.quadraticCurveTo(cx + 5, 360, cx - 1, 366); x.stroke();   // 鼻
    x.strokeStyle = o.boy ? '#a8584f' : '#d4585e'; x.lineWidth = o.boy ? 4 : 5; x.lineCap = 'round';                                                       // 口
    x.beginPath(); x.moveTo(cx - 22, 400); x.quadraticCurveTo(cx, o.boy ? 409 : 414, cx + 22, 400); x.stroke();
    x.fillStyle = o.hair;                                 // 前髪
    x.beginPath(); x.moveTo(cx - 190, 60); x.lineTo(cx + 190, 60);
    const n = o.boy ? 7 : 9, y0 = o.boy ? 196 : 214;
    for (let i = 0; i <= n; i++) { const px = cx + 175 - (350 * i) / n, d = Math.abs(i - n / 2) / (n / 2); x.lineTo(px + 14, y0 - 50 + d * 30); x.lineTo(px - 6, y0 + (i % 2 ? 10 : 22) + d * (o.boy ? 6 : 60)); }
    x.closePath(); x.fill();
    x.strokeStyle = 'rgba(255,240,220,.10)'; x.lineWidth = 2;
    for (let i = 0; i < 26; i++) { const px = cx - 170 + i * 13; x.beginPath(); x.moveTo(px, 70); x.quadraticCurveTo(px + 6, 150, px - 4, 215); x.stroke(); }
    const t = new T.CanvasTexture(cv);
    t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  K.character = function (kind) {
    const boy = kind === 'boy';
    const o = boy
      ? { boy: 1, skin: '#f0c8a8', skinD: '#dcae8c', hair: '#1d1a1c', eye: '#3b5a78', eyeD: '#16222e', eyeL: '#7fa3c2', brow: '#1d1a1c', top: 0x26324a, top2: 0xf4f4f0, bottom: 0x4a4e57, shoe: 0x2b2420, w: 1.12, h: 1.09 }
      : { skin: '#f6d3bb', skinD: '#e6b89c', hair: '#3a2620', light: 1, eye: '#7a4a2a', eyeD: '#2e1a10', eyeL: '#c58d55', brow: '#4a3228', top: 0xf3efe6, top2: 0x26324a, bottom: 0x27324c, shoe: 0x5a3a26, w: 1, h: 1 };
    const g = new T.Group(), body = new T.Group();
    g.add(body);
    const M = (c, r) => new T.MeshStandardMaterial({ color: c, roughness: r == null ? 0.8 : r });
    const skin = M(o.skin, 0.62), top = M(o.top), top2 = M(o.top2), bot = M(o.bottom), shoe = M(o.shoe, 0.5), hair = M(o.hair, 0.5), sock = M(0xf5f5f2);
    const add = (geo, m, x, y, z, par, sx, sy, sz) => { const me = new T.Mesh(geo, m); me.position.set(x, y, z); if (sx) me.scale.set(sx, sy, sz); me.castShadow = true; (par || body).add(me); return me; };
    const tube = (r0, r1, len, m, par, y) => add(new T.CylinderGeometry(r0, r1, len, 14), m, 0, (y || 0) - len / 2, 0, par);
    const ball = (r, m, par, y, sx, sy, sz) => add(new T.SphereGeometry(r, 14, 10), m, 0, y || 0, 0, par, sx, sy, sz);
    const W = o.w;
    // 胴（回転体を前後につぶす）
    const prof = boy
      ? [[0.02, 0.80], [0.118, 0.82], [0.122, 0.92], [0.118, 1.02], [0.135, 1.18], [0.142, 1.28], [0.10, 1.325], [0.045, 1.345]]
      : [[0.02, 0.84], [0.112, 0.86], [0.118, 0.92], [0.086, 1.02], [0.104, 1.14], [0.118, 1.24], [0.092, 1.30], [0.04, 1.33]];
    add(new T.LatheGeometry(prof.map(p => new T.Vector2(p[0], p[1])), 22), top, 0, 0, 0, body, 1, 1, 0.6);
    if (boy) { add(new T.BoxGeometry(0.06, 0.34, 0.012), top2, 0, 1.13, 0.076); add(new T.BoxGeometry(0.022, 0.26, 0.014), M(0x8a2f2f), 0, 1.13, 0.08); }      // シャツとネクタイ
    else { add(new T.TorusGeometry(0.06, 0.016, 8, 18), top2, 0, 1.315, 0.005, body, 1, 1, 0.7).rotation.x = 1.45; add(new T.SphereGeometry(0.022, 8, 6), M(0xb8323a), 0, 1.262, 0.068); }
    add(new T.CylinderGeometry(0.031 * W, 0.036 * W, 0.1, 12), skin, 0, 1.365, 0);                                                                      // 首
    if (!boy) add(new T.LatheGeometry([[0.094, 1.035], [0.1, 1.02], [0.14, 0.94], [0.185, 0.78], [0.225, 0.58]].map(p => new T.Vector2(p[0], p[1])), 28), new T.MeshStandardMaterial({ color: o.bottom, roughness: 0.85, side: T.DoubleSide }), 0, 0, 0, body, 1, 1, 0.8);   // スカート
    // 頭（あごをすぼめた球に、顔と髪を描いた絵を貼る）
    const head = new T.Group(); head.position.set(0, 1.5, 0.004); body.add(head);
    const R = 0.108, hg = new T.SphereGeometry(R, 40, 28), P = hg.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y < 0) { const k = 1 - 0.3 * Math.pow(-y / R, 1.6); P.setX(i, P.getX(i) * k); P.setZ(i, P.getZ(i) * (k + 0.03)); } }
    hg.computeVertexNormals();
    const hm = add(hg, new T.MeshStandardMaterial({ map: faceTex(o), roughness: 0.6 }), 0, 0, 0, head, 0.96, 1.13, 1);
    add(new T.SphereGeometry(R * 1.07, 24, 14, 0, 6.3, 0, 1.25), hair, 0, 0.012, -0.012, head, 1, 1.1, 1.04).rotation.x = -0.5;                         // 髪のかさ
    let tail = null;
    if (boy) { for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; add(new T.ConeGeometry(0.03, 0.075, 6), hair, Math.sin(a) * 0.085, 0.105, 0.03 + Math.cos(a) * 0.03, head).rotation.set(0.9, 0, -a * 0.7); } }
    else {
      tail = new T.Group(); tail.position.set(0, 0.03, -0.06); head.add(tail);                                                                         // 背中まである髪
      add(new T.SphereGeometry(0.105, 18, 14), hair, 0, -0.17, -0.012, tail, 1.02, 2.3, 0.5);
      [-1, 1].forEach(s => add(new T.SphereGeometry(0.03, 10, 8), hair, s * 0.098, -0.07, 0.035, head, 0.75, 3.4, 1));                                 // 横の髪
      add(new T.TorusGeometry(0.1, 0.009, 6, 20, 3.3), M(0xc7364a), 0, 0.045, 0.0, head, 1, 1, 1).rotation.set(0, 0, -0.08);                             // カチューシャ
    }
    // 腕
    const L = { tail, head, body };
    [-1, 1].forEach((s, i) => {
      const sh = new T.Group(); sh.position.set(s * (boy ? 0.168 : 0.142), 1.275, 0); sh.rotation.z = s * 0.07; body.add(sh);
      ball((boy ? 0.04 : 0.043) * W, top, sh, 0.004, 1, 0.9, 0.95);
      tube(0.04 * W, 0.033 * W, 0.25, top, sh);
      const el = new T.Group(); el.position.y = -0.25; sh.add(el);
      ball(0.033 * W, boy ? top : skin, el);
      tube(0.031 * W, 0.024 * W, 0.22, boy ? top : skin, el);
      ball(0.03 * W, skin, el, -0.25, 0.8, 1.25, 0.55);
      L['arm' + i] = sh; L['el' + i] = el;
      const hip = new T.Group(); hip.position.set(s * 0.068 * W, 0.86, 0); body.add(hip);
      const lm = boy ? bot : skin;
      ball(0.07 * W, boy ? bot : top2, hip, -0.01);
      tube(0.068 * W, 0.047 * W, 0.4, lm, hip);
      const kn = new T.Group(); kn.position.y = -0.4; hip.add(kn);
      ball(0.047 * W, lm, kn);
      tube(0.046 * W, 0.032 * W, 0.38, boy ? bot : skin, kn);
      if (!boy) tube(0.036, 0.033, 0.12, sock, kn, -0.27);
      add(new T.SphereGeometry(0.05, 12, 8), shoe, 0, -0.415, 0.045, kn, 0.85 * W, 0.72, 2.2);
      L['leg' + i] = hip; L['kn' + i] = kn;
    });
    body.scale.setScalar(o.h * (boy ? 1 : 1.0));
    g.userData.h = 1.62 * o.h;
    // 動き: ph 歩みの位相、amp 0〜1（0で立ち姿）、run 0〜1、t 経過秒（呼吸とまばたき代わりの揺れ）
    g.userData.pose = function (ph, amp, run, t) {
      const A = amp * (0.5 + run * 0.45);
      for (let i = 0; i < 2; i++) {
        const p = ph + i * Math.PI, s = Math.sin(p);
        L['leg' + i].rotation.x = -s * A * 1.05 - run * amp * 0.12;
        L['kn' + i].rotation.x = Math.max(0, Math.sin(p - 1.9)) * A * (1.5 + run * 0.9) + amp * 0.06;
        L['arm' + i].rotation.x = s * A * (0.85 + run * 0.4);
        L['el' + i].rotation.x = -(0.12 + amp * 0.22 + run * amp * 1.15 + Math.max(0, -s) * A * 0.5);
      }
      body.position.y = Math.abs(Math.cos(ph)) * 0.028 * amp * (1 + run) + Math.sin(t * 1.7) * 0.003 * (1 - amp);
      body.rotation.x = amp * (0.03 + run * 0.16);
      body.rotation.y = Math.sin(ph) * A * 0.12;
      head.rotation.x = -amp * run * 0.1 + Math.sin(t * 0.9) * 0.02 * (1 - amp);
      head.rotation.y = -body.rotation.y * 0.7 + Math.sin(t * 0.37) * 0.12 * (1 - amp);
      if (tail) tail.rotation.x = amp * (0.1 + run * 0.32) + Math.sin(ph * 2) * 0.04 * amp;
    };
    g.userData.pose(0, 0, 0, 0);
    return g;
  };
})();
