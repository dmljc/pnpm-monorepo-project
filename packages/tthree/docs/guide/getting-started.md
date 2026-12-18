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
<div id="canvas" style="height: 480px"></div>
```

以 Vite 为例，把模型放到 `public/park.glb`。

```typescript
import { Tthree } from "tthree";

// 1. 获取画布容器
const container = document.getElementById("canvas")!;

// 2. 创建实例
const app = new Tthree({
    container,
    // environment: { url: "/sky.hdr", background: true },
    // performance: ["stats", "panel"],
});

// 3. 初始化场景并启动渲染
app.init(); // 此时 app.isInitialized 为 true

// 4. 加载模型并自动调整视角
const result = await app.loadModel("/park.glb", {
    onProgress: ({ progress, stage }) => {
        // stage 为 complete 或 error 时，可隐藏进度条
        console.log(stage, `${progress}%`);
    },
});
if (!result) console.warn("模型加载失败，请检查模型地址");

// 多页面共用画布时，进入厂房只需替换模型，无需重新初始化
// await app.switchModel("/x02.glb");

// 5. 添加自定义网格
// const { Mesh, BoxGeometry, MeshNormalMaterial } = await import("three");
// const mesh = new Mesh(new BoxGeometry(), new MeshNormalMaterial());
// app.addMesh(mesh);

// 6. 控制渲染和视角
// app.stop();        // 暂停渲染
// app.start();       // 恢复渲染
// app.resetCamera(); // 回到当前模型的初始视角

// 7. 移除指定模型或清空所有模型
// if (result) app.removeModel(result);
// app.clearModels();

// 8. 移除自定义网格并释放其独占资源
// app.removeMesh(mesh);
// mesh.geometry.dispose();
// mesh.material.dispose();

// 9. 组件卸载或不再使用场景时销毁实例
// app.dispose();
```

内置相机会在首个模型入景时自动取景。用 `loadModels()` 加载首批模型时，SDK 会在加载结束后按所有成功入景的模型统一取景一次。追加模型、使用自定义相机或仅预加载时，默认保持当前视角。

`loadModel()` 和 `loadModels()` 都支持 `fitCamera: true` 强制取景或 `fitCamera: false` 保持视角。仅预加载时不调整相机。

## API

### 配置选项

`new Tthree(config)` 接收 [TthreeConfig](/api/#tthreeconfig)。下表列出常用配置。

| 参数 | 说明 | 类型 | 默认值 |
| --- | --- | --- | --- |
| container <Badge type="danger" text="必填" /> | 挂载画布的 DOM 元素 | `HTMLElement` | - |
| controls | 轨道控制器，开启后可旋转、缩放和平移视角；关闭后不响应这些操作。 | `boolean` | `true` |
| camera | 透视相机，使用内置相机时，首个模型入景后自动取景；传入自定义相机时，默认保留原视角。 | `PerspectiveCamera` | - |
| renderer | WebGL 渲染器，使用内置渲染器时，SDK 在销毁时释放资源；传入外部渲染器时，需自行释放。 | `WebGLRenderer` | - |
| antialias | 抗锯齿，开启后模型轮廓更平滑；关闭后可减少 GPU 开销，但斜边可能出现锯齿。仅对内置渲染器生效。 | `boolean` | `true` |
| pixelRatio | 渲染像素比，可选 `1`、`1.5`、`2`。调高后细节更清晰；调低后可减轻 GPU 负担，但画面可能变模糊。 | `number` | `1.5` |
| shadows | 阴影贴图边长，可选 `1024`、`2048`、`4096`、`8192`。调高后阴影更精细；调低后可节省显存，但阴影边缘可能出现锯齿。实际尺寸受设备限制。 | `number` | `4096` |
| environment | HDR 环境光照，开启后为模型提供环境光和反射；设为 `{ enabled: false }` 后跳过 HDR 加载，但金属表面可能变暗。 | [EnvironmentConfig](/api/#environmentconfig) | 内置 HDR |
| gtao | 环境光遮蔽，开启后画面静止时物体接触处的阴影更明显；关闭后可减少 GPU 开销，但空间层次感可能减弱。 | `boolean` | `false` |
| interactionCulling | 交互裁剪，开启后移动相机时会临时隐藏小网格，可提升交互流畅度；关闭后保留细节，但复杂场景可能出现卡顿。 | `boolean` | `false` |
| draco | Draco 解码，设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型。 | [DracoConfig](/api/#dracoconfig) | 关闭 |
| mergeMeshesByMaterial | 按材质合并网格，开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化。 | `boolean` | `true` |
| releaseGeometryCpu | 静态几何数据的 CPU 副本释放，开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复。 | `boolean` | `false` |
| helpers | 调试辅助工具，开启后可显示 `grid`、`axes`、`light`、`shadow`、`camera` 等辅助图形；关闭后不显示辅助图形。 | [readonly HelperType[]](/api/#helpertype) | 关闭 |
| performance | 性能监测，开启后可通过 `stats`、`panel` 查看运行指标；传入 `[]` 关闭后不显示面板，减少统计开销。 | [readonly PerformanceType[]](/api/#performancetype) | 关闭 |

### 常用方法与属性

`app.isInitialized` 表示是否已初始化，`app.getIsRunning()` 表示渲染循环是否运行。暂停后可用 `app.start()` 恢复。`app.isDisposed` 为 `true` 时需创建新实例。

| 名称 | 说明 | 参数 | 返回值 |
| --- | --- | --- | --- |
| init | 初始化应用并启动渲染循环 | - | this |
| start | 在 stop() 后恢复渲染循环 | - | this |
| stop | 停止渲染循环，保留场景 | - | this |
| loadModel | 加载单个模型，失败返回 null | url: string, options?: LoadModelOptions 或 boolean | `Promise<ModelLoadResult \| null>` |
| switchModel | 清空已入景模型并加载新模型，连续切换时仅最新请求入景 | url: string, options?: SwitchModelOptions | `Promise<ModelLoadResult \| null>` |
| loadModels | 批量加载模型，返回成功项 | urls: string[], options?: LoadModelsOptions 或 boolean | `Promise<ModelLoadResult[]>` |
| removeModel | 移除模型实例，返回是否成功 | target: ModelLoadResult 或 Object3D | boolean |
| clearModels | 清空已入景模型，返回移除数量 | - | number |
| resetCamera | 恢复首批自动取景视角，无自动取景时恢复初始视角 | - | this |
| addMesh | 向场景添加网格 | mesh: Mesh | void |
| removeMesh | 移除自定义网格，不销毁共享资源 | mesh: Mesh | boolean |
| invalidate | 请求重绘下一帧 | - | this |
| dispose | 销毁应用并释放 SDK 管理的资源，重复调用无效 | - | void |

## 使用说明

- **生命周期**：`init()` 失败时自动清理并抛出原始错误。`dispose()` 先停止渲染，再执行 `addDisposer()` 注册的清理回调，最后释放内部资源。销毁后不能重新初始化或注册清理回调。
- **自定义网格**：`addMesh()` 不转移资源所有权。`removeMesh()` 和 `dispose()` 仅移出网格，几何体、材质和纹理由调用方在不再共享时释放。
- **外部渲染器**：引擎使用期间独占动画循环。销毁应用时会恢复画布挂载位置、尺寸、像素比和阴影开关，不会销毁外部渲染器。调用方负责恢复原动画循环并最终释放渲染器。
- **静态几何数据**：默认保留 CPU 副本以支持射线拾取。仅在无需拾取、跨渲染器复用或上下文恢复的纯展示场景中设置 `releaseGeometryCpu: true`。
- **Draco 解码**：传入 `{ enabled: true }` 使用默认解码器，或传入 `{ enabled: true, decoderPath: "/draco/" }` 使用本地目录。仅指定目录不会启用解码。

### 模型加载与释放

`app.loadModel()` 追加模型；`app.switchModel()` 先移除已入景的模型，再加载目标模型，保留画布、渲染器和 `addMesh()` 添加的网格。切换失败时不会恢复旧模型。切换前尚未完成的模型请求即使稍后返回，也不会再入景。使用 `onProgress` 的 `complete` 阶段判断首帧是否已提交。

每次批量加载最多并行处理两个模型，返回顺序与输入一致。`Tthree` 跳过失败项；独立 `ModelLoader` 在失败时拒绝整批请求。启用缓存时，同一加载器内相同 URL 的并发请求复用一次解析。

每次获取模型都会返回独立的场景节点和骨骼。几何、材质和纹理由实例和缓存共享；如需单独修改材质，请先克隆它并自行管理副本。通过 `Tthree` 加载的模型可调用 `app.removeModel(result)` 或 `result.dispose()` 移除，最后一个同地址实例移除时会释放模板缓存。`app.clearModels()` 不会取消正在加载的请求。独立使用 `ModelLoader` 时，`clearCache(url)` 只释放缓存引用，实例仍需调用 `result.dispose()`。引擎或加载器销毁时统一清理剩余实例和缓存，未交付的结果不会再加入场景。

### 排查模型切换时的内存占用

配置 `performance: ["panel"]` 后，面板约每秒刷新一次。先直接进入小模型页面记录基线，再反复切换到大模型并返回，等任务数归零、首帧提交后比较同一页面的数值。

- **几何 / 纹理 / 程序**：来自 Three.js 渲染器的资源计数，可能包含环境贴图、阴影和内部缓存，不一定归零。
- **实例 / 缓存 / 任务**：SDK 持有的模型实例（含预加载）、缓存模板和未结束的加载任务。同地址共享加载只计一次。
- **几何 CPU / GPU≈**：场景中仍被引用的几何缓冲，以及按属性全部上传估算的显存。开启 `releaseGeometryCpu` 后，已释放的 CPU 数组不再计入。
- **材质纹理 GPU≈**：按场景材质直接引用的贴图尺寸、格式和 mip 层估算，不含解码副本、画布、阴影和后处理缓冲。无法估算的贴图会标为“部分”。
- **JS 已用堆**：浏览器提供的近似值，不支持时显示“不支持”。这些值不能相加当作标签页总内存，也不能仅凭一次峰值判定泄漏。

## 下一步

- 查看 [API 文档](/api/) 了解所有可用的 API
