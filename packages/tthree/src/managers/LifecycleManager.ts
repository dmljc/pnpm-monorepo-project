type LifecycleState =
    "created" | "initializing" | "initialized" | "disposing" | "disposed";

/**
 * 生命周期管理器
 *
 * 负责应用状态转换、扩展清理回调，以及初始化期间延迟销毁。
 */
export class LifecycleManager {
    /** 当前生命周期状态 */
    private state: LifecycleState = "created";

    /** 初始化期间是否已请求销毁 */
    private disposeRequested = false;

    /** 销毁时执行的扩展清理回调 */
    private readonly disposers: Array<() => void> = [];

    /** 是否已完成初始化 */
    get isInitialized(): boolean {
        return this.state === "initialized";
    }

    /** 是否已进入或完成销毁 */
    get isDisposed(): boolean {
        return (
            this.disposeRequested ||
            this.state === "disposing" ||
            this.state === "disposed"
        );
    }

    /**
     * 进入初始化状态
     *
     * @returns void
     */
    beginInit(): void {
        if (this.isDisposed) {
            throw new Error("Tthree 已销毁，请创建新实例");
        }
        if (this.state !== "created") {
            throw new Error("Tthree 正在初始化");
        }

        this.state = "initializing";
    }

    /**
     * 标记初始化完成
     *
     * @returns void
     */
    finishInit(): void {
        if (this.disposeRequested) {
            throw new Error("Tthree 初始化期间已请求销毁");
        }

        this.state = "initialized";
    }

    /**
     * 取消未完成的初始化，恢复为已创建状态
     *
     * @returns void
     */
    cancelInit(): void {
        this.disposeRequested = false;
        this.state = "created";
    }

    /**
     * 注册销毁时执行的清理回调
     *
     * @param disposer - 清理函数
     * @returns void
     */
    addDisposer(disposer: () => void): void {
        if (this.isDisposed) {
            throw new Error("Tthree 已销毁，无法注册清理回调");
        }

        this.disposers.push(disposer);
    }

    /**
     * 开始销毁。初始化进行中时仅记录请求，返回 false。
     *
     * @returns 是否可以立即执行释放
     */
    beginDispose(): boolean {
        if (this.isDisposed) {
            return false;
        }

        // DOM 挂载回调可能同步请求销毁，等初始化退出后再回滚。
        if (this.state === "initializing") {
            this.disposeRequested = true;
            return false;
        }

        this.state = "disposing";
        return true;
    }

    /**
     * 执行并清空扩展清理回调
     *
     * @returns void
     */
    runDisposers(): void {
        for (const disposer of this.disposers) {
            try {
                disposer();
            } catch (error) {
                console.warn("[Tthree] 扩展清理回调执行失败", error);
            }
        }
        this.disposers.length = 0;
    }

    /**
     * 标记销毁完成
     *
     * @returns void
     */
    finishDispose(): void {
        this.state = "disposed";
    }
}

/**
 * 监听页面可见性变化
 *
 * 恢复可见时先展示已有状态，异步同步完成后再重绘。
 *
 * @param doc - 关联文档
 * @param invalidate - 请求重绘的回调
 * @param onResume - 页面恢复时的业务同步
 * @returns 取消监听的函数
 */
export function watchVisibility(
    doc: Document,
    invalidate: () => void,
    onResume?: (signal: AbortSignal) => void | Promise<void>,
): () => void {
    let pending: AbortController | undefined;
    const onChange = async (): Promise<void> => {
        pending?.abort();
        if (doc.visibilityState !== "visible") {
            return;
        }

        invalidate();
        if (!onResume) {
            return;
        }

        const controller = new AbortController();
        pending = controller;
        const { signal } = controller;
        try {
            await onResume(signal);
            if (!signal.aborted) {
                invalidate();
            }
        } catch (error) {
            if (!signal.aborted) {
                console.error("页面恢复后同步业务状态失败", error);
            }
        } finally {
            if (pending === controller) {
                pending = undefined;
            }
        }
    };

    doc.addEventListener("visibilitychange", onChange);
    return () => {
        doc.removeEventListener("visibilitychange", onChange);
        pending?.abort();
    };
}
