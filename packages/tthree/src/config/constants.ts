import { ACESFilmicToneMapping, SRGBColorSpace } from "three";

/**
 * Three.js 基础封装常量定义
 * @packageDocumentation
 */

/**
 * 渲染器默认配置
 */
export const RENDERER_DEFAULTS = {
    /** WebGL2 上下文配置 */
    CONTEXT_ATTRIBUTES: {
        alpha: true,
        antialias: true,
        depth: true,
        stencil: true,
        powerPreference: "high-performance",
    } as WebGLContextAttributes,

    /** 渲染器输出配置 */
    OUTPUT: {
        colorSpace: SRGBColorSpace,
        toneMapping: ACESFilmicToneMapping,
        toneMappingExposure: 1,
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
        near: 0.1,
        far: 1000,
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
        enableDamping: true,
        dampingFactor: 0.05,
        rotateSpeed: 1.0,
        zoomSpeed: 1.0,
        panSpeed: 1.0,
        minDistance: 1,
        maxDistance: 1000,
        maxPolarAngle: Math.PI,
    },
} as const;

/**
 * 场景默认配置
 */
export const SCENE_DEFAULTS = {
    /** 背景颜色 */
    BACKGROUND: 0xf0f0f0,

    /** 雾效配置 */
    FOG: {
        color: 0xf0f0f0,
        near: 1,
        far: 1000,
    },

    /**
     * 方向光阴影。
     * 模型加载后按包围盒摆一次光源和阴影范围。
     */
    SHADOW: {
        /** 孪生大屏默认分辨率。可配 1024–2048。 */
        mapSize: 1024,
        mapSizeMin: 1024,
        mapSizeMax: 2048,
        /** 大场景采用较强的侧向主光，增强接触阴影的明暗层次。 */
        directionalIntensity: 2.2,
        ambientIntensity: 0.3,
        bias: -0.00005,
        normalBiasTexels: 1,
        sunDirection: { x: 1, y: 1.5, z: 1 },
    },
} as const;

/**
 * 网格默认配置
 */
export const GRID_DEFAULTS = {
    /** 网格大小 */
    SIZE: 100,

    /** 网格分割数 */
    DIVISIONS: 10,

    /** 网格颜色 */
    COLOR: 0xcccccc,

    /** 中心线颜色 */
    CENTER_COLOR: 0x999999,
} as const;

/**
 * 坐标轴默认配置
 */
export const AXES_DEFAULTS = {
    /** 坐标轴长度 */
    SIZE: 50,
} as const;
