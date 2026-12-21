# 类型参考

## LoadModelOptions {#loadmodeloptions}

| 参数           | 说明                                                                                                 | 类型                                               | 默认值 |
| -------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------ |
| autoAddToScene | 自动入景，开启后将模型加入场景；关闭后仅预加载，不调整相机。                                         | `boolean`                                          | `true` |
| fitCamera      | 自动取景，开启后对本次入景的模型取景；关闭后保留当前视角。                                           | `boolean`                                          | -      |
| padding        | 取景留白系数，调高后模型周围留白更多；调低后模型占画面的比例更大。                                   | `number`                                           | `1.2`  |
| onProgress     | 单次加载进度回调，自动入景时在首帧绘制提交后报告 `complete`；仅预加载时在实例就绪后报告 `complete`。 | `(event: `[LoadProgress](#loadprogress)`) => void` | -      |
| onError        | 单次加载失败回调，接收本次请求的错误信息。                                                           | `(error: Error) => void`                           | -      |

- `fitCamera`：未指定时，仅内置相机在首批模型入景时自动取景。
- `padding`：小于 `1` 时按 `1` 计算。

---

## LoadModelsOptions {#loadmodelsoptions}

> **LoadModelsOptions** = `Pick`\<[`LoadModelOptions`](#loadmodeloptions), `"autoAddToScene"` \| `"fitCamera"` \| `"padding"`\>

批量加载时对整批成功入景的模型统一取景。

## SwitchModelOptions {#switchmodeloptions}

> **SwitchModelOptions** = `Omit`\<[`LoadModelOptions`](#loadmodeloptions), `"autoAddToScene"`\>

切换模型时始终自动入景，复用单模型的取景与进度配置。

---

## LoadProgress {#loadprogress}

| 参数           | 说明                                                           | 类型                    | 默认值 |
| -------------- | -------------------------------------------------------------- | ----------------------- | ------ |
| url            | 模型地址，用于区分并发加载的请求。                             | `string`                | -      |
| stage          | 当前阶段，`complete` 表示加载完成，`error` 表示失败。          | [LoadStage](#loadstage) | -      |
| progress       | 整体进度，按阶段加权计算百分比（0～100），不代表剩余时间。     | `number`                | -      |
| stageProgress? | 阶段进度，可测量时提供当前阶段的百分比，下载阶段仅统计主文件。 | `number`                | -      |
| error?         | 错误详情，仅在加载失败时提供。                                 | `Error`                 | -      |

---

## LoadStage {#loadstage}

> **LoadStage** = `"loading"` \| `"processing"` \| `"preparing"` \| `"rendering"` \| `"complete"` \| `"error"`

单次模型加载阶段；未自动入景时跳过 rendering。

---

## ModelLoadProgress {#modelloadprogress}

模型资源加载进度，不包含网格处理和首帧绘制。

| 参数     | 说明                                                               | 类型     | 默认值 |
| -------- | ------------------------------------------------------------------ | -------- | ------ |
| url      | 资源地址，指本次进度更新对应的资源。                               | `string` | -      |
| loaded   | 已结束的资源请求数，包含失败项。                                   | `number` | -      |
| total    | 当前已登记的资源总数，发现新资源时可能增加。                       | `number` | -      |
| progress | 资源进度，按请求数量计算百分比（0～100），不代表已下载的字节比例。 | `number` | -      |

---

## ModelLoadResult {#modelloadresult}

模型加载结果

| 参数       | 说明                                           | 类型                                                    | 默认值 |
| ---------- | ---------------------------------------------- | ------------------------------------------------------- | ------ |
| resources? | 主文件及外部资源清单                           | `readonly `[ModelResource](#modelresource)`[]`          | -      |
| model      | 加载的模型对象                                 | `Object3D<Object3DEventMap> ｜ Group<Object3DEventMap>` | -      |
| gltf       | 当前实例的 GLTF 数据，解析器缓存已释放。       | `GLTF`                                                  | -      |
| url        | 模型 URL                                       | `string`                                                | -      |
| bytes      | 主文件及可统计外部资源的总字节数；读不到时为 0 | `number`                                                | -      |

### 方法

| 名称                          | 说明                         | 类型         |
| ----------------------------- | ---------------------------- | ------------ |
| <a id="dispose-1"></a>dispose | 从场景移除实例并释放其引用。 | `() => void` |

- `dispose`：共享资源在最后一个引用释放后销毁。

## ModelResource {#modelresource}

模型关联资源项

| 参数  | 说明                                                                       | 类型                            | 默认值 |
| ----- | -------------------------------------------------------------------------- | ------------------------------- | ------ |
| url   | 资源完整 URL                                                               | `string`                        | -      |
| kind  | 资源类型，`main` 表示主文件，`buffer` 表示外部缓冲，`image` 表示外部贴图。 | `"main" ｜ "buffer" ｜ "image"` | -      |
| bytes | 字节数；未知时为 0                                                         | `number`                        | -      |

## HelperType {#helpertype}

> **HelperType** = _typeof_ [`HELPERS`](#helpers)\[`number`\]

---

## PerformanceType {#performancetype}

> **PerformanceType** = _typeof_ [`MONITORS`](#monitors)\[`number`\]

---

## HELPERS {#helpers}

> `const` **HELPERS**: readonly \[`"grid"`, `"axes"`, `"light"`, `"shadow"`, `"camera"`\]

---

## MONITORS {#monitors}

> `const` **MONITORS**: readonly \[`"stats"`, `"panel"`\]

## PIXEL_RATIO_LEVELS {#pixel_ratio_levels}

> `const` **PIXEL\_RATIO\_LEVELS**: readonly \[`1`, `1.5`, `2`\]

支持的固定渲染像素比。

---

## SHADOW_MAP_SIZE_LEVELS {#shadow_map_size_levels}

> `const` **SHADOW\_MAP\_SIZE\_LEVELS**: readonly \[`1024`, `2048`, `4096`, `8192`\]

---
