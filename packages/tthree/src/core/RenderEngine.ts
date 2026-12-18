import { validateLevel } from "../config/validators";
import {
    WebGLRenderer,
    Vector2,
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
    GTAO_DEFAULTS,
    INTERACTION_DEFAULTS,
    RENDERER_DEFAULTS,
} from "../config/defaults";

/**
 * 渲染引擎配置
 */
export type RenderEngineConfig = Pick<
    import("./interface").TthreeConfig,
    | "container"
    | "renderer"
    | "antialias"
    | "pixelRatio"
    | "gtao"
    | "interactionCulling"
>;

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
 * engine.createRenderer();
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

    /** 外部渲染器销毁时的状态恢复函数 */
    private restoreRenderer?: () => void;

    /** 渲染引擎配置 */
    private readonly config: RenderEngineConfig;

    /** 当前渲染像素比 */
    private pixelRatio: number = RENDERER_DEFAULTS.PIXEL_RATIO;

    /**
     * 创建渲染引擎实例
     *
     * @param config - 渲染引擎配置
     */
    constructor(config: RenderEngineConfig) {
        this.config = config;
        if (config.pixelRatio !== undefined) {
            this.setPixelRatio(config.pixelRatio);
        }
    }

    /**
     * 创建或复用渲染器，统一挂载、阴影与像素比
     *
     * @returns WebGL 渲染器实例
     */
    public createRenderer(): WebGLRenderer {
        if (this.renderer) {
            return this.renderer;
        }

        const { renderer: custom, container, antialias } = this.config;
        const renderer =
            custom ??
            new WebGLRenderer({
                ...RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES,
                logarithmicDepthBuffer: true,
                antialias:
                    antialias ?? RENDERER_DEFAULTS.CONTEXT_ATTRIBUTES.antialias,
            });
        if (!custom) {
            renderer.toneMapping = RENDERER_DEFAULTS.OUTPUT.toneMapping;
        } else {
            const canvas = renderer.domElement;
            const { parentNode, nextSibling } = canvas;
            const { width, height, touchAction } = canvas.style;
            const size = renderer.getSize(new Vector2());
            const ratio = renderer.getPixelRatio();
            const shadows = renderer.shadowMap.enabled;
            this.restoreRenderer = () => {
                renderer.shadowMap.enabled = shadows;
                renderer.setPixelRatio(ratio);
                renderer.setSize(size.x, size.y, false);
                Object.assign(canvas.style, { width, height, touchAction });
                if (
                    canvas.parentNode !== container ||
                    parentNode === container
                ) {
                    return;
                }
                if (parentNode) {
                    parentNode.insertBefore(
                        canvas,
                        nextSibling?.parentNode === parentNode
                            ? nextSibling
                            : null,
                    );
                } else {
                    canvas.remove();
                }
            };
        }
        renderer.shadowMap.enabled = true;
        this.renderer = renderer;
        if (renderer.getPixelRatio() !== this.pixelRatio) {
            renderer.setPixelRatio(this.pixelRatio);
        }
        if (renderer.domElement.parentNode !== container) {
            container.appendChild(renderer.domElement);
        }
        return renderer;
    }

    /**
     * 设置渲染器尺寸
     *
     * @param width - 宽度
     * @param height - 高度
     * @returns void
     */
    public setSize(width: number, height: number): void {
        this.renderer?.setSize(width, height);
    }

    /**
     * 设置固定像素比，初始化前调用也会保留
     *
     * @param ratio - 渲染像素比
     * @returns void
     */
    public setPixelRatio(ratio: number): void {
        validateLevel("pixelRatio", ratio);
        this.pixelRatio = ratio;
        if (this.renderer && this.renderer.getPixelRatio() !== ratio) {
            this.renderer.setPixelRatio(ratio);
        }
    }

    /** 相机停稳后是否需要补绘完整画质 */
    public get needsQualityRestore(): boolean {
        return !!(this.config.gtao || this.config.interactionCulling);
    }

    /** 交互裁剪期间临时隐藏的网格 */
    private readonly hiddenMeshes: Mesh[] = [];

    /** 复用包围球，避免每帧分配 */
    private readonly sphere = new Sphere();

    /**
     * 临时隐藏投影直径不足两个渲染像素的静态叶网格，不影响阴影贴图
     *
     * @param scene - 待绘制的场景
     * @param camera - 用于计算投影尺寸的相机
     * @param height - 渲染区域高度（像素）
     * @returns void
     */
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
        ) {
            return;
        }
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
            ) {
                return;
            }

            const bounds = mesh.geometry.boundingSphere;
            if (!bounds || bounds.isEmpty()) {
                return;
            }

            const sphere = this.sphere
                .copy(bounds)
                .applyMatrix4(mesh.matrixWorld);
            const center = sphere.center.applyMatrix4(
                camera.matrixWorldInverse,
            );
            const depth = -center.z - sphere.radius;
            if (depth <= camera.near) {
                return;
            }

            // 视野边缘的透视投影会放大包围球，保守估计避免误剔除。
            if (
                sphere.radius * focal * center.length() <
                INTERACTION_DEFAULTS.MIN_MESH_PIXELS * depth * -center.z
            ) {
                mesh.visible = false;
                this.hiddenMeshes.push(mesh);
            }
        });
    }

    /** 环境光遮蔽渲染通道 */
    private gtao?: GTAOPass;

    /** 合成环境光遮蔽效果的全屏四边形 */
    private blendQuad?: FullScreenQuad;

    /**
     * 渲染一帧
     *
     * @param scene - 场景实例
     * @param camera - 相机实例
     * @param cameraMoving - 交互期间跳过法线预处理与 GTAO，保留已有渲染资源
     * @returns void
     */
    public render(
        scene: Scene,
        camera: PerspectiveCamera,
        cameraMoving = false,
    ): void {
        const renderer = this.renderer;
        if (!renderer) {
            return;
        }
        try {
            if (cameraMoving && this.config.interactionCulling) {
                this.hideTinyMeshes(scene, camera, renderer.domElement.height);
            }
            renderer.render(scene, camera);
        } finally {
            for (const mesh of this.hiddenMeshes) {
                mesh.visible = true;
            }
            this.hiddenMeshes.length = 0;
        }
        if (
            cameraMoving ||
            !this.config.gtao ||
            renderer.info.render.triangles === 0 ||
            !renderer.extensions.has("EXT_color_buffer_float")
        ) {
            return;
        }

        const { width, height } = renderer.domElement;
        if (!width || !height) {
            return;
        }
        if (!this.gtao) {
            const pass = new GTAOPass(scene, camera, width, height);
            // 仅法线预处理使用普通透视深度，供 GTAO 和降噪反投影。
            pass.normalMaterial.onBeforeCompile = (shader) => {
                shader.fragmentShader = shader.fragmentShader.replace(
                    "#include <logdepthbuf_fragment>",
                    "",
                );
            };
            pass.updateGtaoMaterial(GTAO_DEFAULTS.material);
            // Off 仍计算降噪结果，但跳过颜色复制，直接叠加到原有抗锯齿画面。
            pass.output = GTAOPass.OUTPUT.Off;
            pass.blendMaterial.uniforms.tDiffuse.value = pass.gtaoMap;
            pass.blendMaterial.uniforms.intensity.value =
                GTAO_DEFAULTS.intensity;
            this.blendQuad = new FullScreenQuad(pass.blendMaterial);
            this.gtao = pass;
        }
        const pass = this.gtao;
        pass.scene = scene;
        pass.camera = camera;
        if (pass.width !== width || pass.height !== height) {
            pass.setSize(width, height);
        }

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
     * @returns void
     */
    public start(callback: () => void): void {
        if (this.isRunning || !this.renderer) {
            return;
        }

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
     *
     * @returns void
     */
    public stop(): void {
        if (!this.isRunning) {
            return;
        }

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
     *
     * @returns void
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

        const { renderer, restoreRenderer } = this;
        this.renderer = undefined;
        this.restoreRenderer = undefined;
        if (!renderer) {
            return;
        }
        if (restoreRenderer) {
            try {
                restoreRenderer();
            } catch (error) {
                console.warn("[Tthree] 恢复外部渲染器失败", error);
            }
        } else {
            renderer.dispose();
            // 仅主动释放 SDK 创建的上下文，外部渲染器仍由调用方管理。
            renderer.forceContextLoss();
            renderer.domElement.remove();
        }
    }
}
