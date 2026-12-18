import type { LoadModelOptions, LoadStage } from "../core/interface";

// 为解析、实例化和首帧留出独立阶段，下载结束不代表模型可见。
const START = {
    loading: 0,
    processing: 70,
    preparing: 90,
    rendering: 95,
    complete: 100,
} as const;

/** 每次调用独立跟踪；共享下载的多个调用方仍有各自的入景和绘制时机。 */
export class LoadProgressTracker {
    /** 上次上报的总进度，尚未上报时为 -1 */
    private last = -1;

    /** 本次加载是否已完成或失败 */
    private finished = false;

    /**
     * 为本次模型加载创建独立的进度跟踪器
     *
     * @param url - 模型文件地址
     * @param options - 本次模型加载配置
     * @param isActive - 判断当前加载任务是否仍然有效
     */
    constructor(
        private readonly url: string,
        private readonly options: LoadModelOptions,
        private readonly isActive: () => boolean,
    ) {}

    /**
     * 将下载或处理阶段的百分比换算为总进度
     *
     * @param stage - 当前加载阶段
     * @param percent - 当前阶段的完成百分比
     * @returns void
     */
    readonly report = (
        stage: "loading" | "processing",
        percent: number,
    ): void => {
        const start = START[stage];
        const end = stage === "loading" ? START.processing : START.preparing;
        const value = start + Math.floor(((end - start - 1) * percent) / 100);
        this.emit(stage, value, Math.floor(percent));
    };

    /**
     * 上报指定加载阶段的起始进度
     *
     * @param stage - 当前加载阶段
     * @returns void
     */
    enter(stage: Exclude<LoadStage, "error">): void {
        this.emit(stage, START[stage]);
    }

    /**
     * 保留当前进度并通知调用方加载失败
     *
     * @param error - 加载失败的原因
     * @returns void
     */
    readonly fail = (error: Error): void => {
        if (this.finished || !this.isActive()) {
            return;
        }

        this.emit("error", Math.max(0, this.last), undefined, error);
        if (this.isActive()) {
            this.options.onError?.(error);
        }
    };

    /**
     * 上报进度，过滤重复、倒退或任务结束后的更新
     *
     * @param stage - 当前加载阶段
     * @param progress - 模型加载总进度（百分比）
     * @param stageProgress - 当前阶段的进度（百分比）
     * @param error - 加载失败的原因
     * @returns void
     */
    private emit(
        stage: LoadStage,
        progress: number,
        stageProgress?: number,
        error?: Error,
    ): void {
        if (
            this.finished ||
            !this.isActive() ||
            (!error && progress <= this.last)
        ) {
            return;
        }

        this.last = progress;
        this.finished = stage === "complete" || stage === "error";
        this.options.onProgress?.({
            url: this.url,
            stage,
            progress,
            stageProgress,
            error,
        });
    }
}
