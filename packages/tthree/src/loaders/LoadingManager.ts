import { LoadingManager as ThreeLoadingManager } from "three";

/**
 * 加载进度信息
 */
export interface LoadingProgress {
    /** 资源地址，指本次进度更新对应的资源。 */
    url: string;
    /** 已结束的资源请求数，包含失败项。 */
    loaded: number;
    /** 当前已登记的资源总数，发现新资源时可能增加。 */
    total: number;
    /** 资源进度，按请求数量计算百分比（0～100），不代表已下载的字节比例。 */
    progress: number;
}

/**
 * 加载管理器配置选项
 */
export interface LoadingManagerConfig {
    /** 开始回调，一批资源开始加载时触发，提供首个资源地址和当前计数。 */
    onStart?: (url: string, loaded: number, total: number) => void;
    /** 进度回调，每个资源请求结束时触发，按资源项数量计算进度。 */
    onProgress?: (progress: LoadingProgress) => void;
    /** 结束回调，所有资源请求结束时触发，不代表每项都加载成功。 */
    onLoad?: () => void;
    /** 失败回调，单个资源加载失败时触发，提供资源地址和错误信息。 */
    onError?: (url: string, error?: Error) => void;
    /** 资源地址转换器，传入后使用返回的地址加载资源；未传入时保留原地址。 */
    urlModifier?: (url: string) => string;
}

/**
 * 加载管理器
 *
 * @example
 * 使用同一个加载管理器统计模型及其外部资源的请求进度。
 *
 * ```typescript
 * import { LoadingManager } from "tthree/loaders";
 * import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
 *
 * const manager = new LoadingManager({
 *     onProgress: ({ loaded, total }) => console.log(`${loaded}/${total}`),
 *     onError: (url, error) => console.error(url, error),
 * });
 * const loader = new GLTFLoader(manager.getManager());
 * const gltf = await loader.loadAsync("/park.glb");
 * console.log(gltf.scene);
 * ```
 */
export class LoadingManager {
    /** Three.js 加载管理器实例 */
    private manager: ThreeLoadingManager;

    /** 配置选项 */
    private config: LoadingManagerConfig;

    /** 是否正在加载 */
    private isLoading: boolean = false;

    /** 加载统计：条目数、错误数与起止时间 */
    private stats = {
        totalItems: 0,
        loadedItems: 0,
        errorItems: 0,
        startTime: 0,
        endTime: 0,
    };

    /**
     * 创建 LoadingManager 实例
     *
     * @param config - 加载管理器配置选项
     */
    constructor(config: LoadingManagerConfig = {}) {
        this.config = config;
        this.manager = new ThreeLoadingManager();

        this.setupCallbacks();
    }

    /**
     * 绑定 Three.js LoadingManager 回调
     *
     * @returns void
     */
    private setupCallbacks(): void {
        // 开始加载回调
        this.manager.onStart = (url: string, loaded: number, total: number) => {
            this.isLoading = true;
            this.stats.totalItems = total;
            this.stats.loadedItems = loaded;
            this.stats.startTime = performance.now();

            this.config.onStart?.(url, loaded, total);
        };

        // 加载进度回调
        this.manager.onProgress = (
            url: string,
            loaded: number,
            total: number,
        ) => {
            this.stats.loadedItems = loaded;
            this.stats.totalItems = total;

            const progress: LoadingProgress = {
                url,
                loaded,
                total,
                progress: total > 0 ? Math.round((loaded / total) * 100) : 0,
            };

            this.config.onProgress?.(progress);
        };

        // 加载完成回调
        this.manager.onLoad = () => {
            this.isLoading = false;
            this.stats.endTime = performance.now();

            this.config.onLoad?.();
        };

        // 加载错误回调
        this.manager.onError = (url: string) => {
            this.stats.errorItems++;

            const error = new Error(`Failed to load resource: ${url}`);
            this.config.onError?.(url, error);
        };

        // URL 修改器
        if (this.config.urlModifier) {
            this.manager.setURLModifier(this.config.urlModifier);
        }
    }

    /**
     * 获取 Three.js LoadingManager 实例
     *
     * @returns Three.js LoadingManager 实例
     */
    public getManager(): ThreeLoadingManager {
        return this.manager;
    }

    /**
     * 获取是否正在加载
     *
     * @returns 是否正在加载
     */
    public getIsLoading(): boolean {
        return this.isLoading;
    }

    /**
     * 获取加载统计信息
     *
     * @returns 加载统计信息
     */
    public getStats() {
        return {
            ...this.stats,
            loadTime: this.stats.endTime - this.stats.startTime,
            successRate:
                this.stats.totalItems > 0
                    ? ((this.stats.loadedItems - this.stats.errorItems) /
                          this.stats.totalItems) *
                      100
                    : 0,
        };
    }

    /**
     * 重置加载统计信息
     *
     * @returns void
     */
    public resetStats(): void {
        this.stats = {
            totalItems: 0,
            loadedItems: 0,
            errorItems: 0,
            startTime: 0,
            endTime: 0,
        };
    }

    /**
     * 更新配置
     *
     * @param config - 新的配置选项
     * @returns void
     */
    public updateConfig(config: Partial<LoadingManagerConfig>): void {
        this.config = { ...this.config, ...config };
        this.setupCallbacks();
    }

    /**
     * 释放加载管理器占用的资源
     *
     * @returns void
     */
    public dispose(): void {
        // 清理回调
        this.manager.onStart = () => {};
        this.manager.onProgress = () => {};
        this.manager.onLoad = () => {};
        this.manager.onError = () => {};

        this.resetStats();
    }
}
