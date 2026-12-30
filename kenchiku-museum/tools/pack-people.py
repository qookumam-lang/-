"""街の人物（Microsoft Rocketbox の変換済み .glb）を、ページから1つずつ読める .js（base64）に詰める。
使い方: python3 -I tools/pack-people.py <mid フォルダ> <low フォルダ> <animations フォルダ> assets/ 主役の女 主役の男 [通行人 ...]
出力: assets/p_hero_girl.js / p_hero_boy.js（主役。mid）、p_anim_female.js / p_anim_male.js（立ち姿・歩きなどの動き）、
      p_c0.js …（通行人。軽い low）。起動を重くしないよう、必要なものから順に読む。
人物と動きは Microsoft Rocketbox（Copyright (c) 2020 Microsoft, MIT License）。glTF への変換は ch-bas/rocketbox-threejs（MIT）。"""
import base64, json, os, sys
mid, low, anim, out, f, m, *crowd = sys.argv[1:]
b = lambda p: base64.b64encode(open(p, 'rb').read()).decode()
idx = {a['id']: a['gender'] for a in json.load(open(os.path.join(mid, 'index.json')))['avatars']}
def put(name, key, val):
    open(os.path.join(out, name), 'w').write('(window.__P=window.__P||{})[%s]=%s;\n' % (json.dumps(key), json.dumps(val)))
put('p_hero_girl.js', 'girl', {'g': idx[f], 'd': b(os.path.join(mid, f + '.mid.glb'))})
put('p_hero_boy.js', 'boy', {'g': idx[m], 'd': b(os.path.join(mid, m + '.mid.glb'))})
for g in ('female', 'male'): put('p_anim_%s.js' % g, 'anim_' + g, b(os.path.join(anim, 'rocketbox-anims-%s.glb' % g)))
for i, c in enumerate(crowd): put('p_c%d.js' % i, 'c%d' % i, {'g': idx[c], 'd': b(os.path.join(low, c + '.low.glb'))})
