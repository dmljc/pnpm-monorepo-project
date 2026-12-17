import { INTERACTION_DEFAULTS } from "../config/defaults";
import { notify } from "../utils/notify";
import { InteractionBudget } from "../core/InteractionBudget";
import { watchVisibility } from "./LifecycleManager";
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

    /** 当前帧间隔（秒） */
    private deltaTime: number = 0;

    /** 累计运行时间（秒） */
    private elapsedTime: number = 0;

    /** 帧更新回调列表 */
    private frameUpdaters: Array<(dt: number, t: number) => unknown> = [];

    /** 是否需要在本帧提交绘制 */
    private dirty = true;
    private readonly afterRender: Array<() => void> = [];

    public afterNextRender(callback: () => void): void {
        this.afterRender.push(callback);
        this.invalidate();
    }

    /** 页面恢复可见时的业务同步回调 */
    private readonly onVisibilityResume?: TthreeConfig["onVisibilityResume"];

    /** 取消页面可见性监听 */
    private stopWatchingVisibility?: () => void;

    private readonly budget = new InteractionBudget();
    private interacting = false;
    private readonly onStart = (): void => {
        this.interacting = true;
    };
    private readonly onEnd = (): void => {
        this.interacting = false;
        if (this.restoreQualityAt) this.deferQuality();
    };

    /** 等待输入结束且阻尼停稳，避免慢帧间隙反复触发补绘。 */
    private deferQuality(): void {
        this.restoreQualityAt =
            performance.now() + INTERACTION_DEFAULTS.RESTORE_DELAY_MS;
    }

    private restoreQualityAt = 0;
    private cameraChanged = false;

    /** 相机变化时标记脏帧并通知性能面板 */
    private readonly onCameraChange = (): void => {
        this.cameraChanged = true;
        if (this.renderEngine.needsQualityRestore) {
            this.deferQuality();
        }
        this.performancePanel?.noteCameraChange();
        this.invalidate();
    };

    /**
     * 请求下一帧重绘
     *
     * @remarks
     * 合并本轮绘制前的所有更新（控制器阻尼、异步加载等），同一帧多次调用只绘制一次
     */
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
     * @param stats - Stats 实例
     * @param options - 页面恢复同步回调
     */
    constructor(
        renderEngine: RenderEngine,
        cameraController: CameraController,
        getScene: () => Scene | undefined,
        getCamera: () => PerspectiveCamera | undefined,
        stats?: Stats,
        options: Pick<TthreeConfig, "onVisibilityResume"> = {},
    ) {
        this.renderEngine = renderEngine;
        this.cameraController = cameraController;
        this.getScene = getScene;
        this.getCamera = getCamera;
        this.onVisibilityResume = options.onVisibilityResume;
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
     *
     * @remarks
     * 已在运行时直接返回，避免重复绑定监听与循环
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

        const doc = this.renderEngine.renderer?.domElement.ownerDocument;
        if (doc) {
            this.stopWatchingVisibility = watchVisibility(
                doc,
                this.invalidate,
                this.onVisibilityResume,
            );
        }
        this.invalidate();
        this.cameraController.controls?.addEventListener("start", this.onStart);
        this.cameraController.controls?.addEventListener("end", this.onEnd);
        this.cameraController.controls?.addEventListener(
            "change",
            this.onCameraChange,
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
     * 执行单帧更新与按需绘制
     */
    private renderFrame(): void {
        // 页面隐藏时跳过，节省 GPU
        if (this.renderEngine.renderer?.domElement.ownerDocument.hidden) return;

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

        // 只有显式返回 false 才表示本次更新无需绘制
        let animating = false;
        for (const updater of this.frameUpdaters) {
            if (updater(this.deltaTime, this.elapsedTime) !== false) {
                animating = true;
                this.invalidate();
            }
        }

        if (
            !this.interacting &&
            this.restoreQualityAt &&
            performance.now() >= this.restoreQualityAt
        ) {
            this.restoreQualityAt = 0;
            this.invalidate();
        }

        if (this.performancePanel) this.budget.pollGPU();
        const rendered = this.dirty;
        if (rendered) {
            this.dirty = false;
            const renderer = this.renderEngine.renderer;
            const moving = this.restoreQualityAt !== 0;
            const sample = this.cameraChanged && !!this.performancePanel;
            this.cameraChanged = false;
            if (renderer && sample) this.budget.beginFrame(renderer);
            try {
                this.renderEngine.render(scene, camera, moving);
            } finally {
                if (renderer && sample) this.budget.endFrame();
                this.performancePanel?.endFrame();
            }
            this.stats?.update();
            if (
                renderer &&
                this.afterRender.length &&
                !renderer.getContext().isContextLost()
            ) {
                // 回调里新注册的任务留到下一次绘制。
                for (const callback of this.afterRender.splice(0)) {
                    void notify("afterNextRender", callback);
                }
            }
        }
        const renderer = this.renderEngine.renderer;
        if (renderer) {
            this.performancePanel?.update(
                renderer,
                rendered,
                scene,
                camera,
                animating,
                this.budget,
            );
        }
    }

    /**
     * 注册帧更新回调
     *
     * 供需要每帧推进的扩展模块使用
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
        this.frameUpdaters = this.frameUpdaters.filter(
            (item) => item !== updater,
        );
    }

    /**
     * 清空所有帧更新回调
     */
    public clearFrameUpdaters(): void {
        this.frameUpdaters = [];
    }

    /**
     * 停止渲染循环
     */
    public stop(): void {
        this.interacting = false;
        this.cameraChanged = false;
        this.restoreQualityAt = 0;
        this.stopWatchingVisibility?.();
        this.stopWatchingVisibility = undefined;
        this.cameraController.controls?.removeEventListener(
            "start",
            this.onStart,
        );
        this.cameraController.controls?.removeEventListener("end", this.onEnd);
        this.cameraController.controls?.removeEventListener(
            "change",
            this.onCameraChange,
        );
        const scene = this.getScene();
        scene?.removeEventListener("childadded", this.invalidate);
        scene?.removeEventListener("childremoved", this.invalidate);
        this.renderEngine.renderer?.domElement.removeEventListener(
            "webglcontextrestored",
            this.invalidate,
        );
        this.budget.dispose();
        this.renderEngine.stop();
    }

    /**
     * 释放资源
     */
    public dispose(): void {
        this.afterRender.length = 0;
        this.clearFrameUpdaters();
        this.performancePanel = undefined;
        this.stats = undefined;
        this.stop();
    }
}
