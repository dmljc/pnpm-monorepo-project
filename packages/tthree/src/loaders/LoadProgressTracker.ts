import type { LoadModelOptions, LoadStage } from "../core/interface";
import { notify } from "../utils/notify";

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
    private last = -1;
    private finished = false;

    constructor(
        private readonly url: string,
        private readonly options: LoadModelOptions,
        private readonly isActive: () => boolean,
    ) {}

    readonly report = (
        stage: "loading" | "processing",
        percent: number,
    ): void => {
        const start = START[stage];
        const end = stage === "loading" ? START.processing : START.preparing;
        const value = start + Math.floor(((end - start - 1) * percent) / 100);
        this.emit(stage, value, Math.floor(percent));
    };

    enter(stage: Exclude<LoadStage, "error">): void {
        this.emit(stage, START[stage]);
    }

    readonly fail = (error: Error): void => {
        if (this.finished || !this.isActive()) return;
        this.emit("error", Math.max(0, this.last), undefined, error);
        const { onError } = this.options;
        if (onError && this.isActive())
            void notify("onError", () => onError(error));
    };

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
        )
            return;
        this.last = progress;
        this.finished = stage === "complete" || stage === "error";
        const { onProgress } = this.options;
        if (onProgress)
            void notify("onProgress", () =>
                onProgress({
                    url: this.url,
                    stage,
                    progress,
                    stageProgress,
                    error,
                }),
            );
    }
}
