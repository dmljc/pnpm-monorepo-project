/**
 * 生命周期管理器
 *
 * 负责管理应用的生命周期状态和资源清理
 */
export class LifecycleManager {
    /** 是否已初始化 */
    private initialized: boolean = false;

    /** 资源释放回调列表 */
    private disposers: Array<() => void> = [];

    /**
     * 获取初始化状态
     *
     * @returns 是否已初始化
     */
    public isInitialized(): boolean {
        return this.initialized;
    }

    /**
     * 设置初始化状态
     *
     * @param value - 是否已初始化
     */
    public setInitialized(value: boolean): void {
        this.initialized = value;
    }

    /**
     * 注册一个在销毁时执行的清理函数
     *
     * @param disposer - 清理函数
     */
    public addDisposer(disposer: () => void): void {
        this.disposers.push(disposer);
    }

    /**
     * 执行所有注册的清理函数
     */
    public dispose(): void {
        if (this.disposers.length > 0) {
            for (const disposer of this.disposers) {
                try {
                    disposer();
                } catch (err) {
                    console.warn("[LifecycleManager] disposer 执行失败", err);
                }
            }
            this.disposers = [];
        }
    }

    /**
     * 获取已注册的清理函数数量
     *
     * @returns 清理函数数量
     */
    public getDisposersCount(): number {
        return this.disposers.length;
    }
}

/**
 * 监听页面可见性变化
 *
 * 恢复可见时先展示已有状态，异步同步完成后再重绘。
 *
 * @param doc - 关联文档
 * @param invalidate - 请求重绘的回调
 * @param onResume - 页面恢复时的业务同步（可选）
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
        if (doc.visibilityState !== "visible") return;

        invalidate();
        if (!onResume) return;
        const controller = new AbortController();
        pending = controller;
        const { signal } = controller;
        try {
            await onResume(signal);
            if (!signal.aborted) invalidate();
        } catch (error) {
            if (!signal.aborted)
                console.error("页面恢复后同步业务状态失败", error);
        } finally {
            if (pending === controller) pending = undefined;
        }
    };

    doc.addEventListener("visibilitychange", onChange);
    return () => {
        doc.removeEventListener("visibilitychange", onChange);
        pending?.abort();
    };
}
