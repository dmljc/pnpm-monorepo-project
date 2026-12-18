[**tthree**](README.md)

---

# loaders

## 类

### LoadingManager {#loadingmanager}

加载管理器

#### 代码演示

```typescript
import { LoadingManager } from "tthree/loaders";

// 创建加载管理器
const loadingManager = new LoadingManager({
    onStart: (url, loaded, total) => {
        console.log(`开始加载: ${url}`);
    },
    onProgress: (progress) => {
        console.log(`加载进度: ${progress.progress}%`);
        // 更新进度条
        updateProgressBar(progress.progress);
    },
    onLoad: () => {
        console.log("所有资源加载完成");
    },
    onError: (url, error) => {
        console.error(`加载失败: ${url}`, error);
    },
});

// 获取 Three.js LoadingManager 实例
const manager = loadingManager.getManager();

// 使用 manager 加载资源
const loader = new GLTFLoader(manager);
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

### 基础使用（最简单）

```typescript
import { ModelLoader } from "tthree/loaders";

// 创建模型加载器
const modelLoader = new ModelLoader();

// 加载模型
const result = await modelLoader.loadModel("/models/character.glb");
scene.add(result.model);
```

### 带进度回调

```typescript
const modelLoader = new ModelLoader({
    onLoadProgress: (progress) => {
        console.log(`加载进度: ${progress.progress}%`);
    },
});
```

### 启用 Draco 压缩

```typescript
const modelLoader = new ModelLoader({
    draco: { enabled: true, decoderPath: "/draco/" },
});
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

| 参数                          | 说明                   | 类型     | 默认值 |
| ----------------------------- | ---------------------- | -------- | ------ |
| url {#property-url}           | 正在加载的资源 URL     | `string` | -      |
| loaded {#property-loaded}     | 已加载的资源数量       | `number` | -      |
| total {#property-total}       | 总资源数量             | `number` | -      |
| progress {#property-progress} | 加载进度百分比 (0-100) | `number` | -      |

---

### LoadingManagerConfig {#loadingmanagerconfig}

加载管理器配置选项

#### 属性

| 参数                                | 说明                     | 类型                                                        | 默认值 |
| ----------------------------------- | ------------------------ | ----------------------------------------------------------- | ------ |
| onStart {#property-onstart}         | 加载开始回调             | `(url: string, loaded: number, total: number) => void`      | -      |
| onProgress {#property-onprogress}   | 加载进度回调             | `(progress: `[LoadingProgress](#loadingprogress)`) => void` | -      |
| onLoad {#property-onload}           | 加载完成回调             | `() => void`                                                | -      |
| onError {#property-onerror}         | 加载错误回调             | `(url: string, error?: Error) => void`                      | -      |
| urlModifier {#property-urlmodifier} | URL 修改器，用于路径转换 | `(url: string) => string`                                   | -      |

---

### ModelLoadProgress {#modelloadprogress}

模型加载进度回调

#### 属性

| 参数                            | 说明                   | 类型     | 默认值 |
| ------------------------------- | ---------------------- | -------- | ------ |
| url {#property-url-1}           | 正在加载的资源 URL     | `string` | -      |
| loaded {#property-loaded-1}     | 已加载的资源数量       | `number` | -      |
| total {#property-total-1}       | 总资源数量             | `number` | -      |
| progress {#property-progress-1} | 加载进度百分比 (0-100) | `number` | -      |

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

| 参数                      | 说明                                   | 类型                            | 默认值 |
| ------------------------- | -------------------------------------- | ------------------------------- | ------ |
| url {#property-url-3}     | 资源完整 URL                           | `string`                        | -      |
| kind {#property-kind}     | 资源类型：主文件 / 外部缓冲 / 外部贴图 | `"main" ｜ "buffer" ｜ "image"` | -      |
| bytes {#property-bytes-1} | 字节数；未知时为 0                     | `number`                        | -      |

## 类型

### ModelLoaderConfig {#modelloaderconfig}

> **ModelLoaderConfig** = [`ModelOptions`](index.md#modeloptions)

模型加载配置选项
