# 山の時（やまのとき） · Mountain Hours

**日本語** · [English](README.md) · [简体中文](README.zh-CN.md)

本を読むあいだも、山の時間は流れていく。

[![火口の縁から眺める御来光。山頂散策のゲーム画面](fuji/babylon/compare/c-east.webp)](https://fuji.attention-alpha.com/summit/?lang=ja#east)

[吉田ルートを歩く](https://fuji.attention-alpha.com/?lang=ja) · [久須志神社から火口へ](https://fuji.attention-alpha.com/summit/?lang=ja) · [同じ場所の景色を見比べる](https://fuji.attention-alpha.com/summit/compare/?lang=ja)

リンク先は公開中のデモです。タイトルやオンライン機能がこのリポジトリの内容と異なる場合があります。

## 山での過ごし方

- 五合目から吉田ルートを歩いて山頂へ。所要時間は15倍速で約24分、4倍速で約90分、等速で約6時間です。自動登山でも五合目から歩き通すと、記念証を保存できます。
- 読書や作業のお供には、山行設定で「昼夜サイクル」を選んで「自動登山」を押してください。16分で一日が巡ります。山頂でそのまま過ごすか、1分後にまた歩き始めるかを選べます。別のタブに切り替えて画面が隠れると一時停止します。
- ドラッグで周囲を見渡し、Cで進行方向に戻ります。スペースキーで歩行と停止を切り替えます。Mで地図を開くと、旅の記録を残したまま別の場所へ移れます。
- 御殿場ルートの大砂走りは独立した下山コースです。山頂には、久須志神社から約81秒かけて火口まで歩く短い散策コースもあります。

実際の地形や登山道のデータをもとにしたゲームです。天候、積雪、歩行時間などは演出です。雷雨の場面では光と音が出ます。端末の「視差効果を減らす」などの設定で稲光と歩行中の揺れを抑えられます。実際の登山には使用しないでください。

## 自分のパソコンで遊ぶ

Node.js 22 以降と WebGL 2 対応ブラウザを使います。最初は日本語で開きます。

```sh
git clone https://github.com/attention-alpha/mountain-hours.git
cd mountain-hours
npm start
```

[登山を始める](http://127.0.0.1:8281/)。登山本編には追加のインストールやアカウントは不要です。記録はブラウザに保存されます。オフラインで遊ぶには `npm run build` を実行し、`dist/fuji/Fuji.html` を開きます。ファイルを直接開いた場合の保存動作はブラウザによって異なります。

山頂散策と比較画面を加える場合は、サーバーを停止して次のコマンドを実行します。

```sh
npm run setup:summit
npm run build:all
npm run serve
```

[山頂を散策する](http://127.0.0.1:8281/summit/) · [景色を比較する](http://127.0.0.1:8281/summit/compare/)

## 制作に参加する

山道の様子を伝えるメモ、再配布できる録音、翻訳、動作改善などを歓迎します。[参加の手引き](CONTRIBUTING.md) · [テスト方法](docs/testing.md)

コードは [MIT](LICENSE) です。出典は国土地理院。地理院タイル（標高）を加工して作成しました。登山道・建物のデータは © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（ODbL 1.0）。[素材とライセンスの一覧](CREDITS.md)をご覧ください。
