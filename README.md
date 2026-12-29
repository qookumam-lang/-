# YouTube Channel Project

顔出しなし・AI制作のYouTubeチャンネルを最短で収益化するプロジェクト。

- 方針書: [docs/strategy.md](docs/strategy.md)
- ジャンル: 歴史・事件・ミステリーの長尺ナレーション解説
- 制作: Claude Code（台本・音声・画像・動画合成・サムネ・メタデータ）

## 構成（予定）

```
docs/        方針・運用ルール
pipeline/    制作パイプライン（台本生成 → TTS → 画像 → ffmpeg → サムネ）
content/     ネタ・台本・出典
output/      書き出した動画（git管理外）
```

## 別件: 建築作品 模型館

建築士試験に出る建築作品の3D模型ビューア。[kenchiku-museum/](kenchiku-museum/) を参照。
