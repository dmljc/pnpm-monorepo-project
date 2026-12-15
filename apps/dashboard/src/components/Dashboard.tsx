import { FC, useEffect, useRef, useState } from "react";
import { Tthree } from "tthree";
import { setupSnowWeather } from "tthree/effects";
import {
    containerStyle,
    loadFillStyle,
    loadLabelStyle,
    loadOverlayStyle,
    loadTrackStyle,
    wrapperStyle,
} from "./style";

const Dashboard: FC = () => {
    const containerRef = useRef<HTMLDivElement>(null);
    const [progress, setProgress] = useState<number | null>(null);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let active = true;

        const app = new Tthree({
            container,
            showStats: true,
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

        const snowHandle = setupSnowWeather(app);

        setProgress(0);
        void app.loadModel("/park.glb");

        return () => {
            active = false;
            snowHandle.dispose();
            app.dispose();
        };
    }, []);

    return (
        <div style={wrapperStyle}>
            <div ref={containerRef} style={containerStyle} />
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
