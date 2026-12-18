import type { AssetLoadManager } from "../managers/AssetLoadManager";
import { SceneMemory } from "../utils/sceneMemory";
import type { InteractionBudget } from "./InteractionBudget";
import { Mesh, type Object3D } from "three";
import type { ModelResource, ModelLoadResult } from "../loaders/ModelLoader";
import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { estimateTriangles, measureFrustum } from "../utils/frustumStats";

export type ModelCounts = AssetLoadManager["resourceCounts"];

/** 面板刷新间隔。数字按帧累计，满一秒再写到界面上。 */
const UPDATE_INTERVAL_MS = 1000;

/** three Stats 固定高 48px，面板放在它下面并留 4px 间距。 */
const PANEL_TOP_PX = 52;

/**
 * 性能面板
 *
 * 显示帧率、绘制量、模型大小和画面尺寸；由渲染循环记账，约每秒刷新一次文字
 */
export class PerformancePanel {
    /** 面板根节点 */
    private readonly root: HTMLDivElement;

    /** 帧率数值 */
    private readonly fpsNode: HTMLSpanElement;

    /** 运行状态数值 */
    private readonly stateNode: HTMLSpanElement;

    /** CPU 耗时显示节点 */
    private readonly cpuNode: HTMLSpanElement;

    /** GPU 耗时显示节点 */
    private readonly gpuNode: HTMLSpanElement;

    /** 上一帧是否发生相机交互 */
    private lastInteraction = false;

    /**
     * 保存本帧的交互状态，并重置相机变化标记
     *
     * @returns void
     */
    public endFrame(): void {
        this.lastInteraction = this.cameraChanged;
        this.cameraChanged = false;
    }

    /** 绘制次数数值 */
    private readonly callsNode: HTMLSpanElement;

    /** 渲染三角形数值 */
    private readonly trianglesNode: HTMLSpanElement;

    /** 模型文件大小 */
    private readonly modelNode: HTMLSpanElement;

    /** 像素比数值 */
    private readonly ratioNode: HTMLSpanElement;

    /** 画布尺寸数值 */
    private readonly canvasNode: HTMLSpanElement;

    /** Mesh 剔除率 */
    private readonly meshRate: HTMLSpanElement;

    /** 三角形剔除率 */
    private readonly triangleRate: HTMLSpanElement;

    /** 自上次刷新以来的渲染帧数 */
    private frames = 0;

    /** 本帧是否发生过相机交互 */
    private cameraChanged = false;

    /** 采样窗口内是否存在动画更新 */
    private animated = false;

    /** 模型根节点到资源清单的映射 */
    private readonly files = new WeakMap<Object3D, readonly ModelResource[]>();

    /** 场景三角形数值 */
    private readonly sceneTriangles: HTMLSpanElement;

    /**
     * 标记下一次绘制由相机变化触发
     *
     * @returns void
     */
    public noteCameraChange(): void {
        this.cameraChanged = true;
    }

    /**
     * 记录已加载模型的资源清单，供文件大小统计使用
     *
     * @param result - 模型加载结果
     * @returns void
     */
    public trackModel(result: ModelLoadResult): void {
        if (result.resources) {
            this.files.set(result.model, result.resources);
        }
    }

    /** 渲染器已分配的几何体、纹理和着色器程序数量 */
    private readonly rendererCounts: HTMLSpanElement;

    /** SDK 持有的模型实例、缓存和加载任务数量 */
    private readonly modelCounts: HTMLSpanElement;

    /** 场景几何缓冲的 CPU 和 GPU 用量 */
    private readonly geometryMemory: HTMLSpanElement;

    /** 场景材质纹理估算用量 */
    private readonly textureMemory: HTMLSpanElement;

    /** 浏览器报告的已用 JavaScript 堆 */
    private readonly heapMemory: HTMLSpanElement;

    /** 上次把数字写到界面上的时间 */
    private lastSample = 0;

    /**
     * 创建性能面板
     *
     * @param getCounts - 获取当前模型资源数量
     */
    constructor(private readonly getCounts: () => ModelCounts | undefined) {
        this.root = document.createElement("div");
        this.root.dataset.performancePanel = "true";
        applyPanelStyle(this.root);
        this.fpsNode = this.addRow("帧率");
        this.stateNode = this.addRow("状态");
        this.cpuNode = this.addRow("CPU 耗时");
        this.gpuNode = this.addRow("GPU 耗时");

        this.callsNode = this.addRow("绘制次数");
        this.sceneTriangles = this.addRow("场景三角形");
        this.trianglesNode = this.addRow("渲染三角形");
        this.modelNode = this.addRow("场景文件大小");
        this.ratioNode = this.addRow("像素比");
        this.canvasNode = this.addRow("渲染尺寸");
        this.meshRate = this.addRow("Mesh 剔除率");
        this.triangleRate = this.addRow("三角形剔除率");
        this.rendererCounts = this.addRow("几何 / 纹理 / 程序");
        this.modelCounts = this.addRow("实例 / 缓存 / 任务");
        this.geometryMemory = this.addRow("几何 CPU / GPU≈");
        this.textureMemory = this.addRow("材质纹理 GPU≈");
        this.heapMemory = this.addRow("JS 已用堆");
    }

    /**
     * 把面板插入页面。已经插入时不重复插入。
     *
     * @param parent - 挂载父节点，默认 `document.body`
     * @returns void
     */
    public mount(parent: ParentNode = document.body): void {
        if (this.root.isConnected) {
            return;
        }

        this.frames = 0;
        this.lastSample = performance.now();
        parent.appendChild(this.root);
    }

    /**
     * 按实际绘制次数统计帧率；空闲时也刷新面板状态
     *
     * @param renderer - 当前渲染器
     * @param rendered - 本轮是否提交了绘制
     * @param scene - 场景（用于资源与视锥统计）
     * @param camera - 相机（用于视锥统计）
     * @param animating - 本轮是否存在动画更新
     * @param budget - 交互帧的 CPU 和 GPU 耗时统计
     * @returns void
     */
    public update(
        renderer: WebGLRenderer,
        rendered = true,
        scene?: Scene,
        camera?: PerspectiveCamera,
        animating = false,
        budget?: InteractionBudget,
    ): void {
        if (rendered) {
            this.frames += 1;
        }
        this.animated ||= animating;
        const now = performance.now();
        const elapsed = now - this.lastSample;
        if (elapsed < UPDATE_INTERVAL_MS) {
            return;
        }
        if (budget) {
            const [cpu, gpu] = budget.summary();
            setText(this.cpuNode, cpu === "—" ? cpu : `${cpu} ms`);
            setText(this.gpuNode, gpu === "—" ? gpu : `${gpu} ms`);
        }

        const drew = this.frames > 0;
        const state = !drew
            ? "静止"
            : this.lastInteraction
              ? "相机交互"
              : this.animated
                ? "动画"
                : "按需更新";
        this.animated = false;
        const fps = Math.round((this.frames * 1000) / elapsed);
        this.frames = 0;
        this.lastSample = now;

        const canvas = renderer.domElement;
        const ratio = renderer.getPixelRatio();

        setText(this.fpsNode, `${fps} FPS`);
        setText(this.stateNode, state);
        setText(
            this.callsNode,
            `${formatCount(renderer.info.render.calls)} 次/帧`,
        );
        setText(this.trianglesNode, formatWan(renderer.info.render.triangles));
        setText(this.ratioNode, ratio > 0 ? `${ratio.toFixed(2)} 倍` : "—");
        setText(this.canvasNode, `${canvas.width}×${canvas.height} 像素`);

        // 加载、回收和堆内存变化不一定触发绘制，静止时也要采样。
        const { memory, programs } = renderer.info;
        setText(
            this.rendererCounts,
            `${memory.geometries} / ${memory.textures} / ${programs?.length ?? "—"}`,
        );
        const counts = this.getCounts();
        setText(
            this.modelCounts,
            counts
                ? `${counts.instances} / ${counts.cached} / ${counts.loading}`
                : "0 / 0 / 0",
        );
        const heap = (
            performance as Performance & { memory?: { usedJSHeapSize: number } }
        ).memory?.usedJSHeapSize;
        setText(
            this.heapMemory,
            heap === undefined ? "不支持" : `${mib(heap)} MiB`,
        );

        if (!drew || !scene) {
            return;
        }

        this.updateResources(scene);
        if (camera) {
            const stats = measureFrustum(scene, camera);
            const total = stats.visibleTriangles + stats.culledTriangles;
            setText(
                this.meshRate,
                percent(stats.culledMeshes, stats.totalMeshes),
            );
            setText(this.triangleRate, percent(stats.culledTriangles, total));
        }
    }

    /**
     * 汇总场景文件、几何缓冲和材质纹理，采样结束后不保留资源引用
     *
     * @param scene - 当前场景
     * @returns void
     */
    private updateResources(scene: Scene): void {
        const files = new Map<string, ModelResource>();
        const memory = new SceneMemory();
        // 场景总量包含隐藏和视锥外的网格，不随观察角度变化。
        let triangles = 0;
        scene.traverse((object) => {
            const resources = this.files.get(object);
            if (resources) {
                for (const file of resources) {
                    if (!files.get(file.url)?.bytes) {
                        files.set(file.url, file);
                    }
                }
            }
            memory.include(object);
            if (!(object instanceof Mesh)) {
                return;
            }
            triangles += estimateTriangles(object);
        });
        setText(
            this.geometryMemory,
            `${mib(memory.cpu)} / ${mib(memory.gpu)} MiB`,
        );
        setText(
            this.textureMemory,
            `${mib(memory.textures)} MiB${memory.partial ? "（部分）" : ""}`,
        );
        setText(this.sceneTriangles, formatWan(triangles));
        let total = 0;
        let missing = false;
        for (const file of files.values()) {
            total += file.bytes;
            if (!file.bytes) {
                missing = true;
            }
        }
        setText(
            this.modelNode,
            total
                ? formatMegabytes(total) + (missing ? "（部分）" : "")
                : missing
                  ? "未知"
                  : "—",
        );
    }

    /**
     * 从页面移除面板。
     *
     * @returns void
     */
    public dispose(): void {
        this.root.remove();
    }

    /**
     * 增加一行标签和数值。
     *
     * @param label - 左侧标签
     * @returns 右侧数值节点
     */
    private addRow(label: string): HTMLSpanElement {
        const labelNode = document.createElement("span");
        labelNode.textContent = label;
        labelNode.style.color = "#a1a1aa";

        const valueNode = document.createElement("span");
        valueNode.textContent = "—";
        valueNode.style.textAlign = "right";
        valueNode.style.whiteSpace = "nowrap";
        valueNode.style.overflow = "hidden";
        valueNode.style.textOverflow = "ellipsis";

        this.root.append(labelNode, valueNode);
        return valueNode;
    }
}

/**
 * 套用面板外观。固定在视口左上角、Stats 下方，不拦截画布操作。
 *
 * @param panel - 面板根节点
 * @returns void
 */
function applyPanelStyle(panel: HTMLDivElement): void {
    const style = panel.style;
    style.position = "fixed";
    style.top = `${PANEL_TOP_PX}px`;
    style.left = "0";
    style.zIndex = "3";
    style.display = "grid";
    style.gridTemplateColumns = "auto 1fr";
    style.columnGap = "12px";
    style.rowGap = "2px";
    style.boxSizing = "border-box";
    style.width = "min(288px, 100vw)";
    style.padding = "10px 12px";
    style.background = "rgba(0, 0, 0, 0.72)";
    style.color = "#f4f4f5";
    style.fontFamily = "ui-monospace, SFMono-Regular, Menlo, monospace";
    style.fontSize = "12px";
    style.lineHeight = "18px";
    style.pointerEvents = "none";
}

/**
 * 文字没变时不写 DOM。
 *
 * @param node - 显示数值的节点
 * @param text - 新的文字
 * @returns void
 */
function setText(node: HTMLSpanElement, text: string): void {
    if (node.textContent !== text) {
        node.textContent = text;
    }
}

/**
 * 整数用千分位显示。
 *
 * @param value - 计数值
 * @returns 本地化后的数字
 */
function formatCount(value: number): string {
    return value.toLocaleString("zh-CN");
}

/**
 * 三角形数量换成万，四舍五入成整数。
 *
 * @param value - 三角形个数
 * @returns 以万为单位的整数
 */
function formatWan(value: number): string {
    return value < 10000
        ? formatCount(value)
        : `${(value / 10000).toFixed(2)} 万`;
}

/**
 * 按十进制 MB（1 MB = 1,000,000 bytes）显示，和 Finder / 文件属性一致。
 *
 * @param bytes - 文件字节数
 * @returns 带单位的大小
 */
function formatMegabytes(bytes: number): string {
    if (bytes < 1000) {
        return `${bytes} B`;
    }
    if (bytes < 100000) {
        return `${(bytes / 1000).toFixed(1)} KB`;
    }
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

/**
 * 将内存字节数换算为 MiB
 *
 * @param bytes - 内存字节数
 * @returns 保留一位小数的数值
 */
function mib(bytes: number): string {
    return (bytes / 1048576).toFixed(1);
}

/**
 * 计算百分比文案
 *
 * @param outside - 分子（如被剔除数量）
 * @param total - 分母
 * @returns 百分比字符串；总数为 0 时返回破折号
 */
function percent(outside: number, total: number): string {
    return total ? `${((outside / total) * 100).toFixed(1)}%` : "—";
}
