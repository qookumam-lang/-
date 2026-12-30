"""空の HDR と鉢植えの glTF を、ページから確実に読める .js（base64）に詰める。
使い方: python3 tools/pack-assets.py <sky_1k.hdr> <modelsフォルダ> assets/
artifact の配信では .hdr / .gltf が 415 で拒否されるため、この形にしている。"""
import base64, io, json, os, struct, sys
from PIL import Image

def glb(folder, name, tex=512):
    g = json.load(open(os.path.join(folder, name + '.gltf')))
    blob = bytearray(open(os.path.join(folder, g['buffers'][0]['uri']), 'rb').read())
    keep = {}
    for m in g['materials']:                      # 色の絵だけ残す（法線・粗さは外して軽くする）
        p = m.get('pbrMetallicRoughness', {})
        p.pop('metallicRoughnessTexture', None); p['roughnessFactor'] = 0.75; p['metallicFactor'] = 0
        m.pop('normalTexture', None); m.pop('occlusionTexture', None)
        if 'baseColorTexture' in p: keep[p['baseColorTexture']['index']] = None
    texs, imgs = [], []
    for ti in sorted(keep):
        src = g['images'][g['textures'][ti]['source']]
        im = Image.open(os.path.join(folder, src['uri'])).convert('RGB').resize((tex, tex), Image.LANCZOS)
        b = io.BytesIO(); im.save(b, 'JPEG', quality=82); b = b.getvalue()
        while len(blob) % 4: blob.append(0)
        g['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(b)})
        blob += b
        imgs.append({'bufferView': len(g['bufferViews']) - 1, 'mimeType': 'image/jpeg'})
        texs.append({'source': len(imgs) - 1, **({'sampler': g['textures'][ti]['sampler']} if 'sampler' in g['textures'][ti] else {})})
        keep[ti] = len(texs) - 1
    for m in g['materials']:
        p = m.get('pbrMetallicRoughness', {})
        if 'baseColorTexture' in p: p['baseColorTexture']['index'] = keep[p['baseColorTexture']['index']]
    g['images'], g['textures'] = imgs, texs
    while len(blob) % 4: blob.append(0)
    g['buffers'] = [{'byteLength': len(blob)}]
    js = json.dumps(g, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob)
    return base64.b64encode(out).decode()

hdr, models, out = sys.argv[1:4]
open(os.path.join(out, 'sky_hdr.js'), 'w').write('window.__SKY_HDR="' + base64.b64encode(open(hdr, 'rb').read()).decode() + '";\n')
open(os.path.join(out, 'plants.js'), 'w').write('window.__PLANTS=' + json.dumps({'big': glb(models, 'potted_plant_02'), 'small': glb(models, 'potted_plant_04')}) + ';\n')
