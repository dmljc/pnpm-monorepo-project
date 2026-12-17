import {
    Box3,
    Vector3,
    type Object3D,
    CameraHelper,
    PerspectiveCamera,
    Scene,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMERA_DEFAULTS, CONTROLS_DEFAULTS } from "../config/defaults";

/**
 * 相机控制器配置
 */
export interface CameraControllerConfig {
    /** 容器尺寸 */
    containerSize: { width: number; height: number };
    /** 是否启用控制器，默认 `true` */
    controls?: boolean;
    /** 是否显示主相机 Helper，默认 `false` */
    showCameraHelper?: boolean;
}

/**
 * 相机控制器
 *
 * 负责相机的创建、配置、轨道控制器管理和尺寸自适应
 */
export class CameraController {
    /** 相机实例 */
    public camera: PerspectiveCamera | undefined;

    /** 控制器实例 */
    public controls: OrbitControls | undefined;

    private initialView?: {
        position: Vector3;
        quaternion: PerspectiveCamera["quaternion"];
        up: Vector3;
        target?: Vector3;
        near: number;
        far: number;
        fov: number;
        zoom: number;
    };

    /** 容器尺寸 */
    private containerSize: { width: number; height: number };

    /** 是否启用控制器，默认 `true` */
    private enableControls: boolean;

    /** 是否显示主相机 Helper，默认 `false` */
    private readonly showCameraHelper: boolean;

    /** 主相机 Helper */
    private cameraHelper: CameraHelper | undefined;

    /**
     * 创建相机控制器实例
     *
     * @param config - 相机控制器配置
     */
    constructor(config: CameraControllerConfig) {
        this.containerSize = config.containerSize;
        this.enableControls = config.controls !== false;
        this.showCameraHelper = config.showCameraHelper === true;
    }

    /** 在相机和控制器就绪后保存初始视角，不复制场景子节点。 */
    public saveInitialView(): void {
        if (!this.camera) return;
        const { position, quaternion, up, near, far, fov, zoom } = this.camera;
        this.initialView = {
            position: position.clone(),
            quaternion: quaternion.clone(),
            up: up.clone(),
            target: this.controls?.target.clone(),
            near,
            far,
            fov,
            zoom,
        };
    }

    /** 恢复取景前的投影和姿态，保留 resize 更新后的 aspect。 */
    public resetView(): void {
        const { camera, controls, initialView: view } = this;
        if (!camera || !view) return;
        if (controls && view.target) {
            // 清空上一次拖动残留的阻尼，避免重置后继续漂移。
            const damping = controls.enableDamping;
            controls.enableDamping = false;
            controls.update();
            controls.enableDamping = damping;
            controls.target.copy(view.target);
        }
        camera.position.copy(view.position);
        camera.quaternion.copy(view.quaternion);
        camera.up.copy(view.up);
        camera.near = view.near;
        camera.far = view.far;
        camera.fov = view.fov;
        camera.zoom = view.zoom;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        this.update();
    }

    /** 调整相机和控制器目标，使指定对象进入视野。 */
    public fitToObject(object: Object3D, padding: number): void {
        const camera = this.camera;
        if (!camera) return;

        object.updateWorldMatrix(true, true);
        const bounds = new Box3().setFromObject(object);
        if (bounds.isEmpty()) return;

        const center = bounds.getCenter(new Vector3());
        const size = bounds.getSize(new Vector3());
        const radius =
            Math.max(size.length() * 0.5, 0.01) * Math.max(padding, 1);
        const halfFov = (camera.fov * Math.PI) / 360;
        const distance = radius / Math.sin(halfFov);

        camera.position.set(
            center.x + distance * 0.45,
            center.y + distance * 0.3,
            center.z + distance,
        );
        camera.near = Math.max(distance / 1000, 0.001);
        camera.far = Math.max(distance * 10, camera.near + 1);
        camera.lookAt(center);
        camera.updateProjectionMatrix();

        if (this.controls) {
            this.controls.target.copy(center);
            this.controls.update();
        }
    }

    /**
     * 创建透视相机
     *
     * @returns 配置好的相机实例
     */
    public createCamera(): PerspectiveCamera {
        const { width, height } = this.containerSize;
        const camera = new PerspectiveCamera(
            CAMERA_DEFAULTS.PERSPECTIVE.fov,
            width / height,
        );
        camera.far = CAMERA_DEFAULTS.PERSPECTIVE.far;

        camera.position.set(
            CAMERA_DEFAULTS.POSITION.x,
            CAMERA_DEFAULTS.POSITION.y,
            CAMERA_DEFAULTS.POSITION.z,
        );

        // 让相机看向场景中心，实现俯视效果
        camera.lookAt(0, 0, 0);

        this.camera = camera;
        return camera;
    }

    /**
     * 创建轨道控制器
     *
     * @param rendererDomElement - 渲染器的 DOM 元素
     * @returns 配置好的控制器实例
     */
    public createControls(rendererDomElement: HTMLElement): OrbitControls {
        if (!this.camera) {
            throw new Error("相机必须在创建控制器之前被初始化");
        }

        const controls = new OrbitControls(this.camera, rendererDomElement);

        Object.assign(controls, CONTROLS_DEFAULTS.ORBIT);

        this.controls = controls;
        return controls;
    }

    /**
     * 更新相机尺寸
     *
     * @param width - 宽度
     * @param height - 高度
     */
    public updateSize(width: number, height: number): void {
        if (!this.camera) return;

        this.containerSize = { width, height };
        const aspect = height === 0 ? 1 : width / height;

        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        this.cameraHelper?.update();
    }

    /**
     * 将主相机 Helper 挂到场景（需在相机创建之后调用）
     *
     * @param scene - 场景实例
     */
    public mountCameraHelper(scene: Scene): void {
        if (!this.showCameraHelper || !this.camera || this.cameraHelper) return;
        this.cameraHelper = new CameraHelper(this.camera);
        scene.add(this.cameraHelper);
    }

    /**
     * 更新控制器与相机 Helper（在渲染循环中调用）
     */
    public update(): void {
        if (this.controls) {
            this.controls.update();
        }
        this.cameraHelper?.update();
    }

    /**
     * 获取是否启用控制器
     *
     * @returns 是否启用控制器
     */
    public getEnableControls(): boolean {
        return this.enableControls;
    }

    /**
     * 释放相机控制器占用的资源
     */
    public dispose(): void {
        if (this.controls) {
            this.controls.dispose();
            this.controls = undefined;
        }
        if (this.cameraHelper) {
            this.cameraHelper.removeFromParent();
            this.cameraHelper.dispose();
            this.cameraHelper = undefined;
        }
        this.initialView = undefined;
        this.camera = undefined;
    }
}
