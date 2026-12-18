import type { ModelLoadResult } from "./ModelLoader";

/**
 * 按输入顺序批量加载模型，最多同时执行两个任务，异常时回收未交付的实例
 *
 * @param urls - 待加载的模型地址列表
 * @param load - 加载单个模型的函数
 * @param stopped - 判断是否已停止批量加载
 * @returns 按输入顺序排列的成功加载结果，停止时返回空数组
 */
export async function loadBatch(
    urls: string[],
    load: (url: string) => Promise<ModelLoadResult | null>,
    stopped: () => boolean,
): Promise<ModelLoadResult[]> {
    const results: (ModelLoadResult | null)[] = [];
    let cursor = 0;
    let failed = false;
    async function worker() {
        while (cursor < urls.length && !failed && !stopped()) {
            const index = cursor++;
            try {
                results[index] = await load(urls[index]);
            } catch (error) {
                failed = true;
                throw error;
            }
        }
    }
    const workers = await Promise.allSettled([worker(), worker()]);
    const error = workers.find((result) => result.status === "rejected");
    if (error || stopped()) {
        for (const result of results) {
            result?.dispose();
        }
        if (error) {
            throw error.reason;
        }
        return [];
    }
    return results.filter((result) => result !== null);
}
