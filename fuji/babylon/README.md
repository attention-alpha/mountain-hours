# 久须志神社到火山口

这是独立的 Babylon.js 单人场景。约 81 秒的自动路线从久须志神社出发，经木阶前往火口边缘。允许自由步行、环顾和停留。建筑、平台与山脊为适合步行的近似重建，没有实地导航用途。行程、石塔和登顶证书保留在[完整登山版](../README.md)。

## 运行

在仓库根目录用 Node 22 和 npm 执行。依赖只安装到 fuji/babylon，完整登山路线不加载 Babylon。

```sh
npm --prefix fuji/babylon ci --ignore-scripts --no-audit --no-fund
node fuji/test.js
npm --prefix fuji/babylon test
node fuji/babylon/build.mjs
npm run serve
```

- [自动漫步](http://127.0.0.1:8281/summit/?lang=zh) 可按空格开始或暂停，拖动环顾，C 回正，M 打开地点和天气菜单。WASD 或左下角摇杆切换到自由步行，左右键转向。离开路线后，播放键会从神社重新出发。
- [火口](http://127.0.0.1:8281/summit/?lang=zh#edge)、[夕照](http://127.0.0.1:8281/summit/?lang=zh#red)、[雪景](http://127.0.0.1:8281/summit/?lang=zh#winter) 和 [夜间商店](http://127.0.0.1:8281/summit/?lang=zh#shop) 可直接打开。预设固定太阳时刻，云和风继续运动。昼夜循环每 16 分钟经过一天。雷雨含闪电，系统启用减少动态效果时禁用闪光和步态起伏。
- [同机位对照](http://127.0.0.1:8281/summit/compare/?lang=zh) 可以拖动分界线、单看一侧或选任一版本进入游戏。登山版链接以临时明信片打开，同一浏览器保留原行程。旧版只提供截图。
- [完整登山版](http://127.0.0.1:8281/) 与山顶共享语言、静音和脚步偏好。山顶试作读取声量设置，只有手势交互后才启用声音。独立静音开关仅在本次有效。山顶试作不会改写行程或主动加入大厅。

在另一个终端使用仓库的 Chrome 测试工具。需要可用的 Chrome 或 Chromium。浏览器构建模拟触控，无法验证实体设备温度与功耗。

```sh
node fuji/smoke.js http://127.0.0.1:8281/
node fuji/babylon/smoke.cjs http://127.0.0.1:8281/ --full
node fuji/babylon/compare-smoke.cjs http://127.0.0.1:8281/
```

发布构建为 `node fuji/babylon/build.mjs --release`，在干净目录生成 dist/fuji-public。生产版本移除测试控制，smoke.cjs 需加 --release。对照页测试会短暂进入登山版的一个山顶观景位置。发布和回滚见[部署说明](../README.md#静态发布)。

## 选择和边界

目标是让桌面和移动浏览器直接比较同一段步行。Babylon.js 9.40.0 的 Engine、Scene、Mesh、ShaderMaterial 和 RenderTargetTexture 用于 WebGL 2 渲染。无需 GPU 云主机、独立后端或浏览器插件。代价是维护一套额外的材质、阴影和交互入口。打包和图片处理依赖只放在此子目录。无需 CDN。Apache 许可证和 NOTICE 随发布文件分发。

- build.mjs 把共享的地形、神社、火口、天空和声音代码作为一个本地模块打包。地图、高程、砂砾与岩石贴图、脚步和山屋声音共用父路径下的文件。
- traverse.js 用独立的三次曲线路径与视线控制自动镜头。自由移动检查障碍及明信片舍入后的位置。主线和试作共用本地米制坐标。
- renderer.js、terrain.js 和 shaders.js 提供随距离细分的地形、近远两张可复用的方向光阴影贴图、岩石和木材表面的法线与粗糙度、天空与云层。移动或窄屏设备降低天空和阴影分辨率。静止时降低重绘频率，页面隐藏时停下时钟和声音。自动行走或昼夜循环期间在支持的浏览器上申请屏幕常亮。
- 对照页使用 7 组浏览器实拍，每组包含旧版、更新后的登山版、Babylon.js。三者均为 1280 × 720，无界面。由 traverse.js 的 compareViews 及 views 选择水平位置、朝向和天色，种子 20802，初始景观时钟 110 秒，脚下高度随各自地表变化。画面存为 WebP，按选择加载，链接由 viewFragment 在构建时写入。更新模型时需在相同机位重拍。引擎、阴影、贴图管线及天空均有差异，不宜据此单独归因于引擎。

## 素材

神社和火山口照片仅用于形态参考。参见[地理和录音资料](../README.md#地理资料)。以下是来自 Poly Haven 的 CC0 通用材质与天空，不是富士山实地采集的扫描数据。

- [Rock Ground](https://polyhaven.com/a/rock_ground) · Rob Tuytel
- [Rock Face](https://polyhaven.com/a/rock_face) · Dario Barresi、Greg Zaal
- [Weathered Planks](https://polyhaven.com/a/weathered_planks) · Dario Barresi、Dimitrios Savva
- [Qwantani Sunset PureSky](https://polyhaven.com/a/qwantani_sunset_puresky) 和 [Kloofendal 38d Partly Cloudy PureSky](https://polyhaven.com/a/kloofendal_38d_partly_cloudy_puresky) · Greg Zaal、Jarod Guest

已提交加工后的贴图。仅在需要更新材质时按顺序运行下列命令。原图缓存到忽略的 pbr 目录。pack.mjs 将漫反射、法线、遮蔽、粗糙度与高度信息重组为浏览器用纹理。sky-bake.mjs 从天空上半球提取细节，并分别生成桌面与移动版本。

```sh
bash fuji/babylon/fetch.sh
node fuji/babylon/pack.mjs
node fuji/babylon/sky-bake.mjs
```
