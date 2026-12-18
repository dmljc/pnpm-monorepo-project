import { Mesh, type Object3D } from "three";
import { CAMERA_DEFAULTS } from "../config/defaults";
import type Stats from "three/addons/libs/stats.module.js";
import { RenderEngine } from "./RenderEngine";
import { SceneManager } from "./SceneManager";
import { CameraController } from "./CameraController";
import { LoadProgressTracker } from "../loaders/LoadProgressTracker";
import type {
    LoadModelOptions,
    LoadModelsOptions,
    TthreeConfig,
} from "./interface";
import type { ModelLoadResult } from "../loaders/ModelLoader";
import { LifecycleManager } from "../managers/LifecycleManager";
import { ResizeManager } from "../managers/ResizeManager";
import { AnimationManager } from "../managers/AnimationManager";
import { AssetLoadManager } from "../managers/AssetLoadManager";
import { PerformanceManager } from "../managers/PerformanceManager";
import { loadEnvironment } from "../managers/loadEnvironment";
import { validateOptions } from "../config/validators";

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
 *     releaseGeometryCpu: false, // 默认保留顶点数据，支持射线拾取和上下文恢复。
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
 *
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

    private readonly monitors = new PerformanceManager();

    /** Stats 性能监测实例 */
    public get stats(): Stats | undefined {
        return this.monitors.stats;
    }

    /** 挂载容器 */
    private container: HTMLElement;

    /** 显式初始化时使用的配置 */
    private readonly initOptions: TthreeConfig;

    /**
     * 创建 Tthree 实例。构造函数不启动渲染，容器挂载后请显式调用 init()。
     *
     * @param config - 应用配置选项
     */
    constructor(config: TthreeConfig) {
        this.container = config.container;
        validateOptions(config);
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
     * 请在容器挂载后主动调用，创建场景、相机、渲染器与控制器并启动渲染循环。重复调用不会重新初始化；暂停后请用 start() 恢复。
     *
     * @returns this，支持链式调用
     */
    public init(): this {
        if (this.isInitialized) {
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

        this.cameraController.saveInitialView();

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

        this.monitors.mount(config.performance, this.animationManager);
        this.lifecycleManager.setInitialized(true);
        void loadEnvironment(
            this.sceneManager,
            config.environment,
            this.lifecycleManager,
            () => this.invalidate(),
        );

        // 启动渲染循环
        this.animationManager.start();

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

    private requireInitialized(): AnimationManager {
        if (!this.isInitialized || !this.animationManager) {
            throw new Error("Tthree 未初始化，请先调用 app.init()");
        }
        return this.animationManager;
    }

    /** 应用是否已初始化。stop() 不销毁场景，dispose() 后恢复为 false。 */
    public get isInitialized(): boolean {
        return this.lifecycleManager.isInitialized();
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
     * 使用前请先调用 {@link Tthree.init}。
     *
     * @param mesh - 要添加的网格对象
     * @example
     * ```typescript
     * const app = new Tthree({
     *   container: el
     * });
     * app.init();
     *
     * // 添加网格
     * app.addMesh(mesh);
     * ```
     */
    public addMesh(mesh: Mesh): void {
        this.requireInitialized();
        this.sceneManager.addMesh(mesh);
    }

    /** 移除 addMesh 添加的网格。几何、材质和纹理由调用方管理，可重新添加。 */
    public removeMesh(mesh: Mesh): boolean {
        if (!this.scene || mesh.parent !== this.scene) return false;
        this.sceneManager.removeMesh(mesh);
        this.invalidate();
        return true;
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
                () => {
                    this.sceneManager.refreshShadowContent();
                    this.invalidate();
                },
            );
        }
        return this.assetLoadManager;
    }

    /**
     * 加载 GLTF/GLB 模型
     *
     * 请先调用 init()，否则 Promise 将被拒绝。模型加载失败时返回 null。
     *
     * @param url - 模型文件 URL
     * @param options - 单次加载配置，兼容原布尔参数（是否自动入景）。
     * @returns 实例准备好并按需入景后返回，不等待绘制；失败时返回 null。
     * @example
     * ```typescript
     * const app = new Tthree({ container: el });
     * app.init();
     * await app.loadModel('/models/character.glb', {
     *     onProgress: ({ stage, progress }) => console.log(stage, progress),
     * });
     * ```
     */
    public async loadModel(
        url: string,
        options: boolean | LoadModelOptions = true,
    ): Promise<ModelLoadResult | null> {
        this.requireInitialized();
        const config =
            typeof options === "boolean"
                ? { autoAddToScene: options }
                : options;
        const { autoAddToScene = true } = config;
        const manager = this.getAssetLoadManager();
        const tracker =
            config.onProgress || config.onError
                ? new LoadProgressTracker(
                      url,
                      config,
                      () => manager === this.assetLoadManager,
                  )
                : undefined;
        tracker?.enter("loading");
        const result = await manager.loadModel(url, autoAddToScene, tracker);
        if (
            !result ||
            manager !== this.assetLoadManager ||
            !manager.hasModel(result.model)
        )
            return null;
        if (!autoAddToScene) {
            tracker?.enter("complete");
            return result;
        }
        this.monitors.panel?.trackModel(result);
        this.sceneManager.noteShadowContent(result.model);
        this.fitLoadedModels(manager, [result], config);
        this.invalidate();
        if (config.onProgress && tracker) {
            this.afterNextRender(() => {
                if (manager.hasModel(result.model)) tracker.enter("complete");
            });
            tracker.enter("rendering");
        }
        return result;
    }

    /**
     * 批量加载多个模型
     *
     * 请先调用 init()，否则 Promise 将被拒绝。部分失败不影响其余模型；成功项可按需自动入景。
     *
     * @param urls - 模型文件 URL 数组
     * @param options - 入景和取景配置，布尔值表示是否自动入景。
     * @returns 成功加载的模型结果数组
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
        options: boolean | LoadModelsOptions = true,
    ): Promise<ModelLoadResult[]> {
        this.requireInitialized();
        const manager = this.getAssetLoadManager();
        const config =
            typeof options === "boolean"
                ? { autoAddToScene: options }
                : options;
        const { autoAddToScene = true } = config;
        const loaded = await manager.loadModels(urls, autoAddToScene);
        const results = loaded.filter(({ model }) => manager.hasModel(model));
        if (manager !== this.assetLoadManager) return [];
        if (autoAddToScene && results.length) {
            for (const result of results)
                this.monitors.panel?.trackModel(result);
            this.sceneManager.noteShadowContent(
                ...results.map((result) => result.model),
            );
            this.fitLoadedModels(manager, results, config);
            this.invalidate();
        }
        return results;
    }

    private fitLoadedModels(
        manager: AssetLoadManager,
        results: ModelLoadResult[],
        { fitCamera, padding = CAMERA_DEFAULTS.FIT_PADDING }: LoadModelsOptions,
    ): void {
        if (fitCamera === false) return;
        // 以实际入景顺序为准，避免并发请求重复调整视角。
        const first = manager.firstSceneModel();
        const initial =
            !this.initOptions.camera && first && results.includes(first);
        if (!fitCamera && !initial) return;
        this.cameraController.fitToObject(
            results.map(({ model }) => model),
            padding,
        );
        if (initial) this.cameraController.saveInitialView();
    }

    /**
     * 移除本应用加载的实例，接受加载结果或其 model 根节点。重复移除返回 false。
     * 同一 URL 的最后一个实例移除后释放模板缓存，不影响其他实例。
     */
    public removeModel(target: ModelLoadResult | Object3D): boolean {
        return this.assetLoadManager?.removeModel(target) ?? false;
    }

    /** 清理当前场景内已加载的模型，返回移除数量。保留自定义网格和未入景的预加载实例，不取消在途请求。 */
    public clearModels(): number {
        return this.assetLoadManager?.clearModels() ?? 0;
    }

    /** 恢复首批自动取景后的视角，未自动取景时恢复初始化视角。 */
    public resetCamera(): this {
        this.cameraController.resetView();
        return this.invalidate();
    }

    /** 在 stop() 后恢复绘制，保留场景和帧回调。首次启动请调用 init()。 */
    public start(): this {
        this.requireInitialized().start();
        return this;
    }

    /** 设置固定渲染像素比并请求重绘，无需重建场景。 */
    public setPixelRatio(pixelRatio: number): this {
        this.renderEngine.setPixelRatio(pixelRatio);
        return this.invalidate();
    }

    /**
     * 请求重绘，在下一次场景及后处理绘制提交后回调一次。销毁时取消。
     *
     * 请先调用 init()，未初始化时抛出错误。暂停期间注册的回调将在恢复绘制后执行。
     */
    public afterNextRender(callback: () => void): this {
        this.requireInitialized().afterNextRender(callback);
        return this;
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
     * @param padding - 取景留白系数，默认 `1.2`
     */
    public fitCameraToObject(
        object: Object3D,
        padding: number = CAMERA_DEFAULTS.FIT_PADDING,
    ): this {
        this.cameraController.fitToObject(object, padding);
        this.invalidate();
        return this;
    }

    /**
     * 注册帧更新回调
     *
     * 请先调用 init()，未初始化时抛出错误。动画结束后应移除回调；画面未变时可返回 false 跳过绘制。
     *
     * @param updater - 每帧回调，参数为 (deltaTime, elapsedTime)
     * @returns this，支持链式调用
     */
    public addFrameUpdater(updater: (dt: number, t: number) => unknown): this {
        this.requireInitialized().addFrameUpdater(updater);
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

        this.monitors.dispose();

        // 释放核心模块
        this.cameraController.dispose();
        this.sceneManager.dispose();
        this.renderEngine.dispose();
    }
}
