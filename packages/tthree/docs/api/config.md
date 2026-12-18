# 构造配置

## TthreeConfig {#tthreeconfig}

Tthree 应用初始化选项

### 继承

- [`ModelOptions`](#modeloptions)

| 参数                                          | 说明                                                                                                                                | 类型                                                                    | 默认值   |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------- |
| container <Badge type="danger" text="必填" /> | 挂载画布的 DOM 元素。                                                                                                               | `HTMLElement`                                                           | -        |
| draco                                         | Draco 解码，设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型。                            | [DracoConfig](#dracoconfig)                                             | 关闭     |
| mergeMeshesByMaterial                         | 按材质合并网格，开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化。            | `boolean`                                                               | `true`   |
| releaseGeometryCpu                            | 静态几何数据的 CPU 副本释放，开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复。         | `boolean`                                                               | `false`  |
| onLoadStart                                   | 资源加载开始回调，接收本批首个资源的地址。                                                                                          | `(url: string) => void`                                                 | -        |
| onLoadProgress                                | 资源进度回调，按资源项数量统计，不包含网格优化和首帧绘制。                                                                          | `(progress: `[ModelLoadProgress](types.md#modelloadprogress)`) => void` | -        |
| onProcessProgress                             | 网格合并进度回调，按候选网格统计百分比（0～100）；跳过合并时不触发。                                                                | `(progress: number, url: string) => void`                               | -        |
| onLoadComplete                                | 模型就绪回调，此时实例已创建，但尚未自动加入场景。                                                                                  | `() => void`                                                            | -        |
| onLoadError                                   | 加载失败回调，接收资源地址和错误信息。`Tthree` 对每次模型加载失败只通知一次。                                                       | `(url: string, error: Error) => void`                                   | -        |
| pixelRatio                                    | 渲染像素比，可选 `1`、`1.5`、`2`。调高后细节更清晰；调低后可减轻 GPU 负担，但画面可能变模糊。                                       | `number`                                                                | `1.5`    |
| antialias                                     | 抗锯齿，开启后模型轮廓更平滑；关闭后可减少 GPU 开销，但斜边可能出现锯齿。仅对内置渲染器生效。                                       | `boolean`                                                               | `true`   |
| shadows                                       | 阴影贴图边长，可选 `1024`、`2048`、`4096`、`8192`。调高后阴影更精细；调低后可节省显存，但阴影边缘可能出现锯齿。实际尺寸受设备限制。 | `number`                                                                | `4096`   |
| gtao                                          | 环境光遮蔽，开启后画面静止时物体接触处的阴影更明显；关闭后可减少 GPU 开销，但空间层次感可能减弱。                                   | `boolean`                                                               | `false`  |
| interactionCulling                            | 交互裁剪，开启后移动相机时会临时隐藏小网格，可提升交互流畅度；关闭后保留细节，但复杂场景可能出现卡顿。                              | `boolean`                                                               | `false`  |
| environment                                   | HDR 环境光照，开启后为模型提供环境光和反射；设为 `{ enabled: false }` 后跳过 HDR 加载，但金属表面可能变暗。                         | [EnvironmentConfig](#environmentconfig)                                 | 内置 HDR |
| controls                                      | 轨道控制器，开启后可旋转、缩放和平移视角；关闭后不响应这些操作。                                                                    | `boolean`                                                               | `true`   |
| camera                                        | 透视相机，使用内置相机时，首个模型入景后自动取景；传入自定义相机时，默认保留原视角。                                                | `PerspectiveCamera`                                                     | -        |
| renderer                                      | WebGL 渲染器，使用内置渲染器时，SDK 在销毁时释放资源；传入外部渲染器时，需自行释放。                                                | `WebGLRenderer`                                                         | -        |
| helpers                                       | 调试辅助工具，开启后可显示 `grid`、`axes`、`light`、`shadow`、`camera` 等辅助图形；关闭后不显示辅助图形。                           | `readonly ("grid" ｜ "axes" ｜ "light" ｜ "shadow" ｜ "camera")[]`      | 关闭     |
| performance                                   | 性能监测，开启后可通过 `stats`、`panel` 查看运行指标；传入 `[]` 关闭后不显示面板，减少统计开销。                                    | `readonly ("stats" ｜ "panel")[]`                                       | 关闭     |
| onVisibilityResume                            | 页面恢复可见回调，用于同步最新业务状态，完成后自动重绘。 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。      | `(signal: AbortSignal) => void ｜ Promise<void>`                        | -        |

## ModelOptions {#modeloptions}

### 被以下类型扩展

- [`TthreeConfig`](#tthreeconfig)

| 参数                  | 说明                                                                                                                        | 类型                                                                    | 默认值  |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------- |
| draco                 | Draco 解码，设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型。                    | [DracoConfig](#dracoconfig)                                             | 关闭    |
| mergeMeshesByMaterial | 按材质合并网格，开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化。    | `boolean`                                                               | `true`  |
| releaseGeometryCpu    | 静态几何数据的 CPU 副本释放，开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复。 | `boolean`                                                               | `false` |
| onLoadStart           | 资源加载开始回调，接收本批首个资源的地址。                                                                                  | `(url: string) => void`                                                 | -       |
| onLoadProgress        | 资源进度回调，按资源项数量统计，不包含网格优化和首帧绘制。                                                                  | `(progress: `[ModelLoadProgress](types.md#modelloadprogress)`) => void` | -       |
| onProcessProgress     | 网格合并进度回调，按候选网格统计百分比（0～100）；跳过合并时不触发。                                                        | `(progress: number, url: string) => void`                               | -       |
| onLoadComplete        | 模型就绪回调，此时实例已创建，但尚未自动加入场景。                                                                          | `() => void`                                                            | -       |
| onLoadError           | 加载失败回调，接收资源地址和错误信息。`Tthree` 对每次模型加载失败只通知一次。                                               | `(url: string, error: Error) => void`                                   | -       |

---

## EnvironmentConfig {#environmentconfig}

| 参数       | 说明                                                                       | 类型      | 默认值   |
| ---------- | -------------------------------------------------------------------------- | --------- | -------- |
| enabled    | HDR 环境光照，开启后加载贴图用于照明和反射；关闭后跳过加载。               | `boolean` | `true`   |
| url        | HDR 贴图地址，传入自定义地址可替换内置环境。                               | `string`  | 内置天空 |
| intensity  | 环境光照强度，调高后环境光更亮；调低后环境光更暗。                         | `number`  | `0.08`   |
| background | HDR 背景，开启后同时显示环境贴图；关闭后保留场景原有背景，不影响环境光照。 | `boolean` | `false`  |

---

## DracoConfig {#dracoconfig}

| 参数        | 说明                                                          | 类型      | 默认值     |
| ----------- | ------------------------------------------------------------- | --------- | ---------- |
| enabled     | Draco 解码，开启后可加载 Draco 压缩模型；关闭后不加载解码器。 | `boolean` | `false`    |
| decoderPath | 解码器目录，指定本地路径可避免访问外部服务，路径以 `/` 结尾。 | `string`  | Google CDN |

---
