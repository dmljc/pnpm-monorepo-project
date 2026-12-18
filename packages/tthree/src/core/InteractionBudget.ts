import { INTERACTION_DEFAULTS } from "../config/defaults";
import type { WebGLRenderer } from "three";

/** 仅统计交互帧耗时，排除静止补绘和 GTAO。 */
export class InteractionBudget {
    /** 最近的交互帧 CPU 耗时样本（毫秒） */
    private readonly cpu: number[] = [];

    /** 最近的交互帧 GPU 耗时样本（毫秒） */
    private readonly gpu: number[] = [];

    /** 当前交互帧的开始时间（毫秒） */
    private started = 0;

    /**
     * 记录交互帧耗时，超过采样上限时移除最早的样本
     *
     * @param samples - 对应的耗时样本队列
     * @param ms - 本次耗时（毫秒）
     * @returns void
     */
    private record(samples: number[], ms: number): void {
        samples.push(ms);
        if (samples.length > INTERACTION_DEFAULTS.SAMPLE_SIZE) {
            samples.shift();
        }
    }

    /**
     * 计算近期交互帧的平均耗时
     *
     * @returns 依次为 CPU、GPU 平均耗时（毫秒），无样本时显示“—”
     */
    public summary(): string[] {
        return [this.cpu, this.gpu].map((samples) =>
            samples.length
                ? (samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(
                      1,
                  )
                : "—",
        );
    }

    /** 用于 GPU 计时的 WebGL 上下文 */
    private gl?: WebGL2RenderingContext;

    /** GPU 计时扩展，不支持时为 null */
    private timer?: {
        TIME_ELAPSED_EXT: number;
        GPU_DISJOINT_EXT: number;
    } | null;

    /** 正在计时或等待读取结果的 GPU 查询 */
    private query?: WebGLQuery;

    /** 当前帧是否已开始 GPU 计时 */
    private measuring = false;

    /**
     * 开始交互帧计时，上一条 GPU 查询未完成时仅记录 CPU 耗时
     *
     * @param renderer - 当前帧使用的渲染器
     * @returns void
     */
    public beginFrame(renderer: WebGLRenderer): void {
        this.started = performance.now();
        if (!this.gl) {
            this.gl = renderer.getContext() as WebGL2RenderingContext;
            this.timer = this.gl.getExtension(
                "EXT_disjoint_timer_query_webgl2",
            );
        }
        const gl = this.gl;
        if (
            !this.timer ||
            this.query ||
            gl.getQuery(this.timer.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)
        ) {
            return;
        }

        this.query = gl.createQuery() ?? undefined;
        if (this.query) {
            gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.query);
            this.measuring = true;
        }
    }

    /**
     * 记录当前帧的 CPU 耗时并结束本帧的 GPU 查询
     *
     * @returns void
     */
    public endFrame(): void {
        this.record(this.cpu, performance.now() - this.started);
        if (this.measuring && this.timer) {
            this.gl?.endQuery(this.timer.TIME_ELAPSED_EXT);
            this.measuring = false;
        }
    }

    /**
     * 读取已完成的 GPU 计时结果，丢弃无效样本
     *
     * @returns void
     */
    public pollGPU(): void {
        const { gl, timer, query } = this;
        if (!gl || !timer || !query) {
            return;
        }
        if (gl.isContextLost() || !gl.isQuery(query)) {
            this.query = undefined;
            this.gl = undefined;
            return;
        }

        const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
        if (
            !disjoint &&
            !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)
        ) {
            return;
        }
        if (!disjoint) {
            const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
            if (Number.isFinite(ms) && ms > 0) {
                this.record(this.gpu, ms);
            }
        }
        gl.deleteQuery(query);
        this.query = undefined;
    }

    /**
     * 释放未完成的 GPU 查询并清除上下文引用
     *
     * @returns void
     */
    public dispose(): void {
        if (this.query) {
            this.gl?.deleteQuery(this.query);
        }
        this.query = undefined;
        this.gl = undefined;
    }
}
