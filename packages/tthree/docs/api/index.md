[**tthree**](README.md)

---

# API

## 类

### Tthree {#tthree}

Three.js 应用入口

负责应用的创建、初始化、渲染循环、模型加载与销毁。

#### 代码演示

在页面中准备一个有高度的 `#canvas` 容器，并将模型放在 `public/park.glb`。

```typescript
import { Tthree } from "tthree";

const container = document.getElementById("canvas")!;
const app = new Tthree({
    container,
    // environment: { url: "/sky.hdr", background: true },
    // performance: ["stats", "panel"],
});
app.init();

await app.loadModel("/park.glb", {
    onProgress: ({ stage, progress }) => console.log(stage, `${progress}%`),
});

// 组件卸载或不再使用场景时释放资源
// app.dispose();
```

#### 属性

| 参数                                          | 说明           | 类型                                  | 默认值 |
| --------------------------------------------- | -------------- | ------------------------------------- | ------ |
| sceneManager {#property-scenemanager}         | 场景管理器实例 | [SceneManager](#scenemanager)         | -      |
| cameraController {#property-cameracontroller} | 相机控制器实例 | [CameraController](#cameracontroller) | -      |
| renderEngine {#property-renderengine}         | 渲染引擎实例   | [RenderEngine](#renderengine)         | -      |

#### 方法

| 名称                                     | 说明                                                                                                                                                                                          | 参数                                                                                    | 返回值                                                             |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| init {#init}                             | 初始化应用。请在容器挂载后主动调用，创建场景、相机、渲染器与控制器并启动渲染循环。重复调用不会重新初始化；暂停后请用 start() 恢复。初始化失败会释放资源并抛出原始错误，销毁后不能再次初始化。 | -                                                                                       | `this`                                                             |
| getIsRunning {#getisrunning-1}           | 获取应用运行状态                                                                                                                                                                              | -                                                                                       | `boolean`                                                          |
| getContainer {#getcontainer}             | 获取容器元素                                                                                                                                                                                  | -                                                                                       | `HTMLElement`                                                      |
| addMesh {#addmesh-1}                     | 向场景添加网格对象，几何体、材质和纹理由调用方管理。使用前请先调用 [Tthree.init](#init)。                                                                                                     | `mesh: Mesh`                                                                            | `void`                                                             |
| removeMesh {#removemesh-1}               | 移除 addMesh 添加的网格                                                                                                                                                                       | `mesh: Mesh`                                                                            | `boolean`                                                          |
| getContainerSize {#getcontainersize}     | 获取容器尺寸                                                                                                                                                                                  | -                                                                                       | `object`                                                           |
| loadModel {#loadmodel}                   | 加载 GLTF/GLB 模型。请先调用 init()，否则 Promise 将被拒绝。模型加载失败时返回 null。                                                                                                         | `url: string, options?: boolean ｜ `[LoadModelOptions](#loadmodeloptions)               | `Promise<`[ModelLoadResult](loaders.md#modelloadresult)` ｜ null>` |
| loadModels {#loadmodels}                 | 批量加载多个模型。请先调用 init()，否则 Promise 将被拒绝。部分失败不影响其余模型；成功项可按需自动入景。                                                                                      | `urls: string[], options?: boolean ｜ `[LoadModelsOptions](#loadmodelsoptions)          | `Promise<`[ModelLoadResult](loaders.md#modelloadresult)`[]>`       |
| removeModel {#removemodel}               | 移除本应用加载的实例，接受加载结果或其 model 根节点。重复移除返回 false。 同一 URL 的最后一个实例移除后释放模板缓存，不影响其他实例。                                                         | `target: `[ModelLoadResult](loaders.md#modelloadresult)` ｜ Object3D<Object3DEventMap>` | `boolean`                                                          |
| clearModels {#clearmodels}               | 清理当前场景内已加载的模型，返回移除数量。保留自定义网格和未入景的预加载实例，不取消在途请求。                                                                                                | -                                                                                       | `number`                                                           |
| resetCamera {#resetcamera}               | 恢复首批自动取景后的视角，未自动取景时恢复初始化视角。                                                                                                                                        | -                                                                                       | `this`                                                             |
| start {#start-1}                         | 在 stop() 后恢复绘制，保留场景和帧回调。首次启动请调用 init()。                                                                                                                               | -                                                                                       | `this`                                                             |
| setPixelRatio {#setpixelratio-1}         | 设置固定渲染像素比并请求重绘，无需重建场景。                                                                                                                                                  | `pixelRatio: number`                                                                    | `this`                                                             |
| afterNextRender {#afternextrender}       | 请求重绘，在下一次场景及后处理绘制提交后回调一次。销毁时取消。请先调用 init()，未初始化时抛出错误。暂停期间注册的回调将在恢复绘制后执行。                                                     | `callback: () => void`                                                                  | `this`                                                             |
| invalidate {#invalidate}                 | 直接修改模型、轨迹或告警材质后请求重绘。同一帧内多次调用只绘制一次。                                                                                                                          | -                                                                                       | `this`                                                             |
| updateShadows {#updateshadows-1}         | 请求下一帧重算阴影贴图并重绘。 静态场景加载后会自动冻结；小车移动、设备位姿变化时再调用。                                                                                                     | -                                                                                       | `this`                                                             |
| fitCameraToObject {#fitcameratoobject}   | 将相机取景到指定对象，适用于单体模型预览。                                                                                                                                                    | `object: Object3D, padding?: number`                                                    | `this`                                                             |
| addFrameUpdater {#addframeupdater}       | 注册帧更新回调。请先调用 init()，未初始化时抛出错误。动画结束后应移除回调；画面未变时可返回 false 跳过绘制。                                                                                  | `updater: (dt: number, t: number) => unknown`                                           | `this`                                                             |
| addDisposer {#adddisposer}               | 注册销毁时执行的清理函数，用于挂接扩展模块的释放逻辑                                                                                                                                          | `disposer: () => void`                                                                  | `this`                                                             |
| removeFrameUpdater {#removeframeupdater} | 移除帧更新回调                                                                                                                                                                                | `updater: (dt: number, t: number) => void`                                              | `this`                                                             |
| clearFrameUpdaters {#clearframeupdaters} | 清空所有帧更新回调                                                                                                                                                                            | -                                                                                       | `this`                                                             |
| stop {#stop-1}                           | 停止应用和动画循环                                                                                                                                                                            | -                                                                                       | `this`                                                             |
| dispose {#dispose-3}                     | 停止渲染并释放应用资源，重复调用无效。自定义网格仅移出场景，销毁后请创建新实例。                                                                                                              | -                                                                                       | `void`                                                             |

##### 代码演示

###### addMesh

```typescript
const app = new Tthree({
    container: el,
});
app.init();

// 添加网格
app.addMesh(mesh);
```

###### loadModel

```typescript
const app = new Tthree({ container: el });
app.init();
await app.loadModel("/models/character.glb", {
    onProgress: ({ stage, progress }) => console.log(stage, progress),
});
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

| 名称                           | 说明                                     | 类型                                   |
| ------------------------------ | ---------------------------------------- | -------------------------------------- |
| stats {#stats}                 | Stats 性能监测实例                       | `Stats ｜ undefined`                   |
| scene {#scene}                 | 场景实例                                 | `Scene<Object3DEventMap> ｜ undefined` |
| camera {#camera}               | 透视相机实例                             | `PerspectiveCamera ｜ undefined`       |
| renderer {#renderer}           | WebGL 渲染器实例                         | `WebGLRenderer ｜ undefined`           |
| controls {#controls}           | 轨道控制器实例                           | `OrbitControls<Camera> ｜ undefined`   |
| isInitialized {#isinitialized} | 应用是否已完成初始化                     | `boolean`                              |
| isDisposed {#isdisposed}       | 是否已进入或完成销毁；销毁后需创建新实例 | `boolean`                              |

#### 构造函数

| 名称                      | 说明                                                                | 参数                                    | 返回值            |
| ------------------------- | ------------------------------------------------------------------- | --------------------------------------- | ----------------- |
| new Tthree {#constructor} | 创建 Tthree 实例。构造函数不启动渲染，容器挂载后请显式调用 init()。 | `config: `[TthreeConfig](#tthreeconfig) | [Tthree](#tthree) |

## 配置项

### CameraControllerConfig {#cameracontrollerconfig}

相机控制器配置

#### 属性

| 参数                                                                        | 说明                                                             | 类型      | 默认值  |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------- | --------- | ------- |
| containerSize <Badge type="danger" text="必填" /> {#property-containersize} | 画布容器尺寸，宽度和高度以 CSS 像素为单位，用于计算相机宽高比。  | `object`  | -       |
| containerSize.width <Badge type="danger" text="必填" />                     | -                                                                | `number`  | -       |
| containerSize.height <Badge type="danger" text="必填" />                    | -                                                                | `number`  | -       |
| controls {#property-controls}                                               | 轨道控制器，开启后可旋转、缩放和平移视角；关闭后不响应这些操作。 | `boolean` | `true`  |
| showCameraHelper {#property-showcamerahelper}                               | 相机辅助线，开启后可查看相机视锥；关闭后不显示辅助线。           | `boolean` | `false` |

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

| 名称                                   | 说明                                                | 参数                                                                                  | 返回值              |
| -------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------- |
| saveInitialView {#saveinitialview}     | 在相机和控制器就绪后保存初始视角，不复制场景子节点  | -                                                                                     | `void`              |
| resetView {#resetview}                 | 恢复已保存的投影和姿态，保留 resize 更新后的 aspect | -                                                                                     | `void`              |
| fitToObject {#fittoobject}             | 调整相机和控制器目标，使指定对象进入视野            | `object: Object3D<Object3DEventMap> ｜ Object3D<Object3DEventMap>[], padding: number` | `void`              |
| createCamera {#createcamera}           | 创建透视相机                                        | -                                                                                     | `PerspectiveCamera` |
| createControls {#createcontrols}       | 创建轨道控制器                                      | `rendererDomElement: HTMLElement`                                                     | `OrbitControls`     |
| updateSize {#updatesize}               | 更新相机尺寸                                        | `width: number, height: number`                                                       | `void`              |
| mountCameraHelper {#mountcamerahelper} | 将主相机 Helper 挂到场景（需在相机创建之后调用）    | `scene: Scene`                                                                        | `void`              |
| update {#update}                       | 更新控制器与相机 Helper（在渲染循环中调用）         | -                                                                                     | `void`              |
| getEnableControls {#getenablecontrols} | 获取是否启用控制器                                  | -                                                                                     | `boolean`           |
| dispose {#dispose}                     | 释放相机控制器占用的资源                            | -                                                                                     | `void`              |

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

| 名称                             | 说明                                     | 参数                                                              | 返回值          |
| -------------------------------- | ---------------------------------------- | ----------------------------------------------------------------- | --------------- |
| createRenderer {#createrenderer} | 创建或复用渲染器，统一挂载、阴影与像素比 | -                                                                 | `WebGLRenderer` |
| setSize {#setsize}               | 设置渲染器尺寸                           | `width: number, height: number`                                   | `void`          |
| setPixelRatio {#setpixelratio}   | 设置固定像素比，初始化前调用也会保留     | `ratio: number`                                                   | `void`          |
| render {#render}                 | 渲染一帧                                 | `scene: Scene, camera: PerspectiveCamera, cameraMoving?: boolean` | `void`          |
| start {#start}                   | 启动渲染循环                             | `callback: () => void`                                            | `void`          |
| stop {#stop}                     | 停止渲染循环                             | -                                                                 | `void`          |
| getTimeData {#gettimedata}       | 获取帧时间数据                           | -                                                                 | `object`        |
| getIsRunning {#getisrunning}     | 获取是否正在运行                         | -                                                                 | `boolean`       |
| dispose {#dispose-1}             | 释放渲染引擎占用的资源                   | -                                                                 | `void`          |

#### 访问器

| 名称                                       | 说明                           | 类型      |
| ------------------------------------------ | ------------------------------ | --------- |
| needsQualityRestore {#needsqualityrestore} | 相机停稳后是否需要补绘完整画质 | `boolean` |

### SceneManager {#scenemanager}

场景管理器

负责场景的创建、配置、对象管理和资源清理。

#### 代码演示

```typescript
import { SceneManager } from "tthree";

const manager = new SceneManager({
    helpers: ["grid", "axes"],
});

const scene = manager.createScene();
const mesh = new Mesh(geometry, material);
manager.addMesh(mesh);
manager.removeMesh(mesh);
```

#### 属性

| 参数                    | 说明     | 类型                                   | 默认值 |
| ----------------------- | -------- | -------------------------------------- | ------ |
| scene {#property-scene} | 场景实例 | `Scene<Object3DEventMap> ｜ undefined` | -      |

#### 方法

| 名称                                         | 说明                                           | 参数                                     | 返回值    |
| -------------------------------------------- | ---------------------------------------------- | ---------------------------------------- | --------- |
| createScene {#createscene}                   | 创建场景，并按配置挂载灯光与调试辅助线         | `maxTextureSize?: number`                | `Scene`   |
| applySkyLighting {#applyskylighting}         | 内置天空加载成功后切换为半球光补光             | -                                        | `void`    |
| addMesh {#addmesh}                           | 向场景添加网格对象，不接管几何体、材质和纹理   | `mesh: Mesh`                             | `void`    |
| noteShadowContent {#noteshadowcontent}       | 将新加入的模型并入阴影包围范围                 | `...roots: Object3D<Object3DEventMap>[]` | `void`    |
| updateShadows {#updateshadows}               | 标记下一帧重算阴影贴图                         | -                                        | `boolean` |
| getEnableShadows {#getenableshadows}         | 判断当前是否启用了按需阴影                     | -                                        | `boolean` |
| removeMesh {#removemesh}                     | 从场景移除网格对象，不释放其几何体、材质和纹理 | `mesh: Mesh`                             | `void`    |
| refreshShadowContent {#refreshshadowcontent} | 移除内容后重新计算阴影范围，不计入灯光和辅助线 | -                                        | `void`    |
| dispose {#dispose-2}                         | 释放场景管理器占用的资源；业务网格仅移出场景   | -                                        | `void`    |

### DracoConfig {#dracoconfig}

#### 属性

| 参数                                | 说明                                                          | 类型      | 默认值     |
| ----------------------------------- | ------------------------------------------------------------- | --------- | ---------- |
| enabled {#property-enabled}         | Draco 解码，开启后可加载 Draco 压缩模型；关闭后不加载解码器。 | `boolean` | `false`    |
| decoderPath {#property-decoderpath} | 解码器目录，指定本地路径可避免访问外部服务，路径以 `/` 结尾。 | `string`  | Google CDN |

---

### EnvironmentConfig {#environmentconfig}

#### 属性

| 参数                              | 说明                                                                       | 类型      | 默认值   |
| --------------------------------- | -------------------------------------------------------------------------- | --------- | -------- |
| enabled {#property-enabled-1}     | HDR 环境光照，开启后加载贴图用于照明和反射；关闭后跳过加载。               | `boolean` | `true`   |
| url {#property-url}               | HDR 贴图地址，传入自定义地址可替换内置环境。                               | `string`  | 内置天空 |
| intensity {#property-intensity}   | 环境光照强度，调高后环境光更亮；调低后环境光更暗。                         | `number`  | `0.08`   |
| background {#property-background} | HDR 背景，开启后同时显示环境贴图；关闭后保留场景原有背景，不影响环境光照。 | `boolean` | `false`  |

---

### LoadProgress {#loadprogress}

#### 属性

| 参数                                     | 说明                                                           | 类型                    | 默认值 |
| ---------------------------------------- | -------------------------------------------------------------- | ----------------------- | ------ |
| url {#property-url-1}                    | 模型地址，用于区分并发加载的请求。                             | `string`                | -      |
| stage {#property-stage}                  | 当前阶段，`complete` 表示加载完成，`error` 表示失败。          | [LoadStage](#loadstage) | -      |
| progress {#property-progress}            | 整体进度，按阶段加权计算百分比（0～100），不代表剩余时间。     | `number`                | -      |
| stageProgress? {#property-stageprogress} | 阶段进度，可测量时提供当前阶段的百分比，下载阶段仅统计主文件。 | `number`                | -      |
| error? {#property-error}                 | 错误详情，仅在加载失败时提供。                                 | `Error`                 | -      |

---

### LoadModelOptions {#loadmodeloptions}

#### 属性

| 参数                                      | 说明                                                                                                     | 类型                                               | 默认值 |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------ |
| autoAddToScene {#property-autoaddtoscene} | 自动入景，开启后将模型加入场景；关闭后仅预加载，不调整相机。                                             | `boolean`                                          | `true` |
| fitCamera {#property-fitcamera}           | 自动取景，开启后对本次入景的模型取景；关闭后保留当前视角。未指定时，仅内置相机在首批模型入景时自动取景。 | `boolean`                                          | -      |
| padding {#property-padding}               | 取景留白系数，调高后模型周围留白更多；调低后模型占画面的比例更大。小于 `1` 时按 `1` 计算。               | `number`                                           | `1.2`  |
| onProgress {#property-onprogress}         | 单次加载进度回调，自动入景时在首帧绘制提交后报告 `complete`；仅预加载时在实例就绪后报告 `complete`。     | `(event: `[LoadProgress](#loadprogress)`) => void` | -      |
| onError {#property-onerror}               | 单次加载失败回调，接收本次请求的错误信息。                                                               | `(error: Error) => void`                           | -      |

---

### ModelOptions {#modeloptions}

#### 被以下类型扩展

- [`TthreeConfig`](#tthreeconfig)

#### 属性

| 参数                                                    | 说明                                                                                                                        | 类型                                                                      | 默认值  |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ------- |
| draco {#property-draco}                                 | Draco 解码，设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型。                    | [DracoConfig](#dracoconfig)                                               | 关闭    |
| mergeMeshesByMaterial {#property-mergemeshesbymaterial} | 按材质合并网格，开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化。    | `boolean`                                                                 | `true`  |
| releaseGeometryCpu {#property-releasegeometrycpu}       | 静态几何数据的 CPU 副本释放，开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复。 | `boolean`                                                                 | `false` |
| onLoadStart {#property-onloadstart}                     | 资源加载开始回调，接收本批首个资源的地址。                                                                                  | `(url: string) => void`                                                   | -       |
| onLoadProgress {#property-onloadprogress}               | 资源进度回调，按资源项数量统计，不包含网格优化和首帧绘制。                                                                  | `(progress: `[ModelLoadProgress](loaders.md#modelloadprogress)`) => void` | -       |
| onProcessProgress {#property-onprocessprogress}         | 网格合并进度回调，按候选网格统计百分比（0～100）；跳过合并时不触发。                                                        | `(progress: number, url: string) => void`                                 | -       |
| onLoadComplete {#property-onloadcomplete}               | 模型就绪回调，此时实例已创建，但尚未自动加入场景。                                                                          | `() => void`                                                              | -       |
| onLoadError {#property-onloaderror}                     | 加载失败回调，接收资源地址和错误信息。`Tthree` 对每次模型加载失败只通知一次。                                               | `(url: string, error: Error) => void`                                     | -       |

---

### TthreeConfig {#tthreeconfig}

Tthree 应用初始化选项

#### 继承

- [`ModelOptions`](#modeloptions)

#### 属性

| 参数                                                                | 说明                                                                                                                                | 类型                                                                      | 默认值   |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------- |
| container <Badge type="danger" text="必填" /> {#property-container} | 挂载画布的 DOM 元素。                                                                                                               | `HTMLElement`                                                             | -        |
| draco {#property-draco-1}                                           | Draco 解码，设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型。                            | [DracoConfig](#dracoconfig)                                               | 关闭     |
| mergeMeshesByMaterial {#property-mergemeshesbymaterial-1}           | 按材质合并网格，开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化。            | `boolean`                                                                 | `true`   |
| releaseGeometryCpu {#property-releasegeometrycpu-1}                 | 静态几何数据的 CPU 副本释放，开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复。         | `boolean`                                                                 | `false`  |
| onLoadStart {#property-onloadstart-1}                               | 资源加载开始回调，接收本批首个资源的地址。                                                                                          | `(url: string) => void`                                                   | -        |
| onLoadProgress {#property-onloadprogress-1}                         | 资源进度回调，按资源项数量统计，不包含网格优化和首帧绘制。                                                                          | `(progress: `[ModelLoadProgress](loaders.md#modelloadprogress)`) => void` | -        |
| onProcessProgress {#property-onprocessprogress-1}                   | 网格合并进度回调，按候选网格统计百分比（0～100）；跳过合并时不触发。                                                                | `(progress: number, url: string) => void`                                 | -        |
| onLoadComplete {#property-onloadcomplete-1}                         | 模型就绪回调，此时实例已创建，但尚未自动加入场景。                                                                                  | `() => void`                                                              | -        |
| onLoadError {#property-onloaderror-1}                               | 加载失败回调，接收资源地址和错误信息。`Tthree` 对每次模型加载失败只通知一次。                                                       | `(url: string, error: Error) => void`                                     | -        |
| pixelRatio {#property-pixelratio}                                   | 渲染像素比，可选 `1`、`1.5`、`2`。调高后细节更清晰；调低后可减轻 GPU 负担，但画面可能变模糊。                                       | `number`                                                                  | `1.5`    |
| antialias {#property-antialias}                                     | 抗锯齿，开启后模型轮廓更平滑；关闭后可减少 GPU 开销，但斜边可能出现锯齿。仅对内置渲染器生效。                                       | `boolean`                                                                 | `true`   |
| shadows {#property-shadows}                                         | 阴影贴图边长，可选 `1024`、`2048`、`4096`、`8192`。调高后阴影更精细；调低后可节省显存，但阴影边缘可能出现锯齿。实际尺寸受设备限制。 | `number`                                                                  | `4096`   |
| gtao {#property-gtao}                                               | 环境光遮蔽，开启后画面静止时物体接触处的阴影更明显；关闭后可减少 GPU 开销，但空间层次感可能减弱。                                   | `boolean`                                                                 | `false`  |
| interactionCulling {#property-interactionculling}                   | 交互裁剪，开启后移动相机时会临时隐藏小网格，可提升交互流畅度；关闭后保留细节，但复杂场景可能出现卡顿。                              | `boolean`                                                                 | `false`  |
| environment {#property-environment}                                 | HDR 环境光照，开启后为模型提供环境光和反射；设为 `{ enabled: false }` 后跳过 HDR 加载，但金属表面可能变暗。                         | [EnvironmentConfig](#environmentconfig)                                   | 内置 HDR |
| controls {#property-controls-2}                                     | 轨道控制器，开启后可旋转、缩放和平移视角；关闭后不响应这些操作。                                                                    | `boolean`                                                                 | `true`   |
| camera {#property-camera-1}                                         | 透视相机，使用内置相机时，首个模型入景后自动取景；传入自定义相机时，默认保留原视角。                                                | `PerspectiveCamera`                                                       | -        |
| renderer {#property-renderer-1}                                     | WebGL 渲染器，使用内置渲染器时，SDK 在销毁时释放资源；传入外部渲染器时，需自行释放。                                                | `WebGLRenderer`                                                           | -        |
| helpers {#property-helpers}                                         | 调试辅助工具，开启后可显示 `grid`、`axes`、`light`、`shadow`、`camera` 等辅助图形；关闭后不显示辅助图形。                           | `readonly ("grid" ｜ "axes" ｜ "light" ｜ "shadow" ｜ "camera")[]`        | 关闭     |
| performance {#property-performance}                                 | 性能监测，开启后可通过 `stats`、`panel` 查看运行指标；传入 `[]` 关闭后不显示面板，减少统计开销。                                    | `readonly ("stats" ｜ "panel")[]`                                         | 关闭     |
| onVisibilityResume {#property-onvisibilityresume}                   | 页面恢复可见回调，用于同步最新业务状态，完成后自动重绘。 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。      | `(signal: AbortSignal) => void ｜ Promise<void>`                          | -        |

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

---

### LoadStage {#loadstage}

> **LoadStage** = `"loading"` \| `"processing"` \| `"preparing"` \| `"rendering"` \| `"complete"` \| `"error"`

单次模型加载阶段；未自动入景时跳过 rendering。

---

### LoadModelsOptions {#loadmodelsoptions}

> **LoadModelsOptions** = `Pick`\<[`LoadModelOptions`](#loadmodeloptions), `"autoAddToScene"` \| `"fitCamera"` \| `"padding"`\>

批量加载时对整批成功入景的模型统一取景。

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
