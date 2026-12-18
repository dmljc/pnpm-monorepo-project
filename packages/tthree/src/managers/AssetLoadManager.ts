import type { LoadProgressTracker } from "../loaders/LoadProgressTracker";
import { loadBatch } from "../loaders/loadBatch";
import type { Object3D, Scene } from "three";
import type { ModelLoader, ModelLoadResult } from "../loaders/ModelLoader";
import { enableObjectShadows } from "../utils";

/**
 * 资源加载配置
 */
export type AssetLoadConfig = import("../core/interface").ModelOptions;

/**
 * 资源加载管理器
 *
 * 在第一次加载模型时再引入 ModelLoader，避免内核静态依赖 GLTF / Draco。
 */
export class AssetLoadManager {
    /** 每次切换模型时递增，使上一页未完成的加载失效 */
    private modelVersion = 0;

    /** 当前页面的加载版本 */
    get version(): number {
        return this.modelVersion;
    }

    /**
     * 先使旧回调失效，再停止无用下载并释放已入景实例
     *
     * @param url - 新页面的模型地址
     * @returns 本次切换的版本号
     */
    beginSwitch(url: string): number {
        const version = ++this.modelVersion;
        this.modelLoader?.cancelPendingExcept(url);
        this.clearModels();
        return version;
    }

    /** 已加载模型，按场景节点索引 */
    private readonly models = new Map<Object3D, ModelLoadResult>();

    /** SDK 持有的实例、缓存模板和在途任务数，包含未入景的预加载实例 */
    get resourceCounts() {
        return {
            instances: this.models.size,
            cached: this.modelLoader?.getCacheSize() ?? 0,
            loading: this.modelLoader?.activeTaskCount ?? 0,
        };
    }

    /** 同一 URL 的存活实例数量 */
    private readonly counts = new Map<string, number>();

    /** 是否正在批量清空模型 */
    private clearing = false;

    /** 模型加载器实例 */
    private modelLoader: ModelLoader | undefined;

    /** 进行中的加载器创建过程 */
    private loaderPromise: Promise<ModelLoader> | undefined;

    /** 加载配置 */
    private config: AssetLoadConfig;

    /** 获取场景的回调 */
    private getScene: () => Scene | undefined;

    /** 管理器是否已销毁 */
    private disposed: boolean = false;

    /**
     * 创建资源加载管理器实例
     *
     * @param config - 加载配置
     * @param getScene - 获取场景的函数
     * @param onRemove - 移除实例后刷新阴影和画面
     */
    constructor(
        config: AssetLoadConfig,
        getScene: () => Scene | undefined,
        private readonly onRemove?: () => void,
    ) {
        this.config = config;
        this.getScene = getScene;
    }

    /**
     * 获取或创建模型加载器实例（惰性）
     *
     * @returns 模型加载器 Promise
     */
    private getModelLoader(): Promise<ModelLoader> {
        if (!this.loaderPromise) {
            this.loaderPromise = this.createModelLoader();
        }
        return this.loaderPromise;
    }

    /**
     * 动态导入并创建模型加载器
     *
     * @returns 新建的模型加载器
     */
    private async createModelLoader(): Promise<ModelLoader> {
        const { ModelLoader } = await import("../loaders/ModelLoader");
        if (this.disposed) {
            throw new Error("资源加载管理器已销毁");
        }

        const loader = new ModelLoader({
            draco: this.config.draco,
            releaseGeometryCpu: this.config.releaseGeometryCpu,
            onLoadStart: this.config.onLoadStart,
            onLoadProgress: this.config.onLoadProgress,
            onProcessProgress: this.config.onProcessProgress,
            onLoadComplete: this.config.onLoadComplete,
            // 资源错误可能同时导致模型加载失败。对业务只在 loadModel 的 catch 中通知一次。
            mergeMeshesByMaterial: this.config.mergeMeshesByMaterial,
        });

        this.modelLoader = loader;
        return loader;
    }

    /**
     * 加载 GLTF/GLB 3D 模型
     *
     * @param url - 模型文件的 URL
     * @param autoAddToScene - 是否自动添加到场景，默认 `true`
     * @param tracker - 本次调用的进度通知
     * @returns 加载结果，失败时返回 null
     */
    public async loadModel(
        url: string,
        autoAddToScene: boolean = true,
        tracker?: LoadProgressTracker,
    ): Promise<ModelLoadResult | null> {
        const version = this.version;
        try {
            if (this.disposed) {
                return null;
            }

            const loader = await this.getModelLoader();
            if (this.disposed || version !== this.version) {
                return null;
            }

            const result = await loader.loadModel(url, true, tracker?.report);
            tracker?.enter("preparing");
            if (this.disposed) {
                result.dispose();
                return null;
            }
            enableObjectShadows(result.model);
            this.track(result);

            // 先登记引用再移除过期结果，避免误释放同地址加载共享的模板。
            if (version !== this.version) {
                result.dispose();
                return null;
            }

            if (autoAddToScene) {
                const scene = this.getScene();
                if (scene) {
                    scene.add(result.model);
                }
            }

            return result;
        } catch (error) {
            if (this.disposed || version !== this.version) {
                return null;
            }

            const err =
                error instanceof Error
                    ? error
                    : new Error(`Failed to load model: ${url}`);

            tracker?.fail(err);
            if (this.disposed || version !== this.version) {
                return null;
            }
            if (this.config.onLoadError) {
                this.config.onLoadError(url, err);
            } else {
                console.error(`[AssetLoadManager] 模型加载失败: ${url}`, err);
            }

            return null;
        }
    }

    /**
     * 批量加载多个模型
     *
     * @param urls - 模型文件 URL 数组
     * @param autoAddToScene - 是否自动添加到场景，默认 `true`
     * @returns 成功加载的模型结果数组
     */
    public async loadModels(
        urls: string[],
        autoAddToScene: boolean = true,
    ): Promise<ModelLoadResult[]> {
        const version = this.version;
        return loadBatch(
            urls,
            (url) => this.loadModel(url, autoAddToScene),
            () => this.disposed || version !== this.version,
        );
    }

    /**
     * 跟踪模型实例，统一处理 dispose 与引用计数
     *
     * @param result - 模型加载结果
     * @returns void
     */
    private track(result: ModelLoadResult): void {
        const { model, url, dispose } = result;
        this.models.set(model, result);
        this.counts.set(url, (this.counts.get(url) ?? 0) + 1);
        result.dispose = () => {
            if (!this.models.delete(model)) {
                return;
            }

            const count = (this.counts.get(url) ?? 1) - 1;
            if (count) {
                this.counts.set(url, count);
            } else {
                this.counts.delete(url);
                this.modelLoader?.clearCache(url);
            }
            dispose();
            if (!this.clearing && !this.disposed) {
                this.onRemove?.();
            }
        };
    }

    /**
     * 按加载完成顺序查找首个仍在场景中的模型，跳过预加载实例
     *
     * @returns 首个已入景模型，未找到时返回 undefined
     */
    public firstSceneModel(): ModelLoadResult | undefined {
        const scene = this.getScene();
        if (!scene) {
            return;
        }

        for (const result of this.models.values()) {
            let node: Object3D | null = result.model;
            while (node) {
                if (node === scene) {
                    return result;
                }
                node = node.parent;
            }
        }
    }

    /**
     * 判断模型是否由本管理器跟踪
     *
     * @param model - 场景节点
     * @returns 是否存在
     */
    public hasModel(model: Object3D): boolean {
        return this.models.has(model);
    }

    /**
     * 移除模型实例
     *
     * @param target - 加载结果或其根节点
     * @returns 是否移除成功
     */
    public removeModel(target: ModelLoadResult | Object3D): boolean {
        const result = this.models.get(
            "model" in target ? target.model : target,
        );
        if (!result) {
            return false;
        }
        result.dispose();
        return true;
    }

    /**
     * 清空场景中已入景的模型
     *
     * @returns 移除数量
     */
    public clearModels(): number {
        const scene = this.getScene();
        if (!scene || this.clearing) {
            return 0;
        }

        const targets: ModelLoadResult[] = [];
        scene.traverse((node) => {
            const result = this.models.get(node);
            if (result) {
                targets.push(result);
            }
        });
        this.clearing = true;
        try {
            for (const result of targets) {
                result.dispose();
            }
        } finally {
            this.clearing = false;
            if (targets.length && !this.disposed) {
                this.onRemove?.();
            }
        }
        return targets.length;
    }

    /**
     * 释放加载器及跟踪状态
     *
     * @returns void
     */
    public dispose(): void {
        this.disposed = true;
        this.loaderPromise = undefined;
        this.models.clear();
        this.counts.clear();

        this.modelLoader?.dispose();
        this.modelLoader = undefined;
    }
}
