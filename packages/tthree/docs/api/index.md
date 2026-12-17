[**tthree**](README.md)

---

# index

## Classes

<a id="tthree"></a>

### Tthree

Three.js 应用入口

负责应用的创建、初始化、渲染循环、模型加载与销毁。

#### Example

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

#### Properties

<a id="scenemanager"></a>

##### sceneManager

```ts
sceneManager: SceneManager;
```

场景管理器实例

<a id="cameracontroller"></a>

##### cameraController

```ts
cameraController: CameraController;
```

相机控制器实例

<a id="renderengine"></a>

##### renderEngine

```ts
renderEngine: RenderEngine;
```

渲染引擎实例

<a id="stats"></a>

##### stats

```ts
stats: Stats | undefined;
```

Stats 性能监测实例

#### Methods

<a id="init"></a>

##### init()

```ts
init(): this;
```

初始化应用

创建场景、相机、渲染器与控制器，启用尺寸自适应并启动渲染循环。

###### Returns

`this`

this，支持链式调用

<a id="start"></a>

##### ~~start()~~

```ts
start(): this;
```

一键启动：初始化 + 开始渲染循环。

###### Returns

`this`

###### Remarks

常见页面只需要调用 [Tthree.init](#init) 即可（init 内部会自动启动渲染循环）。

###### Deprecated

请直接使用 [Tthree.init](#init)

<a id="getisrunning"></a>

##### getIsRunning()

```ts
getIsRunning(): boolean;
```

获取应用运行状态

###### Returns

`boolean`

是否正在运行

<a id="getcontainer"></a>

##### getContainer()

```ts
getContainer(): HTMLElement;
```

获取容器元素

###### Returns

`HTMLElement`

挂载容器 DOM 元素

<a id="addmesh"></a>

##### addMesh()

```ts
addMesh(mesh): void;
```

向场景添加网格对象

未初始化时会自动调用 [Tthree.init](#init)。

###### Parameters

###### mesh

`Mesh`

要添加的网格对象

###### Returns

`void`

###### Example

```typescript
const app = new Tthree({
    container: el,
});

// 添加网格
app.addMesh(mesh);
```

<a id="getcontainersize"></a>

##### getContainerSize()

```ts
getContainerSize(): object;
```

获取容器尺寸

###### Returns

`object`

容器宽度和高度

###### width

```ts
width: number;
```

###### height

```ts
height: number;
```

<a id="loadmodel"></a>

##### loadModel()

```ts
loadModel(url, autoAddToScene?): Promise<ModelLoadResult | null>;
```

加载 GLTF/GLB 模型

未初始化时会自动 init；内置错误处理，失败返回 null。

###### Parameters

###### url

`string`

模型文件 URL

###### autoAddToScene?

`boolean` = `true`

是否自动添加到场景（默认 true）

###### Returns

`Promise`\<[`ModelLoadResult`](loaders.md#modelloadresult) \| `null`\>

加载结果，失败时返回 null

###### Example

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

<a id="loadmodels"></a>

##### loadModels()

```ts
loadModels(urls, autoAddToScene?): Promise<ModelLoadResult[]>;
```

批量加载多个模型

部分失败不影响其余模型；成功项可按需自动入景。

###### Parameters

###### urls

`string`[]

模型文件 URL 数组

###### autoAddToScene?

`boolean` = `true`

是否自动添加到场景（默认 true）

###### Returns

`Promise`\<[`ModelLoadResult`](loaders.md#modelloadresult)[]\>

Promise<ModelLoadResult[]> 成功加载的模型结果数组

###### Example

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

<a id="setpixelratio"></a>

##### setPixelRatio()

```ts
setPixelRatio(pixelRatio): this;
```

设置固定渲染像素比并请求重绘，无需重建场景。

###### Parameters

###### pixelRatio

`number`

###### Returns

`this`

<a id="invalidate"></a>

##### invalidate()

```ts
invalidate(): this;
```

直接修改模型、轨迹或告警材质后请求重绘。同一帧内多次调用只绘制一次。

###### Returns

`this`

<a id="updateshadows"></a>

##### updateShadows()

```ts
updateShadows(): this;
```

请求下一帧重算阴影贴图并重绘。
静态场景加载后会自动冻结；小车移动、设备位姿变化时再调用。

###### Returns

`this`

<a id="fitcameratoobject"></a>

##### fitCameraToObject()

```ts
fitCameraToObject(object, padding?): this;
```

将相机取景到指定对象，适用于单体模型预览。

###### Parameters

###### object

`Object3D`

需要完整显示的对象

###### padding?

`number` = `CAMERA_DEFAULTS.FIT_PADDING`

取景留白系数，默认 1.35

###### Returns

`this`

<a id="addframeupdater"></a>

##### addFrameUpdater()

```ts
addFrameUpdater(updater): this;
```

注册帧更新回调

动画结束后应移除；画面未变时可返回 false 跳过绘制。

###### Parameters

###### updater

(`dt`, `t`) => `unknown`

每帧回调，参数为 (deltaTime, elapsedTime)

###### Returns

`this`

this，支持链式调用

<a id="adddisposer"></a>

##### addDisposer()

```ts
addDisposer(disposer): this;
```

注册一个在 [Tthree.dispose](#dispose) 时执行的清理函数

###### Parameters

###### disposer

() => `void`

###### Returns

`this`

###### Remarks

用于把扩展模块的清理逻辑挂到 app 的生命周期里。

<a id="removeframeupdater"></a>

##### removeFrameUpdater()

```ts
removeFrameUpdater(updater): this;
```

移除帧更新回调

###### Parameters

###### updater

(`dt`, `t`) => `void`

要移除的回调函数

###### Returns

`this`

this，支持链式调用

<a id="clearframeupdaters"></a>

##### clearFrameUpdaters()

```ts
clearFrameUpdaters(): this;
```

清空所有帧更新回调

###### Returns

`this`

this，支持链式调用

<a id="stop"></a>

##### stop()

```ts
stop(): this;
```

停止应用和动画循环

###### Returns

`this`

this，支持链式调用

<a id="dispose"></a>

##### dispose()

```ts
dispose(): void;
```

释放应用占用的所有资源

###### Returns

`void`

#### Accessors

<a id="scene"></a>

##### scene

###### Get Signature

```ts
get scene(): Scene<Object3DEventMap> | undefined;
```

获取场景实例

###### Returns

`Scene`\<`Object3DEventMap`\> \| `undefined`

场景实例

<a id="camera"></a>

##### camera

###### Get Signature

```ts
get camera(): PerspectiveCamera | undefined;
```

获取相机实例

###### Returns

`PerspectiveCamera` \| `undefined`

透视相机实例

<a id="renderer"></a>

##### renderer

###### Get Signature

```ts
get renderer(): WebGLRenderer | undefined;
```

获取渲染器实例

###### Returns

`WebGLRenderer` \| `undefined`

WebGL 渲染器实例

<a id="controls"></a>

##### controls

###### Get Signature

```ts
get controls(): OrbitControls<Camera> | undefined;
```

获取轨道控制器实例

###### Returns

`OrbitControls`\<`Camera`\> \| `undefined`

OrbitControls 实例

#### Constructors

<a id="constructor"></a>

##### Constructor

```ts
new Tthree(config): Tthree;
```

创建 Tthree 实例

###### Parameters

###### config

[`TthreeConfig`](#tthreeconfig)

应用配置选项

###### Returns

[`Tthree`](#tthree)

## Interfaces

<a id="dracoconfig"></a>

### DracoConfig

#### Properties

<a id="enabled"></a>

##### enabled?

```ts
enabled?: boolean;
```

是否启用 Draco 解码，默认关闭。

<a id="decoderpath"></a>

##### decoderPath?

```ts
decoderPath?: string;
```

解码器目录，以 / 结尾，默认使用 Google CDN。

---

<a id="environmentconfig"></a>

### EnvironmentConfig

#### Properties

<a id="enabled-1"></a>

##### enabled?

```ts
enabled?: boolean;
```

是否加载 HDR 环境贴图，默认开启。

<a id="url"></a>

##### url?

```ts
url?: string;
```

HDR 地址，默认使用内置天空。

<a id="intensity"></a>

##### intensity?

```ts
intensity?: number;
```

环境光照强度，默认 0.08。

<a id="background"></a>

##### background?

```ts
background?: boolean;
```

同时用 HDR 作为背景，默认关闭。

---

<a id="modeloptions"></a>

### ModelOptions

#### Extended by

- [`TthreeConfig`](#tthreeconfig)

#### Properties

<a id="draco"></a>

##### draco?

```ts
draco?: DracoConfig;
```

Draco 解码配置，默认关闭。

<a id="mergemeshesbymaterial"></a>

##### mergeMeshesByMaterial?

```ts
mergeMeshesByMaterial?: boolean;
```

按材质合并网格（默认 true），透明网格保持独立，蒙皮或动画模型跳过。

<a id="onloadstart"></a>

##### onLoadStart?

```ts
onLoadStart?: (url) => void;
```

开始加载资源。

###### Parameters

###### url

`string`

###### Returns

`void`

<a id="onloadprogress"></a>

##### onLoadProgress?

```ts
onLoadProgress?: (progress) => void;
```

模型加载进度。

###### Parameters

###### progress

[`ModelLoadProgress`](loaders.md#modelloadprogress)

###### Returns

`void`

<a id="onloadcomplete"></a>

##### onLoadComplete?

```ts
onLoadComplete?: () => void;
```

模型加载完成。

###### Returns

`void`

<a id="onloaderror"></a>

##### onLoadError?

```ts
onLoadError?: (url, error) => void;
```

加载失败。Tthree 对每次模型加载失败只通知一次。

###### Parameters

###### url

`string`

###### error

`Error`

###### Returns

`void`

---

<a id="tthreeconfig"></a>

### TthreeConfig

Tthree 应用初始化选项。

#### Extends

- [`ModelOptions`](#modeloptions)

#### Properties

<a id="draco-1"></a>

##### draco?

```ts
draco?: DracoConfig;
```

Draco 解码配置，默认关闭。

###### Inherited from

[`ModelOptions`](#modeloptions).[`draco`](#draco)

<a id="mergemeshesbymaterial-1"></a>

##### mergeMeshesByMaterial?

```ts
mergeMeshesByMaterial?: boolean;
```

按材质合并网格（默认 true），透明网格保持独立，蒙皮或动画模型跳过。

###### Inherited from

[`ModelOptions`](#modeloptions).[`mergeMeshesByMaterial`](#mergemeshesbymaterial)

<a id="onloadstart-1"></a>

##### onLoadStart?

```ts
onLoadStart?: (url) => void;
```

开始加载资源。

###### Parameters

###### url

`string`

###### Returns

`void`

###### Inherited from

[`ModelOptions`](#modeloptions).[`onLoadStart`](#onloadstart)

<a id="onloadprogress-1"></a>

##### onLoadProgress?

```ts
onLoadProgress?: (progress) => void;
```

模型加载进度。

###### Parameters

###### progress

[`ModelLoadProgress`](loaders.md#modelloadprogress)

###### Returns

`void`

###### Inherited from

[`ModelOptions`](#modeloptions).[`onLoadProgress`](#onloadprogress)

<a id="onloadcomplete-1"></a>

##### onLoadComplete?

```ts
onLoadComplete?: () => void;
```

模型加载完成。

###### Returns

`void`

###### Inherited from

[`ModelOptions`](#modeloptions).[`onLoadComplete`](#onloadcomplete)

<a id="onloaderror-1"></a>

##### onLoadError?

```ts
onLoadError?: (url, error) => void;
```

加载失败。Tthree 对每次模型加载失败只通知一次。

###### Parameters

###### url

`string`

###### error

`Error`

###### Returns

`void`

###### Inherited from

[`ModelOptions`](#modeloptions).[`onLoadError`](#onloaderror)

<a id="container"></a>

##### container

```ts
container: HTMLElement;
```

挂载容器。

<a id="pixelratio"></a>

##### pixelRatio?

```ts
pixelRatio?: number;
```

固定渲染像素比，可选 1、1.5、2，默认 1.5。

<a id="antialias"></a>

##### antialias?

```ts
antialias?: boolean;
```

创建渲染器时启用抗锯齿，默认 true。

<a id="shadows"></a>

##### shadows?

```ts
shadows?: number;
```

阴影贴图边长，可选 1024、2048、4096、8192，默认 4096。阴影按需更新，可调用 updateShadows 刷新。

<a id="gtao"></a>

##### gtao?

```ts
gtao?: boolean;
```

静止时启用 GTAO 环境光遮蔽，默认关闭。

<a id="interactionculling"></a>

##### interactionCulling?

```ts
interactionCulling?: boolean;
```

交互时临时隐藏投影直径不足两个渲染像素的叶网格，默认关闭。

<a id="environment"></a>

##### environment?

```ts
environment?: EnvironmentConfig;
```

HDR 环境配置，默认使用内置天空。

<a id="controls-1"></a>

##### controls?

```ts
controls?: boolean;
```

启用轨道控制器，默认 true。

<a id="camera-1"></a>

##### camera?

```ts
camera?: PerspectiveCamera;
```

自定义相机。

<a id="renderer-1"></a>

##### renderer?

```ts
renderer?: WebGLRenderer;
```

自定义渲染器。

<a id="helpers"></a>

##### helpers?

```ts
helpers?: readonly HelperType[];
```

调试辅助工具，默认关闭。

<a id="performance"></a>

##### performance?

```ts
performance?: readonly PerformanceType[];
```

性能监测，默认关闭。传入 ["stats", "panel"] 可同时显示两种面板。

<a id="onvisibilityresume"></a>

##### onVisibilityResume?

```ts
onVisibilityResume?: (signal) => void | Promise<void>;
```

页面恢复可见时应用最新业务状态。异步同步完成后自动重绘。
再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。

###### Parameters

###### signal

`AbortSignal`

###### Returns

`void` \| `Promise`\<`void`\>

## Type Aliases

<a id="helpertype"></a>

### HelperType

```ts
type HelperType = "grid" | "axes" | "light" | "shadow" | "camera";
```

---

<a id="performancetype"></a>

### PerformanceType

```ts
type PerformanceType = "stats" | "panel";
```

## Variables

<a id="pixel_ratio_levels"></a>

### PIXEL\_RATIO\_LEVELS

```ts
const PIXEL_RATIO_LEVELS: readonly [1, 1.5, 2];
```

支持的固定渲染像素比。

---

<a id="shadow_map_size_levels"></a>

### SHADOW\_MAP\_SIZE\_LEVELS

```ts
const SHADOW_MAP_SIZE_LEVELS: readonly [1024, 2048, 4096, 8192];
```
