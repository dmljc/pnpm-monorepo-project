import {
    Scene,
    Color,
    Fog,
    AmbientLight,
    DirectionalLight,
    GridHelper,
    AxesHelper,
    Mesh,
    Box3,
    type Object3D,
} from "three";
import {
    SCENE_DEFAULTS,
    GRID_DEFAULTS,
    AXES_DEFAULTS,
} from "../config/constants";
import {
    clampShadowMapSize,
    disposeObject,
    enableObjectShadows,
    fitDirectionalShadow,
} from "../utils";

/**
 * 场景管理器配置选项
 */
export interface SceneManagerConfig {
    /** 是否显示网格 */
    showGrid?: boolean;
    /** 是否显示坐标轴 */
    showAxes?: boolean;
    /** 是否启用实时阴影 */
    enableShadows?: boolean;
    /** 阴影贴图边长，1024–2048 */
    shadowMapSize?: number;
}

/**
 * 场景管理器类：负责场景的创建、配置、对象管理和资源清理
 *
 * ## 使用示例
 *
 * ```typescript
 * import { SceneManager } from 'tthree';
 *
 * const manager = new SceneManager({
 *   showGrid: true,
 *   showAxes: true
 * });
 *
 * // 创建场景
 * const scene = manager.createScene();
 *
 * // 添加网格对象
 * const mesh = new Mesh(geometry, material);
 * manager.addMesh(mesh);
 *
 * // 移除网格对象
 * manager.removeMesh(mesh);
 * ```
 */
export class SceneManager {
    /** 场景实例 */
    public scene: Scene | undefined;

    /** 场景配置 */
    private config: SceneManagerConfig;

    /** 投射阴影的方向光 */
    private directionalLight: DirectionalLight | undefined;

    /** 已加载内容的包围盒，加载后用来摆一次阴影 */
    private contentBox: Box3 | undefined;

    /** 是否启用实时阴影 */
    private readonly enableShadows: boolean;

    /** 阴影贴图边长 */
    private readonly shadowMapSize: number;

    /**
     * 创建 SceneManager 实例
     *
     * @param config - 场景管理器配置选项
     */
    constructor(config: SceneManagerConfig = {}) {
        this.config = config;
        this.enableShadows = config.enableShadows === true;
        this.shadowMapSize = clampShadowMapSize(config.shadowMapSize);
    }

    /**
     * 创建网格
     *
     * @returns 网格实例
     */
    private createGrid(): GridHelper {
        return new GridHelper(
            GRID_DEFAULTS.SIZE,
            GRID_DEFAULTS.DIVISIONS,
            GRID_DEFAULTS.CENTER_COLOR,
            GRID_DEFAULTS.COLOR,
        );
    }

    /**
     * 创建坐标轴
     *
     * @returns 坐标轴实例
     */
    private createAxes(): AxesHelper {
        return new AxesHelper(AXES_DEFAULTS.SIZE);
    }

    /**
     * 创建场景
     *
     * @returns 配置好的场景实例
     */
    public createScene(): Scene {
        const scene = new Scene();
        scene.background = new Color(SCENE_DEFAULTS.BACKGROUND);
        scene.fog = new Fog(
            SCENE_DEFAULTS.FOG.color,
            SCENE_DEFAULTS.FOG.near,
            SCENE_DEFAULTS.FOG.far,
        );

        // 浅色背景上环境光用半强度，避免和方向光叠在一起把浅色材质顶白。
        const ambientLight = new AmbientLight(
            0xffffff,
            SCENE_DEFAULTS.SHADOW.ambientIntensity,
        );
        scene.add(ambientLight);

        // 方向光负责主照明。阴影按需开启，模型进来后再按包围盒摆一次范围。
        const directionalLight = new DirectionalLight(
            0xffffff,
            SCENE_DEFAULTS.SHADOW.directionalIntensity,
        );
        directionalLight.castShadow = this.enableShadows;
        directionalLight.shadow.mapSize.set(
            this.shadowMapSize,
            this.shadowMapSize,
        );
        directionalLight.shadow.bias = SCENE_DEFAULTS.SHADOW.bias;
        // 轻微软化投影边缘，保留阴影中的材质细节。
        directionalLight.shadow.radius = 1.5;
        directionalLight.shadow.intensity = 0.88;
        directionalLight.shadow.autoUpdate = false;
        scene.add(directionalLight);
        scene.add(directionalLight.target);
        this.directionalLight = directionalLight;

        // 添加网格和坐标轴（根据配置）
        if (this.config.showGrid) {
            scene.add(this.createGrid());
        }

        if (this.config.showAxes) {
            scene.add(this.createAxes());
        }

        this.scene = scene;
        return scene;
    }

    /**
     * 向场景添加网格对象
     *
     * @param mesh - 要添加的网格对象
     */
    public addMesh(mesh: Mesh): void {
        if (!this.scene) {
            throw new Error("场景未初始化，无法添加网格");
        }

        if (this.enableShadows) {
            enableObjectShadows(mesh);
        }
        this.scene.add(mesh);
        this.noteShadowContent(mesh);
    }

    /**
     * 把新加入的模型并进阴影包围范围。
     *
     * @param root - 模型或网格
     */
    public noteShadowContent(root: Object3D): void {
        root.updateWorldMatrix(true, true);
        const box = new Box3().setFromObject(root);
        if (box.isEmpty()) return;

        if (this.contentBox) {
            this.contentBox.union(box);
        } else {
            this.contentBox = box.clone();
        }

        if (this.enableShadows && this.directionalLight) {
            fitDirectionalShadow(this.directionalLight, this.contentBox);
        }
    }

    /**
     * 标记下一帧重算阴影贴图。小车移动、设备位姿变化后调用。
     *
     * @returns 是否已成功标记
     */
    public updateShadows(): boolean {
        if (!this.enableShadows || !this.directionalLight?.castShadow) {
            return false;
        }
        this.directionalLight.shadow.needsUpdate = true;
        return true;
    }

    /** 当前是否启用了实时阴影 */
    public getEnableShadows(): boolean {
        return this.enableShadows;
    }

    /**
     * 从场景移除网格对象
     *
     * @param mesh - 要移除的网格对象
     */
    public removeMesh(mesh: Mesh): void {
        if (!this.scene) {
            throw new Error("场景未初始化，无法移除网格");
        }

        this.scene.remove(mesh);
    }

    /**
     * 释放场景管理器占用的资源
     */
    public dispose(): void {
        if (this.scene) {
            // 使用递归释放场景中所有对象的资源
            disposeObject(this.scene);
            this.scene = undefined;
            this.directionalLight = undefined;
            this.contentBox = undefined;
        }
    }
}
