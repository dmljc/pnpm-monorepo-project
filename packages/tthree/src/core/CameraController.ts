import { CameraHelper, PerspectiveCamera, Scene } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CAMERA_DEFAULTS, CONTROLS_DEFAULTS } from "../config/constants";

/**
 * 相机控制器配置
 */
export interface CameraControllerConfig {
    /** 容器尺寸 */
    containerSize: { width: number; height: number };
    /** 自定义相机 */
    camera?: PerspectiveCamera;
    /** 是否启用控制器 */
    controls?: boolean;
    /** 是否显示主相机 Helper */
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

    /** 容器尺寸 */
    private containerSize: { width: number; height: number };

    /** 是否启用控制器 */
    private enableControls: boolean;

    /** 是否显示主相机 Helper */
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
        this.camera = undefined;
    }
}
