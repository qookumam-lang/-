# 鉄骨の接合部めぐり(絵画調の図解アニメーション)

AIの動画生成を使わず、コードだけで描いた24秒・縦型(1080×1920)の動画です。

- `steel-joints-anime.mp4`:完成した動画
- `film.js` / `index.html`:絵を描くプログラム(筆のタッチ → 桑原フィルタで絵画化 → 光・粒子・紙の質感)
- `render.js`:全コマを書き出す(`node render.js <出力フォルダ>`)
- `audio.py`:風の音とやわらかい音を合成する(`python3 audio.py audio.wav`)

## 作り直す手順

1. `fonts/KleeOne-SemiBold.ttf` を置く(Google Fonts の Klee One、SIL Open Font License)。
2. `node render.js frames`
3. `python3 audio.py audio.wav`
4. `ffmpeg -framerate 24 -i frames/f%04d.jpg -i audio.wav -c:v libx264 -crf 23 -pix_fmt yuv420p -c:a aac -shortest steel-joints-anime.mp4`

内容は日本建築学会「鋼構造接合部設計指針」1章の考え方を参考に、図と文章を新しく描き起こしたものです。
