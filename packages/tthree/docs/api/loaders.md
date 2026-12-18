[**Tthree**](README.md)

---

# loaders

## 类

### LoadingManager {#loadingmanager}

加载管理器

#### 代码演示

使用同一个加载管理器统计模型及其外部资源的请求进度。

```typescript
import { LoadingManager } from "tthree/loaders";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const manager = new LoadingManager({
    onProgress: ({ loaded, total }) => console.log(`${loaded}/${total}`),
    onError: (url, error) => console.error(url, error),
});
const loader = new GLTFLoader(manager.getManager());
const gltf = await loader.loadAsync("/park.glb");
console.log(gltf.scene);
```

#### 方法

| 名称                         | 说明                              | 参数                                                               | 返回值           |
| ---------------------------- | --------------------------------- | ------------------------------------------------------------------ | ---------------- |
| getManager {#getmanager}     | 获取 Three.js LoadingManager 实例 | -                                                                  | `LoadingManager` |
| getIsLoading {#getisloading} | 获取是否正在加载                  | -                                                                  | `boolean`        |
| getStats {#getstats}         | 获取加载统计信息                  | -                                                                  | `object`         |
| resetStats {#resetstats}     | 重置加载统计信息                  | -                                                                  | `void`           |
| updateConfig {#updateconfig} | 更新配置                          | `config: Partial<`[LoadingManagerConfig](#loadingmanagerconfig)`>` | `void`           |
| dispose {#dispose}           | 释放加载管理器占用的资源          | -                                                                  | `void`           |

#### 构造函数

| 名称                              | 说明                     | 参数                                                     | 返回值                            |
| --------------------------------- | ------------------------ | -------------------------------------------------------- | --------------------------------- |
| new LoadingManager {#constructor} | 创建 LoadingManager 实例 | `config?: `[LoadingManagerConfig](#loadingmanagerconfig) | [LoadingManager](#loadingmanager) |

### ModelLoader {#modelloader}

模型加载器类：负责 GLTF/GLB 模型的加载、解析和管理

#### 代码演示

独立加载器只负责加载和解析，需自行将模型加入 Three.js 场景并渲染。

```typescript
import { Scene } from "three";
import { ModelLoader } from "tthree/loaders";

const scene = new Scene();
const modelLoader = new ModelLoader({
    // draco: { enabled: true, decoderPath: "/draco/" },
    onLoadProgress: ({ progress }) => console.log(`${progress}%`),
});
const result = await modelLoader.loadModel("/park.glb");
scene.add(result.model);

// 不再使用模型和加载器时释放资源
// result.dispose();
// modelLoader.dispose();
```

#### 方法

| 名称                             | 说明                                   | 参数                                                         | 返回值                                             |
| -------------------------------- | -------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------- |
| loadModel {#loadmodel}           | 加载单个 GLTF/GLB 模型                 | `url: string, useCache?: boolean, onProgress?: TaskProgress` | `Promise<`[ModelLoadResult](#modelloadresult)`>`   |
| loadModels {#loadmodels}         | 批量加载多个模型                       | `urls: string[], useCache?: boolean`                         | `Promise<`[ModelLoadResult](#modelloadresult)`[]>` |
| getCachedModel {#getcachedmodel} | 从缓存中获取模型                       | `url: string`                                                | [ModelLoadResult](#modelloadresult)` ｜ undefined` |
| clearCache {#clearcache}         | 清除缓存引用，不影响已返回的模型实例。 | `url: string`                                                | `boolean`                                          |
| clearAllCache {#clearallcache}   | 清除全部缓存引用。                     | -                                                            | `void`                                             |
| getCacheSize {#getcachesize}     | 获取缓存的模型数量                     | -                                                            | `number`                                           |
| getCachedUrls {#getcachedurls}   | 获取缓存的所有模型 URL                 | -                                                            | `string[]`                                         |
| dispose {#dispose-2}             | 释放模型加载器占用的资源               | -                                                            | `void`                                             |

##### 代码演示

###### loadModel

```typescript
const result = await modelLoader.loadModel("/models/character.glb");
scene.add(result.model);
```

###### loadModels

```typescript
const results = await modelLoader.loadModels([
    "/models/model1.glb",
    "/models/model2.glb",
]);

results.forEach((result) => scene.add(result.model));
```

#### 构造函数

| 名称                           | 说明                  | 参数                                             | 返回值                      |
| ------------------------------ | --------------------- | ------------------------------------------------ | --------------------------- |
| new ModelLoader {#constructor} | 创建 ModelLoader 实例 | `config?: `[ModelOptions](index.md#modeloptions) | [ModelLoader](#modelloader) |

## 配置项

### LoadingProgress {#loadingprogress}

加载进度信息

#### 属性

| 参数                          | 说明                                                               | 类型     | 默认值 |
| ----------------------------- | ------------------------------------------------------------------ | -------- | ------ |
| url {#property-url}           | 资源地址，指本次进度更新对应的资源。                               | `string` | -      |
| loaded {#property-loaded}     | 已结束的资源请求数，包含失败项。                                   | `number` | -      |
| total {#property-total}       | 当前已登记的资源总数，发现新资源时可能增加。                       | `number` | -      |
| progress {#property-progress} | 资源进度，按请求数量计算百分比（0～100），不代表已下载的字节比例。 | `number` | -      |

---

### LoadingManagerConfig {#loadingmanagerconfig}

加载管理器配置选项

#### 属性

| 参数                                | 说明                                                               | 类型                                                        | 默认值 |
| ----------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------- | ------ |
| onStart {#property-onstart}         | 开始回调，一批资源开始加载时触发，提供首个资源地址和当前计数。     | `(url: string, loaded: number, total: number) => void`      | -      |
| onProgress {#property-onprogress}   | 进度回调，每个资源请求结束时触发，按资源项数量计算进度。           | `(progress: `[LoadingProgress](#loadingprogress)`) => void` | -      |
| onLoad {#property-onload}           | 结束回调，所有资源请求结束时触发，不代表每项都加载成功。           | `() => void`                                                | -      |
| onError {#property-onerror}         | 失败回调，单个资源加载失败时触发，提供资源地址和错误信息。         | `(url: string, error?: Error) => void`                      | -      |
| urlModifier {#property-urlmodifier} | 资源地址转换器，传入后使用返回的地址加载资源；未传入时保留原地址。 | `(url: string) => string`                                   | -      |

---

### ModelLoadProgress {#modelloadprogress}

模型资源加载进度，不包含网格处理和首帧绘制。

#### 属性

| 参数                            | 说明                                                               | 类型     | 默认值 |
| ------------------------------- | ------------------------------------------------------------------ | -------- | ------ |
| url {#property-url-1}           | 资源地址，指本次进度更新对应的资源。                               | `string` | -      |
| loaded {#property-loaded-1}     | 已结束的资源请求数，包含失败项。                                   | `number` | -      |
| total {#property-total-1}       | 当前已登记的资源总数，发现新资源时可能增加。                       | `number` | -      |
| progress {#property-progress-1} | 资源进度，按请求数量计算百分比（0～100），不代表已下载的字节比例。 | `number` | -      |

---

### ModelLoadResult {#modelloadresult}

模型加载结果

#### 属性

| 参数                             | 说明                                           | 类型                                                    | 默认值 |
| -------------------------------- | ---------------------------------------------- | ------------------------------------------------------- | ------ |
| resources? {#property-resources} | 主文件及外部资源清单                           | `readonly `[ModelResource](#modelresource)`[]`          | -      |
| model {#property-model}          | 加载的模型对象                                 | `Object3D<Object3DEventMap> ｜ Group<Object3DEventMap>` | -      |
| gltf {#property-gltf}            | 当前实例的 GLTF 数据，解析器缓存已释放。       | `GLTF`                                                  | -      |
| url {#property-url-2}            | 模型 URL                                       | `string`                                                | -      |
| bytes {#property-bytes}          | 主文件及可统计外部资源的总字节数；读不到时为 0 | `number`                                                | -      |

#### 方法

| 名称                 | 说明                                                           | 参数 | 返回值 |
| -------------------- | -------------------------------------------------------------- | ---- | ------ |
| dispose {#dispose-1} | 从场景移除实例并释放其引用。共享资源在最后一个引用释放后销毁。 | -    | `void` |

### ModelResource {#modelresource}

模型关联资源项

#### 属性

| 参数                      | 说明                                                                       | 类型                            | 默认值 |
| ------------------------- | -------------------------------------------------------------------------- | ------------------------------- | ------ |
| url {#property-url-3}     | 资源完整 URL                                                               | `string`                        | -      |
| kind {#property-kind}     | 资源类型，`main` 表示主文件，`buffer` 表示外部缓冲，`image` 表示外部贴图。 | `"main" ｜ "buffer" ｜ "image"` | -      |
| bytes {#property-bytes-1} | 字节数；未知时为 0                                                         | `number`                        | -      |

## 类型

### ModelLoaderConfig {#modelloaderconfig}

> **ModelLoaderConfig** = [`ModelOptions`](index.md#modeloptions)

模型加载配置选项
