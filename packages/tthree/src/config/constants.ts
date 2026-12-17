import { ACESFilmicToneMapping } from "three";

/** 支持的固定渲染像素比。 */
export const PIXEL_RATIO_LEVELS = [1, 1.5, 2] as const;

export const SHADOW_MAP_SIZE_LEVELS = [1024, 2048, 4096, 8192] as const;

export const GTAO_DEFAULTS = {
    material: {
        screenSpaceRadius: true,
        radius: 0.18,
        thickness: 0.12,
        samples: 30,
    },
    intensity: 0.36,
} as const;

export const INTERACTION_DEFAULTS = {
    RESTORE_DELAY_MS: 250,
    MIN_MESH_PIXELS: 2,
    SAMPLE_SIZE: 60,
} as const;

export const DEFAULT_DRACO_PATH = "https://www.gstatic.com/draco/v1/decoders/";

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

    /** 固定渲染像素比，不随设备或交互改变。 */
    PIXEL_RATIO: 1.5,
} as const;

/**
 * 相机默认配置
 */
export const CAMERA_DEFAULTS = {
    FIT_PADDING: 1.35,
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

    /** 内置 HDR 仅用于环境光照和反射，默认保留纯色背景。 */
    ENVIRONMENT: {
        url: new URL("../assets/puresky_2k.hdr", import.meta.url).href,
        // 天空贴图提供柔和补光，直射光和投影由方向光负责。
        intensity: 0.08,
        // 内置天空生效后，减少均匀补光，让阴影主要由天空散射光照亮。
        ambientIntensity: 0.1,
        directionalIntensity: 2.2,
        shadowIntensity: 1,
    },

    /**
     * 方向光阴影。
     * 模型加载后按包围盒摆一次光源和阴影范围。
     */
    SHADOW: {
        mapSize: 4096,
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
