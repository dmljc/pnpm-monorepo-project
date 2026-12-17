import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Timer,
    Mesh,
    Sphere,
    DirectionalLight,
} from "three";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import {
    PIXEL_RATIO_LEVELS,
    RENDERER_DEFAULTS,
    type PixelRatio,
} from "../config/constants";

/**
 * 渲染引擎配置
 */
export interface RenderEngineConfig {
    /** 挂载的 DOM 元素 */
    container: HTMLElement;
    /** 是否启用抗锯齿 */
    antialias?: boolean;
    /** 是否启用实时阴影 */
    enableShadows?: boolean;
    /** 固定渲染像素比，默认 1.5 */
    pixelRatio?: PixelRatio;
}

/**
 * 渲染引擎
 *
 * 负责 WebGL 渲染器的创建、配置、渲染循环和资源管理
 *
 *  ## 使用示例
 *
 * ```typescript
 * import { RenderEngine } from 'tthree';
 *
 * const engine = new RenderEngine({
 *   container: document.getElementById('canvas'),
 *   antialias: true
 * });
 *
 * // 创建渲染器
 * engine.createRenderer({ container, antialias: true });
 *
 * // 设置尺寸
 * engine.setSize(800, 600);
 *
 * // 启动渲染循环（每帧先更新 Timer，再读取时间）
 * engine.start(() => {
 *   const { deltaTime, elapsedTime } = engine.getTimeData();
 *   engine.render(scene, camera);
 * });
 * ```
 */
export class RenderEngine {
    /** 渲染器实例 */
    public renderer: WebGLRenderer | undefined;

    /** 是否正在运行 */
    private isRunning: boolean = false;

    /** 帧计时器（每帧 update 一次，getDelta / getElapsed 可重复读取） */
    private timer: Timer = new Timer();

    /** 挂载容器 */
    private container: HTMLElement;

    private pixelRatio: PixelRatio = RENDERER_DEFAULTS.PIXEL_RATIO;

    /**
     * 创建渲染引擎实例
     *
     * @param config - 渲染引擎配置
     */
    constructor(config: RenderEngineConfig) {
        this.container = config.container;
        if (config.pixelRatio !== undefined)
            this.setPixelRatio(config.pixelRatio);
    }

    /**
     * 创建 WebGL 渲染器
     *
     * @param config - 渲染引擎配置
     * @returns 配置好的渲染器实例
     */
    public createRenderer(config: RenderEngineConfig): WebGLRenderer {
        const renderer = new WebGLRenderer({
            ...RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES,
            logarithmicDepthBuffer: true, // 解决深度冲突问题
            // 开启抗锯齿
            antialias:
                config.antialias ??
                RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES.antialias,
        });

        // ACES 改善高光过渡；阴影需显式开启。
        renderer.toneMapping = RENDERER_DEFAULTS.OUTPUT.toneMapping;
        renderer.shadowMap.enabled = config.enableShadows === true;

        this.renderer = renderer;
        this.setPixelRatio(config.pixelRatio ?? this.pixelRatio);
        this.container.appendChild(renderer.domElement);
        return renderer;
    }

    /**
     * 设置渲染器尺寸
     *
     * @param width - 宽度
     * @param height - 高度
     */
    public setSize(width: number, height: number): void {
        if (!this.renderer) return;

        // 外部传入的渲染器也使用同一配置。
        this.setPixelRatio(this.pixelRatio);
        this.renderer.setSize(width, height);
    }

    /** 设置固定像素比，初始化前调用也会保留。 */
    public setPixelRatio(ratio: PixelRatio): void {
        if (!PIXEL_RATIO_LEVELS.includes(ratio)) {
            throw new RangeError("pixelRatio 必须为 1、1.5 或 2");
        }
        this.pixelRatio = ratio;
        if (this.renderer && this.renderer.getPixelRatio() !== ratio) {
            this.renderer.setPixelRatio(ratio);
        }
    }

    /** 仅在业务主动开启时调整交互画质。 */
    public adaptiveInteraction = false;
    private readonly hiddenMeshes: Mesh[] = [];
    private readonly sphere = new Sphere();

    /** 只临时隐藏投影直径不足两个渲染像素的静态叶网格，不影响阴影贴图生成。 */
    private hideTinyMeshes(
        scene: Scene,
        camera: PerspectiveCamera,
        height: number,
    ): void {
        if (
            scene.children.some(
                (child) =>
                    child instanceof DirectionalLight &&
                    child.castShadow &&
                    (child.shadow.autoUpdate || child.shadow.needsUpdate),
            )
        )
            return;
        camera.updateWorldMatrix(true, false);
        const focal = height * camera.projectionMatrix.elements[5];
        scene.traverseVisible((mesh) => {
            if (
                !(mesh instanceof Mesh) ||
                mesh.type !== "Mesh" ||
                mesh.children.length ||
                !mesh.frustumCulled ||
                mesh.morphTargetInfluences ||
                "isInstancedMesh" in mesh ||
                "isBatchedMesh" in mesh
            )
                return;
            const bounds = mesh.geometry.boundingSphere;
            if (!bounds || bounds.isEmpty()) return;
            const sphere = this.sphere
                .copy(bounds)
                .applyMatrix4(mesh.matrixWorld);
            const center = sphere.center.applyMatrix4(
                camera.matrixWorldInverse,
            );
            const depth = -center.z - sphere.radius;
            if (depth <= camera.near) return;
            // 视野边缘的透视投影会放大包围球，保守估计避免误剔除。
            if (
                sphere.radius * focal * center.length() <
                2 * depth * -center.z
            ) {
                mesh.visible = false;
                this.hiddenMeshes.push(mesh);
            }
        });
    }

    private gtaoEnabled = false;
    private gtao?: GTAOPass;
    private blendQuad?: FullScreenQuad;

    /** 在下一次绘制时启用接触遮蔽。 */
    public enableGTAO(): void {
        this.gtaoEnabled = true;
    }

    public get isGTAOEnabled(): boolean {
        return this.gtaoEnabled;
    }

    /**
     * 渲染一帧
     *
     * @param scene - 场景实例
     * @param camera - 相机实例
     * @param cameraMoving - 交互期间跳过法线预处理与 GTAO，保留已有渲染资源
     */
    public render(
        scene: Scene,
        camera: PerspectiveCamera,
        cameraMoving = false,
    ): void {
        const renderer = this.renderer;
        if (!renderer) return;
        try {
            if (cameraMoving && this.adaptiveInteraction) {
                this.hideTinyMeshes(scene, camera, renderer.domElement.height);
            }
            renderer.render(scene, camera);
        } finally {
            for (const mesh of this.hiddenMeshes) mesh.visible = true;
            this.hiddenMeshes.length = 0;
        }
        if (
            cameraMoving ||
            !this.gtaoEnabled ||
            !renderer.extensions.has("EXT_color_buffer_float")
        )
            return;

        const { width, height } = renderer.domElement;
        if (!width || !height) return;
        if (!this.gtao) {
            const pass = new GTAOPass(scene, camera, width, height);
            // 仅法线预处理使用普通透视深度，供 GTAO 和降噪反投影。
            pass.normalMaterial.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <logdepthbuf_fragment>",
                    "",
                );
            };
            pass.updateGtaoMaterial({
                screenSpaceRadius: true,
                radius: 0.18,
                thickness: 0.12,
                samples: 30,
            });
            // Off 仍计算降噪结果，但跳过颜色复制，直接叠加到原有抗锯齿画面。
            pass.output = GTAOPass.OUTPUT.Off;
            pass.blendMaterial.uniforms.tDiffuse.value = pass.gtaoMap;
            pass.blendMaterial.uniforms.intensity.value = 0.36;
            this.blendQuad = new FullScreenQuad(pass.blendMaterial);
            this.gtao = pass;
        }
        const pass = this.gtao;
        pass.scene = scene;
        pass.camera = camera;
        if (pass.width !== width || pass.height !== height)
            pass.setSize(width, height);

        const { autoClear } = renderer;
        const { autoReset } = renderer.info;
        renderer.info.autoReset = false;
        try {
            pass.render(
                renderer,
                pass.pdRenderTarget,
                pass.gtaoRenderTarget,
                0,
                false,
            );
            renderer.setRenderTarget(null);
            renderer.autoClear = false;
            this.blendQuad?.render(renderer);
        } finally {
            renderer.autoClear = autoClear;
            renderer.info.autoReset = autoReset;
        }
    }

    /**
     * 启动渲染循环
     *
     * @param callback - 每帧渲染回调函数
     */
    public start(callback: () => void): void {
        if (this.isRunning || !this.renderer) return;

        this.isRunning = true;
        // 每次启动换一个新实例，累计时间从 0 开始
        this.timer.dispose();
        this.timer = new Timer();
        if (typeof document !== "undefined") {
            this.timer.connect(document);
        }
        this.renderer.setAnimationLoop((timestamp: number) => {
            this.timer.update(timestamp);
            callback();
        });
    }

    /**
     * 停止渲染循环
     */
    public stop(): void {
        if (!this.isRunning) return;

        this.isRunning = false;
        this.renderer?.setAnimationLoop(null);
    }

    /**
     * 获取帧时间数据
     *
     * @returns 帧时间数据对象
     */
    public getTimeData(): { deltaTime: number; elapsedTime: number } {
        return {
            deltaTime: this.timer.getDelta(),
            elapsedTime: this.timer.getElapsed(),
        };
    }

    /**
     * 获取是否正在运行
     *
     * @returns 是否正在运行
     */
    public getIsRunning(): boolean {
        return this.isRunning;
    }

    /**
     * 释放渲染引擎占用的资源
     */
    public dispose(): void {
        this.stop();
        this.timer.dispose();
        this.blendQuad?.dispose();
        this.gtao?.blendMaterial.dispose();
        this.gtao?.gtaoMaterial.dispose();
        this.gtao?.dispose();
        this.blendQuad = undefined;
        this.gtao = undefined;
        this.gtaoEnabled = false;

        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.domElement.remove();
            this.renderer = undefined;
        }
    }
}
