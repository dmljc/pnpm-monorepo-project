import { FC, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Tthree } from "tthree";
import {
    containerStyle,
    loadFillStyle,
    loadLabelStyle,
    loadOverlayStyle,
    loadTrackStyle,
    sceneBarStyle,
    sceneButtonActiveStyle,
    sceneButtonStyle,
    wrapperStyle,
} from "./style";

/** 超大模型所在的 GitHub Release 标签 */
const MODEL_RELEASE_TAG = "models-v1";

/** Release 资源根路径（也可被 VITE_MODEL_RELEASE_BASE 覆盖） */
const MODEL_RELEASE_BASE =
    import.meta.env.VITE_MODEL_RELEASE_BASE ??
    `https://github.com/dmljc/pnpm-monorepo-project/releases/download/${MODEL_RELEASE_TAG}`;

/**
 * 超大模型地址：开发态用本地 public；其他环境走 Release。
 * 开发态可用 Vite 代理 `/release-models/*` 验证线上地址。
 */
function largeModelUrl(fileName: string): string {
    if (
        import.meta.env.DEV &&
        import.meta.env.VITE_USE_RELEASE_MODELS !== "true"
    ) {
        return `/${fileName}`;
    }
    if (import.meta.env.DEV) {
        return `/release-models/${fileName}`;
    }
    return `${MODEL_RELEASE_BASE.replace(/\/$/, "")}/${fileName}`;
}

const SCENES = [
    { id: "a_jingzi", label: "a_jingzi", url: largeModelUrl("a_jingzi.glb") },
    { id: "big-park", label: "big-park", url: largeModelUrl("big-park.glb") },
    { id: "park", label: "park", url: "/park.glb" },
] as const;

const MODELS = [
    {
        id: "bolt-action-rifle",
        label: "bolt_action_rifle_7_62_4k",
        url: "/bolt_action_rifle_7_62_4k.gltf/bolt_action_rifle_7_62_4k.gltf",
    },
    {
        id: "ship-pinnace",
        label: "ship_pinnace_4k",
        url: "/ship_pinnace_4k.gltf/ship_pinnace_4k.gltf",
    },
] as const;

type SceneId = (typeof SCENES)[number]["id"];
type ModelId = (typeof MODELS)[number]["id"];
type Selection = SceneId | ModelId;

/** 性能面板还没出现时，按钮贴在左上角。 */
const SCENE_BAR_TOP_WITHOUT_PANEL = 12;

/** 按钮和性能面板之间的间距。 */
const SCENE_BAR_GAP_PX = 4;

/**
 * 按钮组放在性能面板下沿再隔开一段空隙。面板不在时回到左上角。
 *
 * @returns 距离视口顶部的像素
 */
function sceneBarTopBelowPanel(): number {
    const panel = document.querySelector<HTMLElement>(
        "[data-performance-panel]",
    );
    if (!panel) return SCENE_BAR_TOP_WITHOUT_PANEL;
    return Math.round(panel.getBoundingClientRect().bottom + SCENE_BAR_GAP_PX);
}

// 进度条使用阶段权重，资源项和候选网格的百分比不代表整帧已完成。
const LOAD_STAGE = {
    resourcesReady: 70,
    instanceReady: 90,
    sceneReady: 95,
    complete: 100,
} as const;

function loadingLabel(progress: number): string {
    if (progress < LOAD_STAGE.resourcesReady) return "正在加载资源";
    if (progress < LOAD_STAGE.instanceReady) return "正在处理模型";
    if (progress < LOAD_STAGE.sceneReady) return "正在准备场景";
    return progress === LOAD_STAGE.complete ? "加载完成" : "正在渲染首帧";
}

const Dashboard: FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [selection, setSelection] = useState<Selection | null>(() => {
        const path = decodeURIComponent(
            window.location.pathname.replace(/^\/+|\/+$/g, ""),
        );
        return (
            SCENES.find((scene) => scene.id === path)?.id ??
            MODELS.find((model) => model.id === path)?.id ??
            (path === "" ? "park" : null)
        );
    });
    const [progress, setProgress] = useState<number | null>(null);
    const [sceneBarTop, setSceneBarTop] = useState(SCENE_BAR_TOP_WITHOUT_PANEL);

    useEffect(() => {
        const onPopState = () => {
            const path = decodeURIComponent(
                window.location.pathname.replace(/^\/+|\/+$/g, ""),
            );
            setSelection(
                SCENES.find((scene) => scene.id === path)?.id ??
                    MODELS.find((model) => model.id === path)?.id ??
                    (path === "" ? "park" : null),
            );
        };
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, []);

    // 等完成状态提交后再计时，避免与隐藏操作被 React 合并。
    useEffect(() => {
        if (progress !== LOAD_STAGE.complete) return;
        const timer = window.setTimeout(() => setProgress(null), 200);
        return () => window.clearTimeout(timer);
    }, [progress, selection]);

    useLayoutEffect(() => {
        const scene = SCENES.find((item) => item.id === selection);
        const model = MODELS.find((item) => item.id === selection);
        const container = containerRef.current;
        if ((!scene && !model) || !container) {
            setSceneBarTop(SCENE_BAR_TOP_WITHOUT_PANEL);
            return;
        }

        let active = true;
        let lastProgress = 0;
        // Three.js 可能在解析中发现新的依赖，避免总数变化导致进度回退。
        const advance = (value: number) => {
            if (!active || value <= lastProgress) return;
            lastProgress = value;
            setProgress(value);
        };

        const app = new Tthree({
            /** 容器元素。 */
            container,
            /** 环境光遮蔽，默认关闭。可用于增强全局光照效果。 */
            gtao: true,
            /** 交互时剔除小型网格，默认关闭。仅对叶网格有效。 */
            interactionCulling: true,
            /** 性能监测，取值 `stats`、`panel`，默认关闭 */
            performance: ["stats", "panel"],
            onLoadProgress: ({ loaded, total }) => {
                if (total > 0)
                    advance(
                        Math.floor(
                            (LOAD_STAGE.resourcesReady * loaded) / total,
                        ),
                    );
            },
            onProcessProgress: (percent) => {
                const { resourcesReady, instanceReady } = LOAD_STAGE;
                // 网格处理结束后还需创建实例，阶段终点由 onLoadComplete 上报。
                const span = instanceReady - resourcesReady - 1;
                advance(resourcesReady + Math.floor((span * percent) / 100));
            },
            onLoadComplete: () => advance(LOAD_STAGE.instanceReady),
        });

        app.init();
        setSceneBarTop(sceneBarTopBelowPanel());
        setProgress(0);
        void app.loadModel((scene ?? model)!.url).then((result) => {
            if (!active) return;
            if (!result) {
                setProgress(null);
                return;
            }
            if (model) app.fitCameraToObject(result.model);
            advance(LOAD_STAGE.sceneReady);
            app.afterNextRender(() => advance(LOAD_STAGE.complete));
        });

        return () => {
            active = false;
            setProgress(null);
            app.dispose();
        };
    }, [selection]);

    const openSelection = (id: Selection) => {
        if (id === selection) return;
        window.history.pushState(null, "", `/${id}`);
        setSelection(id);
    };

    return (
        <div style={wrapperStyle}>
            <div ref={containerRef} style={containerStyle} />
            <nav style={{ ...sceneBarStyle, top: sceneBarTop }}>
                {[...SCENES, ...MODELS].map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        style={{
                            ...sceneButtonStyle,
                            ...(scene.id === selection
                                ? sceneButtonActiveStyle
                                : null),
                        }}
                        onClick={() => openSelection(scene.id)}
                    >
                        {scene.label}
                    </button>
                ))}
            </nav>
            {progress !== null && (
                <div key={selection} style={loadOverlayStyle}>
                    <div style={loadLabelStyle}>
                        {loadingLabel(progress)} {progress}%
                    </div>
                    <div style={loadTrackStyle}>
                        <div
                            style={{
                                ...loadFillStyle,
                                width: `${Math.min(100, Math.max(0, progress))}%`,
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
};

export default Dashboard;
