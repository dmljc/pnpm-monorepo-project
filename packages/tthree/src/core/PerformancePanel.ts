import type { PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { measureFrustum, type FrustumStats } from "../utils/frustumStats";

/** 面板刷新间隔。数字按帧累计，满一秒再写到界面上。 */
const UPDATE_INTERVAL_MS = 1000;

/** three Stats 固定高 48px，面板放在它下面并留 4px 间距。 */
const PANEL_TOP_PX = 52;

/**
 * 性能面板。显示帧率、绘制量、模型大小和画面尺寸。
 * 由渲染循环每帧记一次，大约每秒改一次文字。
 */
export class PerformancePanel {
    /** 面板根节点 */
    private readonly root: HTMLDivElement;

    /** 帧率数值 */
    private readonly fpsNode: HTMLSpanElement;

    /** 绘制次数数值 */
    private readonly callsNode: HTMLSpanElement;

    /** 三角形数值 */
    private readonly trianglesNode: HTMLSpanElement;

    /** 模型文件大小 */
    private readonly modelNode: HTMLSpanElement;

    /** 像素比数值 */
    private readonly ratioNode: HTMLSpanElement;

    /** 画布尺寸数值 */
    private readonly canvasNode: HTMLSpanElement;

    /** 视锥诊断行，仅显式启用时挂载 */
    private readonly frustumNodes: HTMLSpanElement[] = [];

    /** 自上次刷新以来的渲染帧数 */
    private frames = 0;

    /** 上次把数字写到界面上的时间 */
    private lastSample = 0;

    constructor(showFrustumStats = false) {
        this.root = document.createElement("div");
        this.root.dataset.performancePanel = "true";
        applyPanelStyle(this.root);
        this.fpsNode = this.addRow("帧率");
        this.callsNode = this.addRow("绘制次数");
        this.trianglesNode = this.addRow("三角形");
        this.modelNode = this.addRow("已加载模型资源");
        this.ratioNode = this.addRow("像素比");
        this.canvasNode = this.addRow("画布尺寸");
        if (showFrustumStats) {
            this.frustumNodes.push(
                this.addRow("包围球估算 Mesh 内/外"),
                this.addRow("包围球估算三角形 内/外"),
            );
        }
    }

    /**
     * 把面板插入页面。已经插入时不重复插入。
     *
     * @param parent - 挂载父节点，默认 document.body
     */
    public mount(parent: ParentNode = document.body): void {
        if (this.root.isConnected) return;

        this.frames = 0;
        this.lastSample = performance.now();
        parent.appendChild(this.root);
    }

    /**
     * 按实际绘制次数统计帧率，空闲时也刷新面板。
     *
     * @param renderer - 当前渲染器
     * @param rendered - 本轮是否提交了绘制
     */
    public update(
        renderer: WebGLRenderer,
        rendered = true,
        scene?: Scene,
        camera?: PerspectiveCamera,
    ): void {
        if (rendered) this.frames += 1;
        const now = performance.now();
        const elapsed = now - this.lastSample;
        if (elapsed < UPDATE_INTERVAL_MS) return;

        const fps = Math.round((this.frames * 1000) / elapsed);
        this.frames = 0;
        this.lastSample = now;

        const canvas = renderer.domElement;
        const cssWidth = canvas.clientWidth;
        const cssHeight = canvas.clientHeight;
        const ratio = cssWidth > 0 ? canvas.width / cssWidth : 0;

        setText(this.fpsNode, `${fps} 帧/秒`);
        setText(
            this.callsNode,
            `${formatCount(renderer.info.render.calls)} 次/帧`,
        );
        setText(this.trianglesNode, formatWan(renderer.info.render.triangles));
        setText(this.ratioNode, ratio > 0 ? `${ratio.toFixed(2)} 倍` : "—");
        setText(this.canvasNode, `${cssWidth}×${cssHeight} 像素`);

        if (this.frustumNodes.length && scene && camera) {
            const stats = measureFrustum(scene, camera);
            this.updateFrustumStats(stats);
        }
    }

    /** 更新诊断行。 */
    private updateFrustumStats(stats: FrustumStats): void {
        const [meshNode, triangleNode] = this.frustumNodes;
        if (!meshNode || !triangleNode) return;
        setText(
            meshNode,
            `${formatCount(stats.visibleMeshes)} / ${formatCount(stats.culledMeshes)}（总 ${formatCount(stats.totalMeshes)}）`,
        );
        const totalTriangles = stats.visibleTriangles + stats.culledTriangles;
        setText(
            triangleNode,
            `${formatWan(stats.visibleTriangles)} / ${formatWan(stats.culledTriangles)}（总 ${formatWan(totalTriangles)}）`,
        );
    }

    /**
     * 写入当前场景里模型文件的大小。
     *
     * @param bytes - 已加入场景的模型文件字节数
     */
    public setModelBytes(bytes: number): void {
        setText(this.modelNode, bytes > 0 ? formatMegabytes(bytes) : "—");
    }

    /**
     * 从页面移除面板。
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

        this.root.append(labelNode, valueNode);
        return valueNode;
    }
}

/**
 * 套用面板外观。固定在视口左上角、Stats 下方，不拦截画布操作。
 *
 * @param panel - 面板根节点
 */
function applyPanelStyle(panel: HTMLDivElement): void {
    const style = panel.style;
    style.position = "fixed";
    style.top = `${PANEL_TOP_PX}px`;
    style.left = "0";
    style.zIndex = "3";
    style.display = "grid";
    style.gridTemplateColumns = "auto auto";
    style.columnGap = "16px";
    style.rowGap = "4px";
    style.minWidth = "196px";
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
    return `${Math.round(value / 10000)} 万`;
}

/**
 * 按十进制 MB（1 MB = 1,000,000 bytes）显示，和 Finder / 文件属性一致。
 *
 * @param bytes - 文件字节数
 * @returns 带单位的大小
 */
function formatMegabytes(bytes: number): string {
    return `${(bytes / 1_000_000).toFixed(1)} MB`;
}
