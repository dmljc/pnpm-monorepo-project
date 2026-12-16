import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { Group, Object3D } from "three";
import type { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { LoadingManager, type LoadingProgress } from "./LoadingManager";
import { mergeMeshesByMaterial } from "./mergeMeshesByMaterial";
import { releaseStaticGeometryCpu } from "./releaseStaticGeometryCpu";
import { disposeObject } from "../utils";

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
 * 丢掉 glTF 解析器持有的原始二进制和节点缓存。
 * 场景里的网格会继续持有自己的顶点，材质纹理也不经过这里。
 *
 * @param gltf - 已经解析完成的 glTF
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
    /** 加载的模型对象 */
    model: Group | Object3D;
    /** 完整的 GLTF 数据 */
    gltf: GLTF;
    /** 模型 URL */
    url: string;
    /** 模型主文件及可统计外部资源的总字节数。读不到时为 0 */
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
            // 克隆模型以避免共享引用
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
                    const bytes = modelFileBytes(url, reportedBytes, gltf);
                    void this.finishLoad(
                        gltf,
                        url,
                        useCache,
                        bytes,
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
     * @param bytes - 模型文件字节数
     * @param resolve - 加载成功回调
     * @param reject - 加载失败回调
     */
    private async finishLoad(
        gltf: GLTF,
        url: string,
        useCache: boolean,
        bytes: number,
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
                bytes,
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
 * 统计模型主文件及 glTF 明确引用的外部 buffer / texture 资源。
 * 对 GLB 通常只有主文件；对 glTF 则按 JSON 中的 URI 精确匹配，避免把同目录其他模型算进来。
 *
 * @param url - 模型地址
 * @param reportedTotal - 主文件下载进度报告的字节数
 * @param gltf - 已解析完成的模型
 * @returns Resource Timing 可读取资源的总字节数
 */
function modelFileBytes(
    url: string,
    reportedTotal: number,
    gltf: GLTF,
): number {
    const modelUrl = new URL(url, window.location.href);
    const resourceUrls = new Set<string>([modelUrl.href]);
    const json = gltf.parser.json as {
        buffers?: Array<{ uri?: string }>;
        images?: Array<{ uri?: string }>;
    };

    for (const resource of [...(json.buffers ?? []), ...(json.images ?? [])]) {
        if (!resource.uri || resource.uri.startsWith("data:")) continue;
        try {
            resourceUrls.add(new URL(resource.uri, modelUrl).href);
        } catch {
            // 忽略无效或无法解析的资源 URI。
        }
    }

    const entries = performance.getEntriesByType(
        "resource",
    ) as PerformanceResourceTiming[];
    let total = 0;
    const counted = new Set<string>();

    for (const resourceUrl of resourceUrls) {
        const target = new URL(resourceUrl);
        const entry = [...entries].reverse().find((candidate) => {
            try {
                const candidateUrl = new URL(candidate.name);
                return (
                    candidateUrl.origin === target.origin &&
                    candidateUrl.pathname === target.pathname &&
                    candidateUrl.search === target.search
                );
            } catch {
                return false;
            }
        });

        const key = `${target.origin}${target.pathname}${target.search}`;
        if (!entry || counted.has(key)) continue;
        counted.add(key);

        // decodedBodySize 表示解压后的资源体积；跨域未授权时可能为 0，此时退回传输体积。
        total += entry.decodedBodySize || entry.transferSize || 0;
    }

    // Resource Timing 受缓存与跨域 TAO 限制；至少保留主文件进度回调的大小。
    return total || reportedTotal || 0;
}
