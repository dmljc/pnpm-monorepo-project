# 快速开始

`tthree` 是基于 TypeScript 的 Three.js 封装库。下面用一个立方体演示如何创建场景、添加网格和释放资源。

## 安装

::: code-group

```bash [pnpm]
pnpm add tthree three@^0.187.0
pnpm add -D @types/three@^0.187.0
```

```bash [npm]
npm install tthree three@^0.187.0
npm install -D @types/three@^0.187.0
```

```bash [yarn]
yarn add tthree three@^0.187.0
yarn add -D @types/three@^0.187.0
```

:::

## 代码演示

### 基本使用

先在页面中添加一个有明确高度的容器：

```html
<div id="canvas-container" style="height: 480px"></div>
```

容器挂载后执行以下代码。`init()` 会自动启动渲染循环，拖动画布可旋转视角。

```typescript
import { Tthree } from "tthree";
import { BoxGeometry, Mesh, MeshStandardMaterial } from "three";

const container = document.getElementById("canvas-container");
if (!container) throw new Error("未找到画布容器");

const app = new Tthree({
    container,
    helpers: ["grid", "axes"],
});
app.init();

const geometry = new BoxGeometry(1, 1, 1);
const material = new MeshStandardMaterial({ color: 0x00ff00 });
app.addMesh(new Mesh(geometry, material));
```

### 环境与性能监测

在上例的 `new Tthree()` 中使用以下配置，可加载自定义 HDR 环境并同时显示两种性能监测工具。将 `/sky.hdr` 替换为实际资源地址。

```typescript
const app = new Tthree({
    container,
    environment: { url: "/sky.hdr", intensity: 0.08, background: true },
    performance: ["stats", "panel"],
});
```

### 清理资源

在组件卸载或页面不再使用场景时调用：

```typescript
app.dispose();
```

## API

### 配置选项

`new Tthree(config)` 接收 [TthreeConfig](/api/#tthreeconfig)。下表列出常用配置，带 `?` 的参数可省略。

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| container | 挂载画布的 DOM 元素 | HTMLElement | - |
| controls? | 启用轨道控制器 | boolean | `true` |
| camera? | 自定义透视相机 | PerspectiveCamera | - |
| renderer? | 使用外部渲染器，详见下方使用说明 | WebGLRenderer | - |
| antialias? | 创建渲染器时启用抗锯齿 | boolean | `true` |
| pixelRatio? | 固定渲染像素比，取值 `1`、`1.5`、`2` | number | `1.5` |
| shadows? | 阴影贴图边长，取值 `1024`、`2048`、`4096`、`8192`，实际尺寸不超过设备上限 | number | `4096` |
| environment? | 配置 HDR 环境，传入 `{ enabled: false }` 可跳过加载 | [EnvironmentConfig](/api/#environmentconfig) | 内置 HDR |
| gtao? | 静止时启用环境光遮蔽 | boolean | `false` |
| interactionCulling? | 交互时临时隐藏小网格 | boolean | `false` |
| draco? | 启用 Draco 解码，可指定本地解码器目录 | [DracoConfig](/api/#dracoconfig) | 关闭 |
| releaseGeometryCpu? | 上传后释放静态几何数据的 CPU 副本 | boolean | `false` |
| helpers? | 调试工具，可组合 `grid`、`axes`、`light`、`shadow`、`camera` | [readonly HelperType[]](/api/#helpertype) | 关闭 |
| performance? | 性能监测，可组合 `stats`、`panel`，传入 `[]` 关闭 | [readonly PerformanceType[]](/api/#performancetype) | 关闭 |

### 常用方法

| 名称 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| init | 初始化应用并启动渲染循环 | - | this |
| addMesh | 向场景添加网格 | mesh: Mesh | void |
| invalidate | 请求重绘下一帧 | - | this |
| dispose | 销毁应用并释放资源 | - | void |

## 使用说明

- **外部渲染器**：引擎使用期间独占动画循环。销毁应用时会恢复画布挂载位置、尺寸、像素比和阴影开关，不会销毁外部渲染器。调用方负责恢复原动画循环并最终释放渲染器。
- **静态几何数据**：默认保留 CPU 副本以支持射线拾取。仅在无需拾取、跨渲染器复用或上下文恢复的纯展示场景中设置 `releaseGeometryCpu: true`。
- **Draco 解码**：传入 `{ enabled: true }` 使用默认解码器，或传入 `{ enabled: true, decoderPath: "/draco/" }` 使用本地目录。仅指定目录不会启用解码。

### 模型加载与释放

每次批量加载最多并行处理两个模型，返回顺序与输入一致。`Tthree` 跳过失败项；独立 `ModelLoader` 在失败时拒绝整批请求。启用缓存时，同一加载器内相同 URL 的并发请求复用一次解析。

每次获取模型都会返回独立的场景节点和骨骼。几何、材质和纹理由实例和缓存共享；如需单独修改材质，请先克隆它并自行管理副本。`clearCache(url)` 只释放缓存引用。实例不再使用时调用 `result.dispose()` 移出场景并释放引用，按需渲染时再调用 `app.invalidate()`。引擎或加载器销毁时统一清理剩余实例和缓存，未交付的结果不会再加入场景。

## 下一步

- 查看 [API 文档](/api/) 了解所有可用的 API
- 了解各个模块的详细用法：
    - [SceneManager](/api/#scenemanager) - 场景管理
    - [CameraController](/api/#cameracontroller) - 相机控制
    - [RenderEngine](/api/#renderengine) - 渲染引擎
    - [Tthree](/api/#tthree) - 主应用类
