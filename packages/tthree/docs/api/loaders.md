[**tthree**](README.md)

---

# loaders

## Classes

<a id="loadingmanager"></a>

### LoadingManager

加载管理器

## 使用示例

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

#### Methods

<a id="getmanager"></a>

##### getManager()

```ts
getManager(): LoadingManager;
```

获取 Three.js LoadingManager 实例

###### Returns

`LoadingManager`

Three.js LoadingManager 实例

<a id="getisloading"></a>

##### getIsLoading()

```ts
getIsLoading(): boolean;
```

获取是否正在加载

###### Returns

`boolean`

是否正在加载

<a id="getstats"></a>

##### getStats()

```ts
getStats(): object;
```

获取加载统计信息

###### Returns

`object`

加载统计信息

###### totalItems

```ts
totalItems: number = 0;
```

###### loadedItems

```ts
loadedItems: number = 0;
```

###### errorItems

```ts
errorItems: number = 0;
```

###### startTime

```ts
startTime: number = 0;
```

###### endTime

```ts
endTime: number = 0;
```

###### loadTime

```ts
loadTime: number;
```

###### successRate

```ts
successRate: number;
```

<a id="resetstats"></a>

##### resetStats()

```ts
resetStats(): void;
```

重置加载统计信息

###### Returns

`void`

<a id="updateconfig"></a>

##### updateConfig()

```ts
updateConfig(config): void;
```

更新配置

###### Parameters

###### config

`Partial`\<[`LoadingManagerConfig`](#loadingmanagerconfig)\>

新的配置选项

###### Returns

`void`

<a id="dispose"></a>

##### dispose()

```ts
dispose(): void;
```

释放加载管理器占用的资源

###### Returns

`void`

#### Constructors

<a id="constructor"></a>

##### Constructor

```ts
new LoadingManager(config?): LoadingManager;
```

创建 LoadingManager 实例

###### Parameters

###### config?

[`LoadingManagerConfig`](#loadingmanagerconfig) = `{}`

加载管理器配置选项

###### Returns

[`LoadingManager`](#loadingmanager)

---

<a id="modelloader"></a>

### ModelLoader

模型加载器类：负责 GLTF/GLB 模型的加载、解析和管理

## 使用示例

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
    onProgress: (progress) => {
        console.log(`加载进度: ${progress.progress}%`);
    },
});
```

### 启用 Draco 压缩

```typescript
const modelLoader = new ModelLoader({
    enableDraco: true,
    dracoDecoderPath: "/draco/",
});
```

#### Methods

<a id="loadmodel"></a>

##### loadModel()

```ts
loadModel(url, useCache?): Promise<ModelLoadResult>;
```

加载单个 GLTF/GLB 模型

###### Parameters

###### url

`string`

模型文件的 URL

###### useCache?

`boolean` = `true`

是否使用缓存（默认为 true）

###### Returns

`Promise`\<[`ModelLoadResult`](#modelloadresult)\>

Promise<ModelLoadResult> 加载结果

###### Example

```typescript
const result = await modelLoader.loadModel("/models/character.glb");
scene.add(result.model);
```

<a id="loadmodels"></a>

##### loadModels()

```ts
loadModels(urls, useCache?): Promise<ModelLoadResult[]>;
```

批量加载多个模型

###### Parameters

###### urls

`string`[]

模型文件 URL 数组

###### useCache?

`boolean` = `true`

是否使用缓存（默认为 true）

###### Returns

`Promise`\<[`ModelLoadResult`](#modelloadresult)[]\>

Promise<ModelLoadResult[]> 加载结果数组

###### Example

```typescript
const results = await modelLoader.loadModels([
    "/models/model1.glb",
    "/models/model2.glb",
]);

results.forEach((result) => scene.add(result.model));
```

<a id="getcachedmodel"></a>

##### getCachedModel()

```ts
getCachedModel(url): ModelLoadResult | undefined;
```

从缓存中获取模型

###### Parameters

###### url

`string`

模型文件的 URL

###### Returns

[`ModelLoadResult`](#modelloadresult) \| `undefined`

ModelLoadResult | undefined 缓存的模型或 undefined

<a id="clearcache"></a>

##### clearCache()

```ts
clearCache(url): boolean;
```

清除指定 URL 的缓存

###### Parameters

###### url

`string`

模型文件的 URL

###### Returns

`boolean`

是否成功清除

<a id="clearallcache"></a>

##### clearAllCache()

```ts
clearAllCache(): void;
```

清除所有缓存

###### Returns

`void`

<a id="getcachesize"></a>

##### getCacheSize()

```ts
getCacheSize(): number;
```

获取缓存的模型数量

###### Returns

`number`

缓存中的模型数量

<a id="getcachedurls"></a>

##### getCachedUrls()

```ts
getCachedUrls(): string[];
```

获取缓存的所有模型 URL

###### Returns

`string`[]

模型 URL 数组

<a id="dispose-1"></a>

##### dispose()

```ts
dispose(): void;
```

释放模型加载器占用的资源

###### Returns

`void`

#### Constructors

<a id="constructor-1"></a>

##### Constructor

```ts
new ModelLoader(config?): ModelLoader;
```

创建 ModelLoader 实例

###### Parameters

###### config?

[`ModelLoaderConfig`](#modelloaderconfig) = `{}`

模型加载器配置选项

###### Returns

[`ModelLoader`](#modelloader)

## Interfaces

<a id="loadingprogress"></a>

### LoadingProgress

加载进度信息

#### Properties

<a id="url"></a>

##### url

```ts
url: string;
```

正在加载的资源 URL

<a id="loaded"></a>

##### loaded

```ts
loaded: number;
```

已加载的资源数量

<a id="total"></a>

##### total

```ts
total: number;
```

总资源数量

<a id="progress"></a>

##### progress

```ts
progress: number;
```

加载进度百分比 (0-100)

---

<a id="loadingmanagerconfig"></a>

### LoadingManagerConfig

加载管理器配置选项

#### Properties

<a id="onstart"></a>

##### onStart?

```ts
onStart?: (url, loaded, total) => void;
```

加载开始回调

###### Parameters

###### url

`string`

###### loaded

`number`

###### total

`number`

###### Returns

`void`

<a id="onprogress"></a>

##### onProgress?

```ts
onProgress?: (progress) => void;
```

加载进度回调

###### Parameters

###### progress

[`LoadingProgress`](#loadingprogress)

###### Returns

`void`

<a id="onload"></a>

##### onLoad?

```ts
onLoad?: () => void;
```

加载完成回调

###### Returns

`void`

<a id="onerror"></a>

##### onError?

```ts
onError?: (url, error?) => void;
```

加载错误回调

###### Parameters

###### url

`string`

###### error?

`Error`

###### Returns

`void`

<a id="urlmodifier"></a>

##### urlModifier?

```ts
urlModifier?: (url) => string;
```

URL 修改器（用于路径转换）

###### Parameters

###### url

`string`

###### Returns

`string`

---

<a id="modelloadprogress"></a>

### ModelLoadProgress

模型加载进度回调

#### Properties

<a id="url-1"></a>

##### url

```ts
url: string;
```

正在加载的资源 URL

<a id="loaded-1"></a>

##### loaded

```ts
loaded: number;
```

已加载的资源数量

<a id="total-1"></a>

##### total

```ts
total: number;
```

总资源数量

<a id="progress-1"></a>

##### progress

```ts
progress: number;
```

加载进度百分比 (0-100)

---

<a id="modelloaderconfig"></a>

### ModelLoaderConfig

模型加载配置选项

#### Properties

<a id="enabledraco"></a>

##### enableDraco?

```ts
enableDraco?: boolean;
```

是否启用 Draco 压缩

<a id="dracodecoderpath"></a>

##### dracoDecoderPath?

```ts
dracoDecoderPath?: string;
```

Draco 解码器路径

<a id="onloadstart"></a>

##### onLoadStart?

```ts
onLoadStart?: (url) => void;
```

加载开始回调

###### Parameters

###### url

`string`

###### Returns

`void`

<a id="onprogress-1"></a>

##### onProgress?

```ts
onProgress?: (progress) => void;
```

加载进度回调

###### Parameters

###### progress

[`ModelLoadProgress`](#modelloadprogress)

###### Returns

`void`

<a id="onloadcomplete"></a>

##### onLoadComplete?

```ts
onLoadComplete?: () => void;
```

加载完成回调

###### Returns

`void`

<a id="onloaderror"></a>

##### onLoadError?

```ts
onLoadError?: (url, error) => void;
```

加载错误回调

###### Parameters

###### url

`string`

###### error

`Error`

###### Returns

`void`

<a id="mergemeshesbymaterial"></a>

##### mergeMeshesByMaterial?

```ts
mergeMeshesByMaterial?: boolean;
```

加载后按材质合并网格（默认 true）。
透明网格保持独立。存在蒙皮时跳过整棵模型。

---

<a id="modelloadresult"></a>

### ModelLoadResult

模型加载结果

#### Properties

<a id="resources"></a>

##### resources?

```ts
resources?: readonly ModelResource[];
```

主文件及外部资源清单

<a id="model"></a>

##### model

```ts
model: (Object3D<Object3DEventMap>) | (Group<Object3DEventMap>);
```

加载的模型对象

<a id="gltf"></a>

##### gltf

```ts
gltf: GLTF;
```

完整的 GLTF 数据

<a id="url-2"></a>

##### url

```ts
url: string;
```

模型 URL

<a id="bytes"></a>

##### bytes

```ts
bytes: number;
```

主文件及可统计外部资源的总字节数；读不到时为 0
