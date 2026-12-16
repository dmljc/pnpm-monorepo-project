import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { Group, Object3D } from "three";
import type { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { LoadingManager, type LoadingProgress } from "./LoadingManager";
import { mergeMeshesByMaterial } from "./mergeMeshesByMaterial";
import { releaseStaticGeometryCpu } from "./releaseStaticGeometryCpu";
import { disposeObject } from "../utils";

/** glTF 解析器内部缓存字段（用于加载后释放原始缓冲） */
interface GltfParserResources {
    cache?: { removeAll?: () => void };
    associations?: { clear: () => void };
    primitiveCache?: unknown;
    nodeCache?: unknown;
    meshCache?: { refs: unknown; uses: unknown };
    cameraCache?: { refs: unknown; uses: unknown };
    lightCache?: { refs: unknown; uses: unknown };
    sourceCache?: unknown;
    textureCache?: unknown;
    json?: unknown;
    extensions?: Record<string, { body?: ArrayBuffer | null } | undefined>;
    plugins?: unknown;
    options?: unknown;
}

/**
 * 释放 glTF 解析器持有的原始二进制与节点缓存
 *
 * 场景网格仍持有各自顶点；材质与纹理不经此处释放。
 *
 * @param gltf - 已解析完成的 glTF
 */
function releaseLoadedGltf(gltf: GLTF): void {
    const record = gltf as unknown as { parser?: GltfParserResources };
    const parser = record.parser;
    if (!parser) return;

    // BIN 块同时挂在扩展和 cache 的 buffer:0 上，只清一边回收不掉。
    const binary = parser.extensions?.KHR_binary_glTF;
    if (binary) binary.body = null;

    parser.cache?.removeAll?.();
    parser.associations?.clear();
    parser.primitiveCache = {};
    parser.nodeCache = {};
    parser.meshCache = { refs: {}, uses: {} };
    parser.cameraCache = { refs: {}, uses: {} };
    parser.lightCache = { refs: {}, uses: {} };
    parser.sourceCache = {};
    parser.textureCache = {};
    parser.json = undefined;
    parser.extensions = {};
    parser.plugins = {};
    parser.options = undefined;
    // gltf.parser 还指着这个对象，字段清空后也要把它摘掉。
    record.parser = undefined;
}

/**
 * 模型加载进度回调
 */
export interface ModelLoadProgress {
    /** 正在加载的资源 URL */
    url: string;
    /** 已加载的资源数量 */
    loaded: number;
    /** 总资源数量 */
    total: number;
    /** 加载进度百分比 (0-100) */
    progress: number;
}

/**
 * 模型加载配置选项
 */
export interface ModelLoaderConfig {
    /** 是否启用 Draco 压缩 */
    enableDraco?: boolean;
    /** Draco 解码器路径 */
    dracoDecoderPath?: string;
    /** 加载开始回调 */
    onLoadStart?: (url: string) => void;
    /** 加载进度回调 */
    onProgress?: (progress: ModelLoadProgress) => void;
    /** 加载完成回调 */
    onLoadComplete?: () => void;
    /** 加载错误回调 */
    onLoadError?: (url: string, error: Error) => void;
    /**
     * 加载后按材质合并网格（默认 true）。
     * 透明网格保持独立。存在蒙皮时跳过整棵模型。
     */
    mergeMeshesByMaterial?: boolean;
}

/**
 * 模型加载结果
 */
export interface ModelLoadResult {
    /** 主文件及外部资源清单 */
    resources?: readonly ModelResource[];
    /** 加载的模型对象 */
    model: Group | Object3D;
    /** 完整的 GLTF 数据 */
    gltf: GLTF;
    /** 模型 URL */
    url: string;
    /** 主文件及可统计外部资源的总字节数；读不到时为 0 */
    bytes: number;
}

/**
 * 模型加载器类：负责 GLTF/GLB 模型的加载、解析和管理
 *
 * ## 使用示例
 *
 * ### 基础使用（最简单）
 * ```typescript
 * import { ModelLoader } from 'tthree/loaders';
 *
 * // 创建模型加载器
 * const modelLoader = new ModelLoader();
 *
 * // 加载模型
 * const result = await modelLoader.loadModel('/models/character.glb');
 * scene.add(result.model);
 * ```
 *
 * ### 带进度回调
 * ```typescript
 * const modelLoader = new ModelLoader({
 *   onProgress: (progress) => {
 *     console.log(`加载进度: ${progress.progress}%`);
 *   }
 * });
 * ```
 *
 * ### 启用 Draco 压缩
 * ```typescript
 * const modelLoader = new ModelLoader({
 *   enableDraco: true,
 *   dracoDecoderPath: '/draco/'
 * });
 * ```
 */
export class ModelLoader {
    /** GLTF 加载器实例 */
    private gltfLoader: GLTFLoader;

    /** Draco 加载器实例 */
    private dracoLoader: DRACOLoader | undefined;

    /** Draco 解码器的加载过程。未启用 Draco 时保持为空 */
    private dracoReady: Promise<void> | undefined;

    /** 加载管理器实例（内部自动创建） */
    private loadingManager: LoadingManager;

    /** 已加载的模型缓存 */
    private cache: Map<string, ModelLoadResult> = new Map();

    /** 加载配置 */
    private config: ModelLoaderConfig;

    /**
     * 创建 ModelLoader 实例
     *
     * @param config - 模型加载器配置选项
     */
    constructor(config: ModelLoaderConfig = {}) {
        this.config = config;

        // 自动创建加载管理器
        this.loadingManager = new LoadingManager({
            onStart: (url: string) => {
                config.onLoadStart?.(url);
            },
            onProgress: (progress: LoadingProgress) => {
                // 调用用户的进度回调
                config.onProgress?.({
                    url: progress.url,
                    loaded: progress.loaded,
                    total: progress.total,
                    progress: progress.progress,
                });
            },
            onError: (url: string, error?: Error) => {
                config.onLoadError?.(
                    url,
                    error || new Error(`Failed to load: ${url}`),
                );
            },
        });

        // 创建 GLTF 加载器
        const manager = this.loadingManager.getManager();
        this.gltfLoader = new GLTFLoader(manager);

        if (config.enableDraco) {
            this.dracoReady = this.setupDracoLoader(config.dracoDecoderPath);
        }
    }

    /**
     * 设置 Draco 解码器
     *
     * @param decoderPath - Draco 解码器路径
     */
    private async setupDracoLoader(decoderPath?: string): Promise<void> {
        const { DRACOLoader } =
            await import("three/addons/loaders/DRACOLoader.js");
        this.dracoLoader = new DRACOLoader();

        // 设置解码器路径
        const path =
            decoderPath || "https://www.gstatic.com/draco/v1/decoders/";
        this.dracoLoader.setDecoderPath(path);

        // 配置 GLTF 加载器使用 Draco
        this.gltfLoader.setDRACOLoader(this.dracoLoader);
    }

    /**
     * 加载单个 GLTF/GLB 模型
     *
     * @param url - 模型文件的 URL
     * @param useCache - 是否使用缓存（默认为 true）
     * @returns Promise<ModelLoadResult> 加载结果
     *
     * @example
     * ```typescript
     * const result = await modelLoader.loadModel('/models/character.glb');
     * scene.add(result.model);
     * ```
     */
    public async loadModel(
        url: string,
        useCache: boolean = true,
    ): Promise<ModelLoadResult> {
        // 检查缓存
        if (useCache && this.cache.has(url)) {
            const cached = this.cache.get(url)!;
            // 克隆模型，避免调用方与缓存共享同一场景图
            return {
                ...cached,
                model: cached.model.clone(),
            };
        }

        if (this.dracoReady) {
            await this.dracoReady;
        }

        return new Promise((resolve, reject) => {
            let reportedBytes = 0;
            this.gltfLoader.load(
                url,
                (gltf: GLTF) => {
                    const resources = modelResources(url, reportedBytes, gltf);
                    void this.finishLoad(
                        gltf,
                        url,
                        useCache,
                        resources,
                        resolve,
                        reject,
                    );
                },
                (event) => {
                    if (event.lengthComputable && event.total > 0) {
                        reportedBytes = event.total;
                    }
                },
                (error) => {
                    reject(
                        new Error(`Failed to load model: ${url} - ${error}`),
                    );
                },
            );
        });
    }

    /**
     * 合并网格后再把结果交给调用方，避免完成回调早于合并结束。
     *
     * @param gltf - 已经解析完成的 glTF
     * @param url - 模型地址
     * @param useCache - 是否写入加载缓存
     * @param resources - 模型文件清单
     * @param resolve - 加载成功回调
     * @param reject - 加载失败回调
     */
    private async finishLoad(
        gltf: GLTF,
        url: string,
        useCache: boolean,
        resources: ModelResource[],
        resolve: (result: ModelLoadResult) => void,
        reject: (error: Error) => void,
    ): Promise<void> {
        try {
            // 顶点已经在各个网格上。先放开整包 glb，再开始合并，避免原始文件和合并结果叠在一起。
            releaseLoadedGltf(gltf);
            // 让出一次事件循环，浏览器才有机会先回收刚放开的原始缓冲。
            await new Promise((resolve) => setTimeout(resolve, 0));

            // 带动画的模型跳过合并，剪辑仍然作用在原来的节点上。
            if (
                this.config.mergeMeshesByMaterial !== false &&
                gltf.animations.length === 0
            ) {
                const merged = await mergeMeshesByMaterial(gltf.scene);
                if (merged !== gltf.scene) {
                    gltf.scene = merged as GLTF["scene"];
                    gltf.scenes = [gltf.scene];
                }
            }

            // 等渲染器把顶点传上显卡后，再丢掉这份 CPU 副本。
            releaseStaticGeometryCpu(gltf.scene);

            const result: ModelLoadResult = {
                model: gltf.scene,
                gltf,
                url,
                resources,
                bytes: resources.reduce((sum, file) => sum + file.bytes, 0),
            };

            if (useCache) {
                this.cache.set(url, result);
            }

            this.config.onLoadComplete?.();
            resolve(result);
        } catch (error) {
            reject(
                error instanceof Error
                    ? error
                    : new Error(`Failed to merge model: ${url}`),
            );
        }
    }

    /**
     * 批量加载多个模型
     *
     * @param urls - 模型文件 URL 数组
     * @param useCache - 是否使用缓存（默认为 true）
     * @returns Promise<ModelLoadResult[]> 加载结果数组
     *
     * @example
     * ```typescript
     * const results = await modelLoader.loadModels([
     *   '/models/model1.glb',
     *   '/models/model2.glb'
     * ]);
     *
     * results.forEach(result => scene.add(result.model));
     * ```
     */
    public async loadModels(
        urls: string[],
        useCache: boolean = true,
    ): Promise<ModelLoadResult[]> {
        const promises = urls.map((url) => this.loadModel(url, useCache));
        return Promise.all(promises);
    }

    /**
     * 从缓存中获取模型
     *
     * @param url - 模型文件的 URL
     * @returns ModelLoadResult | undefined 缓存的模型或 undefined
     */
    public getCachedModel(url: string): ModelLoadResult | undefined {
        const cached = this.cache.get(url);
        if (cached) {
            return {
                ...cached,
                model: cached.model.clone(),
            };
        }
        return undefined;
    }

    /**
     * 清除指定 URL 的缓存
     *
     * @param url - 模型文件的 URL
     * @returns 是否成功清除
     */
    public clearCache(url: string): boolean {
        const cached = this.cache.get(url);
        if (cached) {
            // 释放模型资源
            disposeObject(cached.model);
            this.cache.delete(url);
            return true;
        }
        return false;
    }

    /**
     * 清除所有缓存
     */
    public clearAllCache(): void {
        this.cache.forEach((result) => {
            disposeObject(result.model);
        });
        this.cache.clear();
    }

    /**
     * 获取缓存的模型数量
     *
     * @returns 缓存中的模型数量
     */
    public getCacheSize(): number {
        return this.cache.size;
    }

    /**
     * 获取缓存的所有模型 URL
     *
     * @returns 模型 URL 数组
     */
    public getCachedUrls(): string[] {
        return Array.from(this.cache.keys());
    }

    /**
     * 释放模型加载器占用的资源
     */
    public dispose(): void {
        // 清除所有缓存
        this.clearAllCache();

        // 销毁 Draco 加载器
        if (this.dracoLoader) {
            this.dracoLoader.dispose();
            this.dracoLoader = undefined;
        }

        // 销毁加载管理器
        this.loadingManager?.dispose();
    }
}

/**
 * 模型关联资源项
 */
export interface ModelResource {
    /** 资源完整 URL */
    url: string;
    /** 资源类型：主文件 / 外部缓冲 / 外部贴图 */
    kind: "main" | "buffer" | "image";
    /** 字节数；未知时为 0 */
    bytes: number;
}

/**
 * 汇总模型主文件与外部资源清单
 *
 * @remarks
 * 内嵌资源已计入主文件；外部文件按完整 URL 去重（保留查询参数）
 *
 * @param url - 主模型 URL
 * @param reportedTotal - 加载器上报的主文件字节数
 * @param gltf - 已解析的 glTF
 * @returns 资源清单
 */
function modelResources(
    url: string,
    reportedTotal: number,
    gltf: GLTF,
): ModelResource[] {
    const main = new URL(url, document.baseURI);
    main.hash = "";
    const files = new Map<string, ModelResource>();
    files.set(main.href, {
        url: main.href,
        kind: "main",
        bytes: reportedTotal,
    });
    const json = gltf.parser.json as {
        buffers?: { uri?: string }[];
        images?: { uri?: string }[];
    };
    for (const kind of ["buffer", "image"] as const) {
        const items = kind === "buffer" ? json.buffers : json.images;
        for (const { uri } of items ?? []) {
            if (!uri || /^data:/i.test(uri)) continue;
            if (!URL.canParse(uri, main)) continue;
            const target = new URL(uri, main);
            target.hash = "";
            if (!files.has(target.href))
                files.set(target.href, { url: target.href, kind, bytes: 0 });
        }
    }
    for (const entry of performance.getEntriesByType(
        "resource",
    ) as PerformanceResourceTiming[]) {
        const file = files.get(entry.name.split("#")[0]);
        if (file)
            file.bytes =
                entry.decodedBodySize || entry.encodedBodySize || file.bytes;
    }
    return [...files.values()];
}
