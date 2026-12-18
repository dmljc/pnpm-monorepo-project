import { Button, Flex, Progress } from "antd";
import { useEffect, useRef, useState } from "react";
import { Tthree } from "tthree";
import { DEFAULT_SCENE, OPTIONS } from "./modelOptions";

/** tthree 接入演示：切换模型、展示加载进度、挂载画布 */
export default function Dashboard() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [selection, setSelection] = useState(DEFAULT_SCENE);
    // null 表示隐藏进度条；加载中为 0–100
    const [percent, setPercent] = useState<number | null>(0);

    // 到达 100% 后稍作停留再隐藏，避免进度条一闪而过
    useEffect(() => {
        if (percent !== 100) return;
        const timer = window.setTimeout(() => setPercent(null), 200);
        return () => window.clearTimeout(timer);
    }, [percent, selection]);

    // 切换场景时重建 Tthree：显式 init → 加载模型 → 卸载时 dispose
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const app = new Tthree({ container, performance: ["stats", "panel"] });
        app.init();

        void app.loadModel(selection.url, {
            onProgress: ({ progress, stage }) =>
                // complete 时 progress 为 100；error 时直接隐藏进度条
                setPercent(stage === "error" ? null : progress),
        });
        return () => app.dispose();
    }, [selection]);

    return (
        <>
            {/* 全屏画布容器，供 Tthree 挂载 WebGL */}
            <div
                ref={containerRef}
                style={{ position: "fixed", inset: 0, overflow: "hidden" }}
            />
            {/* 模型切换按钮 */}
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
            {/* 加载进度遮罩，不拦截画布交互 */}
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
