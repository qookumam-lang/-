"""街の人物（Microsoft Rocketbox の変換済み .glb）を、ページから読める .js（base64）に詰める。
使い方: python3 -I tools/pack-people.py <mid フォルダ> <animations フォルダ> assets/ 主役の女 主役の男 [通行人 ...]
出力: assets/people.js（主役2人と歩行などの動き）、assets/crowd.js（通行人。あとから読む）
人物と動きは Microsoft Rocketbox（Copyright (c) 2020 Microsoft, MIT License）。glTF への変換は ch-bas/rocketbox-threejs（MIT）。"""
import base64, json, os, sys
mid, anim, out, f, m, *crowd = sys.argv[1:]
b = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
idx = {a['id']: a['gender'] for a in json.load(open(os.path.join(mid, 'index.json')))['avatars']}
av = lambda i: {'id': i, 'g': idx[i], 'd': b(os.path.join(mid, i + '.mid.glb'))}
open(os.path.join(out, 'people.js'), 'w').write('window.__PEOPLE=' + json.dumps({
    'anim': {g: b(os.path.join(anim, 'rocketbox-anims-%s.glb' % g)) for g in ('female', 'male')},
    'hero': {'girl': av(f), 'boy': av(m)}}) + ';\n')
open(os.path.join(out, 'crowd.js'), 'w').write('window.__CROWD=' + json.dumps([av(i) for i in crowd]) + ';\n')
