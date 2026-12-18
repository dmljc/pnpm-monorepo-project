import { DEFAULT_DRACO_PATH } from "../config/defaults";
import type { ModelOptions } from "../core/interface";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import {
    Group,
    Object3D,
    SkinnedMesh,
    InstancedMesh,
    Cache,
    LoadingManager as ThreeLoadingManager,
    ImageBitmapLoader,
} from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { loadBatch } from "./loadBatch";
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
 * @returns void
 */
function releaseLoadedGltf(gltf: GLTF): void {
    const record = gltf as unknown as { parser?: GltfParserResources };
    const parser = record.parser;
    if (!parser) {
        return;
    }

    // BIN 块同时挂在扩展和 cache 的 buffer:0 上，只清一边回收不掉。
    const binary = parser.extensions?.KHR_binary_glTF;
    if (binary) {
        binary.body = null;
    }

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
 * 模型资源加载进度，不包含网格处理和首帧绘制。
 */
export interface ModelLoadProgress {
    /** 资源地址，指本次进度更新对应的资源。 */
    url: string;
    /** 已结束的资源请求数，包含失败项。 */
    loaded: number;
    /** 当前已登记的资源总数，发现新资源时可能增加。 */
    total: number;
    /** 资源进度，按请求数量计算百分比（0～100），不代表已下载的字节比例。 */
    progress: number;
}

/** 隔离不同下载任务在 Three.js 全局请求表中的键 */
let taskId = 0;

type TaskProgress = (stage: "loading" | "processing", percent: number) => void;

/**
 * 模型加载配置选项
 */
export type ModelLoaderConfig = ModelOptions;

/**
 * 模型加载结果
 */
export interface ModelLoadResult {
    /**
     * 从场景移除实例并释放其引用。共享资源在最后一个引用释放后销毁。
     *
     * @returns void
     */
    dispose(): void;
    /** 主文件及外部资源清单 */
    resources?: readonly ModelResource[];
    /** 加载的模型对象 */
    model: Group | Object3D;
    /** 当前实例的 GLTF 数据，解析器缓存已释放。 */
    gltf: GLTF;
    /** 模型 URL */
    url: string;
    /** 主文件及可统计外部资源的总字节数；读不到时为 0 */
    bytes: number;
}

/** 模板与实例共享几何、材质和纹理；缓存和每个实例各持有一次引用。 */
class ModelTemplate {
    /** 持有模型模板的引用数 */
    private references = 1;

    /**
     * 创建模型模板并持有初始引用
     *
     * @param data - 模板持有的模型数据和资源信息
     * @param bitmaps - 本模板解码的图片，不包含业务侧后续添加的纹理
     */
    constructor(
        readonly data: Omit<ModelLoadResult, "dispose">,
        private readonly bitmaps: Set<ImageBitmap>,
    ) {}

    /**
     * 为缓存或模型实例增加一次模板引用
     *
     * @returns void
     */
    retain() {
        this.references++;
    }

    /**
     * 减少一次模板引用，最后一个引用释放时销毁共享资源
     *
     * @returns void
     */
    release() {
        if (--this.references === 0) {
            disposeObject(this.data.gltf.scenes);
            // Texture.dispose() 只释放 GPU 纹理，图片由模板的最后一个引用负责关闭。
            for (const bitmap of this.bitmaps) {
                bitmap.close();
            }
            this.bitmaps.clear();
        }
    }
}

/**
 * 模型加载器类：负责 GLTF/GLB 模型的加载、解析和管理
 *
 * @example
 * 独立加载器只负责加载和解析，需自行将模型加入 Three.js 场景并渲染。
 *
 * ```typescript
 * import { Scene } from "three";
 * import { ModelLoader } from "tthree/loaders";
 *
 * const scene = new Scene();
 * const modelLoader = new ModelLoader({
 *     // draco: { enabled: true, decoderPath: "/draco/" },
 *     onLoadProgress: ({ progress }) => console.log(`${progress}%`),
 * });
 * const result = await modelLoader.loadModel("/park.glb");
 * scene.add(result.model);
 *
 * // 不再使用模型和加载器时释放资源
 * // result.dispose();
 * // modelLoader.dispose();
 * ```
 */
export class ModelLoader {
    /** Draco 加载器实例 */
    private dracoLoader: DRACOLoader | undefined;

    /** Draco 解码器的加载过程。未启用 Draco 时保持为空 */
    private dracoReady: Promise<void> | undefined;

    /** 加载管理器实例（内部自动创建） */
    private loadingManager: LoadingManager;

    /** 已加载的模型缓存 */
    private readonly cache = new Map<string, ModelTemplate>();

    /** 按模型地址共享的加载任务和进度监听器 */
    private readonly pending = new Map<
        string,
        {
            controller: AbortController;
            promise: Promise<ModelTemplate>;
            listeners: Set<TaskProgress>;
        }
    >();

    /** 尚未结束的加载任务，包含取消后仍在退出的解析任务 */
    private readonly activeTasks = new Set<AbortController>();

    /** 实际运行的任务数，同地址共享请求只计一次。 @internal */
    get activeTaskCount(): number {
        return this.activeTasks.size;
    }

    /** 尚未释放的模型实例的清理回调 */
    private readonly instances = new Set<() => void>();

    /** 加载器是否已销毁 */
    private disposed = false;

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
                config.onLoadProgress?.({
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

        if (config.draco?.enabled) {
            this.dracoReady = this.setupDracoLoader(
                config.draco.decoderPath ?? DEFAULT_DRACO_PATH,
            );
        }
    }

    /**
     * 设置 Draco 解码器
     *
     * @param decoderPath - Draco 解码器路径
     * @returns Draco 解码器配置任务
     */
    private async setupDracoLoader(decoderPath: string): Promise<void> {
        const { DRACOLoader } =
            await import("three/addons/loaders/DRACOLoader.js");
        if (this.disposed) {
            return;
        }

        this.dracoLoader = new DRACOLoader();

        // 设置解码器路径
        this.dracoLoader.setDecoderPath(decoderPath);
    }

    /**
     * 加载单个 GLTF/GLB 模型
     *
     * @param url - 模型文件的 URL
     * @param useCache - 是否使用缓存，默认 `true`
     * @param onProgress - 主文件下载与网格处理阶段进度（百分比）
     * @returns 加载结果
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
        onProgress?: TaskProgress,
    ): Promise<ModelLoadResult> {
        this.checkActive();
        if (useCache) {
            const cached = this.getCachedModel(url);
            if (cached) {
                return cached;
            }
        }
        let task = useCache ? this.pending.get(url) : undefined;
        const owner = !task;
        let template: ModelTemplate | undefined;
        if (!task) {
            const listeners = new Set<TaskProgress>();
            const manager = new ThreeLoadingManager();
            const controller = manager.abortController;
            task = {
                controller,
                listeners,
                promise: this.startTask(url, manager, (stage, percent) => {
                    if (controller.signal.aborted) {
                        return;
                    }

                    for (const listener of listeners) {
                        try {
                            listener(stage, percent);
                        } catch (error) {
                            console.error("[Tthree] 模型进度回调异常", error);
                        }
                    }
                }),
            };
            if (useCache) {
                this.pending.set(url, task);
            }
        }
        if (onProgress) {
            task.listeners.add(onProgress);
        }
        try {
            template = await task.promise;
            task.controller.signal.throwIfAborted();
            this.checkActive();
            const result = this.instantiate(template);
            if (useCache && this.pending.get(url) === task) {
                template.retain();
                this.cache.set(url, template);
                this.pending.delete(url);
            }
            try {
                this.config.onLoadComplete?.();
                this.checkActive();
                return result;
            } catch (error) {
                result.dispose();
                throw error;
            }
        } finally {
            if (onProgress) {
                task.listeners.delete(onProgress);
            }
            if (this.pending.get(url) === task) {
                this.pending.delete(url);
            }
            // 同一任务的其他等待者也必须先拿到实例，避免回调清缓存时提前销毁。
            if (owner && template) {
                const completed = template;
                queueMicrotask(() => completed.release());
            }
        }
    }

    /**
     * 检查加载器状态，已销毁时抛出异常
     *
     * @returns void
     */
    private checkActive(): void {
        if (this.disposed) {
            throw new DOMException("模型加载器已销毁", "AbortError");
        }
    }

    /**
     * 切换页面时终止旧任务，保留新页面仍需要的同地址下载
     *
     * @internal
     * @param nextUrl - 即将展示的模型地址
     * @returns void
     */
    cancelPendingExcept(nextUrl: string): void {
        for (const [url, task] of this.pending) {
            if (url === nextUrl) {
                continue;
            }

            this.pending.delete(url);
            task.controller.abort();
        }
    }

    /**
     * 将任务绑定到加载器生命周期，销毁时也取消未使用缓存的下载
     *
     * @param url - 模型地址
     * @param manager - 当前任务独立的资源请求管理器
     * @param report - 下载和处理进度回调
     * @returns 已解析的模型模板
     */
    private startTask(
        url: string,
        manager: ThreeLoadingManager,
        report: TaskProgress,
    ): Promise<ModelTemplate> {
        const { abortController } = manager;
        const { signal } = abortController;
        this.activeTasks.add(abortController);
        // 解码可能无法中断。调用方立即收到取消，后台任务真正结束后再移出统计。
        return new Promise((resolve, reject) => {
            const cancel = () => reject(signal.reason);
            signal.addEventListener("abort", cancel, { once: true });
            this.loadTemplate(url, manager, report)
                .then((template) => {
                    if (signal.aborted) {
                        template.release();
                    } else {
                        resolve(template);
                    }
                }, reject)
                .finally(() => {
                    signal.removeEventListener("abort", cancel);
                    this.activeTasks.delete(abortController);
                });
        });
    }

    /**
     * 隔离可取消的下载，同时将原始资源地址和计数交给统一的进度管理器
     *
     * @param manager - 当前任务独立的请求管理器
     * @returns void
     */
    private configureRequests(manager: ThreeLoadingManager): void {
        const { signal } = manager.abortController;
        // Three.js 按 URL 在全局合并请求。片段不发送给服务器，避免取消时误伤其他实例或快速重试。
        const suffix = `#tthree-${++taskId}`;
        const progress = this.loadingManager.getManager();
        manager.setURLModifier((path) =>
            /^(blob:|data:)/i.test(path) ? path : path + suffix,
        );
        const original = (path: string) =>
            path.endsWith(suffix) ? path.slice(0, -suffix.length) : path;
        manager.itemStart = (path) => progress.itemStart(original(path));
        manager.itemEnd = (path) => {
            if (path.endsWith(suffix)) {
                Cache.remove(`file:${path}`);
                Cache.remove(`image-bitmap:${path}`);
            }
            progress.itemEnd(original(path));
        };
        manager.itemError = (path) => {
            if (!signal.aborted) {
                progress.itemError(original(path));
            }
        };
    }

    /**
     * 只记录模型自身解码的图片，不接管业务替换的纹理或全局缓存中的共享图片
     *
     * @param loader - 本次加载使用的 glTF 加载器
     * @returns 模板持有的图片集合
     */
    private trackBitmaps(loader: GLTFLoader): Set<ImageBitmap> {
        const { signal } = loader.manager.abortController;
        const bitmaps = new Set<ImageBitmap>();
        loader.register((parser) => {
            const images = parser.textureLoader;
            // 解析失败时没有完整场景可遍历，必须在图片解码完成时记录所有权。
            if (images instanceof ImageBitmapLoader) {
                const load = images.load.bind(images);
                images.load = (path, onLoad, onProgress, onError) => {
                    const shared =
                        Cache.enabled && /^(data:|blob:)/i.test(path);
                    load(
                        path,
                        (bitmap) => {
                            if (!shared) {
                                if (signal.aborted) {
                                    bitmap.close();
                                } else {
                                    bitmaps.add(bitmap);
                                }
                            }
                            onLoad?.(bitmap);
                        },
                        onProgress,
                        (error) => {
                            // 取消时让 GLTFLoader 自行回收内嵌图片 URL，不撤销业务提供的 blob URL。
                            if (signal.aborted && onLoad) {
                                (onLoad as (image?: ImageBitmap) => void)();
                            } else {
                                onError?.(error);
                            }
                        },
                    );
                };
            }
            return { name: "TthreeBitmapOwnership" };
        });
        return bitmaps;
    }

    /**
     * 加载模型及其依赖，失败或取消时回收已解码的图片和场景资源
     *
     * @param url - 模型地址
     * @param manager - 任务独立的请求管理器
     * @param report - 下载和处理进度回调
     * @returns 供缓存和实例共享的模板
     */
    private async loadTemplate(
        url: string,
        manager: ThreeLoadingManager,
        report: TaskProgress,
    ): Promise<ModelTemplate> {
        const { signal } = manager.abortController;
        await this.dracoReady;
        signal.throwIfAborted();
        const loader = new GLTFLoader(manager);
        if (this.dracoLoader) {
            loader.setDRACOLoader(this.dracoLoader);
        }

        this.configureRequests(manager);
        const bitmaps = this.trackBitmaps(loader);
        let gltf: GLTF | undefined;
        let bytes = 0;
        try {
            gltf = await loader.loadAsync(url, (event) => {
                if (event.lengthComputable && event.total > 0) {
                    bytes = event.total;
                    report(
                        "loading",
                        Math.min(100, (100 * event.loaded) / bytes),
                    );
                }
            });
            signal.throwIfAborted();
            report("processing", 0);
            const resources = modelResources(url, bytes, gltf);
            releaseLoadedGltf(gltf);
            // 先让浏览器回收原始缓冲，再分配合并后的网格。
            await new Promise((resolve) => setTimeout(resolve, 0));
            signal.throwIfAborted();
            if (
                this.config.mergeMeshesByMaterial !== false &&
                !gltf.animations.length
            ) {
                const merged = await mergeMeshesByMaterial(
                    gltf.scene,
                    (progress) => {
                        if (signal.aborted) {
                            return;
                        }
                        report("processing", progress);
                        this.config.onProcessProgress?.(progress, url);
                    },
                    signal,
                );
                if (merged !== gltf.scene) {
                    gltf.scene = merged as GLTF["scene"];
                    gltf.scenes = [gltf.scene];
                }
            }
            signal.throwIfAborted();
            return new ModelTemplate(
                {
                    model: gltf.scene,
                    gltf,
                    url,
                    resources,
                    bytes: resources.reduce((sum, file) => sum + file.bytes, 0),
                },
                bitmaps,
            );
        } catch (error) {
            manager.abortController.abort(error);
            if (gltf) {
                disposeObject(gltf.scenes);
            }
            for (const bitmap of bitmaps) {
                bitmap.close();
            }
            bitmaps.clear();
            throw error;
        }
    }

    /**
     * 从模板创建模型实例，实例释放时归还模板引用
     *
     * @param template - 实例共享的模型模板
     * @returns 带有独立释放方法的模型实例数据
     */
    private instantiate(template: ModelTemplate): ModelLoadResult {
        const { gltf } = template.data;
        const scenes = gltf.scenes.map((scene) => clone(scene) as Group);
        const model = scenes[gltf.scenes.indexOf(gltf.scene)];
        if (this.config.releaseGeometryCpu) {
            releaseStaticGeometryCpu(model);
        }
        template.retain();
        const dispose = () => {
            if (!this.instances.delete(dispose)) {
                return;
            }

            for (const scene of scenes) {
                scene.removeFromParent();
                scene.traverse((node) => {
                    if (node instanceof SkinnedMesh) {
                        node.skeleton?.dispose();
                    }
                    if (node instanceof InstancedMesh) {
                        node.dispose();
                    }
                });
            }
            template.release();
        };
        this.instances.add(dispose);
        return {
            ...template.data,
            model,
            gltf: { ...gltf, scene: model, scenes },
            dispose,
        };
    }

    /**
     * 批量加载多个模型
     *
     * @param urls - 模型文件 URL 数组
     * @param useCache - 是否使用缓存，默认 `true`
     * @returns 加载结果数组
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
        return loadBatch(
            urls,
            (url) => this.loadModel(url, useCache),
            () => this.disposed,
        );
    }

    /**
     * 从缓存中获取模型
     *
     * @param url - 模型文件的 URL
     * @returns ModelLoadResult | undefined 缓存的模型或 undefined
     */
    public getCachedModel(url: string): ModelLoadResult | undefined {
        const cached = this.cache.get(url);
        return cached ? this.instantiate(cached) : undefined;
    }

    /**
     * 清除缓存引用，不影响已返回的模型实例。
     *
     * @param url - 模型文件地址
     * @returns 是否移除了已缓存的模板
     */
    public clearCache(url: string): boolean {
        this.pending.delete(url);
        const cached = this.cache.get(url);
        if (!cached) {
            return false;
        }

        this.cache.delete(url);
        cached.release();
        return true;
    }

    /**
     * 清除全部缓存引用。
     *
     * @returns void
     */
    public clearAllCache(): void {
        this.pending.clear();
        for (const cached of this.cache.values()) {
            cached.release();
        }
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
     *
     * @returns void
     */
    public dispose(): void {
        if (this.disposed) {
            return;
        }

        this.disposed = true;
        for (const controller of this.activeTasks) {
            controller.abort();
        }
        this.pending.clear();
        for (const release of this.instances) {
            release();
        }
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
    /** 资源类型，`main` 表示主文件，`buffer` 表示外部缓冲，`image` 表示外部贴图。 */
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
            if (!uri || /^data:/i.test(uri)) {
                continue;
            }
            if (!URL.canParse(uri, main)) {
                continue;
            }

            const target = new URL(uri, main);
            target.hash = "";
            if (!files.has(target.href)) {
                files.set(target.href, { url: target.href, kind, bytes: 0 });
            }
        }
    }
    for (const entry of performance.getEntriesByType(
        "resource",
    ) as PerformanceResourceTiming[]) {
        const file = files.get(entry.name.split("#")[0]);
        if (file) {
            file.bytes =
                entry.decodedBodySize || entry.encodedBodySize || file.bytes;
        }
    }
    return [...files.values()];
}
