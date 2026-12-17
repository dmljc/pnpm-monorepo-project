[**tthree**](README.md)

---

# index

## Classes

<a id="tthree"></a>

### Tthree

Three.js 应用入口

负责应用的创建、初始化、渲染循环、模型加载与销毁

## 使用示例

#### Example

```typescript
// 1. 创建实例
const app = new Tthree({
    container: document.getElementById("canvas-container"),
    showGrid: true,
    showAxes: true,
});

// 2. 初始化
app.init();

// 3. 加载模型（新增）
const result = await app.loadModel("/models/character.glb");

// 4. 清理资源
app.dispose();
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

`1` \| `1.5` \| `2`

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

`number` = `1.35`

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

<a id="tthreeconfig"></a>

### TthreeConfig

Tthree 应用配置

创建应用实例时传入的初始化选项

#### Properties

<a id="container"></a>

##### container

```ts
container: HTMLElement;
```

挂载的DOM元素

<a id="environment"></a>

##### environment?

```ts
environment?: string | false;
```

HDR 地址，默认使用内置天空贴图；false 关闭环境贴图。

<a id="environmentintensity"></a>

##### environmentIntensity?

```ts
environmentIntensity?: number;
```

环境光照强度，默认值见 SCENE_DEFAULTS.ENVIRONMENT.intensity。

<a id="environmentbackground"></a>

##### environmentBackground?

```ts
environmentBackground?: boolean;
```

同时用 HDR 作为背景，默认关闭。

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

<a id="enableshadows"></a>

##### enableShadows?

```ts
enableShadows?: boolean;
```

是否启用实时阴影（默认 false）。
智慧孪生大屏建议按需开启，并配合静态阴影冻结与 updateShadows。

<a id="shadowmapsize"></a>

##### shadowMapSize?

```ts
shadowMapSize?: number;
```

阴影贴图边长，默认 1024，可配 1024 / 2048 / 4096 / 8192。

<a id="pixelratio-1"></a>

##### pixelRatio?

```ts
pixelRatio?: 1 | 1.5 | 2;
```

固定渲染像素比，可选 1、1.5、2，默认 1.5。

<a id="antialias"></a>

##### antialias?

```ts
antialias?: boolean;
```

是否启用抗锯齿

<a id="controls-1"></a>

##### controls?

```ts
controls?: boolean;
```

是否启用控制器

<a id="camera-1"></a>

##### camera?

```ts
camera?: PerspectiveCamera;
```

自定义相机

<a id="renderer-1"></a>

##### renderer?

```ts
renderer?: WebGLRenderer;
```

自定义渲染器

<a id="showgrid"></a>

##### showGrid?

```ts
showGrid?: boolean;
```

是否显示网格

<a id="showaxes"></a>

##### showAxes?

```ts
showAxes?: boolean;
```

是否显示坐标轴

<a id="showlighthelper"></a>

##### showLightHelper?

```ts
showLightHelper?: boolean;
```

是否显示方向光 Helper（默认 false）

<a id="showshadowhelper"></a>

##### showShadowHelper?

```ts
showShadowHelper?: boolean;
```

是否显示阴影相机 Helper（默认 false，需同时 enableShadows）

<a id="showcamerahelper"></a>

##### showCameraHelper?

```ts
showCameraHelper?: boolean;
```

是否显示主相机 Helper（默认 false）

<a id="enabledraco"></a>

##### enableDraco?

```ts
enableDraco?: boolean;
```

是否启用 Draco 压缩（默认 false）

<a id="dracodecoderpath"></a>

##### dracoDecoderPath?

```ts
dracoDecoderPath?: string;
```

Draco 解码器路径

<a id="onloadprogress"></a>

##### onLoadProgress?

```ts
onLoadProgress?: (progress) => void;
```

模型加载进度回调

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

模型加载完成回调

###### Returns

`void`

<a id="onloaderror"></a>

##### onLoadError?

```ts
onLoadError?: (url, error) => void;
```

模型加载错误回调

###### Parameters

###### url

`string`

###### error

`Error`

###### Returns

`void`

<a id="showstats"></a>

##### showStats?

```ts
showStats?: boolean;
```

是否启用 Stats 性能监测（默认 false）

<a id="showperformancepanel"></a>

##### showPerformancePanel?

```ts
showPerformancePanel?: boolean;
```

是否显示性能面板（默认 false）。
开启后同时显示包围球视锥剔除率等诊断指标。

<a id="mergemeshesbymaterial"></a>

##### mergeMeshesByMaterial?

```ts
mergeMeshesByMaterial?: boolean;
```

加载后按材质合并网格（默认 true）。
透明网格保持独立。模型带蒙皮或动画时跳过。

## Type Aliases

<a id="pixelratio"></a>

### PixelRatio

```ts
type PixelRatio = (typeof PIXEL_RATIO_LEVELS)[number];
```

## Variables

<a id="pixel_ratio_levels"></a>

### PIXEL\_RATIO\_LEVELS

```ts
const PIXEL_RATIO_LEVELS: readonly [1, 1.5, 2];
```

支持的固定渲染像素比。
