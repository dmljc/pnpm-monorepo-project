import {
    Box3,
    EquirectangularReflectionMapping,
    Mesh,
    Vector3,
    type Object3D,
} from "three";
import { CAMERA_DEFAULTS, SCENE_DEFAULTS } from "../config/constants";
import type Stats from "three/addons/libs/stats.module.js";
import { RenderEngine } from "./RenderEngine";
import { SceneManager } from "./SceneManager";
import { CameraController } from "./CameraController";
import type { TthreeConfig } from "./interface";
import type { ModelLoadResult } from "../loaders/ModelLoader";
import { LifecycleManager } from "../managers/LifecycleManager";
import { ResizeManager } from "../managers/ResizeManager";
import { AnimationManager } from "../managers/AnimationManager";
import { AssetLoadManager } from "../managers/AssetLoadManager";
import { PerformancePanel } from "./PerformancePanel";

/**
 * Three.js 应用入口
 *
 * 负责应用的创建、初始化、渲染循环、模型加载与销毁。
 *
 * @example
 * 除 `container` 外，其余配置均可按需省略。请将模型和 Draco 解码器路径替换为实际部署地址。
 *
 * ```typescript
 * import { Tthree } from "tthree";
 *
 * const container = document.getElementById("canvas-container");
 * if (!container) throw new Error("未找到场景容器");
 *
 * const app = new Tthree({
 *     // 容器元素
 *     container,
 *
 *     // 渲染配置
 *     pixelRatio: 2,
 *     antialias: true,
 *     shadows: 4096,
 *     gtao: true,
 *     interactionCulling: true,
 *
 *     // 控制器
 *     controls: true,
 *
 *     // 环境配置
 *     environment: {
 *         enabled: true,
 *         intensity: 0.08,
 *         background: false,
 *     },
 *
 *     // 模型加载
 *     draco: {
 *         enabled: true,
 *         decoderPath: "/draco/",
 *     },
 *     mergeMeshesByMaterial: true,
 *
 *     // 调试与性能监测
 *     helpers: ["grid", "axes"],
 *     performance: ["stats", "panel"],
 *
 *     // 加载事件
 *     onLoadStart: (url) => console.log("开始加载：", url),
 *     onLoadProgress: (progress) => console.log(`加载进度：${progress.progress}%`),
 *     onLoadComplete: () => console.log("模型加载完成"),
 *     onLoadError: (url, error) => console.error("加载失败：", url, error),
 *
 *     // 页面恢复可见时同步业务状态
 *     onVisibilityResume: (signal) => {
 *         // 异步请求可传入 signal，提交结果前检查 signal.aborted。
 *     },
 * });
 *
 * // 初始化并启动渲染循环
 * app.init();
 * await app.loadModel("/models/character.glb");
 *
 * // 在组件卸载或场景不再使用时调用：
 * // app.dispose();
 * ```
 */
export class Tthree {
    /** 场景管理器实例 */
    public sceneManager: SceneManager;

    /** 相机控制器实例 */
    public cameraController: CameraController;

    /** 渲染引擎实例 */
    public renderEngine: RenderEngine;

    /** 生命周期管理器实例 */
    private lifecycleManager: LifecycleManager;

    /** 尺寸管理器实例 */
    private resizeManager: ResizeManager | undefined;

    /** 动画管理器实例 */
    private animationManager: AnimationManager | undefined;

    /** 资源加载管理器实例 */
    private assetLoadManager: AssetLoadManager | undefined;

    /** Stats 性能监测实例 */
    public stats: Stats | undefined;

    /** 使进行中的 Stats 动态加载在销毁后失效 */
    private statsMountId: number = 0;

    /** 性能面板实例 */
    private performancePanel: PerformancePanel | undefined;

    /** 挂载容器 */
    private container: HTMLElement;

    /** 初始化配置缓存（用于延迟初始化） */
    private readonly initOptions: TthreeConfig;

    /**
     * 创建 Tthree 实例
     *
     * @param config - 应用配置选项
     */
    constructor(config: TthreeConfig) {
        this.container = config.container;
        for (const key of ["helpers", "performance"] as const) {
            if (config[key] !== undefined && !Array.isArray(config[key])) {
                throw new TypeError(`${key} 必须为数组`);
            }
        }
        this.initOptions = { ...config };

        // 初始化生命周期管理器
        this.lifecycleManager = new LifecycleManager();

        // 初始化场景管理器
        this.sceneManager = new SceneManager({
            helpers: config.helpers,
            shadows: config.shadows,
        });

        // 初始化相机控制器
        const containerSize = this.getContainerSize();
        this.cameraController = new CameraController({
            containerSize,
            controls: config.controls,
            showCameraHelper: config.helpers?.includes("camera"),
        });

        // 初始化渲染引擎
        this.renderEngine = new RenderEngine({
            container: config.container,
            pixelRatio: config.pixelRatio,
            renderer: config.renderer,
            antialias: config.antialias,
            gtao: config.gtao,
            interactionCulling: config.interactionCulling,
        });
    }

    /**
     * 设置尺寸自适应监听
     */
    private setupAutoResize(): void {
        this.resizeManager = new ResizeManager(
            this.container,
            (width, height) => {
                // 更新相机尺寸
                this.cameraController.updateSize(width, height);
                // 更新渲染器尺寸
                this.renderEngine.setSize(width, height);
                this.invalidate();
            },
        );
        this.resizeManager.start();
    }

    /**
     * 初始化应用
     *
     * 创建场景、相机、渲染器与控制器，启用尺寸自适应并启动渲染循环。
     *
     * @returns this，支持链式调用
     */
    public init(): this {
        if (this.lifecycleManager.isInitialized()) {
            return this;
        }

        const config = this.initOptions;

        // 初始化场景
        const renderer = this.renderEngine.createRenderer();
        this.sceneManager.createScene(renderer.capabilities.maxTextureSize);

        // 初始化相机
        if (!config.camera) {
            this.cameraController.createCamera();
        } else {
            this.cameraController.camera = config.camera;
        }

        // 先按当前容器应用尺寸与像素比，不依赖 ResizeObserver 首次回调时机。
        {
            const size = this.getContainerSize();
            this.renderEngine.setSize(size.width, size.height);
        }

        // 初始化控制器
        if (this.cameraController.getEnableControls() && this.renderer) {
            this.cameraController.createControls(this.renderer.domElement);
        }

        if (this.scene) {
            this.cameraController.mountCameraHelper(this.scene);
        }

        // 启用尺寸自适应
        this.setupAutoResize();

        // 初始化动画管理器
        this.animationManager = new AnimationManager(
            this.renderEngine,
            this.cameraController,
            () => this.scene,
            () => this.camera,
            this.stats,
            config,
        );

        // Stats 按需加载，避免内核静态依赖 three/addons
        if (config.performance?.includes("stats") && this.renderer) {
            this.mountStats();
        }

        if (config.performance?.includes("panel") && this.renderer) {
            this.performancePanel = new PerformancePanel();
            this.performancePanel.mount();
            this.animationManager.setPerformancePanel(this.performancePanel);
        }

        this.lifecycleManager.setInitialized(true);
        void this.loadEnvironment(config);

        // 启动渲染循环
        this.animate();

        return this;
    }

    /** 异步加载 HDR；Three.js 对等距柱状环境贴图自动执行 PMREM 预过滤。 */
    private async loadEnvironment(config: TthreeConfig): Promise<void> {
        const scene = this.scene;
        const { environment } = config;
        if (!scene || environment?.enabled === false) return;
        const defaults = SCENE_DEFAULTS.ENVIRONMENT;
        const url = environment?.url ?? defaults.url;
        try {
            const { HDRLoader } =
                await import("three/addons/loaders/HDRLoader.js");
            if (scene !== this.scene) return;
            const texture = await new HDRLoader().loadAsync(url);
            if (scene !== this.scene) {
                texture.dispose();
                return;
            }
            texture.mapping = EquirectangularReflectionMapping;
            scene.environment = texture;
            scene.environmentIntensity =
                environment?.intensity ?? defaults.intensity;
            if (url === defaults.url && scene.environmentIntensity > 0) {
                this.sceneManager.applySkyLighting();
            }
            if (environment?.background) scene.background = texture;
            this.addDisposer(() => texture.dispose());
            this.invalidate();
        } catch (error) {
            if (scene === this.scene) {
                console.warn(
                    "[Tthree] HDR 加载失败，保留原有灯光：",
                    url,
                    error,
                );
            }
        }
    }

    /**
     * 按需挂载 Stats。动态导入完成时如果应用已销毁，则不再插入 DOM。
     */
    private mountStats(): void {
        const mountId = ++this.statsMountId;

        void import("three/addons/libs/stats.module.js").then(
            ({ default: Stats }) => {
                if (
                    mountId !== this.statsMountId ||
                    !this.lifecycleManager.isInitialized()
                ) {
                    return;
                }

                this.stats = new Stats();
                document.body.appendChild(this.stats.dom);
                this.animationManager?.setStats(this.stats);
            },
        );
    }

    /**
     * 一键启动：初始化 + 开始渲染循环。
     *
     * @remarks
     * 常见页面只需要调用 {@link Tthree.init} 即可（init 内部会自动启动渲染循环）。
     *
     * @deprecated 请直接使用 {@link Tthree.init}
     */
    public start(): this {
        this.init();
        return this;
    }

    /**
     * 获取场景实例
     *
     * @returns 场景实例
     */
    public get scene() {
        return this.sceneManager?.scene;
    }

    /**
     * 获取相机实例
     *
     * @returns 透视相机实例
     */
    public get camera() {
        return this.cameraController?.camera;
    }

    /**
     * 获取渲染器实例
     *
     * @returns WebGL 渲染器实例
     */
    public get renderer() {
        return this.renderEngine?.renderer;
    }

    /**
     * 获取轨道控制器实例
     *
     * @returns OrbitControls 实例
     */
    public get controls() {
        return this.cameraController?.controls;
    }

    /**
     * 获取应用运行状态
     *
     * @returns 是否正在运行
     */
    public getIsRunning(): boolean {
        return this.renderEngine.getIsRunning();
    }

    /**
     * 获取容器元素
     *
     * @returns 挂载容器 DOM 元素
     */
    public getContainer(): HTMLElement {
        return this.container;
    }

    /**
     * 向场景添加网格对象
     *
     * 未初始化时会自动调用 {@link Tthree.init}。
     *
     * @param mesh - 要添加的网格对象
     * @example
     * ```typescript
     * const app = new Tthree({
     *   container: el
     * });
     *
     * // 添加网格
     * app.addMesh(mesh);
     * ```
     */
    public addMesh(mesh: Mesh): void {
        if (!this.lifecycleManager.isInitialized()) {
            this.init();
        }

        this.sceneManager.addMesh(mesh);
    }

    /**
     * 获取容器尺寸
     *
     * @returns 容器宽度和高度
     */
    public getContainerSize(): { width: number; height: number } {
        if (this.resizeManager) {
            return this.resizeManager.getContainerSize();
        }
        // 初始化前尚无 ResizeManager，直接读 DOM
        const rect = this.container.getBoundingClientRect();
        return {
            width: rect.width,
            height: rect.height,
        };
    }

    /**
     * 获取或创建资源加载管理器（惰性创建）
     *
     * @returns 资源加载管理器实例
     */
    private getAssetLoadManager(): AssetLoadManager {
        if (!this.assetLoadManager) {
            this.assetLoadManager = new AssetLoadManager(
                this.initOptions,
                () => this.scene,
            );
        }
        return this.assetLoadManager;
    }

    /**
     * 加载 GLTF/GLB 模型
     *
     * 未初始化时会自动 init；内置错误处理，失败返回 null。
     *
     * @param url - 模型文件 URL
     * @param autoAddToScene - 是否自动添加到场景（默认 true）
     * @returns 加载结果，失败时返回 null
     * @example
     * ```typescript
     * // 基础使用（无需 try-catch）
     * const app = new Tthree({ container: el });
     * app.init();
     * await app.loadModel('/models/character.glb');
     *
     * // 带错误处理
     * const app = new Tthree({
     *   container: el,
     *   onLoadError: (url, error) => {
     *     console.error('加载失败:', url, error);
     *   }
     * });
     * await app.loadModel('/models/character.glb');
     * ```
     */
    public async loadModel(
        url: string,
        autoAddToScene: boolean = true,
    ): Promise<ModelLoadResult | null> {
        // 确保已初始化
        if (!this.lifecycleManager.isInitialized()) {
            this.init();
        }

        const manager = this.getAssetLoadManager();
        const result = await manager.loadModel(url, autoAddToScene);
        if (result && autoAddToScene) {
            this.performancePanel?.trackModel(result);
            this.sceneManager.noteShadowContent(result.model);
            this.invalidate();
        }
        return result;
    }

    /**
     * 批量加载多个模型
     *
     * 部分失败不影响其余模型；成功项可按需自动入景。
     *
     * @param urls - 模型文件 URL 数组
     * @param autoAddToScene - 是否自动添加到场景（默认 true）
     * @returns Promise<ModelLoadResult[]> 成功加载的模型结果数组
     *
     * @example
     * ```typescript
     * const app = new Tthree({ container: el });
     * app.init();
     *
     * // 批量加载，即使部分失败也不会中断
     * await app.loadModels([
     *   '/models/model1.glb',
     *   '/models/model2.glb',
     *   '/models/model3.glb'
     * ]);
     * ```
     */
    public async loadModels(
        urls: string[],
        autoAddToScene: boolean = true,
    ): Promise<ModelLoadResult[]> {
        // 确保已初始化
        if (!this.lifecycleManager.isInitialized()) {
            this.init();
        }

        const manager = this.getAssetLoadManager();
        const results = await manager.loadModels(urls, autoAddToScene);
        if (autoAddToScene && results.length) {
            for (const result of results)
                this.performancePanel?.trackModel(result);
            this.sceneManager.noteShadowContent(
                ...results.map((result) => result.model),
            );
            this.invalidate();
        }
        return results;
    }

    /**
     * 启动渲染循环（内部方法）
     *
     * @remarks
     * 外部调用请使用 {@link Tthree.init}，该方法会在初始化完成后自动启动渲染循环。
     */
    private animate(): void {
        if (!this.animationManager) {
            throw new Error("动画管理器未初始化");
        }
        this.animationManager.start();
    }

    /** 设置固定渲染像素比并请求重绘，无需重建场景。 */
    public setPixelRatio(pixelRatio: number): this {
        this.renderEngine.setPixelRatio(pixelRatio);
        return this.invalidate();
    }

    /** 直接修改模型、轨迹或告警材质后请求重绘。同一帧内多次调用只绘制一次。 */
    public invalidate(): this {
        this.animationManager?.invalidate();
        return this;
    }

    /**
     * 请求下一帧重算阴影贴图并重绘。
     * 静态场景加载后会自动冻结；小车移动、设备位姿变化时再调用。
     */
    public updateShadows(): this {
        if (this.sceneManager.updateShadows()) {
            this.invalidate();
        }
        return this;
    }

    /**
     * 将相机取景到指定对象，适用于单体模型预览。
     *
     * @param object - 需要完整显示的对象
     * @param padding - 取景留白系数，默认 1.35
     */
    public fitCameraToObject(
        object: Object3D,
        padding: number = CAMERA_DEFAULTS.FIT_PADDING,
    ): this {
        const camera = this.camera;
        if (!camera) return this;

        object.updateWorldMatrix(true, true);
        const bounds = new Box3().setFromObject(object);
        if (bounds.isEmpty()) return this;

        const center = bounds.getCenter(new Vector3());
        const size = bounds.getSize(new Vector3());
        const radius =
            Math.max(size.length() * 0.5, 0.01) * Math.max(padding, 1);
        const halfFov = (camera.fov * Math.PI) / 360;
        const distance = radius / Math.sin(halfFov);

        camera.position.set(
            center.x + distance * 0.45,
            center.y + distance * 0.3,
            center.z + distance,
        );
        camera.near = Math.max(distance / 1000, 0.001);
        camera.far = Math.max(distance * 10, camera.near + 1);
        camera.lookAt(center);
        camera.updateProjectionMatrix();

        if (this.controls) {
            this.controls.target.copy(center);
            this.controls.update();
        }

        this.invalidate();
        return this;
    }

    /**
     * 注册帧更新回调
     *
     * 动画结束后应移除；画面未变时可返回 false 跳过绘制。
     *
     * @param updater - 每帧回调，参数为 (deltaTime, elapsedTime)
     * @returns this，支持链式调用
     */
    public addFrameUpdater(updater: (dt: number, t: number) => unknown): this {
        if (!this.animationManager) {
            throw new Error("动画管理器未初始化，请先调用 init()");
        }
        this.animationManager.addFrameUpdater(updater);
        return this;
    }

    /**
     * 注册一个在 {@link Tthree.dispose} 时执行的清理函数
     *
     * @remarks
     * 用于把扩展模块的清理逻辑挂到 app 的生命周期里。
     */
    public addDisposer(disposer: () => void): this {
        this.lifecycleManager.addDisposer(disposer);
        return this;
    }

    /**
     * 移除帧更新回调
     *
     * @param updater - 要移除的回调函数
     * @returns this，支持链式调用
     */
    public removeFrameUpdater(updater: (dt: number, t: number) => void): this {
        if (this.animationManager) {
            this.animationManager.removeFrameUpdater(updater);
        }
        return this;
    }

    /**
     * 清空所有帧更新回调
     *
     * @returns this，支持链式调用
     */
    public clearFrameUpdaters(): this {
        if (this.animationManager) {
            this.animationManager.clearFrameUpdaters();
        }
        return this;
    }

    /**
     * 停止应用和动画循环
     *
     * @returns this，支持链式调用
     */
    public stop(): this {
        if (this.animationManager) {
            this.animationManager.stop();
        } else {
            this.renderEngine.stop();
        }
        return this;
    }

    /**
     * 释放应用占用的所有资源
     */
    public dispose(): void {
        this.lifecycleManager.setInitialized(false);
        this.statsMountId += 1;

        this.stop();

        // 先执行外部扩展的清理，再释放内部管理器
        this.lifecycleManager.dispose();

        // 释放动画管理器
        if (this.animationManager) {
            this.animationManager.dispose();
            this.animationManager = undefined;
        }

        // 释放尺寸管理器
        if (this.resizeManager) {
            this.resizeManager.dispose();
            this.resizeManager = undefined;
        }

        // 释放资源加载管理器
        if (this.assetLoadManager) {
            this.assetLoadManager.dispose();
            this.assetLoadManager = undefined;
        }

        // 销毁 Stats
        if (this.stats) {
            this.stats.dom.remove();
            this.stats = undefined;
        }

        if (this.performancePanel) {
            this.performancePanel.dispose();
            this.performancePanel = undefined;
        }

        // 释放核心模块
        this.renderEngine.dispose();
        this.sceneManager.dispose();
        this.cameraController.dispose();
    }
}
