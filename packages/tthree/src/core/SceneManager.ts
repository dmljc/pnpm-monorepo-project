import {
    Scene,
    Color,
    AmbientLight,
    HemisphereLight,
    DirectionalLight,
    DirectionalLightHelper,
    CameraHelper,
    GridHelper,
    AxesHelper,
    Mesh,
    Box3,
    Sphere,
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
 * 场景管理器配置
 */
export interface SceneManagerConfig {
    /** 是否显示网格 */
    showGrid?: boolean;
    /** 是否显示坐标轴 */
    showAxes?: boolean;
    /** 是否启用实时阴影 */
    enableShadows?: boolean;
    /** 阴影贴图边长，1024–8192 */
    shadowMapSize?: number;
    /** 是否显示方向光 Helper */
    showLightHelper?: boolean;
    /** 是否显示阴影相机 Helper */
    showShadowHelper?: boolean;
}

/**
 * 场景管理器
 *
 * 负责场景的创建、配置、对象管理和资源清理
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

    private ambientLight?: AmbientLight | HemisphereLight;

    /** 投射阴影的方向光 */
    private directionalLight: DirectionalLight | undefined;

    /** 已加载内容的包围盒，加载后用来摆一次阴影 */
    private contentBox: Box3 | undefined;

    /** 是否启用实时阴影 */
    private readonly enableShadows: boolean;

    /** 阴影贴图边长 */
    private readonly shadowMapSize: number;

    /** 是否显示方向光 Helper */
    private readonly showLightHelper: boolean;

    /** 是否显示阴影相机 Helper */
    private readonly showShadowHelper: boolean;

    /** 方向光 Helper */
    private lightHelper: DirectionalLightHelper | undefined;

    /** 阴影相机 Helper */
    private shadowCameraHelper: CameraHelper | undefined;

    /**
     * 创建场景管理器实例
     *
     * @param config - 场景管理器配置
     */
    constructor(config: SceneManagerConfig = {}) {
        this.config = config;
        this.enableShadows = config.enableShadows === true;
        this.shadowMapSize = clampShadowMapSize(config.shadowMapSize);
        this.showLightHelper = config.showLightHelper === true;
        this.showShadowHelper = config.showShadowHelper === true;
    }

    /**
     * 创建网格
     *
     * @returns 网格实例
     */
    private createGrid(): GridHelper {
        // divisions 默认 10，不重复传入。
        return new GridHelper(
            GRID_DEFAULTS.SIZE,
            undefined,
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

        // 无 HDR 或加载期间保留基础补光。
        this.ambientLight = new AmbientLight(
            0xffffff,
            SCENE_DEFAULTS.SHADOW.ambientIntensity,
        );
        scene.add(this.ambientLight);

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
        directionalLight.shadow.intensity = 0.8;
        directionalLight.shadow.autoUpdate = false;
        scene.add(directionalLight);
        scene.add(directionalLight.target);
        this.directionalLight = directionalLight;
        this.scene = scene;
        this.refreshLightHelpers();

        // 添加网格和坐标轴（根据配置）
        if (this.config.showGrid) {
            scene.add(this.createGrid());
        }

        if (this.config.showAxes) {
            scene.add(this.createAxes());
        }

        return scene;
    }

    /** 内置天空加载成功后再切换光照，避免加载失败时暗部失去补光。 */
    public applySkyLighting(): void {
        if (!this.scene || !this.ambientLight || !this.directionalLight) return;
        const sky = SCENE_DEFAULTS.ENVIRONMENT;
        this.scene.remove(this.ambientLight);
        this.ambientLight.dispose();
        this.ambientLight = new HemisphereLight(
            0xe3efff,
            0xb8aa99,
            sky.ambientIntensity,
        );
        this.scene.add(this.ambientLight);
        this.directionalLight.color.setHex(0xfff4e3);
        this.directionalLight.intensity = sky.directionalIntensity;
        this.directionalLight.shadow.intensity = sky.shadowIntensity;
    }

    /**
     * 按当前包围盒重建灯光相关 Helper
     */
    private refreshLightHelpers(): void {
        if (!this.scene || !this.directionalLight) return;

        if (this.lightHelper) {
            this.scene.remove(this.lightHelper);
            this.lightHelper.dispose();
            this.lightHelper = undefined;
        }
        if (this.shadowCameraHelper) {
            this.scene.remove(this.shadowCameraHelper);
            this.shadowCameraHelper.dispose();
            this.shadowCameraHelper = undefined;
        }

        if (this.showLightHelper) {
            let size = 5;
            if (this.contentBox && !this.contentBox.isEmpty()) {
                size = Math.max(
                    this.contentBox.getBoundingSphere(new Sphere()).radius *
                        0.035,
                    1,
                );
            }
            this.lightHelper = new DirectionalLightHelper(
                this.directionalLight,
                size,
                0xff9900,
            );
            this.scene.add(this.lightHelper);
        }

        if (this.showShadowHelper && this.enableShadows) {
            this.shadowCameraHelper = new CameraHelper(
                this.directionalLight.shadow.camera,
            );
            this.scene.add(this.shadowCameraHelper);
        }
    }

    /**
     * 同步灯光与阴影 Helper（光源位姿变化后调用）
     */
    private syncLightHelpers(): void {
        this.lightHelper?.update();
        this.shadowCameraHelper?.update();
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
        // 包围盒变化后按场景尺度重建灯光 Helper，并刷新阴影相机框
        this.refreshLightHelpers();
        this.syncLightHelpers();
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
            this.ambientLight = undefined;
            this.directionalLight = undefined;
            this.contentBox = undefined;
            this.lightHelper = undefined;
            this.shadowCameraHelper = undefined;
        }
    }
}
