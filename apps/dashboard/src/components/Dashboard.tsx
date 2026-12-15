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

const SCENES = [
    { id: "a_jingzi", label: "a_jingzi", url: "/a_jingzi.glb" },
    { id: "big-park", label: "big-park", url: "/big-park.glb" },
    { id: "park", label: "park", url: "/park.glb" },
] as const;

type SceneId = (typeof SCENES)[number]["id"];

/** 性能面板还没出现时，按钮贴在左上角。 */
const SCENE_BAR_TOP_WITHOUT_PANEL = 12;

/** 按钮和性能面板之间的间距。 */
const SCENE_BAR_GAP_PX = 4;

/**
 * 从地址路径认出要打开的场景。
 *
 * @param pathname - 当前页面路径
 * @returns 场景标识。路径对不上时返回 null
 */
function sceneIdFromPath(pathname: string): SceneId | null {
    const id = decodeURIComponent(pathname.replace(/^\/+|\/+$/g, ""));
    return SCENES.find((scene) => scene.id === id)?.id ?? null;
}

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
    const [sceneId, setSceneId] = useState<SceneId | null>(() =>
        sceneIdFromPath(window.location.pathname),
    );
    const [progress, setProgress] = useState<number | null>(null);
    const [sceneBarTop, setSceneBarTop] = useState(SCENE_BAR_TOP_WITHOUT_PANEL);

    useEffect(() => {
        const onPopState = () => {
            setSceneId(sceneIdFromPath(window.location.pathname));
        };
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, []);

    useLayoutEffect(() => {
        const scene = SCENES.find((item) => item.id === sceneId);
        const container = containerRef.current;
        if (!scene || !container) {
            setSceneBarTop(SCENE_BAR_TOP_WITHOUT_PANEL);
            return;
        }

        let active = true;

        const app = new Tthree({
            container,
            showStats: true,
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
        void app.loadModel(scene.url);

        return () => {
            active = false;
            setProgress(null);
            app.dispose();
        };
    }, [sceneId]);

    const openScene = (id: SceneId) => {
        if (id === sceneId) return;
        window.history.pushState(null, "", `/${id}`);
        setSceneId(id);
    };

    return (
        <div style={wrapperStyle}>
            <div ref={containerRef} style={containerStyle} />
            <nav style={{ ...sceneBarStyle, top: sceneBarTop }}>
                {SCENES.map((scene) => (
                    <button
                        key={scene.id}
                        type="button"
                        style={{
                            ...sceneButtonStyle,
                            ...(scene.id === sceneId
                                ? sceneButtonActiveStyle
                                : null),
                        }}
                        onClick={() => openScene(scene.id)}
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
