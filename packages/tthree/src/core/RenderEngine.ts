import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    PCFShadowMap,
    SRGBColorSpace,
    Timer,
} from "three";
import { RENDERER_DEFAULTS } from "../config/constants";
import { resolvePixelRatio } from "../utils/pixelRatio";

/**
 * 渲染引擎配置选项
 */
export interface RenderEngineConfig {
    /** 挂载的DOM元素 */
    container: HTMLElement;
    /** 是否启用抗锯齿 */
    antialias?: boolean;
    /** 是否启用实时阴影 */
    enableShadows?: boolean;
    /** 渲染像素比上限 */
    maxPixelRatio?: number;
}

/**
 * 渲染引擎类：负责 WebGL 渲染器的创建、配置、渲染循环和资源管理
 *
 * ## 使用示例
 *
 * ```typescript
 * import { RenderEngine } from 'tthree';
 *
 * const engine = new RenderEngine({
 *   container: document.getElementById('canvas'),
 *   antialias: true
 * });
 *
 * // 创建渲染器
 * engine.createRenderer({ container, antialias: true });
 *
 * // 设置尺寸
 * engine.setSize(800, 600);
 *
 * // 启动渲染循环（每帧先更新 Timer，再读取时间）
 * engine.start(() => {
 *   const { deltaTime, elapsedTime } = engine.getTimeData();
 *   engine.render(scene, camera);
 * });
 * ```
 */
export class RenderEngine {
    /** 渲染器实例 */
    public renderer: WebGLRenderer | undefined;

    /** 是否正在运行 */
    private isRunning: boolean = false;

    /** 帧计时器（每帧 update 一次，getDelta / getElapsed 可重复读取） */
    private timer: Timer = new Timer();

    /** 挂载容器 */
    private container: HTMLElement;

    /** 业务配置的像素比上限；未配置时由大屏策略自动决定 */
    private maxPixelRatio: number | undefined;

    /**
     * 创建 RenderEngine 实例
     *
     * @param config - 渲染引擎配置选项
     */
    constructor(config: RenderEngineConfig) {
        this.container = config.container;
        this.maxPixelRatio = config.maxPixelRatio;
    }

    /**
     * 创建 WebGL 渲染器
     *
     * @param config - 渲染引擎配置
     * @returns 配置好的渲染器实例
     */
    public createRenderer(config: RenderEngineConfig): WebGLRenderer {
        const renderer = new WebGLRenderer({
            ...RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES,
            antialias:
                config.antialias ??
                RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES.antialias,
        });

        // 输出色彩空间用标准 sRGB，避免线性颜色直接显示时偏暗。
        renderer.outputColorSpace = SRGBColorSpace;
        // ACES 把超过 1 的高光压出过渡，避免浅色材质被裁成纯白。
        renderer.toneMapping = RENDERER_DEFAULTS.OUTPUT.toneMapping;
        renderer.toneMappingExposure =
            RENDERER_DEFAULTS.OUTPUT.toneMappingExposure;
        renderer.shadowMap.enabled = config.enableShadows === true;
        // r186 起软阴影并进 PCFShadowMap，旧的 PCFSoftShadowMap 会在控制台报警。
        renderer.shadowMap.type = PCFShadowMap;

        if (config.maxPixelRatio !== undefined) {
            this.maxPixelRatio = config.maxPixelRatio;
        }

        this.container.appendChild(renderer.domElement);

        this.renderer = renderer;
        return renderer;
    }

    /**
     * 设置渲染器尺寸
     *
     * @param width - 宽度
     * @param height - 高度
     */
    public setSize(width: number, height: number): void {
        if (!this.renderer) return;

        const ratio = resolvePixelRatio(width, height, this.maxPixelRatio);
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(width, height);
    }

    /**
     * 更新像素比上限。随后请再调用 setSize 使之生效。
     *
     * @param maxPixelRatio - 新的上限；传 undefined 恢复自动策略
     */
    public setMaxPixelRatio(maxPixelRatio?: number): void {
        this.maxPixelRatio = maxPixelRatio;
    }

    /**
     * 渲染一帧
     *
     * @param scene - 场景实例
     * @param camera - 相机实例
     */
    public render(scene: Scene, camera: PerspectiveCamera): void {
        if (!this.renderer) return;

        this.renderer.render(scene, camera);
    }

    /**
     * 启动渲染循环
     *
     * @param callback - 每帧渲染回调函数
     */
    public start(callback: () => void): void {
        if (this.isRunning || !this.renderer) return;

        this.isRunning = true;
        // 每次启动换一个新实例，累计时间从 0 开始
        this.timer.dispose();
        this.timer = new Timer();
        if (typeof document !== "undefined") {
            this.timer.connect(document);
        }
        this.renderer.setAnimationLoop((timestamp: number) => {
            this.timer.update(timestamp);
            callback();
        });
    }

    /**
     * 停止渲染循环
     */
    public stop(): void {
        if (!this.isRunning) return;

        this.isRunning = false;
        this.renderer?.setAnimationLoop(null);
    }

    /**
     * 获取帧时间数据
     *
     * @returns 帧时间数据对象
     */
    public getTimeData(): { deltaTime: number; elapsedTime: number } {
        return {
            deltaTime: this.timer.getDelta(),
            elapsedTime: this.timer.getElapsed(),
        };
    }

    /**
     * 获取是否正在运行
     *
     * @returns 是否正在运行
     */
    public getIsRunning(): boolean {
        return this.isRunning;
    }

    /**
     * 释放渲染引擎占用的资源
     */
    public dispose(): void {
        this.stop();
        this.timer.dispose();

        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.domElement.remove();
            this.renderer = undefined;
        }
    }
}
