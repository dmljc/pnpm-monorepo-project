# Tthree

Three.js 应用入口

负责应用的创建、初始化、渲染循环、模型加载与销毁。

## 基本使用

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

## 构造函数

| 名称                               | 说明                                                                | 参数                                             | 返回值            |
| ---------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------ | ----------------- |
| <a id="constructor"></a>new Tthree | 创建 Tthree 实例。构造函数不启动渲染，容器挂载后请显式调用 init()。 | `config: `[TthreeConfig](config.md#tthreeconfig) | [Tthree](#tthree) |

## 实例属性

| 名称                                    | 说明                                     | 类型                                   |
| --------------------------------------- | ---------------------------------------- | -------------------------------------- |
| <a id="stats"></a>stats                 | Stats 性能监测实例                       | `Stats ｜ undefined`                   |
| <a id="scene"></a>scene                 | 场景实例                                 | `Scene<Object3DEventMap> ｜ undefined` |
| <a id="camera"></a>camera               | 透视相机实例                             | `PerspectiveCamera ｜ undefined`       |
| <a id="renderer"></a>renderer           | WebGL 渲染器实例                         | `WebGLRenderer ｜ undefined`           |
| <a id="controls"></a>controls           | 轨道控制器实例                           | `OrbitControls<Camera> ｜ undefined`   |
| <a id="isinitialized"></a>isInitialized | 应用是否已完成初始化                     | `boolean`                              |
| <a id="isdisposed"></a>isDisposed       | 是否已进入或完成销毁；销毁后需创建新实例 | `boolean`                              |

## 生命周期

| 名称                                  | 说明                                                                                                                                                                                          | 参数 | 返回值    |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | --------- |
| <a id="init"></a>init                 | 初始化应用。请在容器挂载后主动调用，创建场景、相机、渲染器与控制器并启动渲染循环。重复调用不会重新初始化；暂停后请用 start() 恢复。初始化失败会释放资源并抛出原始错误，销毁后不能再次初始化。 | -    | `this`    |
| <a id="start"></a>start               | 在 stop() 后恢复绘制，保留场景和帧回调。首次启动请调用 init()。                                                                                                                               | -    | `this`    |
| <a id="stop"></a>stop                 | 停止应用和动画循环                                                                                                                                                                            | -    | `this`    |
| <a id="getisrunning"></a>getIsRunning | 获取应用运行状态                                                                                                                                                                              | -    | `boolean` |
| <a id="dispose"></a>dispose           | 停止渲染并释放应用资源，重复调用无效。自定义网格仅移出场景，销毁后请创建新实例。                                                                                                              | -    | `void`    |

## 模型管理

| 名称                                | 说明                                                                                                                                  | 参数                                                                                   | 返回值                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| <a id="loadmodel"></a>loadModel     | 加载 GLTF/GLB 模型。请先调用 init()，否则 Promise 将被拒绝。模型加载失败时返回 null。                                                 | `url: string, options?: boolean ｜ `[LoadModelOptions](types.md#loadmodeloptions)      | `Promise<`[ModelLoadResult](types.md#modelloadresult)` ｜ null>` |
| <a id="loadmodels"></a>loadModels   | 批量加载多个模型。请先调用 init()，否则 Promise 将被拒绝。部分失败不影响其余模型；成功项可按需自动入景。                              | `urls: string[], options?: boolean ｜ `[LoadModelsOptions](types.md#loadmodelsoptions) | `Promise<`[ModelLoadResult](types.md#modelloadresult)`[]>`       |
| <a id="switchmodel"></a>switchModel | 替换已入景的模型，保留渲染器和业务网格。连续切换时仅最新请求入景。                                                                    | `url: string, options?: `[SwitchModelOptions](types.md#switchmodeloptions)             | `Promise<`[ModelLoadResult](types.md#modelloadresult)` ｜ null>` |
| <a id="removemodel"></a>removeModel | 移除本应用加载的实例，接受加载结果或其 model 根节点。重复移除返回 false。 同一 URL 的最后一个实例移除后释放模板缓存，不影响其他实例。 | `target: `[ModelLoadResult](types.md#modelloadresult)` ｜ Object3D<Object3DEventMap>`  | `boolean`                                                        |
| <a id="clearmodels"></a>clearModels | 清理当前场景内已加载的模型，返回移除数量。保留自定义网格和未入景的预加载实例，不取消在途请求。                                        | -                                                                                      | `number`                                                         |

### 代码演示

#### loadModel

```typescript
const app = new Tthree({ container: el });
app.init();
await app.loadModel("/models/character.glb", {
    onProgress: ({ stage, progress }) => console.log(stage, progress),
});
```

#### loadModels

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

## 场景管理

| 名称                                          | 说明                                                                                      | 参数         | 返回值        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------ | ------------- |
| <a id="addmesh"></a>addMesh                   | 向场景添加网格对象，几何体、材质和纹理由调用方管理。使用前请先调用 [Tthree.init](#init)。 | `mesh: Mesh` | `void`        |
| <a id="removemesh"></a>removeMesh             | 移除 addMesh 添加的网格                                                                   | `mesh: Mesh` | `boolean`     |
| <a id="getcontainer"></a>getContainer         | 获取容器元素                                                                              | -            | `HTMLElement` |
| <a id="getcontainersize"></a>getContainerSize | 获取容器尺寸                                                                              | -            | `object`      |

### 代码演示

#### addMesh

```typescript
const app = new Tthree({
    container: el,
});
app.init();

// 添加网格
app.addMesh(mesh);
```

## 相机控制

| 名称                                            | 说明                                                   | 参数                                 | 返回值 |
| ----------------------------------------------- | ------------------------------------------------------ | ------------------------------------ | ------ |
| <a id="fitcameratoobject"></a>fitCameraToObject | 将相机取景到指定对象，适用于单体模型预览。             | `object: Object3D, padding?: number` | `this` |
| <a id="resetcamera"></a>resetCamera             | 恢复首批自动取景后的视角，未自动取景时恢复初始化视角。 | -                                    | `this` |

## 渲染控制

| 名称                                        | 说明                                                                                                                                      | 参数                   | 返回值 |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------ |
| <a id="invalidate"></a>invalidate           | 直接修改模型、轨迹或告警材质后请求重绘。同一帧内多次调用只绘制一次。                                                                      | -                      | `this` |
| <a id="afternextrender"></a>afterNextRender | 请求重绘，在下一次场景及后处理绘制提交后回调一次。销毁时取消。请先调用 init()，未初始化时抛出错误。暂停期间注册的回调将在恢复绘制后执行。 | `callback: () => void` | `this` |
| <a id="updateshadows"></a>updateShadows     | 请求下一帧重算阴影贴图并重绘。 静态场景加载后会自动冻结；小车移动、设备位姿变化时再调用。                                                 | -                      | `this` |
| <a id="setpixelratio"></a>setPixelRatio     | 设置固定渲染像素比并请求重绘，无需重建场景。                                                                                              | `pixelRatio: number`   | `this` |

## 动画与扩展

| 名称                                              | 说明                                                                                                         | 参数                                          | 返回值 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- | ------ |
| <a id="addframeupdater"></a>addFrameUpdater       | 注册帧更新回调。请先调用 init()，未初始化时抛出错误。动画结束后应移除回调；画面未变时可返回 false 跳过绘制。 | `updater: (dt: number, t: number) => unknown` | `this` |
| <a id="removeframeupdater"></a>removeFrameUpdater | 移除帧更新回调                                                                                               | `updater: (dt: number, t: number) => void`    | `this` |
| <a id="clearframeupdaters"></a>clearFrameUpdaters | 清空所有帧更新回调                                                                                           | -                                             | `this` |
| <a id="adddisposer"></a>addDisposer               | 注册销毁时执行的清理函数，用于挂接扩展模块的释放逻辑                                                         | `disposer: () => void`                        | `this` |
