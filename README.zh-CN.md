# 山时 · 山の時 · Mountain Hours

[日本語](README.ja.md) · [English](README.md) · **简体中文**

你可以自己走完富士山，也可以把它放在书桌旁，听着碎石上的脚步声，看云海慢慢变亮。

[![游戏实拍，火口边缘的日出](fuji/babylon/compare/c-east.webp)](https://fuji.attention-alpha.com/summit/?lang=zh#east)

[吉田线登山](https://fuji.attention-alpha.com/?lang=zh) · [从神社走到火口](https://fuji.attention-alpha.com/summit/?lang=zh) · [同机位画面对比](https://fuji.attention-alpha.com/summit/compare/?lang=zh)

以上链接打开现有演示站，标题和联机功能可能与仓库版本有差异。

## 来这里待一会儿

在行程设置里选「昼夜循环」，再点「自动登山」。游戏里每 16 分钟过一天。到顶后可以留下，也可以休息一分钟再走一轮。想边学习边看山，可以把浏览器窗口并排放在旁边。页面被隐藏时，行程和声音会暂停。

吉田线从五合目走到久须志神社。15 倍速约 24 分钟，4 倍速约 90 分钟，原速约 6 小时。从五合目完成全程可领取纪念证书，自动登山也算。地图穿梭不覆盖原有行程，也不会发证。御殿场大砂走是单独的下行路段。

拖动环顾，按 C 回正，空格暂停或继续，W/S 前后移动，A/D 左右走，按 M 打开地图。山顶可以散步、坐下或喝水。独立的 Babylon.js 山顶小场景从神社走到火口约 81 秒，抵达后可以继续看风景。

地形和线路以真实数据为基础，天气、积雪、耗时和部分路面经过模拟。雷雨有闪电和雷声，系统开启「减少动态效果」可抑制闪光与步态起伏。仅供游戏体验，请勿用于实际登山导航。

## 本地运行

需要 Node.js 22 或更新版本，以及支持 WebGL 2 的浏览器。默认语言为日语，右上角可切换为中文或英语。

```sh
git clone https://github.com/attention-alpha/mountain-hours.git
cd mountain-hours
npm start
```

打开[本地主线](http://127.0.0.1:8281/?lang=zh)。主线无需安装依赖，也不需要账号或云服务。进度保存在当前浏览器。执行 `npm run build` 后可以直接打开 `dist/fuji/Fuji.html` 离线游玩，文件模式下的存档行为取决于浏览器。

也可以停掉上述服务后，单独安装山顶场景的依赖。

```sh
npm run setup:summit
npm run build:all
npm run serve
```

[进入山顶](http://127.0.0.1:8281/summit/?lang=zh) · [查看画面对比](http://127.0.0.1:8281/summit/compare/?lang=zh)

## 一起建设

欢迎提交路况观察、可再分发的声音、翻译与低功耗优化。[贡献指南](CONTRIBUTING.md) · [线路和模型说明](fuji/README.md) · [渲染架构](docs/architecture.md) · [测试指南](docs/testing.md)

代码沿用 [MIT 许可](LICENSE) 与 Huisky 的署名。高程由日本国土地理院标高瓦片加工生成。步道与建筑数据 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，按 ODbL 1.0 分发。详见[素材和许可](CREDITS.md)。
