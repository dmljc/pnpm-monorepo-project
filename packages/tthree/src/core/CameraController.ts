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
    /** 画布容器尺寸，宽度和高度以 CSS 像素为单位，用于计算相机宽高比。 */
    containerSize: { width: number; height: number };
    /** 轨道控制器，开启后可旋转、缩放和平移视角；关闭后不响应这些操作，默认 `true`。 */
    controls?: boolean;
    /** 相机辅助线，开启后可查看相机视锥；关闭后不显示辅助线，默认 `false`。 */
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

    /** 内置创建的默认相机，用于判断是否可自动调整视场角 */
    private defaultCamera?: PerspectiveCamera;

    /** 初始化时保存的相机与控制器视角 */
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

    /**
     * 在相机和控制器就绪后保存初始视角，不复制场景子节点
     *
     * @returns void
     */
    public saveInitialView(): void {
        if (!this.camera) {
            return;
        }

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

    /**
     * 恢复已保存的投影和姿态，保留 resize 更新后的 aspect
     *
     * @returns void
     */
    public resetView(): void {
        const { camera, controls, initialView: view } = this;
        if (!camera || !view) {
            return;
        }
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

    /**
     * 调整相机和控制器目标，使指定对象进入视野
     *
     * @param object - 目标对象或对象列表
     * @param padding - 取景留白系数
     * @returns void
     */
    public fitToObject(object: Object3D | Object3D[], padding: number): void {
        const camera = this.camera;
        if (!camera) {
            return;
        }

        const bounds = new Box3();
        for (const item of Array.isArray(object) ? object : [object]) {
            item.updateWorldMatrix(true, false);
            bounds.expandByObject(item);
        }
        if (bounds.isEmpty()) {
            return;
        }

        const center = bounds.getCenter(new Vector3());
        // 将包围盒八个角转到相机坐标系，保留当前观察方向。
        const rotation = camera.quaternion.clone().invert();
        const corners: Vector3[] = [];
        for (const x of [bounds.min.x, bounds.max.x]) {
            for (const y of [bounds.min.y, bounds.max.y]) {
                for (const z of [bounds.min.z, bounds.max.z]) {
                    corners.push(
                        new Vector3(x, y, z)
                            .sub(center)
                            .applyQuaternion(rotation),
                    );
                }
            }
        }

        // 默认广角会放大近端、压缩远端。仅对内置相机的默认视场缩小广角。
        if (
            camera === this.defaultCamera &&
            camera.fov === CAMERA_DEFAULTS.PERSPECTIVE.fov
        ) {
            camera.fov = CAMERA_DEFAULTS.FIT_FOV;
        }
        const tanY =
            Math.tan((camera.getEffectiveFOV() * Math.PI) / 360) /
            Math.max(1, padding);
        const tanX = tanY * (camera.aspect || 1);
        // 任意两角点的投影都要放入视口。对每对角点求所需距离，取最大值。
        const depth = Math.max(...corners.map((p) => p.z));
        let distance = depth * 1.05 + 0.01;
        for (const a of corners) {
            for (const b of corners) {
                const span = Math.max((a.x - b.x) / tanX, (a.y - b.y) / tanY);
                distance = Math.max(distance, (span + a.z + b.z) / 2);
            }
        }

        // 在确定的距离上求两侧投影相等时的偏移，避免俯视时画面偏下。
        const centerOffset = (axis: "x" | "y") => {
            let slope = 0;
            for (const a of corners) {
                for (const b of corners) {
                    slope = Math.max(
                        slope,
                        (a[axis] - b[axis]) / (2 * distance - a.z - b.z),
                    );
                }
            }
            return Math.max(
                ...corners.map((p) => p[axis] - (distance - p.z) * slope),
            );
        };
        const offset = new Vector3(centerOffset("x"), centerOffset("y"), 0);
        center.add(offset.applyQuaternion(camera.quaternion));
        const direction = camera.getWorldDirection(new Vector3());
        camera.position.copy(center).addScaledVector(direction, -distance);
        camera.near = Math.max(distance / 1000, 0.001);
        camera.far = Math.max(distance * 10, camera.near + 1);
        camera.lookAt(center);
        camera.updateProjectionMatrix();

        if (this.controls) {
            const controls = this.controls;
            // 避免默认缩放范围将极大或极小模型的取景距离截断。
            controls.minDistance = Math.min(
                controls.minDistance,
                distance / 10,
            );
            controls.maxDistance = Math.max(controls.maxDistance, distance * 2);
            controls.target.copy(center);
        }
        this.update();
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

        this.defaultCamera = camera;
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
     * @returns void
     */
    public updateSize(width: number, height: number): void {
        if (!this.camera) {
            return;
        }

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
     * @returns void
     */
    public mountCameraHelper(scene: Scene): void {
        if (!this.showCameraHelper || !this.camera || this.cameraHelper) {
            return;
        }

        this.cameraHelper = new CameraHelper(this.camera);
        scene.add(this.cameraHelper);
    }

    /**
     * 更新控制器与相机 Helper（在渲染循环中调用）
     *
     * @returns void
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
     *
     * @returns void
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
        this.defaultCamera = undefined;
        this.camera = undefined;
    }
}
