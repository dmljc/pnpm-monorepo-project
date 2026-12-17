import { INTERACTION_DEFAULTS } from "../config/constants";
import type { WebGLRenderer } from "three";

/** 仅统计交互帧耗时，排除静止补绘和 GTAO。 */
export class InteractionBudget {
    private readonly cpu: number[] = [];
    private readonly gpu: number[] = [];
    private started = 0;

    private record(samples: number[], ms: number): void {
        samples.push(ms);
        if (samples.length > INTERACTION_DEFAULTS.SAMPLE_SIZE) samples.shift();
    }

    /** 最近 60 个有效交互样本的 CPU / GPU 平均耗时（毫秒）。 */
    public summary(): string[] {
        return [this.cpu, this.gpu].map((samples) =>
            samples.length
                ? (samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(
                      1,
                  )
                : "—",
        );
    }

    private gl?: WebGL2RenderingContext;
    private timer?: {
        TIME_ELAPSED_EXT: number;
        GPU_DISJOINT_EXT: number;
    } | null;
    private query?: WebGLQuery;
    private measuring = false;

    /** GPU 每次只保留一个异步查询，结果未就绪时不阻塞主线程。 */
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
        )
            return;
        this.query = gl.createQuery() ?? undefined;
        if (this.query) {
            gl.beginQuery(this.timer.TIME_ELAPSED_EXT, this.query);
            this.measuring = true;
        }
    }

    public endFrame(): void {
        this.record(this.cpu, performance.now() - this.started);
        if (this.measuring && this.timer) {
            this.gl?.endQuery(this.timer.TIME_ELAPSED_EXT);
            this.measuring = false;
        }
    }

    public pollGPU(): void {
        const { gl, timer, query } = this;
        if (!gl || !timer || !query) return;
        if (gl.isContextLost() || !gl.isQuery(query)) {
            this.query = undefined;
            this.gl = undefined;
            return;
        }
        const disjoint = gl.getParameter(timer.GPU_DISJOINT_EXT);
        if (
            !disjoint &&
            !gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)
        )
            return;
        if (!disjoint) {
            const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
            if (Number.isFinite(ms) && ms > 0) {
                this.record(this.gpu, ms);
            }
        }
        gl.deleteQuery(query);
        this.query = undefined;
    }

    public dispose(): void {
        if (this.query) this.gl?.deleteQuery(this.query);
        this.query = undefined;
        this.gl = undefined;
    }
}
