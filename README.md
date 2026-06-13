# 在线地球 / 太阳系模拟

这是一个基于 Three.js/WebGL 的单页在线地球与太阳系模拟原型。当前版本已经把三维场景基础、主要星体、地球近景图层、真实时间昼夜光照和 UI 控制面板集成为一个可直接运行的网页应用。

## 主要功能

- 从以太阳为中心的太阳系远景缩放/跳转到地球近景，支持鼠标/触控旋转、缩放、平移（OrbitControls）。
- 展示太阳、水星、金星、地球、火星、木星、土星、天王星、海王星的相对位置、轨道和大小关系；太阳固定在场景原点，地球与其他行星绕太阳运动。
- 提供两种半径/轨道比例：
  - `可视化增强比例`：让小行星更容易观察。
  - `近真实折中比例`：保留距离顺序并使用对数压缩，避免真实比例下不可见。
- 星体名称标签可一键显示/隐藏，并根据相机距离、屏幕重叠和背景亮度自适应缩放、透明度与颜色。
- 地球近景包含实体、不透明地球仪风格的程序化自然地貌纹理、凹凸贴图、低强度海洋高光/大气边缘、置于最上层的国家行政边界、经纬参考线，以及喜马拉雅山、安第斯山、尼罗河、亚马孙河、五大湖、贝加尔湖、太平洋/大西洋/印度洋洋流提示等主要山河湖海 3D 覆盖层；山脉和河流使用贴合球面的 TubeGeometry 凸起线条增强立体感，同时保持低透明度以避免表面杂乱。
- 真实时间驱动的太阳直射点、地球自转、行星轨道运动、昼夜明暗与 terminator 昼夜分界线；非地球行星也使用按行星当前位置实时更新的昼夜 shader，确保亮面朝向场景原点的太阳。
- UI 支持真实时间、加速模拟、暂停/继续、回到当前时间、时间倍率选择。
- 右下角显示北京时间（GMT+8）；右侧调试面板显示 FPS、draw calls、相机距离、星体数量、比例模式、模拟时间、时间倍率和太阳直射点。
- 面向后续模块的扩展接口：星体、标签、光照、地球图层、UI 控件都可通过 `window.SolarSimApp` 或 `SceneExtensionRegistry` 访问。

## 运行方式

推荐使用本地 HTTP 服务打开；不要直接用 `file://` 打开，因为 ES module/import map 会被部分浏览器限制。

本项目需要先安装本地 npm 依赖，页面 import map 会优先从 `node_modules` 加载 Three.js 和 TopoJSON 客户端，避免浏览器代理/CDN 故障导致 WebGL 场景无法启动。世界地图数据仍会从 CDN 获取；失败时会自动退化为经纬网格 fallback。

```bash
npm install
npm run serve
# 浏览器打开 http://127.0.0.1:8765/
```

### 停止服务

启动开发服务后，可以用以下任一方式停止：

- 在运行 `npm run serve` 的终端按 `Ctrl + C`（最直接）。
- 在项目根目录另开一个终端执行：

  ```bash
  npm run stop
  ```

`npm run serve` 启动时会把进程 PID 写入项目根目录下的 `.dev-server.pid`；`npm run stop` 优先读取该文件并结束对应进程，PID 文件丢失时会自动 fallback 到扫描端口（默认 8765）找到正在监听的 dev server。`.dev-server.pid` 已在 `.gitignore` 中忽略，无需手动清理。

如果使用了自定义端口，启停命令需要带相同的 `PORT`：

```bash
PORT=9000 npm run serve
PORT=9000 npm run stop
```

## 在线预览 / 部署到 GitHub Pages

仓库已配置 GitHub Actions：每次 `push` 到 `main` 分支会自动构建并发布到 GitHub Pages。

线上地址（启用 Pages 后生效）：

> https://youngdoo.github.io/solar-earth-scene-foundation/

构建流程：

```bash
npm run build
# 生成 ./dist/ —— 静态站点（index.html + src/，不含 node_modules）
```

`build` 脚本会：

1. 把 `index.html`、`src/` 复制到 `dist/`。
2. 把 `index.html` 中的 import map 改写为 [esm.sh](https://esm.sh) CDN 形式（`three`、`three/addons/`、`topojson-client` 都从 CDN 加载），所以 `dist/` 不依赖本地 `node_modules`。
3. 写入 `.nojekyll` 标记，避免 GitHub Pages 把以下划线开头的文件忽略掉。

首次启用 Pages：仓库 Settings → Pages → Source 选 **GitHub Actions**，下次 push 即可触发部署。访问者浏览器需要能联到 `esm.sh`（国内一般可达；如不通可在 `build.cjs` 里把 import map 切换到 unpkg 或带本地 vendor 文件）。

## 常用操作

- `太阳系尺度`：跳转到以太阳为中心、包含主要行星轨道的远景。
- `地球视角`：跳转到当前轨道位置上的地球近景，显示行政边界、地形和昼夜变化。
- `重置视角`：回到太阳系尺度。
- `半径/轨道比例`：切换可视化比例或近真实折中比例。
- `星体标签`：显示/隐藏星体名称标签。
- `Debug 显示`：显示/隐藏实时调试指标。
- `真实时间 / 加速模拟 / 暂停 / 回到当前时间`：控制模拟时间。
- 快捷键：`L` 切换标签，`D` 切换调试面板，`R` 重置视角，空格暂停/继续。

## 数据来源与算法说明

- Three.js：本地 npm 依赖 `three@0.164.1`（页面 import map 指向 `./node_modules/three/...`）。
- OrbitControls：本地 Three.js examples addon。
- TopoJSON 客户端：本地 npm 依赖 `topojson-client@3.1.0`。
- 国家边界：`https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json`（Natural Earth 110m 派生数据）。
- 山脉、河流、湖泊和主要海洋/洋流提示层：当前为内置的代表性主要地理要素列表，用于近景 3D 可视化提示，不是完整 GIS 数据。
- 地表纹理/凹凸贴图：浏览器端 Canvas 程序化生成；底层先绘制不透明海洋，再使用 Natural Earth 国家面作为实体陆地遮罩按纬度/地貌估算自然地球仪式配色，弱化贴图边界、主要地理要素和纬向实体地球仪色带；3D 行政边界单独以更高半径和 renderOrder 绘制，避免被山河湖海覆盖层遮挡。
- 太阳直射点/昼夜：使用太阳赤纬、时差方程和世界空间太阳方向近似计算；日心视图中渲染光照使用“太阳原点→地球当前位置”的方位角，并保留真实太阳赤纬，再旋转地球纹理使对应经度进入白昼侧；适合交互演示，不用于精密天文或导航。

## 代码入口

- `index.html`：单页入口、HUD、控制面板和 import map。
- `src/main.js`：应用启动、UI 事件绑定、北京时间刷新、`window.SolarSimApp` 扩展接口。
- `src/scene/AppScene.js`：Three.js 场景、相机、渲染器、星体、轨道、实时光照、标签与渲染循环。
- `src/scene/EarthTerrainLayer.js`：地球程序化自然地貌、行政边界、山河湖海近景 3D 覆盖层和按需可见性控制。
- `src/scene/astro.js`：模拟时钟、太阳方向、直射点、行星轨道和自转计算。
- `src/scene/celestialData.js`：主要星体数据、比例预设和标签自适应样式。
- `src/scene/registry.js`：后续模块注册星体、标签、光照、地球图层、UI 控件的接口。
- `src/timeControls.js`：北京时间格式化和时间模式映射。
- `dev-server.cjs`：本地静态开发服务器；启动时把 PID 写入 `.dev-server.pid`，退出/收到信号时自动清理。
- `stop-server.cjs`：`npm run stop` 调用，读取 `.dev-server.pid` 结束 dev server；找不到 PID 文件时自动 fallback 到端口扫描。
- `build.cjs`：`npm run build` 调用，把源码复制到 `dist/` 并把 import map 改写为 esm.sh CDN，用于 GitHub Pages 等静态托管。
- `.github/workflows/pages.yml`：GitHub Actions，每次 push 到 `main` 会运行 `npm ci && npm run build` 并把 `dist/` 部署到 GitHub Pages。

## 扩展示例

```js
window.SolarSimApp.bodies;       // 主要星体数据结构：名称、半径、轨道参数、颜色、标签配置
window.SolarSimApp.scalePresets; // 半径/轨道比例预设
window.SolarSimApp.setLabelsVisible(false);
window.SolarSimApp.setScalePreset('realistic');
window.SolarSimApp.flyToPreset('earth');
window.SolarSimApp.setTimeScale(3600);

window.SolarSimApp.addCelestialBody({
  id: 'demo-moon',
  name: 'Demo Moon',
  radius: 0.27,
  position: [2, 0, 0],
  color: '#cccccc',
});
```

## 验证与兼容性

已在当前验收环境完成：

```bash
npm run check
npm test
```

浏览器验收使用 Chromium/Chrome 内核完成，覆盖页面加载、WebGL 初始化、太阳系/地球视角跳转、标签开关、比例切换、时间倍率/暂停控制、北京时间显示、地球图层加载、控制台错误检查和基础性能指标。

兼容性说明：

- 需要支持 ES modules、import maps、WebGL 和 CanvasTexture 的现代浏览器。
- 最新 Chrome/Chromium：已实测通过。
- 最新 Microsoft Edge：与 Chromium 同内核，预期可用；本次自动化环境未单独启动 Edge。
- Safari：当前 Windows 验收环境没有 Safari，未实测；Safari 16.4+ 支持 import maps，较旧 Safari 需要构建打包或 import map polyfill。
- 首次运行需 `npm install` 安装本地前端依赖；国家边界数据仍从 CDN 获取，网络不可用时会退化为经纬网格 fallback。

## 性能与资源策略

- 不使用大体积图片贴图；地球纹理与 bump map 在浏览器端生成并复用 CanvasTexture。
- 远景时自动降低地球行政边界和地形覆盖层可见性，近景时再显示细节覆盖层，减少远景 draw calls 干扰。
- 星体标签使用 Sprite + CanvasTexture，按屏幕投影重叠自动隐藏低优先级标签。
- 渲染器像素比限制为 `min(devicePixelRatio, 2)`，降低高 DPI 屏幕的过高填充率。

## 已知限制

- 行星大小和轨道距离经过可视化压缩，不是严格真实比例。
- 地形、山脉、河流、湖泊和洋流提示为代表性可视化层，行政边界为 110m 低精度数据，不适合精确地图用途；本版本优先追求类似实体地球仪的整体观感，而非完整 GIS 精度。
- 地球昼夜和行星轨道为演示级天文近似，不考虑岁差、章动、椭圆轨道摄动等高精度因素；太阳系布局为日心可视化布局，地球近景光照方向按太阳到地球的日心方位角结合真实太阳赤纬计算，并通过地球贴图自转对齐国家经度与昼夜状态。
- 国家边界数据来自 CDN；网络不可用时会退化为经纬网格 fallback。
- 当前没有完整移动端手势专项测试；CSS 已做窄屏布局适配，但复杂交互仍建议桌面浏览器体验。

## 许可

本项目代码以 [MIT License](./LICENSE) 发布，© 2026 youngDoo。

第三方依赖各自遵循其自身许可（均与 MIT 兼容）：

- [three.js](https://github.com/mrdoob/three.js)（MIT）
- [topojson-client](https://github.com/topojson/topojson-client)（ISC）
- [world-atlas](https://github.com/topojson/world-atlas)（ISC，运行时 CDN 加载的国家边界数据）

