import type { PerspectiveCamera, WebGLRenderer } from "three";
import type { ModelLoadProgress } from "../loaders/ModelLoader";

import type { HELPERS, MONITORS } from "../config/constants";

export type HelperType = (typeof HELPERS)[number];

export type PerformanceType = (typeof MONITORS)[number];

export interface DracoConfig {
    /** 是否启用 Draco 解码，默认 `false` */
    enabled?: boolean;
    /** 解码器目录，以 `/` 结尾，默认使用 Google CDN */
    decoderPath?: string;
}

export interface EnvironmentConfig {
    /** 是否加载 HDR 环境贴图，默认 `true` */
    enabled?: boolean;
    /** HDR 地址，默认使用内置天空 */
    url?: string;
    /** 环境光照强度，默认 `0.08` */
    intensity?: number;
    /** 同时用 HDR 作为背景，默认 `false` */
    background?: boolean;
}

/** 单次模型加载阶段；未自动入景时跳过 rendering。 */
export type LoadStage =
    "loading" | "processing" | "preparing" | "rendering" | "complete" | "error";

export interface LoadProgress {
    url: string;
    stage: LoadStage;
    /** 按阶段加权的整体进度，0～100，不代表剩余时间。 */
    progress: number;
    /** 可测量时提供阶段百分比；下载阶段仅统计主文件。 */
    stageProgress?: number;
    error?: Error;
}

export interface LoadModelOptions {
    /** 自动加入场景，默认 `true`。关闭时实例准备好即完成，且不调整相机。 */
    autoAddToScene?: boolean;
    /** 内置相机在首个模型入景时自动取景。`true` 强制取景，`false` 保持视角。 */
    fitCamera?: boolean;
    /** 相机适配边距系数，默认 1.2。 */
    padding?: number;
    /** 单次加载进度；自动入景时 complete 在首帧绘制提交后发出。 */
    onProgress?: (event: LoadProgress) => void;
    /** 单次加载失败通知。 */
    onError?: (error: Error) => void;
}

/** 批量加载时对整批成功入景的模型统一取景。 */
export type LoadModelsOptions = Pick<
    LoadModelOptions,
    "autoAddToScene" | "fitCamera" | "padding"
>;

export interface ModelOptions {
    /** Draco 解码配置，默认关闭 */
    draco?: DracoConfig;
    /** 按材质合并网格，默认 `true`；透明网格保持独立，蒙皮或动画模型跳过 */
    mergeMeshesByMaterial?: boolean;
    /** 上传后释放静态几何 CPU 数据，默认 `false`；仅用于无需拾取和上下文恢复的展示场景 */
    releaseGeometryCpu?: boolean;
    /** 开始加载资源 */
    onLoadStart?: (url: string) => void;
    /** Three.js 资源项进度，不含网格优化和绘制 */
    onLoadProgress?: (progress: ModelLoadProgress) => void;
    /** 按材质处理候选网格的进度（0～100），跳过合并时不触发 */
    onProcessProgress?: (progress: number, url: string) => void;
    /** 模型实例准备完成，尚未自动入景 */
    onLoadComplete?: () => void;
    /** 加载失败；Tthree 对每次模型加载失败只通知一次 */
    onLoadError?: (url: string, error: Error) => void;
}

/** Tthree 应用初始化选项 */
export interface TthreeConfig extends ModelOptions {
    /** 挂载容器 */
    container: HTMLElement;
    /** 固定渲染像素比，默认 `1.5`，取值 `1`、`1.5`、`2` */
    pixelRatio?: number;
    /** 创建渲染器时启用抗锯齿，默认 `true` */
    antialias?: boolean;
    /** 阴影贴图边长，默认 `4096`，取值 `1024`、`2048`、`4096`、`8192`；可调用 updateShadows 刷新 */
    shadows?: number;
    /** 静止时启用 GTAO 环境光遮蔽，默认 `false` */
    gtao?: boolean;
    /** 交互时临时隐藏投影直径不足两个渲染像素的叶网格，默认 `false` */
    interactionCulling?: boolean;
    /** HDR 环境配置，默认使用内置天空 */
    environment?: EnvironmentConfig;
    /** 启用轨道控制器，默认 `true` */
    controls?: boolean;
    /** 自定义相机 */
    camera?: PerspectiveCamera;
    /** 自定义渲染器 */
    renderer?: WebGLRenderer;
    /** 调试辅助工具，取值 `grid`、`axes`、`light`、`shadow`、`camera`，默认关闭 */
    helpers?: readonly HelperType[];
    /** 性能监测，取值 `stats`、`panel`，默认关闭；可同时传入多项 */
    performance?: readonly PerformanceType[];
    /**
     * 页面恢复可见时应用最新业务状态；异步同步完成后自动重绘。
     * 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。
     */
    onVisibilityResume?: (signal: AbortSignal) => void | Promise<void>;
}
