import type { PerspectiveCamera, WebGLRenderer } from "three";
import type { ModelLoadProgress } from "../loaders/ModelLoader";

export type HelperType = "grid" | "axes" | "light" | "shadow" | "camera";

export type PerformanceType = "stats" | "panel";

export interface DracoConfig {
    /** 是否启用 Draco 解码，默认关闭。 */
    enabled?: boolean;
    /** 解码器目录，以 / 结尾，默认使用 Google CDN。 */
    decoderPath?: string;
}

export interface EnvironmentConfig {
    /** 是否加载 HDR 环境贴图，默认开启。 */
    enabled?: boolean;
    /** HDR 地址，默认使用内置天空。 */
    url?: string;
    /** 环境光照强度，默认 0.08。 */
    intensity?: number;
    /** 同时用 HDR 作为背景，默认关闭。 */
    background?: boolean;
}

export interface ModelOptions {
    /** Draco 解码配置，默认关闭。 */
    draco?: DracoConfig;
    /** 按材质合并网格（默认 true），透明网格保持独立，蒙皮或动画模型跳过。 */
    mergeMeshesByMaterial?: boolean;
    /** 开始加载资源。 */
    onLoadStart?: (url: string) => void;
    /** 模型加载进度。 */
    onLoadProgress?: (progress: ModelLoadProgress) => void;
    /** 模型加载完成。 */
    onLoadComplete?: () => void;
    /** 加载失败。Tthree 对每次模型加载失败只通知一次。 */
    onLoadError?: (url: string, error: Error) => void;
}

/** Tthree 应用初始化选项。 */
export interface TthreeConfig extends ModelOptions {
    /** 挂载容器。 */
    container: HTMLElement;
    /** 固定渲染像素比，可选 1、1.5、2，默认 1.5。 */
    pixelRatio?: number;
    /** 创建渲染器时启用抗锯齿，默认 true。 */
    antialias?: boolean;
    /** 阴影贴图边长，可选 1024、2048、4096、8192，默认 4096。阴影按需更新，可调用 updateShadows 刷新。 */
    shadows?: number;
    /** 静止时启用 GTAO 环境光遮蔽，默认关闭。 */
    gtao?: boolean;
    /** 交互时临时隐藏投影直径不足两个渲染像素的叶网格，默认关闭。 */
    interactionCulling?: boolean;
    /** HDR 环境配置，默认使用内置天空。 */
    environment?: EnvironmentConfig;
    /** 启用轨道控制器，默认 true。 */
    controls?: boolean;
    /** 自定义相机。 */
    camera?: PerspectiveCamera;
    /** 自定义渲染器。 */
    renderer?: WebGLRenderer;
    /** 调试辅助工具，默认关闭。 */
    helpers?: readonly HelperType[];
    /** 性能监测，默认关闭。传入 ["stats", "panel"] 可同时显示两种面板。 */
    performance?: readonly PerformanceType[];
    /**
     * 页面恢复可见时应用最新业务状态。异步同步完成后自动重绘。
     * 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。
     */
    onVisibilityResume?: (signal: AbortSignal) => void | Promise<void>;
}
