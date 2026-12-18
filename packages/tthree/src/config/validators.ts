import type { TthreeConfig } from "../core/interface";
import {
    HELPERS,
    MONITORS,
    PIXEL_RATIO_LEVELS,
    SHADOW_MAP_SIZE_LEVELS,
} from "./constants";

/**
 * 校验辅助器和性能监测配置，格式或取值不合法时抛出异常
 *
 * @param config - 应用配置
 * @returns void
 */
export function validateOptions(config: TthreeConfig) {
    for (const [key, allowed] of [
        ["helpers", HELPERS],
        ["performance", MONITORS],
    ] as const) {
        const values = config[key];
        if (values === undefined) {
            continue;
        }
        if (!Array.isArray(values)) {
            throw new TypeError(`${key} 必须为数组`);
        }

        for (const value of values) {
            if (!allowed.some((item) => item === value)) {
                throw new RangeError(`${key} 取值为 ${allowed.join("、")}`);
            }
        }
    }
}

/**
 * 校验像素比或阴影贴图尺寸是否属于支持的档位
 *
 * @param key - 要校验的配置项
 * @param value - 待校验的档位值
 * @returns void
 */
export function validateLevel(key: "pixelRatio" | "shadows", value: number) {
    const levels =
        key === "pixelRatio" ? PIXEL_RATIO_LEVELS : SHADOW_MAP_SIZE_LEVELS;
    if (!levels.some((level) => level === value)) {
        throw new RangeError(`${key} 必须为 ${levels.join("、")}`);
    }
}
