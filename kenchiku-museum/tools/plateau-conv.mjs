// PLATEAU の 3D Tiles（glb, ECEF, Draco）を、指定した緯度経度を原点とする局所座標（x=東, y=上, z=南, m）の glb 1つにまとめる
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { prune, dedup, weld, mergeDocuments, flatten, join, meshopt, unpartition } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const [out, lat0, lon0, rad, ...ins] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const φ = lat0 * Math.PI / 180, λ = lon0 * Math.PI / 180, a = 6378137, e2 = 6.69437999014e-3, N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2);
const O = [N * Math.cos(φ) * Math.cos(λ), N * Math.cos(φ) * Math.sin(λ), N * (1 - e2) * Math.sin(φ)];
const enu = (X, Y, Z) => [-Math.sin(λ) * X + Math.cos(λ) * Y, Math.cos(φ) * Math.cos(λ) * X + Math.cos(φ) * Math.sin(λ) * Y + Math.sin(φ) * Z, -(-Math.sin(φ) * Math.cos(λ) * X - Math.sin(φ) * Math.sin(λ) * Y + Math.cos(φ) * Z)];
const jobs = [], cen = new Map(), docs = [];
let main = null, R = +rad, ymin = 1e9, kept = 0, all = 0;
for (const f of ins) {
  const doc = await io.read(f);
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const t = node.getTranslation(); node.setTranslation([0, 0, 0]);
    for (const prim of mesh.listPrimitives()) {
      const P = prim.getAttribute('POSITION'), Nn = prim.getAttribute('NORMAL'), I = prim.getIndices(), v = [0, 0, 0];
      const F = prim.getAttribute('_FEATURE_ID_0'); const fid = F ? Array.from({ length: F.getCount() }, (_, i) => F.getScalar(i)) : null;
      prim.setAttribute('_FEATURE_ID_0', null);
      const pos = new Float32Array(P.getCount() * 3);
      for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); const q = enu(v[0] + t[0] - O[0], -(v[2] + t[2]) - O[1], v[1] + t[1] - O[2]); pos.set(q, i * 3); }
      if (Nn) { const nn = new Float32Array(Nn.getCount() * 3); for (let i = 0; i < Nn.getCount(); i++) { Nn.getElement(i, v); nn.set(enu(v[0], -v[2], v[1]), i * 3); } Nn.setType('VEC3').setNormalized(false).setArray(nn); }
      jobs.push({ doc, prim, I, pos, fid, f });
      const idx = I ? I.getArray() : null;
      for (let i = 0; i < P.getCount(); i++) { const k = f + '|' + (fid ? fid[i] : 0), c = cen.get(k) || cen.set(k, [0, 0, 0, 1e9]).get(k); c[0] += pos[i * 3]; c[1] += pos[i * 3 + 2]; c[2]++; c[3] = Math.min(c[3], pos[i * 3 + 1]); }
    }
  }
  for (const x of doc.getRoot().listExtensionsUsed()) if (/draco|mesh_features|structural/i.test(x.extensionName)) x.dispose();
  docs.push(doc);
}
// 建物ごと（地物ごと）に、重心が rad m 以内のものだけ残す。地面の高さは原点に最も近い建物の最下点
let best = 1e9;
cen.forEach(c => { c[0] /= c[2]; c[1] /= c[2]; const d = Math.hypot(c[0], c[1]); if (d < best) { best = d; ymin = c[3]; } });
// 原点に最も近い建物（＝主役）の向きに全体を回して軸をそろえ、その中心を原点にする。DROP=1 なら主役そのものは除く（作り込みモデルを置くため）
let bk = null; best = 1e9; cen.forEach((c, k) => { const d = Math.hypot(c[0], c[1]); if (d < best) { best = d; bk = k; } });
const pts = [];
for (const J of jobs) for (let i = 0; i < J.pos.length / 3; i++) if (J.f + '|' + (J.fid ? J.fid[i] : 0) === bk) pts.push([J.pos[i * 3], J.pos[i * 3 + 2]]);
let ang = 0, area = 1e18, cx = 0, cz = 0, sz = [0, 0];
for (let d = -45; d < 45; d += 0.25) { const t = d * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { const x = c * p[0] - s * p[1], z = s * p[0] + c * p[1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } const A = (x1 - x0) * (z1 - z0); if (A < area) { area = A; ang = t; cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; sz = [x1 - x0, z1 - z0]; } }
if (process.env.ROT90) ang += +process.env.ROT90 * Math.PI / 2;
{ const c = Math.cos(ang), s = Math.sin(ang); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { const x = c * p[0] - s * p[1], z = s * p[0] + c * p[1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } cx = (x0 + x1) / 2; cz = (z0 + z1) / 2; sz = [x1 - x0, z1 - z0];
  for (const J of jobs) { for (let i = 0; i < J.pos.length / 3; i++) { const x = J.pos[i * 3], z = J.pos[i * 3 + 2]; J.pos[i * 3] = c * x - s * z - cx; J.pos[i * 3 + 2] = s * x + c * z - cz; }
    const Nn = J.prim.getAttribute('NORMAL'); if (Nn) { const n = Nn.getArray(); for (let i = 0; i < n.length; i += 3) { const x = n[i], z = n[i + 2]; n[i] = c * x - s * z; n[i + 2] = s * x + c * z; } }
    J.prim.getAttribute('POSITION').setArray(J.pos); }
  cen.forEach(q => { const x = q[0], z = q[1]; q[0] = c * x - s * z - cx; q[1] = s * x + c * z - cz; }); }
console.log('main building', sz.map(v => +v.toFixed(1)), 'rot deg', (ang * 180 / Math.PI).toFixed(1));
if (process.env.DROP) cen.get(bk)[0] = 1e9;
const bb = [1e9, 1e9, -1e9, -1e9, -1e9];
for (const J of jobs) {
  const idx = J.I ? J.I.getArray() : Uint32Array.from({ length: J.pos.length / 3 }, (_, i) => i), keep = [];
  for (let k = 0; k < idx.length; k += 3) { all++; const c = cen.get(J.f + '|' + (J.fid ? J.fid[idx[k]] : 0)); if (Math.hypot(c[0], c[1]) < R) { kept++; for (let j = 0; j < 3; j++) { const i = idx[k + j]; keep.push(i); bb[0] = Math.min(bb[0], J.pos[i * 3]); bb[2] = Math.max(bb[2], J.pos[i * 3]); bb[1] = Math.min(bb[1], J.pos[i * 3 + 2]); bb[3] = Math.max(bb[3], J.pos[i * 3 + 2]); bb[4] = Math.max(bb[4], J.pos[i * 3 + 1] - ymin); } } }
  if (J.I) J.I.setArray(new Uint32Array(keep)); else J.prim.setIndices(J.doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(keep)));
}
for (const doc of docs) { if (main) mergeDocuments(main, doc); else main = doc; }
console.log('bbox x,z,h', bb.map(v => +v.toFixed(1)));
const root = main.getRoot(), sc = root.listScenes()[0];
root.listScenes().slice(1).forEach(s => { s.listChildren().forEach(c => sc.addChild(c)); s.dispose(); });
root.listNodes().forEach(n => { if (n.getMesh()) n.setTranslation([0, -ymin, 0]); });
await main.transform(unpartition(), prune(), dedup(), flatten(), join(), weld(), prune());
if (process.env.MESHOPT) { main.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await main.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' })); }
await io.write(out, main);
console.log(out, 'tris', kept, '/', all, 'ground(ellipsoid h)', ymin.toFixed(1), 'meshes', root.listMeshes().length, 'tex', root.listTextures().length);
