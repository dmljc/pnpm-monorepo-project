import { validateLevel } from "../config/validators";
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
} from "../config/defaults";
import {
    disposeObject,
    enableObjectShadows,
    fitDirectionalShadow,
} from "../utils";

/**
 * 场景管理器配置
 */
export type SceneManagerConfig = Pick<
    import("./interface").TthreeConfig,
    "helpers" | "shadows"
>;

/**
 * 场景管理器
 *
 * 负责场景的创建、配置、对象管理和资源清理。
 *
 * @example
 * ```typescript
 * import { SceneManager } from "tthree";
 *
 * const manager = new SceneManager({
 *     helpers: ["grid", "axes"],
 * });
 *
 * const scene = manager.createScene();
 * const mesh = new Mesh(geometry, material);
 * manager.addMesh(mesh);
 * manager.removeMesh(mesh);
 * ```
 */
export class SceneManager {
    /** 场景实例 */
    public scene: Scene | undefined;

    /** 业务侧通过 addMesh 添加的网格，销毁时仅移出场景 */
    private readonly externalMeshes = new WeakSet<Object3D>();

    /** 场景配置 */
    private readonly config: SceneManagerConfig & { shadows: number };

    /** 环境光或半球光 */
    private ambientLight?: AmbientLight | HemisphereLight;

    /** 投射阴影的方向光 */
    private directionalLight: DirectionalLight | undefined;

    /** 已加载内容的包围盒，用于调整阴影范围 */
    private contentBox: Box3 | undefined;

    /** 已计入阴影包围盒的根节点 */
    private readonly shadowRoots = new WeakSet<Object3D>();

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
        const { shadows = SCENE_DEFAULTS.SHADOW.mapSize } = config;
        validateLevel("shadows", shadows);
        this.config = { ...config, shadows };
    }

    /**
     * 创建地面网格辅助线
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
     * 创建坐标轴辅助线
     *
     * @returns 坐标轴实例
     */
    private createAxes(): AxesHelper {
        return new AxesHelper(AXES_DEFAULTS.SIZE);
    }

    /**
     * 创建场景，并按配置挂载灯光与调试辅助线
     *
     * @param maxTextureSize - 设备允许的最大纹理边长，用于限制阴影贴图尺寸
     * @returns 配置好的场景实例
     */
    public createScene(maxTextureSize = Infinity): Scene {
        const scene = new Scene();
        scene.background = new Color(SCENE_DEFAULTS.BACKGROUND);

        // 无 HDR 或加载期间保留基础补光。
        this.ambientLight = new AmbientLight(
            0xffffff,
            SCENE_DEFAULTS.SHADOW.ambientIntensity,
        );
        scene.add(this.ambientLight);

        // 方向光负责主照明。阴影按需更新，模型进来后再按包围盒摆一次范围。
        const directionalLight = new DirectionalLight(
            0xffffff,
            SCENE_DEFAULTS.SHADOW.directionalIntensity,
        );
        directionalLight.castShadow = true;
        const size = Math.min(this.config.shadows, maxTextureSize);
        directionalLight.shadow.mapSize.set(size, size);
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

        if (this.config.helpers?.includes("grid")) {
            scene.add(this.createGrid());
        }

        if (this.config.helpers?.includes("axes")) {
            scene.add(this.createAxes());
        }

        return scene;
    }

    /**
     * 内置天空加载成功后切换为半球光补光
     *
     * @returns void
     */
    public applySkyLighting(): void {
        if (!this.scene || !this.ambientLight || !this.directionalLight) {
            return;
        }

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
     *
     * @returns void
     */
    private refreshLightHelpers(): void {
        if (!this.scene || !this.directionalLight) {
            return;
        }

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

        if (this.config.helpers?.includes("light")) {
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

        if (this.config.helpers?.includes("shadow")) {
            this.shadowCameraHelper = new CameraHelper(
                this.directionalLight.shadow.camera,
            );
            this.scene.add(this.shadowCameraHelper);
        }
    }

    /**
     * 同步灯光与阴影 Helper（光源位姿变化后调用）
     *
     * @returns void
     */
    private syncLightHelpers(): void {
        this.lightHelper?.update();
        this.shadowCameraHelper?.update();
    }

    /**
     * 向场景添加网格对象，不接管几何体、材质和纹理
     *
     * @param mesh - 要添加的网格对象
     * @returns void
     */
    public addMesh(mesh: Mesh): void {
        if (!this.scene) {
            throw new Error("场景未初始化，无法添加网格");
        }

        enableObjectShadows(mesh);
        this.externalMeshes.add(mesh);
        this.scene.add(mesh);
        this.noteShadowContent(mesh);
    }

    /**
     * 将新加入的模型并入阴影包围范围
     *
     * @param roots - 模型或网格根节点
     * @returns void
     */
    public noteShadowContent(...roots: Object3D[]): void {
        const box = new Box3();
        for (const root of roots) {
            this.shadowRoots.add(root);
            root.updateWorldMatrix(true, false);
            box.expandByObject(root);
        }
        if (box.isEmpty()) {
            return;
        }
        if (this.contentBox) {
            this.contentBox.union(box);
        } else {
            this.contentBox = box;
        }

        if (this.directionalLight) {
            fitDirectionalShadow(this.directionalLight, this.contentBox);
        }
        // 包围盒变化后按场景尺度重建灯光 Helper，并刷新阴影相机框
        this.refreshLightHelpers();
        this.syncLightHelpers();
    }

    /**
     * 标记下一帧重算阴影贴图
     *
     * @returns 是否已成功标记
     */
    public updateShadows(): boolean {
        if (!this.directionalLight?.castShadow) {
            return false;
        }

        this.directionalLight.shadow.needsUpdate = true;
        return true;
    }

    /**
     * 判断当前是否启用了按需阴影
     *
     * @returns 是否启用阴影
     */
    public getEnableShadows(): boolean {
        return this.directionalLight?.castShadow ?? false;
    }

    /**
     * 从场景移除网格对象，不释放其几何体、材质和纹理
     *
     * @param mesh - 要移除的网格对象
     * @returns void
     */
    public removeMesh(mesh: Mesh): void {
        if (!this.scene) {
            throw new Error("场景未初始化，无法移除网格");
        }

        this.scene.remove(mesh);
        this.refreshShadowContent();
    }

    /**
     * 移除内容后重新计算阴影范围，不计入灯光和辅助线
     *
     * @returns void
     */
    public refreshShadowContent(): void {
        if (!this.scene) {
            return;
        }

        this.contentBox = undefined;
        const remaining: Object3D[] = [];
        this.scene.traverse((object) => {
            if (this.shadowRoots.has(object)) {
                remaining.push(object);
            }
        });
        this.noteShadowContent(...remaining);
        this.updateShadows();
    }

    /**
     * 释放场景管理器占用的资源；业务网格仅移出场景
     *
     * @returns void
     */
    public dispose(): void {
        if (this.scene) {
            const scene = this.scene;
            this.scene = undefined;
            this.ambientLight = undefined;
            this.directionalLight = undefined;
            this.contentBox = undefined;
            this.lightHelper = undefined;
            this.shadowCameraHelper = undefined;

            const external: Object3D[] = [];
            scene.traverse((node) => {
                if (this.externalMeshes.has(node)) {
                    external.push(node);
                }
            });
            for (const mesh of external) {
                try {
                    mesh.removeFromParent();
                } catch (error) {
                    console.warn("[Tthree] 移除业务网格失败", error);
                }
            }
            disposeObject(scene);
        }
    }
}
