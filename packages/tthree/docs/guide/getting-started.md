# 快速开始

用 `tthree` 在网页中显示一个可以拖动查看的 3D 模型。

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

## 基本使用

先在页面中添加一个有高度的容器：

```html
<div id="canvas-container" style="height: 480px"></div>
```

容器挂载后，运行下面的代码。将 `/park.glb` 换成你的模型地址。如果使用 Vite，可以把 `park.glb` 放在 `public` 目录下。

```typescript
import { Tthree } from "tthree";

const container = document.getElementById("canvas-container")!;
const app = new Tthree({ container });
app.init();

const result = await app.loadModel("/park.glb", { fitCamera: true });
```

必须先调用 `app.init()` 启动渲染，再加载模型。`fitCamera: true` 会自动调整视角，让模型完整显示在画面中。拖动画布即可旋转视角。

组件卸载或不再使用场景时，调用 `app.dispose()` 释放资源。

## 更多用法

### 显示加载进度

需要进度条时，将上例的 `loadModel()` 调用替换为：

```typescript
const result = await app.loadModel("/park.glb", {
    fitCamera: true,
    onProgress: ({ progress, stage }) => {
        console.log(stage, `${progress}%`);
    },
});
```

`await` 返回时，模型可能还没画出来。等 `stage` 为 `complete` 再隐藏进度条；加载失败时，`stage` 为 `error`，`result` 为 `null`。

### 控制渲染和移除模型

在按钮的点击事件中按需调用：

```typescript
app.stop(); // 暂停渲染
app.start(); // 恢复渲染
app.resetCamera(); // 恢复初始视角

if (result) app.removeModel(result); // 移除指定模型
app.clearModels(); // 移除所有已加入场景的模型
```

### 添加自定义网格

如果还没有模型文件，可以用下面的独立示例在同样的容器中显示一个立方体。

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
const cube = new Mesh(geometry, material);
app.addMesh(cube);
```

`app.removeMesh(cube)` 只将网格移出场景。若不再复用该网格，且没有其他对象共享其资源，再调用 `geometry.dispose()` 和 `material.dispose()`。

### 环境与性能监测

将上例的实例创建代码替换为以下配置，可加载自定义 HDR 环境并同时显示两种性能监测工具。将 `/sky.hdr` 替换为实际资源地址。

```typescript
const app = new Tthree({
    container,
    environment: { url: "/sky.hdr", intensity: 0.08, background: true },
    performance: ["stats", "panel"],
});
app.init();
```

## 应用生命周期

- **初始化**：`new Tthree({ container })` 只创建实例。调用 `app.init()` 后，才能加载模型或添加网格。
- **暂停与恢复**：`app.stop()` 保留场景，调用 `app.start()` 即可继续渲染，无需重新初始化。
- **销毁**：`app.dispose()` 释放资源，`app.isInitialized` 变为 `false`。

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

### 常用方法与属性

`app.isInitialized` 是只读布尔属性，表示应用是否已初始化。用 `app.getIsRunning()` 判断渲染循环是否正在运行。

| 名称 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| init | 初始化应用并启动渲染循环 | - | this |
| start | 在 stop() 后恢复渲染循环 | - | this |
| stop | 停止渲染循环，保留场景 | - | this |
| loadModel | 加载单个模型，失败返回 null | url: string, options?: LoadModelOptions 或 boolean | `Promise<ModelLoadResult \| null>` |
| loadModels | 批量加载模型，返回成功项 | urls: string[], autoAddToScene?: boolean | `Promise<ModelLoadResult[]>` |
| removeModel | 移除模型实例，返回是否成功 | target: ModelLoadResult 或 Object3D | boolean |
| clearModels | 清空已入景模型，返回移除数量 | - | number |
| resetCamera | 恢复初始视角和控制器目标 | - | this |
| addMesh | 向场景添加网格 | mesh: Mesh | void |
| removeMesh | 移除自定义网格，不销毁共享资源 | mesh: Mesh | boolean |
| invalidate | 请求重绘下一帧 | - | this |
| dispose | 销毁应用并释放资源 | - | void |

## 使用说明

- **外部渲染器**：引擎使用期间独占动画循环。销毁应用时会恢复画布挂载位置、尺寸、像素比和阴影开关，不会销毁外部渲染器。调用方负责恢复原动画循环并最终释放渲染器。
- **静态几何数据**：默认保留 CPU 副本以支持射线拾取。仅在无需拾取、跨渲染器复用或上下文恢复的纯展示场景中设置 `releaseGeometryCpu: true`。
- **Draco 解码**：传入 `{ enabled: true }` 使用默认解码器，或传入 `{ enabled: true, decoderPath: "/draco/" }` 使用本地目录。仅指定目录不会启用解码。

### 模型加载与释放

每次批量加载最多并行处理两个模型，返回顺序与输入一致。`Tthree` 跳过失败项；独立 `ModelLoader` 在失败时拒绝整批请求。启用缓存时，同一加载器内相同 URL 的并发请求复用一次解析。

每次获取模型都会返回独立的场景节点和骨骼。几何、材质和纹理由实例和缓存共享；如需单独修改材质，请先克隆它并自行管理副本。通过 `Tthree` 加载的模型可调用 `app.removeModel(result)` 或 `result.dispose()` 移除，最后一个同地址实例移除时会释放模板缓存。`app.clearModels()` 不会取消正在加载的请求。独立使用 `ModelLoader` 时，`clearCache(url)` 只释放缓存引用，实例仍需调用 `result.dispose()`。引擎或加载器销毁时统一清理剩余实例和缓存，未交付的结果不会再加入场景。

## 下一步

- 查看 [API 文档](/api/) 了解所有可用的 API
- 了解各个模块的详细用法：
    - [SceneManager](/api/#scenemanager) - 场景管理
    - [CameraController](/api/#cameracontroller) - 相机控制
    - [RenderEngine](/api/#renderengine) - 渲染引擎
    - [Tthree](/api/#tthree) - 主应用类
