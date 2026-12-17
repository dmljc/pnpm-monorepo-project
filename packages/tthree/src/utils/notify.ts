/** 观察者失败不应中断加载、绘制或其余通知。调用方无需等待异步回调。 */
export async function notify(
    name: string,
    callback: () => void,
): Promise<void> {
    try {
        await callback();
    } catch (error) {
        console.error(`[tthree] ${name} 回调异常`, error);
    }
}
