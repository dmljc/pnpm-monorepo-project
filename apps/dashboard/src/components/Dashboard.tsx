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

    useLayoutEffect(() => {
        const scene = SCENES.find((item) => item.id === selection);
        const model = MODELS.find((item) => item.id === selection);
        const container = containerRef.current;
        if ((!scene && !model) || !container) {
            setSceneBarTop(SCENE_BAR_TOP_WITHOUT_PANEL);
            return;
        }

        let active = true;

        const app = new Tthree({
            container,
            pixelRatio: selection === "big-park" ? 1 : undefined,
            enableShadows: true,
            shadowMapSize: 8192,
            // showLightHelper: true,
            // showShadowHelper: true,
            // showCameraHelper: true,
            showPerformancePanel: true,
            onLoadProgress: (loadProgress) => {
                if (active) setProgress(loadProgress.progress);
            },
            onLoadComplete: () => {
                if (active) setProgress(null);
            },
            onLoadError: () => {
                if (active) setProgress(null);
            },
        });

        app.init();
        setSceneBarTop(sceneBarTopBelowPanel());
        setProgress(0);
        void app.loadModel((scene ?? model)!.url).then((result) => {
            if (!active || !result) return;
            app.renderEngine.adaptiveInteraction = true;
            app.renderEngine.enableGTAO();
            if (model) {
                app.fitCameraToObject(result.model);
            }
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
                <div style={loadOverlayStyle}>
                    <div style={loadLabelStyle}>
                        正在加载 {Math.round(progress)}%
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
