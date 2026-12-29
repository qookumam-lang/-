// 使い方: node render.js <出力フォルダ> [フレーム番号をカンマ区切り]
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const out = process.argv[2], only = process.argv[3]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 400, height: 700 } });
  p.on('console', m => console.log(m.text())); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('file://' + path.join(__dirname, 'index.html'));
  await p.waitForFunction('window.ready===true', null, { timeout: 300000 });
  const n = await p.evaluate('TOTAL'); const frames = only ? only.split(',').map(Number) : [...Array(n).keys()];
  for (const f of frames) {
    const d = await p.evaluate(f => { renderFrame(f); return document.getElementById('c').toDataURL('image/jpeg', .95); }, f);
    fs.writeFileSync(path.join(out, `f${String(f).padStart(4, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
  }
  await b.close(); console.log('frames', frames.length);
})();
