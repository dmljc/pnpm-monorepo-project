/** 支持的固定渲染像素比。 */
export const PIXEL_RATIO_LEVELS = [1, 1.5, 2] as const;

export const SHADOW_MAP_SIZE_LEVELS = [1024, 2048, 4096, 8192] as const;

export const HELPERS = ["grid", "axes", "light", "shadow", "camera"] as const;
export const MONITORS = ["stats", "panel"] as const;
