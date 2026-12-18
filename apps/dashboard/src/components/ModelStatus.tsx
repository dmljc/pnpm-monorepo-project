import { Alert, Flex, Progress } from "antd";
import { useEffect, useState } from "react";

/** 仅展示加载状态，不持有三维实例。 */
export default function ModelStatus({
    percent,
    error,
}: {
    percent: number;
    error?: string;
}) {
    const [hidden, setHidden] = useState(false);

    // 首帧绘制后短暂保留 100%，再隐藏进度条。
    useEffect(() => {
        if (percent !== 100) return;
        const timer = window.setTimeout(() => setHidden(true), 200);
        return () => window.clearTimeout(timer);
    }, [percent]);

    if (hidden && !error) return null;
    return (
        <Flex
            justify="center"
            align="center"
            style={{ position: "fixed", inset: 0, pointerEvents: "none" }}
        >
            {error ? (
                <Alert
                    type="error"
                    title="模型加载失败"
                    description={error}
                    showIcon
                />
            ) : (
                <Progress
                    percent={percent}
                    // 大模型加载时进度更新密集，避免条宽动画滞后于百分比。
                    styles={{ track: { transition: "none" } }}
                    format={(value) => `${value}%`}
                    style={{ width: 280 }}
                />
            )}
        </Flex>
    );
}
