import type { Scene, PerspectiveCamera } from "three";
import type { TthreeConfig } from "../core/interface";
import type { RenderEngine } from "../core/RenderEngine";
import type { CameraController } from "../core/CameraController";
import type { PerformancePanel } from "../core/PerformancePanel";
import type Stats from "three/addons/libs/stats.module.js";

/**
 * 动画管理器
 *
 * 负责管理渲染循环、帧更新回调和时间数据
 */
export class AnimationManager {
    /** 渲染引擎引用 */
    private renderEngine: RenderEngine;

    /** 相机控制器引用 */
    private cameraController: CameraController;

    /** Stats 性能监测引用 */
    private stats: Stats | undefined;

    /** 性能面板引用 */
    private performancePanel: PerformancePanel | undefined;

    /** 帧时间数据 */
    private deltaTime: number = 0;
    private elapsedTime: number = 0;

    /** 帧更新回调列表 */
    private frameUpdaters: Array<(dt: number, t: number) => unknown> = [];

    private dirty = true;
    private readonly animationInterval: number;
    private animationBudget = 0;
    private pendingAnimationFrame = false;

    private visibilityDocument?: Document;
    private readonly onVisibilityResume?: TthreeConfig["onVisibilityResume"];
    private resumeController?: AbortController;

    private readonly handleVisibilityChange = async (): Promise<void> => {
        this.resumeController?.abort();
        if (this.visibilityDocument?.visibilityState !== "visible") return;

        // 先展示后台收到的状态，不等待网络请求。
        this.invalidate();
        if (!this.onVisibilityResume) return;

        const controller = new AbortController();
        this.resumeController = controller;
        try {
            await this.onVisibilityResume(controller.signal);
            if (!controller.signal.aborted) this.invalidate();
        } catch (error) {
            if (!controller.signal.aborted) {
                console.error("页面恢复后同步业务状态失败", error);
            }
        } finally {
            if (this.resumeController === controller)
                this.resumeController = undefined;
        }
    };

    /** 合并本轮绘制前的所有更新，包括控制器阻尼和异步模型加载。 */
    public readonly invalidate = (): void => {
        this.dirty = true;
    };

    /** 获取场景的回调 */
    private getScene: () => Scene | undefined;

    /** 获取相机的回调 */
    private getCamera: () => PerspectiveCamera | undefined;

    /**
     * 创建动画管理器实例
     *
     * @param renderEngine - 渲染引擎实例
     * @param cameraController - 相机控制器实例
     * @param getScene - 获取场景的函数
     * @param getCamera - 获取相机的函数
     * @param stats - Stats 实例（可选）
     * @param options - 业务动画帧率与页面恢复同步回调
     */
    constructor(
        renderEngine: RenderEngine,
        cameraController: CameraController,
        getScene: () => Scene | undefined,
        getCamera: () => PerspectiveCamera | undefined,
        stats?: Stats,
        options: Pick<TthreeConfig, "animationFPS" | "onVisibilityResume"> = {},
    ) {
        this.renderEngine = renderEngine;
        this.cameraController = cameraController;
        this.getScene = getScene;
        this.getCamera = getCamera;
        this.onVisibilityResume = options.onVisibilityResume;
        const fps = options.animationFPS ?? 30;
        this.animationInterval =
            1 / (Number.isFinite(fps) && fps > 0 ? fps : 30);
        this.stats = stats;
    }

    /**
     * 设置 Stats 实例
     *
     * @param stats - Stats 实例
     */
    public setStats(stats: Stats | undefined): void {
        this.stats = stats;
    }

    /**
     * 设置性能面板。渲染完成后由它记录这一帧。
     *
     * @param panel - 性能面板实例
     */
    public setPerformancePanel(panel: PerformancePanel | undefined): void {
        this.performancePanel = panel;
    }

    /**
     * 获取当前帧的 deltaTime
     *
     * @returns 当前帧的时间间隔（秒）
     */
    public getDeltaTime(): number {
        return this.deltaTime;
    }

    /**
     * 获取累计运行时间
     *
     * @returns 累计运行时间（秒）
     */
    public getElapsedTime(): number {
        return this.elapsedTime;
    }

    /**
     * 启动渲染循环
     */
    public start(): void {
        // 避免重复启动
        if (this.renderEngine.getIsRunning()) {
            return;
        }

        const scene = this.getScene();
        const camera = this.getCamera();

        if (!scene || !camera) {
            throw new Error("场景或相机未初始化，无法启动渲染循环");
        }

        this.visibilityDocument =
            this.renderEngine.renderer?.domElement.ownerDocument;
        this.visibilityDocument?.addEventListener(
            "visibilitychange",
            this.handleVisibilityChange,
        );
        this.invalidate();
        this.cameraController.controls?.addEventListener(
            "change",
            this.invalidate,
        );
        scene.addEventListener("childadded", this.invalidate);
        scene.addEventListener("childremoved", this.invalidate);
        this.renderEngine.renderer?.domElement.addEventListener(
            "webglcontextrestored",
            this.invalidate,
        );
        this.renderEngine.start(() => this.renderFrame());
    }

    /**
     * 渲染帧（内部方法）
     */
    private renderFrame(): void {
        if (this.visibilityDocument?.hidden) return;

        const scene = this.getScene();
        const camera = this.getCamera();

        if (!scene || !camera) {
            return;
        }

        // 更新时间数据
        const timeData = this.renderEngine.getTimeData();
        this.deltaTime = timeData.deltaTime;
        this.elapsedTime = timeData.elapsedTime;

        // 更新控制器
        this.cameraController.update();

        // 保留原有回调频率和 dt，只限制 GPU 绘制频率。旧回调没有返回值时视为动画中。
        let animating = false;
        for (const updater of this.frameUpdaters) {
            if (updater(this.deltaTime, this.elapsedTime) !== false) {
                animating = true;
            }
        }

        const rendered = this.shouldRender(animating);
        if (rendered) {
            this.dirty = false;
            this.renderEngine.render(scene, camera);
            this.stats?.update();
        }
        const renderer = this.renderEngine.renderer;
        if (renderer) {
            this.performancePanel?.update(renderer, rendered, scene, camera);
        }
    }

    private shouldRender(animating: boolean): boolean {
        if (this.dirty || !animating) {
            // 常驻回调从运动转为静止时，补画上一轮被限帧跳过的最终位置。
            const draw = this.dirty || this.pendingAnimationFrame;
            this.pendingAnimationFrame = false;
            this.animationBudget = 0;
            return draw;
        }

        this.animationBudget += this.deltaTime;
        this.pendingAnimationFrame =
            this.animationBudget + 1e-6 < this.animationInterval;
        if (this.pendingAnimationFrame) return false;
        // 保留刷新周期余量，长时间切到后台后不补绘积压帧。
        this.animationBudget =
            Math.max(0, this.animationBudget - this.animationInterval) %
            this.animationInterval;
        return true;
    }

    /**
     * 注册帧更新回调
     *
     * 用于需要每帧更新的扩展模块
     *
     * @param updater - 每帧调用的回调函数，参数为 (deltaTime, elapsedTime)
     *
     * @example
     * ```typescript
     * animationManager.addFrameUpdater((delta) => mixer.update(delta));
     * ```
     */
    public addFrameUpdater(updater: (dt: number, t: number) => unknown): void {
        if (!this.frameUpdaters.includes(updater)) {
            this.frameUpdaters.push(updater);
        }
    }

    /**
     * 移除帧更新回调
     *
     * @param updater - 要移除的回调函数
     */
    public removeFrameUpdater(updater: (dt: number, t: number) => void): void {
        // 动画可能在限帧间隔内结束，确保最终位置可见。
        if (this.frameUpdaters.includes(updater)) {
            this.frameUpdaters = this.frameUpdaters.filter(
                (item) => item !== updater,
            );
            this.invalidate();
        }
    }

    /**
     * 清空所有帧更新回调
     */
    public clearFrameUpdaters(): void {
        if (this.frameUpdaters.length) this.invalidate();
        this.frameUpdaters = [];
    }

    /**
     * 停止渲染循环
     */
    public stop(): void {
        this.visibilityDocument?.removeEventListener(
            "visibilitychange",
            this.handleVisibilityChange,
        );
        this.visibilityDocument = undefined;
        this.resumeController?.abort();
        this.resumeController = undefined;
        this.cameraController.controls?.removeEventListener(
            "change",
            this.invalidate,
        );
        const scene = this.getScene();
        scene?.removeEventListener("childadded", this.invalidate);
        scene?.removeEventListener("childremoved", this.invalidate);
        this.renderEngine.renderer?.domElement.removeEventListener(
            "webglcontextrestored",
            this.invalidate,
        );
        this.renderEngine.stop();
    }

    /**
     * 释放资源
     */
    public dispose(): void {
        this.clearFrameUpdaters();
        this.performancePanel = undefined;
        this.stats = undefined;
        this.stop();
    }
}
