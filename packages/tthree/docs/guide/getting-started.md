# 快速开始

欢迎使用 tthree！这是一个基于 TypeScript 的 Three.js 封装库，提供简洁易用的 API 来快速创建和管理 Three.js 应用。

## 安装

```bash
npm install tthree
# 或
pnpm add tthree
# 或
yarn add tthree
```

## 基本使用

### 1. 创建应用实例

```typescript
import { Tthree } from "tthree";

const app = new Tthree({
    container: document.getElementById("canvas-container"),
    helpers: ["grid", "axes"],
});
```

### 2. 初始化应用

```typescript
app.init();
```

> `init()` 内部会自动启动渲染循环，一般不需要再手动调用额外的“开始渲染”方法。

### 3. 添加网格对象

```typescript
import { Mesh, BoxGeometry, MeshStandardMaterial } from "three";

const geometry = new BoxGeometry(1, 1, 1);
const material = new MeshStandardMaterial({ color: 0x00ff00 });
const cube = new Mesh(geometry, material);

app.addMesh(cube);
```

### 4. 清理资源

```typescript
app.dispose();
```

## 完整示例

```typescript
import { Tthree } from "tthree";
import { Mesh, BoxGeometry, MeshStandardMaterial } from "three";

// 创建应用实例
const app = new Tthree({
    container: document.getElementById("canvas-container"),
    helpers: ["grid", "axes"],
    antialias: true,
    controls: true,
});

// 初始化
app.init();

// 添加一个立方体
const geometry = new BoxGeometry(1, 1, 1);
const material = new MeshStandardMaterial({ color: 0x00ff00 });
const cube = new Mesh(geometry, material);
app.addMesh(cube);

// 在组件卸载时清理资源
// app.dispose();
```

## 配置选项

Tthree 支持以下配置选项：

- `container`: 挂载的 DOM 元素（必需）
- `antialias`: 是否启用抗锯齿（可选，默认 true）
- `controls`: 是否启用控制器（可选，默认 true）
- `camera`: 自定义相机（可选）
- `renderer`: 自定义渲染器（可选）
- `helpers`: 调试工具数组，可选 `grid`、`axes`、`light`、`shadow`、`camera`，默认关闭。
- `pixelRatio`: 固定像素比，默认 1.5，可选 1、1.5、2。
- `shadows`: 默认开启按需阴影，贴图边长默认为 4096，可选 1024、2048、4096 或 8192，实际尺寸不超过设备上限。
- `environment`: 仅支持对象，省略时使用内置 HDR。用 `{ enabled: false }` 跳过加载，用 `{ url: "/sky.hdr", intensity: 0.08, background: true }` 自定义环境。
- `gtao`、`interactionCulling`: 分别控制静止时环境光遮蔽和交互时小网格剔除，默认关闭。
- `draco`: 仅支持对象，默认关闭。`{ enabled: true }` 使用默认解码器，`{ enabled: true, decoderPath: "/draco/" }` 使用本地目录。仅指定目录不会启用解码。
- `performance`: 仅支持数组。省略或传入 `[]` 时关闭监测；传入 `["stats"]` 或 `["panel"]` 可单独显示对应面板，传入 `["stats", "panel"]` 可同时显示两者。

### 配置迁移

- `Tthree` 和 `ModelLoader` 共用 `ModelOptions`，提供 `onLoadStart`、`onLoadProgress`、`onLoadComplete`、`onLoadError`。将 `ModelLoader` 的 `onProgress` 改为 `onLoadProgress`；底层 `LoadingManager` 的 `onProgress` 不变。
- 将 `draco: true` 改为 `draco: { enabled: true }`，将字符串路径移到 `draco.decoderPath`，并设置 `enabled: true`。
- `PixelRatio` 和 `ShadowMapSize` 不再导出，参数使用 `number`。如需限制字面量，可从 `PIXEL_RATIO_LEVELS` 和 `SHADOW_MAP_SIZE_LEVELS` 推导。非法档位会抛出 `RangeError`。
- `helpers` 和 `performance` 仅接受数组，旧的单值选项改为单元素数组，关闭时省略或传 `[]`。
- 用 `shadows: 2048` 替代 `enableShadows: true` 与 `shadowMapSize: 2048`（原先未指定尺寸时用 1024），用 `draco.enabled` 和 `draco.decoderPath` 替代 `enableDraco` 和 `dracoDecoderPath`。原来的 `show*` 调试开关改用 `helpers` 和 `performance`。将 `environmentIntensity`、`environmentBackground` 移到 `environment` 对象的 `intensity`、`background`。将 `renderEngine.enableGTAO()` 和 `renderEngine.adaptiveInteraction` 改为初始化选项 `gtao` 和 `interactionCulling`。

## 下一步

- 查看 [API 文档](/api/) 了解所有可用的 API
- 了解各个模块的详细用法：
    - [SceneManager](/api/SceneManager) - 场景管理
    - [CameraController](/api/CameraController) - 相机控制
    - [RenderEngine](/api/RenderEngine) - 渲染引擎
    - [Tthree](/api/Tthree) - 主应用类
