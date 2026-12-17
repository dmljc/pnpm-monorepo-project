import { Button, Flex, Progress } from "antd";
import { useEffect, useRef, useState } from "react";
import { Tthree } from "tthree";

// 大模型开发时默认读取 public，生产环境使用 GitHub Release。
const releaseBase =
    import.meta.env.VITE_MODEL_RELEASE_BASE ??
    "https://github.com/dmljc/pnpm-monorepo-project/releases/download/models-v1";

function largeModelUrl(fileName: string) {
    if (!import.meta.env.DEV)
        return `${releaseBase.replace(/\/$/, "")}/${fileName}`;
    return import.meta.env.VITE_USE_RELEASE_MODELS === "true"
        ? `/release-models/${fileName}`
        : `/${fileName}`;
}

interface ModelOption {
    label: string;
    url: string;
    fitCamera?: boolean;
}

const DEFAULT_SCENE: ModelOption = { label: "park", url: "/park.glb" };
const OPTIONS: ModelOption[] = [
    { label: "a_jingzi", url: largeModelUrl("a_jingzi.glb") },
    { label: "big-park", url: largeModelUrl("big-park.glb") },
    DEFAULT_SCENE,
    {
        label: "bolt_action_rifle_7_62_4k",
        url: "/bolt_action_rifle_7_62_4k.gltf/bolt_action_rifle_7_62_4k.gltf",
        fitCamera: true,
    },
    {
        label: "ship_pinnace_4k",
        url: "/ship_pinnace_4k.gltf/ship_pinnace_4k.gltf",
        fitCamera: true,
    },
];

export default function Dashboard() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [selection, setSelection] = useState(DEFAULT_SCENE);
    const [percent, setPercent] = useState<number | null>(0);

    useEffect(() => {
        if (percent !== 100) return;
        const timer = window.setTimeout(() => setPercent(null), 200);
        return () => window.clearTimeout(timer);
    }, [percent, selection]);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const app = new Tthree({ container, performance: ['stats', 'panel'] });
        app.init();
        void app.loadModel(selection.url, {
            fitCamera: selection.fitCamera,
            onProgress: ({ progress, stage }) =>
                setPercent(stage === "error" ? null : progress),
        });
        return () => app.dispose();
    }, [selection]);

    return (
        <>
            <div
                ref={containerRef}
                style={{ position: "fixed", inset: 0, overflow: "hidden" }}
            />
            <Flex
                component="nav"
                wrap
                gap="small"
                style={{ position: "fixed", top: 12, left: 12, right: 12 }}
            >
                {OPTIONS.map((option) => (
                    <Button
                        key={option.url}
                        type={option === selection ? "primary" : "default"}
                        aria-pressed={option === selection}
                        onClick={() => setSelection(option)}
                    >
                        {option.label}
                    </Button>
                ))}
            </Flex>
            {percent !== null && (
                <Flex
                    justify="center"
                    align="center"
                    style={{
                        position: "fixed",
                        inset: 0,
                        pointerEvents: "none",
                    }}
                >
                    <Progress
                        key={selection.url}
                        percent={percent}
                        format={(value) => `${value}%`}
                        style={{ width: 280 }}
                    />
                </Flex>
            )}
        </>
    );
}
