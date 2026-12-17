import type { ModelLoadResult } from "./ModelLoader";

/** 每批最多两个解析任务，结果按输入顺序返回；失败时回收未交付的实例。 */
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
        for (const result of results) result?.dispose();
        if (error) throw error.reason;
        return [];
    }
    return results.filter((result) => result !== null);
}
