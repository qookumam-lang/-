"""VRoid の人物（.vrm）を軽くして、ページから読める .js（base64 の .glb）に詰める。
使い方: python3 -I tools/pack-avatar.py assets/avatars.js girl=<A.vrm> boy=<C.vrm>
・表情用の変形データ、法線・発光・マットキャップの絵、サムネイルを捨てる
・色の絵は最大 1024px の PNG に縮める
・VRM の人体の骨の対応表を、各ノードの extras.bone に書き写す（アプリはこれで関節を動かす）
・「光を受けない」指定を外し、街の日ざしで陰影がつくようにする"""
import base64, io, json, struct, sys
from PIL import Image

def slim(path, tex=1024):
    b = open(path, 'rb').read()
    n = struct.unpack('<I', b[12:16])[0]
    g = json.loads(b[20:20 + n]); bin_ = b[20 + n + 8:]
    vrm = g['extensions']['VRM']
    for hb in vrm['humanoid']['humanBones']:
        g['nodes'][hb['node']].setdefault('extras', {})['bone'] = hb['bone']
    for m in g['meshes']:
        m.pop('weights', None); m.pop('extras', None)
        for p in m['primitives']: p.pop('targets', None); p.pop('extras', None)
    keep_tex = {}
    for m in g['materials']:
        pb = m.setdefault('pbrMetallicRoughness', {})
        for k in ('normalTexture', 'emissiveTexture', 'occlusionTexture', 'extensions'): m.pop(k, None)
        m['emissiveFactor'] = [0, 0, 0]
        pb.pop('metallicRoughnessTexture', None); pb['metallicFactor'] = 0; pb['roughnessFactor'] = 0.82
        if m.get('alphaMode') == 'BLEND': m['alphaMode'] = 'MASK'; m['alphaCutoff'] = 0.35
        t = pb.get('baseColorTexture')
        if t: t.pop('extensions', None); keep_tex[t['index']] = None
    out = bytearray(); views = []
    def put(data, extra=None):
        while len(out) % 4: out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
        if extra: v.update(extra)
        out.extend(data); views.append(v); return len(views) - 1
    def view_bytes(i):
        v = g['bufferViews'][i]; o = v.get('byteOffset', 0); return bin_[o:o + v['byteLength']]
    used = set()
    for m in g['meshes']:
        for p in m['primitives']:
            used.update(p['attributes'].values())
            if 'indices' in p: used.add(p['indices'])
    for s in g.get('skins', []): used.add(s['inverseBindMatrices'])
    vmap = {}; accs = []; amap = {}
    for i in sorted(used):
        a = dict(g['accessors'][i]); a.pop('sparse', None)
        bv = a['bufferView']
        if bv not in vmap:
            src = g['bufferViews'][bv]
            vmap[bv] = put(view_bytes(bv), {k: src[k] for k in ('byteStride', 'target') if k in src})
        a['bufferView'] = vmap[bv]; amap[i] = len(accs); accs.append(a)
    for m in g['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
            if 'indices' in p: p['indices'] = amap[p['indices']]
    for s in g.get('skins', []): s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
    imgs = []; texs = []
    for ti in sorted(keep_tex):
        t = g['textures'][ti]
        im = Image.open(io.BytesIO(view_bytes(g['images'][t['source']]['bufferView']))).convert('RGBA')
        if max(im.size) > tex: im.thumbnail((tex, tex), Image.LANCZOS)
        o = io.BytesIO()
        if im.getextrema()[3][0] == 255: im.convert('RGB').save(o, 'JPEG', quality=88); mime = 'image/jpeg'
        else: im.save(o, 'PNG', optimize=True); mime = 'image/png'
        imgs.append({'bufferView': put(o.getvalue()), 'mimeType': mime})
        texs.append({'source': len(imgs) - 1, **({'sampler': t['sampler']} if 'sampler' in t else {})})
        keep_tex[ti] = len(texs) - 1
    for m in g['materials']:
        t = m['pbrMetallicRoughness'].get('baseColorTexture')
        if t: t['index'] = keep_tex[t['index']]
    g['accessors'], g['bufferViews'], g['images'], g['textures'] = accs, views, imgs, texs
    while len(out) % 4: out.append(0)
    g['buffers'] = [{'byteLength': len(out)}]
    g.pop('extensions', None); g.pop('extensionsUsed', None); g.pop('extensionsRequired', None); g.pop('animations', None)
    g['asset']['extras'] = {'source': vrm['meta'].get('title') or path.split('/')[-1], 'author': vrm['meta'].get('author')}
    js = json.dumps(g, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    glb = struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(out)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)
    return base64.b64encode(glb).decode()

dst = sys.argv[1]
d = {k: slim(v) for k, v in (a.split('=', 1) for a in sys.argv[2:])}
open(dst, 'w').write('window.__AVATARS=' + json.dumps(d) + ';\n')
print({k: len(v) // 1024 for k, v in d.items()})
