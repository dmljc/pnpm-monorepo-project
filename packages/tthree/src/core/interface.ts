import type { PerspectiveCamera, WebGLRenderer } from "three";
import type { ModelLoadProgress } from "../loaders/ModelLoader";

import type { HELPERS, MONITORS } from "../config/constants";

export type HelperType = (typeof HELPERS)[number];

export type PerformanceType = (typeof MONITORS)[number];

export interface DracoConfig {
    /** Draco 解码，开启后可加载 Draco 压缩模型；关闭后不加载解码器，默认 `false`。 */
    enabled?: boolean;
    /** 解码器目录，指定本地路径可避免访问外部服务，路径以 `/` 结尾，默认使用 Google CDN。 */
    decoderPath?: string;
}

export interface EnvironmentConfig {
    /** HDR 环境光照。开启后加载贴图用于照明和反射；关闭后跳过加载，默认 `true`。 */
    enabled?: boolean;
    /** HDR 贴图地址，传入自定义地址可替换内置环境，默认使用内置天空。 */
    url?: string;
    /** 环境光照强度，调高后环境光更亮；调低后环境光更暗，默认 `0.08`。 */
    intensity?: number;
    /** HDR 背景，开启后同时显示环境贴图；关闭后保留场景原有背景，不影响环境光照，默认 `false`。 */
    background?: boolean;
}

/** 单次模型加载阶段；未自动入景时跳过 rendering。 */
export type LoadStage =
    "loading" | "processing" | "preparing" | "rendering" | "complete" | "error";

export interface LoadProgress {
    /** 模型地址，用于区分并发加载的请求。 */
    url: string;
    /** 当前阶段，`complete` 表示加载完成，`error` 表示失败。 */
    stage: LoadStage;
    /** 整体进度，按阶段加权计算百分比（0～100），不代表剩余时间。 */
    progress: number;
    /** 阶段进度，可测量时提供当前阶段的百分比，下载阶段仅统计主文件。 */
    stageProgress?: number;
    /** 错误详情，仅在加载失败时提供。 */
    error?: Error;
}

export interface LoadModelOptions {
    /** 自动入景，开启后将模型加入场景；关闭后仅预加载，不调整相机，默认 `true`。 */
    autoAddToScene?: boolean;
    /** 自动取景，开启后对本次入景的模型取景；关闭后保留当前视角。未指定时，仅内置相机在首批模型入景时自动取景。 */
    fitCamera?: boolean;
    /** 取景留白系数，调高后模型周围留白更多；调低后模型占画面的比例更大。小于 `1` 时按 `1` 计算，默认 `1.2`。 */
    padding?: number;
    /** 单次加载进度回调，自动入景时在首帧绘制提交后报告 `complete`；仅预加载时在实例就绪后报告 `complete`。 */
    onProgress?: (event: LoadProgress) => void;
    /** 单次加载失败回调，接收本次请求的错误信息。 */
    onError?: (error: Error) => void;
}

/** 切换模型时始终自动入景，复用单模型的取景与进度配置。 */
export type SwitchModelOptions = Omit<LoadModelOptions, "autoAddToScene">;

/** 批量加载时对整批成功入景的模型统一取景。 */
export type LoadModelsOptions = Pick<
    LoadModelOptions,
    "autoAddToScene" | "fitCamera" | "padding"
>;

export interface ModelOptions {
    /** Draco 压缩模型解码。设为 `{ enabled: true }` 后可加载 Draco 压缩模型；关闭后无需加载解码器，但无法解析这类模型，默认关闭。 */
    draco?: DracoConfig;
    /** 按材质合并静态网格。开启后可减少绘制调用；关闭后保留独立网格，方便逐个选取和修改。透明网格不合并，蒙皮或动画模型跳过此优化，默认 `true`。 */
    mergeMeshesByMaterial?: boolean;
    /** 上传后释放静态几何数据的 CPU 副本。开启后将数据上传至 GPU 并释放副本，节省内存；关闭后保留副本，支持射线拾取和 WebGL 上下文恢复，默认 `false`。 */
    releaseGeometryCpu?: boolean;
    /** 资源加载开始回调，接收本批首个资源的地址。 */
    onLoadStart?: (url: string) => void;
    /** 资源进度回调，按资源项数量统计，不包含网格优化和首帧绘制。 */
    onLoadProgress?: (progress: ModelLoadProgress) => void;
    /** 网格合并进度回调，按候选网格统计百分比（0～100）；跳过合并时不触发。 */
    onProcessProgress?: (progress: number, url: string) => void;
    /** 模型就绪回调，此时实例已创建，但尚未自动加入场景。 */
    onLoadComplete?: () => void;
    /** 加载失败回调，接收资源地址和错误信息。`Tthree` 对每次模型加载失败只通知一次。 */
    onLoadError?: (url: string, error: Error) => void;
}

/** Tthree 应用初始化选项 */
export interface TthreeConfig extends ModelOptions {
    /** 挂载画布的 DOM 元素。 */
    container: HTMLElement;
    /** 渲染像素比，可选 `1`、`1.5`、`2`。调高后细节更清晰；调低后可减轻 GPU 负担，但画面可能变模糊，默认 `1.5`。 */
    pixelRatio?: number;
    /** 多重采样抗锯齿。开启后模型轮廓更平滑；关闭后可减少 GPU 开销，但斜边可能出现锯齿。仅对内置渲染器生效，默认 `true`。 */
    antialias?: boolean;
    /** 阴影贴图边长，可选 `1024`、`2048`、`4096`、`8192`。调高后阴影更精细；调低后可节省显存，但阴影边缘可能出现锯齿。实际尺寸受设备限制，默认 `4096`。 */
    shadows?: number;
    /** 静止时启用环境光遮蔽。开启后画面静止时物体接触处的阴影更明显；关闭后可减少 GPU 开销，但空间层次感可能减弱，默认 `false`。 */
    gtao?: boolean;
    /** 移动相机时临时隐藏小网格。开启后可提升交互流畅度；关闭后保留细节，但复杂场景可能出现卡顿，默认 `false`。 */
    interactionCulling?: boolean;
    /** HDR 环境光照。开启后为模型提供环境光和反射；设为 `{ enabled: false }` 后跳过 HDR 加载，但金属表面可能变暗，默认使用内置 HDR。 */
    environment?: EnvironmentConfig;
    /** 轨道控制器。开启后可旋转、缩放和平移视角；关闭后不响应这些操作，默认 `true`。 */
    controls?: boolean;
    /** 自定义透视相机。使用内置相机时，首个模型入景后自动取景；传入自定义相机时，默认保留原视角。 */
    camera?: PerspectiveCamera;
    /** 自定义 WebGL 渲染器。使用内置渲染器时，SDK 在销毁时释放资源；传入外部渲染器时，需自行释放。 */
    renderer?: WebGLRenderer;
    /** 调试辅助工具。开启后可显示 `grid`、`axes`、`light`、`shadow`、`camera` 等辅助图形；关闭后不显示辅助图形，默认关闭。 */
    helpers?: readonly HelperType[];
    /** 性能监测面板。开启后可通过 `stats`、`panel` 查看运行指标；传入 `[]` 关闭后不显示面板，减少统计开销，默认关闭。 */
    performance?: readonly PerformanceType[];
    /**
     * 页面恢复可见回调，用于同步最新业务状态，完成后自动重绘。
     * 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。
     */
    onVisibilityResume?: (signal: AbortSignal) => void | Promise<void>;
}
