import { ACESFilmicToneMapping } from "three";

/**
 * 默认常量配置
 *
 * 渲染器、相机、控制器、场景、网格与坐标轴的默认参数
 */

/**
 * 渲染器默认配置
 */
export const RENDERER_DEFAULTS = {
    /** WebGL2 上下文配置 */
    CONTEXT_ATTRIBUTES: {
        // depth 默认为 true，不重复设置。
        alpha: true,
        antialias: true,
        stencil: true,
        powerPreference: "high-performance",
    } as WebGLContextAttributes,

    /** 渲染器输出配置（默认 sRGB / exposure=1 不重复设置） */
    OUTPUT: {
        toneMapping: ACESFilmicToneMapping,
    },

    /**
     * 像素比策略。孪生大屏 CSS 分辨率已经很高，不宜再跟满 devicePixelRatio。
     */
    PIXEL_RATIO: {
        /** 未传 maxPixelRatio 且非超大屏时的默认上限 */
        defaultMax: 1.5,
        /** 业务可配的硬上限 */
        hardMax: 2,
        /** CSS 宽度 ≥ 该值时，自动上限降为 largeScreenMax */
        largeScreenWidth: 2560,
        largeScreenMax: 1,
        /** CSS 宽度 ≥ 该值且未到超大屏时，自动上限 */
        midScreenWidth: 1920,
        midScreenMax: 1.25,
        /** 单帧渲染像素预算，超出则继续下调 pixelRatio */
        maxRenderPixels: 8_000_000,
    },
} as const;

/**
 * 相机默认配置
 */
export const CAMERA_DEFAULTS = {
    /** 透视相机参数 */
    PERSPECTIVE: {
        fov: 75,
        // near 默认 0.1，创建时省略。
        far: 5000,
    },

    /** 默认相机位置（俯视角度） */
    POSITION: {
        x: 0,
        y: 80,
        z: 80,
    },
} as const;

/**
 * 控制器默认配置
 */
export const CONTROLS_DEFAULTS = {
    /** OrbitControls 配置 */
    ORBIT: {
        // 仅覆盖与 OrbitControls 默认值不同的项。
        enableDamping: true,
        minDistance: 1,
        maxDistance: 1000,
    },
} as const;

/**
 * 场景默认配置
 */
export const SCENE_DEFAULTS = {
    /** 背景颜色 */
    BACKGROUND: 0xf0f0f0,

    /**
     * 方向光阴影。
     * 模型加载后按包围盒摆一次光源和阴影范围。
     */
    SHADOW: {
        /** 孪生大屏默认分辨率，可配 1024–2048 */
        mapSize: 1024,
        /** 阴影贴图边长下限 */
        mapSizeMin: 1024,
        /** 阴影贴图边长上限 */
        mapSizeMax: 2048,
        /** 大场景采用较强侧向主光，增强接触阴影层次 */
        directionalIntensity: 2.2,
        /** 环境光强度（浅色背景上宜偏低） */
        ambientIntensity: 0.3,
        /** 阴影深度偏移，减轻痤疮伪影 */
        bias: -0.00005,
        /** 法线偏移相对 texel 的倍数 */
        normalBiasTexels: 1,
        /** 主光方向（未归一化） */
        sunDirection: { x: 1, y: 1.5, z: 1 },
    },
} as const;

/**
 * 网格默认配置
 */
export const GRID_DEFAULTS = {
    /** 网格大小（GridHelper 默认 10） */
    SIZE: 100,
    /** 网格颜色（默认 0x888888） */
    COLOR: 0xcccccc,
    /** 中心线颜色（默认 0x444444） */
    CENTER_COLOR: 0x999999,
} as const;

/**
 * 坐标轴默认配置
 */
export const AXES_DEFAULTS = {
    /** 坐标轴长度 */
    SIZE: 50,
} as const;
