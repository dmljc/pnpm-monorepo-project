[**tthree**](README.md)

---

# API

## 类

### Tthree {#tthree}

Three.js 应用入口

负责应用的创建、初始化、渲染循环、模型加载与销毁。

#### 代码演示

除 `container` 外，其余配置均可按需省略。请将模型和 Draco 解码器路径替换为实际部署地址。

```typescript
import { Tthree } from "tthree";

const container = document.getElementById("canvas-container");
if (!container) throw new Error("未找到场景容器");

const app = new Tthree({
    // 容器元素
    container,

    // 渲染配置
    pixelRatio: 2,
    antialias: true,
    shadows: 4096,
    gtao: true,
    interactionCulling: true,

    // 控制器
    controls: true,

    // 环境配置
    environment: {
        enabled: true,
        intensity: 0.08,
        background: false,
    },

    // 模型加载
    draco: {
        enabled: true,
        decoderPath: "/draco/",
    },
    mergeMeshesByMaterial: true,
    releaseGeometryCpu: false, // 默认保留顶点数据，支持射线拾取和上下文恢复。

    // 调试与性能监测
    helpers: ["grid", "axes"],
    performance: ["stats", "panel"],

    // 加载事件
    onLoadStart: (url) => console.log("开始加载：", url),
    onLoadProgress: (progress) =>
        console.log(`加载进度：${progress.progress}%`),
    onLoadComplete: () => console.log("模型加载完成"),
    onLoadError: (url, error) => console.error("加载失败：", url, error),

    // 页面恢复可见时同步业务状态
    onVisibilityResume: (signal) => {
        // 异步请求可传入 signal，提交结果前检查 signal.aborted。
    },
});

// 初始化并启动渲染循环
app.init();
await app.loadModel("/models/character.glb");

// 在组件卸载或场景不再使用时调用：
// app.dispose();
```

#### 属性

| 参数                                          | 说明           | 类型                                  | 默认值 |
| --------------------------------------------- | -------------- | ------------------------------------- | ------ |
| sceneManager {#property-scenemanager}         | 场景管理器实例 | [SceneManager](#scenemanager)         | -      |
| cameraController {#property-cameracontroller} | 相机控制器实例 | [CameraController](#cameracontroller) | -      |
| renderEngine {#property-renderengine}         | 渲染引擎实例   | [RenderEngine](#renderengine)         | -      |

#### 方法

| 名称                                     | 说明                                                                                      | 参数                                          | 返回值                                                           |
| ---------------------------------------- | ----------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| init {#init}                             | 初始化应用。创建场景、相机、渲染器与控制器，启用尺寸自适应并启动渲染循环。                | -                                             | this                                                             |
| getIsRunning {#getisrunning-1}           | 获取应用运行状态                                                                          | -                                             | boolean                                                          |
| getContainer {#getcontainer}             | 获取容器元素                                                                              | -                                             | HTMLElement                                                      |
| addMesh {#addmesh-1}                     | 向场景添加网格对象。未初始化时会自动调用 [Tthree.init](#init)。                           | mesh: Mesh                                    | void                                                             |
| getContainerSize {#getcontainersize}     | 获取容器尺寸                                                                              | -                                             | object                                                           |
| loadModel {#loadmodel}                   | 加载 GLTF/GLB 模型。未初始化时会自动 init；内置错误处理，失败返回 null。                  | url: string, autoAddToScene?: boolean         | `Promise<[ModelLoadResult](loaders.md#modelloadresult) ｜ null>` |
| loadModels {#loadmodels}                 | 批量加载多个模型。部分失败不影响其余模型；成功项可按需自动入景。                          | urls: string[], autoAddToScene?: boolean      | `Promise<[ModelLoadResult](loaders.md#modelloadresult)[]>`       |
| setPixelRatio {#setpixelratio-1}         | 设置固定渲染像素比并请求重绘，无需重建场景。                                              | pixelRatio: number                            | this                                                             |
| invalidate {#invalidate}                 | 直接修改模型、轨迹或告警材质后请求重绘。同一帧内多次调用只绘制一次。                      | -                                             | this                                                             |
| updateShadows {#updateshadows-1}         | 请求下一帧重算阴影贴图并重绘。 静态场景加载后会自动冻结；小车移动、设备位姿变化时再调用。 | -                                             | this                                                             |
| fitCameraToObject {#fitcameratoobject}   | 将相机取景到指定对象，适用于单体模型预览。                                                | object: Object3D, padding?: number            | this                                                             |
| addFrameUpdater {#addframeupdater}       | 注册帧更新回调。动画结束后应移除；画面未变时可返回 false 跳过绘制。                       | `updater: (dt: number, t: number) => unknown` | this                                                             |
| addDisposer {#adddisposer}               | 注册一个在 [Tthree.dispose](#dispose-3) 时执行的清理函数                                  | `disposer: () => void`                        | this                                                             |
| removeFrameUpdater {#removeframeupdater} | 移除帧更新回调                                                                            | `updater: (dt: number, t: number) => void`    | this                                                             |
| clearFrameUpdaters {#clearframeupdaters} | 清空所有帧更新回调                                                                        | -                                             | this                                                             |
| stop {#stop-1}                           | 停止应用和动画循环                                                                        | -                                             | this                                                             |
| dispose {#dispose-3}                     | 释放应用占用的所有资源                                                                    | -                                             | void                                                             |

##### 代码演示

###### addMesh

```typescript
const app = new Tthree({
    container: el,
});

// 添加网格
app.addMesh(mesh);
```

###### loadModel

```typescript
// 基础使用（无需 try-catch）
const app = new Tthree({ container: el });
app.init();
await app.loadModel("/models/character.glb");

// 带错误处理
const app = new Tthree({
    container: el,
    onLoadError: (url, error) => {
        console.error("加载失败:", url, error);
    },
});
await app.loadModel("/models/character.glb");
```

###### loadModels

```typescript
const app = new Tthree({ container: el });
app.init();

// 批量加载，即使部分失败也不会中断
await app.loadModels([
    "/models/model1.glb",
    "/models/model2.glb",
    "/models/model3.glb",
]);
```

#### 访问器

| 名称                 | 说明               | 类型                                   |
| -------------------- | ------------------ | -------------------------------------- |
| stats {#stats}       | Stats 性能监测实例 | `Stats ｜ undefined`                   |
| scene {#scene}       | 获取场景实例       | `Scene<Object3DEventMap> ｜ undefined` |
| camera {#camera}     | 获取相机实例       | `PerspectiveCamera ｜ undefined`       |
| renderer {#renderer} | 获取渲染器实例     | `WebGLRenderer ｜ undefined`           |
| controls {#controls} | 获取轨道控制器实例 | `OrbitControls<Camera> ｜ undefined`   |

#### 构造函数

| 名称                      | 说明             | 参数                                  | 返回值            |
| ------------------------- | ---------------- | ------------------------------------- | ----------------- |
| new Tthree {#constructor} | 创建 Tthree 实例 | config: [TthreeConfig](#tthreeconfig) | [Tthree](#tthree) |

## 配置项

### CameraControllerConfig {#cameracontrollerconfig}

相机控制器配置

#### 属性

| 参数                                           | 说明                  | 类型    | 默认值  |
| ---------------------------------------------- | --------------------- | ------- | ------- |
| containerSize {#property-containersize}        | 容器尺寸              | object  | -       |
| containerSize.width                            | -                     | number  | -       |
| containerSize.height                           | -                     | number  | -       |
| controls? {#property-controls}                 | 是否启用控制器        | boolean | `true`  |
| showCameraHelper? {#property-showcamerahelper} | 是否显示主相机 Helper | boolean | `false` |

---

### CameraController {#cameracontroller}

相机控制器

负责相机的创建、配置、轨道控制器管理和尺寸自适应

#### 属性

| 参数                            | 说明       | 类型                                 | 默认值 |
| ------------------------------- | ---------- | ------------------------------------ | ------ |
| camera {#property-camera}       | 相机实例   | `PerspectiveCamera ｜ undefined`     | -      |
| controls {#property-controls-1} | 控制器实例 | `OrbitControls<Camera> ｜ undefined` | -      |

#### 方法

| 名称                                   | 说明                                             | 参数                              | 返回值            |
| -------------------------------------- | ------------------------------------------------ | --------------------------------- | ----------------- |
| fitToObject {#fittoobject}             | 调整相机和控制器目标，使指定对象进入视野。       | object: Object3D, padding: number | void              |
| createCamera {#createcamera}           | 创建透视相机                                     | -                                 | PerspectiveCamera |
| createControls {#createcontrols}       | 创建轨道控制器                                   | rendererDomElement: HTMLElement   | OrbitControls     |
| updateSize {#updatesize}               | 更新相机尺寸                                     | width: number, height: number     | void              |
| mountCameraHelper {#mountcamerahelper} | 将主相机 Helper 挂到场景（需在相机创建之后调用） | scene: Scene                      | void              |
| update {#update}                       | 更新控制器与相机 Helper（在渲染循环中调用）      | -                                 | void              |
| getEnableControls {#getenablecontrols} | 获取是否启用控制器                               | -                                 | boolean           |
| dispose {#dispose}                     | 释放相机控制器占用的资源                         | -                                 | void              |

### RenderEngine {#renderengine}

渲染引擎

负责 WebGL 渲染器的创建、配置、渲染循环和资源管理

## 使用示例

```typescript
import { RenderEngine } from "tthree";

const engine = new RenderEngine({
    container: document.getElementById("canvas"),
    antialias: true,
});

// 创建渲染器
engine.createRenderer();

// 设置尺寸
engine.setSize(800, 600);

// 启动渲染循环（每帧先更新 Timer，再读取时间）
engine.start(() => {
    const { deltaTime, elapsedTime } = engine.getTimeData();
    engine.render(scene, camera);
});
```

#### 属性

| 参数                          | 说明       | 类型                         | 默认值 |
| ----------------------------- | ---------- | ---------------------------- | ------ |
| renderer {#property-renderer} | 渲染器实例 | `WebGLRenderer ｜ undefined` | -      |

#### 方法

| 名称                             | 说明                                         | 参数                                                            | 返回值        |
| -------------------------------- | -------------------------------------------- | --------------------------------------------------------------- | ------------- |
| createRenderer {#createrenderer} | 内置和外部渲染器共享挂载、阴影及像素比设置。 | -                                                               | WebGLRenderer |
| setSize {#setsize}               | 设置渲染器尺寸                               | width: number, height: number                                   | void          |
| setPixelRatio {#setpixelratio}   | 设置固定像素比，初始化前调用也会保留。       | ratio: number                                                   | void          |
| render {#render}                 | 渲染一帧                                     | scene: Scene, camera: PerspectiveCamera, cameraMoving?: boolean | void          |
| start {#start}                   | 启动渲染循环                                 | `callback: () => void`                                          | void          |
| stop {#stop}                     | 停止渲染循环                                 | -                                                               | void          |
| getTimeData {#gettimedata}       | 获取帧时间数据                               | -                                                               | object        |
| getIsRunning {#getisrunning}     | 获取是否正在运行                             | -                                                               | boolean       |
| dispose {#dispose-1}             | 释放渲染引擎占用的资源                       | -                                                               | void          |

#### 访问器

| 名称                                       | 说明                             | 类型    |
| ------------------------------------------ | -------------------------------- | ------- |
| needsQualityRestore {#needsqualityrestore} | 相机停稳后是否需要补绘完整画质。 | boolean |

### SceneManager {#scenemanager}

场景管理器

负责场景的创建、配置、对象管理和资源清理

#### 代码演示

```typescript
import { SceneManager } from "tthree";

const manager = new SceneManager({
    helpers: ["grid", "axes"],
});

// 创建场景
const scene = manager.createScene();

// 添加网格对象
const mesh = new Mesh(geometry, material);
manager.addMesh(mesh);

// 移除网格对象
manager.removeMesh(mesh);
```

#### 属性

| 参数                    | 说明     | 类型                                   | 默认值 |
| ----------------------- | -------- | -------------------------------------- | ------ |
| scene {#property-scene} | 场景实例 | `Scene<Object3DEventMap> ｜ undefined` | -      |

#### 方法

| 名称                                   | 说明                                                       | 参数                                     | 返回值  |
| -------------------------------------- | ---------------------------------------------------------- | ---------------------------------------- | ------- |
| createScene {#createscene}             | 创建场景                                                   | maxTextureSize?: number                  | Scene   |
| applySkyLighting {#applyskylighting}   | 内置天空加载成功后再切换光照，避免加载失败时暗部失去补光。 | -                                        | void    |
| addMesh {#addmesh}                     | 向场景添加网格对象                                         | mesh: Mesh                               | void    |
| noteShadowContent {#noteshadowcontent} | 把新加入的模型并进阴影包围范围。                           | `...roots: Object3D<Object3DEventMap>[]` | void    |
| updateShadows {#updateshadows}         | 标记下一帧重算阴影贴图。小车移动、设备位姿变化后调用。     | -                                        | boolean |
| getEnableShadows {#getenableshadows}   | 当前是否启用了按需阴影                                     | -                                        | boolean |
| removeMesh {#removemesh}               | 从场景移除网格对象                                         | mesh: Mesh                               | void    |
| dispose {#dispose-2}                   | 释放场景管理器占用的资源                                   | -                                        | void    |

### DracoConfig {#dracoconfig}

#### 属性

| 参数                                 | 说明                                         | 类型    | 默认值  |
| ------------------------------------ | -------------------------------------------- | ------- | ------- |
| enabled? {#property-enabled}         | 是否启用 Draco 解码                          | boolean | `false` |
| decoderPath? {#property-decoderpath} | 解码器目录，以 `/` 结尾，默认使用 Google CDN | string  | -       |

---

### EnvironmentConfig {#environmentconfig}

#### 属性

| 参数                               | 说明                       | 类型    | 默认值  |
| ---------------------------------- | -------------------------- | ------- | ------- |
| enabled? {#property-enabled-1}     | 是否加载 HDR 环境贴图      | boolean | `true`  |
| url? {#property-url}               | HDR 地址，默认使用内置天空 | string  | -       |
| intensity? {#property-intensity}   | 环境光照强度               | number  | `0.08`  |
| background? {#property-background} | 同时用 HDR 作为背景        | boolean | `false` |

---

### ModelOptions {#modeloptions}

#### 被以下类型扩展

- [`TthreeConfig`](#tthreeconfig)

#### 属性

| 参数                                                     | 说明                                                              | 类型                                                                    | 默认值  |
| -------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- | ------- |
| draco? {#property-draco}                                 | Draco 解码配置，默认关闭                                          | [DracoConfig](#dracoconfig)                                             | -       |
| mergeMeshesByMaterial? {#property-mergemeshesbymaterial} | 按材质合并网格；透明网格保持独立，蒙皮或动画模型跳过              | boolean                                                                 | `true`  |
| releaseGeometryCpu? {#property-releasegeometrycpu}       | 上传后释放静态几何 CPU 数据；仅用于无需拾取和上下文恢复的展示场景 | boolean                                                                 | `false` |
| onLoadStart? {#property-onloadstart}                     | 开始加载资源                                                      | `(url: string) => void`                                                 | -       |
| onLoadProgress? {#property-onloadprogress}               | 模型加载进度                                                      | `(progress: [ModelLoadProgress](loaders.md#modelloadprogress)) => void` | -       |
| onLoadComplete? {#property-onloadcomplete}               | 模型加载完成                                                      | `() => void`                                                            | -       |
| onLoadError? {#property-onloaderror}                     | 加载失败；Tthree 对每次模型加载失败只通知一次                     | `(url: string, error: Error) => void`                                   | -       |

---

### TthreeConfig {#tthreeconfig}

Tthree 应用初始化选项

#### 继承

- [`ModelOptions`](#modeloptions)

#### 属性

| 参数                                                       | 说明                                                                                                                           | 类型                                                                    | 默认值  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ------- |
| draco? {#property-draco-1}                                 | Draco 解码配置，默认关闭                                                                                                       | [DracoConfig](#dracoconfig)                                             | -       |
| mergeMeshesByMaterial? {#property-mergemeshesbymaterial-1} | 按材质合并网格；透明网格保持独立，蒙皮或动画模型跳过                                                                           | boolean                                                                 | `true`  |
| releaseGeometryCpu? {#property-releasegeometrycpu-1}       | 上传后释放静态几何 CPU 数据；仅用于无需拾取和上下文恢复的展示场景                                                              | boolean                                                                 | `false` |
| onLoadStart? {#property-onloadstart-1}                     | 开始加载资源                                                                                                                   | `(url: string) => void`                                                 | -       |
| onLoadProgress? {#property-onloadprogress-1}               | 模型加载进度                                                                                                                   | `(progress: [ModelLoadProgress](loaders.md#modelloadprogress)) => void` | -       |
| onLoadComplete? {#property-onloadcomplete-1}               | 模型加载完成                                                                                                                   | `() => void`                                                            | -       |
| onLoadError? {#property-onloaderror-1}                     | 加载失败；Tthree 对每次模型加载失败只通知一次                                                                                  | `(url: string, error: Error) => void`                                   | -       |
| container {#property-container}                            | 挂载容器                                                                                                                       | HTMLElement                                                             | -       |
| pixelRatio? {#property-pixelratio}                         | 固定渲染像素比，取值 `1`、`1.5`、`2`                                                                                           | number                                                                  | `1.5`   |
| antialias? {#property-antialias}                           | 创建渲染器时启用抗锯齿                                                                                                         | boolean                                                                 | `true`  |
| shadows? {#property-shadows}                               | 阴影贴图边长，取值 `1024`、`2048`、`4096`、`8192`；可调用 updateShadows 刷新                                                   | number                                                                  | `4096`  |
| gtao? {#property-gtao}                                     | 静止时启用 GTAO 环境光遮蔽                                                                                                     | boolean                                                                 | `false` |
| interactionCulling? {#property-interactionculling}         | 交互时临时隐藏投影直径不足两个渲染像素的叶网格                                                                                 | boolean                                                                 | `false` |
| environment? {#property-environment}                       | HDR 环境配置，默认使用内置天空                                                                                                 | [EnvironmentConfig](#environmentconfig)                                 | -       |
| controls? {#property-controls-2}                           | 启用轨道控制器                                                                                                                 | boolean                                                                 | `true`  |
| camera? {#property-camera-1}                               | 自定义相机                                                                                                                     | PerspectiveCamera                                                       | -       |
| renderer? {#property-renderer-1}                           | 自定义渲染器                                                                                                                   | WebGLRenderer                                                           | -       |
| helpers? {#property-helpers}                               | 调试辅助工具，取值 `grid`、`axes`、`light`、`shadow`、`camera`，默认关闭                                                       | `readonly ("grid" ｜ "axes" ｜ "light" ｜ "shadow" ｜ "camera")[]`      | -       |
| performance? {#property-performance}                       | 性能监测，取值 `stats`、`panel`，默认关闭；可同时传入多项                                                                      | `readonly ("stats" ｜ "panel")[]`                                       | -       |
| onVisibilityResume? {#property-onvisibilityresume}         | 页面恢复可见时应用最新业务状态；异步同步完成后自动重绘。 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。 | `(signal: AbortSignal) => void ｜ Promise<void>`                        | -       |

## 类型

### RenderEngineConfig {#renderengineconfig}

> **RenderEngineConfig** = `Pick`\<[`TthreeConfig`](#tthreeconfig), `"container"` \| `"renderer"` \| `"antialias"` \| `"pixelRatio"` \| `"gtao"` \| `"interactionCulling"`\>

渲染引擎配置

---

### SceneManagerConfig {#scenemanagerconfig}

> **SceneManagerConfig** = `Pick`\<[`TthreeConfig`](#tthreeconfig), `"helpers"` \| `"shadows"`\>

场景管理器配置

---

### HelperType {#helpertype}

> **HelperType** = _typeof_ [`HELPERS`](#helpers)\[`number`\]

---

### PerformanceType {#performancetype}

> **PerformanceType** = _typeof_ [`MONITORS`](#monitors)\[`number`\]

## 常量

### PIXEL\_RATIO\_LEVELS {#pixel_ratio_levels}

> `const` **PIXEL\_RATIO\_LEVELS**: readonly \[`1`, `1.5`, `2`\]

支持的固定渲染像素比。

---

### SHADOW\_MAP\_SIZE\_LEVELS {#shadow_map_size_levels}

> `const` **SHADOW\_MAP\_SIZE\_LEVELS**: readonly \[`1024`, `2048`, `4096`, `8192`\]

---

### HELPERS {#helpers}

> `const` **HELPERS**: readonly \[`"grid"`, `"axes"`, `"light"`, `"shadow"`, `"camera"`\]

---

### MONITORS {#monitors}

> `const` **MONITORS**: readonly \[`"stats"`, `"panel"`\]
