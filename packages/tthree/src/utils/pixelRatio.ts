/**
 * 像素比工具
 *
 * 按大屏策略与像素预算计算渲染器 pixelRatio
 */
import { RENDERER_DEFAULTS } from "../config/constants";

/**
 * 按容器宽度和业务上限，算出本次可用的最大像素比
 *
 * @param cssWidth - 容器 CSS 宽度
 * @param maxPixelRatio - 业务显式上限；不传则按大屏策略自动选择
 * @returns 最大像素比
 */
export function resolveMaxPixelRatio(
    cssWidth: number,
    maxPixelRatio?: number,
): number {
    const {
        defaultMax,
        hardMax,
        largeScreenWidth,
        largeScreenMax,
        midScreenWidth,
        midScreenMax,
    } = RENDERER_DEFAULTS.PIXEL_RATIO;

    if (Number.isFinite(maxPixelRatio) && (maxPixelRatio as number) > 0) {
        return Math.min(maxPixelRatio as number, hardMax);
    }

    if (cssWidth >= largeScreenWidth) return largeScreenMax;
    if (cssWidth >= midScreenWidth) return midScreenMax;
    return defaultMax;
}

/**
 * 结合设备像素比、大屏策略和像素预算，计算最终 pixelRatio。
 *
 * @param cssWidth - 容器 CSS 宽度
 * @param cssHeight - 容器 CSS 高度
 * @param maxPixelRatio - 业务显式上限
 * @returns 传给 renderer.setPixelRatio 的值
 */
export function resolvePixelRatio(
    cssWidth: number,
    cssHeight: number,
    maxPixelRatio?: number,
): number {
    const dpr =
        typeof window !== "undefined" &&
        Number.isFinite(window.devicePixelRatio)
            ? Math.max(window.devicePixelRatio, 1)
            : 1;
    let ratio = Math.min(dpr, resolveMaxPixelRatio(cssWidth, maxPixelRatio));

    const area = Math.max(cssWidth, 1) * Math.max(cssHeight, 1);
    const budget = RENDERER_DEFAULTS.PIXEL_RATIO.maxRenderPixels;
    if (area * ratio * ratio > budget) {
        ratio = Math.min(ratio, Math.sqrt(budget / area));
    }

    // 不低于 1，避免画布比 CSS 还糊；预算极端时仍可被压到接近 1。
    return Math.max(1, Math.round(ratio * 100) / 100);
}
