/**
 * Tthree 应用配置
 *
 * 创建应用实例时传入的初始化选项
 */
export interface TthreeConfig {
    /** 挂载的DOM元素 */
    container: HTMLElement;
    /**
     * 页面恢复可见时应用最新业务状态。异步同步完成后自动重绘。
     * 再次隐藏或停止时 signal 会中止，提交异步结果前请检查 signal.aborted。
     */
    onVisibilityResume?: (signal: AbortSignal) => void | Promise<void>;
    /**
     * 是否启用实时阴影（默认 false）。
     * 智慧孪生大屏建议按需开启，并配合静态阴影冻结与 updateShadows。
     */
    enableShadows?: boolean;
    /**
     * 阴影贴图边长，默认 1024，可配 1024–2048。
     * 近景精细展示可用 2048；常规大屏用 1024。
     */
    shadowMapSize?: number;
    /**
     * 渲染像素比上限。不传时按容器宽度自动选择：
     * 小于 1920 → 1.5；1920–2560 → 1.25；不小于 2560 → 1。硬上限 2。
     */
    maxPixelRatio?: number;
    /** 是否启用抗锯齿 */
    antialias?: boolean;
    /** 是否启用控制器 */
    controls?: boolean;
    /** 自定义相机 */
    camera?: import("three").PerspectiveCamera;
    /** 自定义渲染器 */
    renderer?: import("three").WebGLRenderer;
    /** 是否显示网格 */
    showGrid?: boolean;
    /** 是否显示坐标轴 */
    showAxes?: boolean;
    /** 是否显示方向光 Helper（默认 false） */
    showLightHelper?: boolean;
    /** 是否显示阴影相机 Helper（默认 false，需同时 enableShadows） */
    showShadowHelper?: boolean;
    /** 是否显示主相机 Helper（默认 false） */
    showCameraHelper?: boolean;
    /** 是否启用 Draco 压缩（默认 false） */
    enableDraco?: boolean;
    /** Draco 解码器路径 */
    dracoDecoderPath?: string;
    /** 模型加载进度回调 */
    onLoadProgress?: (
        progress: import("../loaders/ModelLoader").ModelLoadProgress,
    ) => void;
    /** 模型加载完成回调 */
    onLoadComplete?: () => void;
    /** 模型加载错误回调 */
    onLoadError?: (url: string, error: Error) => void;
    /** 是否启用 Stats 性能监测（默认 false） */
    showStats?: boolean;
    /** 是否显示性能面板（默认 false） */
    showPerformancePanel?: boolean;
    /** 按包围球估算视锥剔除率，三角形按整个 Mesh 归类，仅用于诊断（默认 false） */
    showFrustumStats?: boolean;
    /**
     * 加载后按材质合并网格（默认 true）。
     * 透明网格保持独立。模型带蒙皮或动画时跳过。
     */
    mergeMeshesByMaterial?: boolean;
}
