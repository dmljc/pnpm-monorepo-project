import { useEffect, useRef, useState } from "react";
import { Tthree } from "tthree";
import ModelStatus from "../components/ModelStatus";

/** 单页面：画布和模型随页面一起创建、销毁。 */
export default function Single() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [percent, setPercent] = useState(0);
    const [error, setError] = useState<string>();

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const app = new Tthree({
            container,
            performance: ["stats", "panel"]
        });
        app.init();
        void app.loadModel("/overview.glb", {
            onProgress: ({ progress }) => setPercent(progress),
            onError: (error) => setError(error.message),
        });

        return () => app.dispose();
    }, []);

    return (
        <>
            <div className="model-container" ref={containerRef} />
            <ModelStatus percent={percent} error={error} />
        </>
    );
}
