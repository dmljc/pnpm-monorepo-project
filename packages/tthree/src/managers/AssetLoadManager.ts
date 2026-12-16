import type { Scene } from "three";
import type {
    ModelLoader,
    ModelLoadResult,
    ModelLoadProgress,
} from "../loaders/ModelLoader";
import { enableObjectShadows } from "../utils";

/**
 * 资源加载配置
 */
export interface AssetLoadConfig {
    /** 是否启用 Draco 压缩 */
    enableDraco?: boolean;
    /** Draco 解码器路径 */
    dracoDecoderPath?: string;
    /** 加载进度回调 */
    onLoadProgress?: (progress: ModelLoadProgress) => void;
    /** 加载完成回调 */
    onLoadComplete?: () => void;
    /** 加载错误回调 */
    onLoadError?: (url: string, error: Error) => void;
    /** 加载后按材质合并网格（默认 true） */
    mergeMeshesByMaterial?: boolean;
    /** 是否为模型开启投射/接收阴影 */
    enableShadows?: boolean;
}

/**
 * 资源加载管理器
 *
 * 在第一次加载模型时再引入 ModelLoader，避免内核静态依赖 GLTF / Draco。
 */
export class AssetLoadManager {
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
     */
    constructor(config: AssetLoadConfig, getScene: () => Scene | undefined) {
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
        const loader = new ModelLoader({
            enableDraco: this.config.enableDraco,
            dracoDecoderPath: this.config.dracoDecoderPath,
            onProgress: (progress: ModelLoadProgress) => {
                this.config.onLoadProgress?.(progress);
            },
            onLoadComplete: () => {
                this.config.onLoadComplete?.();
            },
            onLoadError: this.config.onLoadError,
            mergeMeshesByMaterial: this.config.mergeMeshesByMaterial,
        });

        if (this.disposed) {
            loader.dispose();
            throw new Error("资源加载管理器已销毁");
        }

        this.modelLoader = loader;
        return loader;
    }

    /**
     * 加载 GLTF/GLB 3D 模型
     *
     * @param url - 模型文件的 URL
     * @param autoAddToScene - 是否自动添加到场景（默认 true）
     * @returns 加载结果，失败时返回 null
     */
    public async loadModel(
        url: string,
        autoAddToScene: boolean = true,
    ): Promise<ModelLoadResult | null> {
        try {
            const loader = await this.getModelLoader();
            const result = await loader.loadModel(url);
            if (this.config.enableShadows) {
                enableObjectShadows(result.model);
            }

            if (autoAddToScene) {
                const scene = this.getScene();
                if (scene) {
                    scene.add(result.model);
                }
            }

            return result;
        } catch (error) {
            const err =
                error instanceof Error
                    ? error
                    : new Error(`Failed to load model: ${url}`);

            if (this.config.onLoadError) {
                this.config.onLoadError(url, err);
            } else if (!this.disposed) {
                console.error(`[AssetLoadManager] 模型加载失败: ${url}`, err);
            }

            return null;
        }
    }

    /**
     * 批量加载多个模型
     *
     * @param urls - 模型文件 URL 数组
     * @param autoAddToScene - 是否自动添加到场景（默认 true）
     * @returns 成功加载的模型结果数组
     */
    public async loadModels(
        urls: string[],
        autoAddToScene: boolean = true,
    ): Promise<ModelLoadResult[]> {
        const results: ModelLoadResult[] = [];

        for (const url of urls) {
            const result = await this.loadModel(url, autoAddToScene);
            if (result) {
                results.push(result);
            }
        }

        return results;
    }

    /**
     * 释放资源
     */
    public dispose(): void {
        this.disposed = true;
        this.loaderPromise = undefined;

        if (this.modelLoader) {
            this.modelLoader.dispose();
            this.modelLoader = undefined;
        }
    }
}
