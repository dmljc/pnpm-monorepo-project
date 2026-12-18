import { Button, Flex } from "antd";
import { useEffect, useRef, useState } from "react";
import { Tthree } from "tthree";
import ModelStatus from "../components/ModelStatus";
import { factories, overviewUrl } from "../components/modelOptions";

/** 多页面：概览和三个厂房共用一个 Tthree 实例。 */
export default function Multiple() {
    const containerRef = useRef<HTMLDivElement>(null);
    const [page, setPage] = useState(window.location.hash);
    const [percent, setPercent] = useState(0);
    const [error, setError] = useState<string>();
    const factory = factories.find((item) => item.page === page);

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const app = new Tthree({
            container,
            performance: ["stats", "panel"]
        });
        app.init();

        function showPage() {
            const hash = window.location.hash;
            const factory = factories.find((item) => item.page === hash);
            setPage(hash);
            setPercent(0);
            setError(undefined);

            void app.switchModel(factory?.url ?? overviewUrl, {
                onProgress: ({ progress }) => setPercent(progress),
                onError: (error) => setError(error.message),
            });
        }

        showPage();
        window.addEventListener("hashchange", showPage);
        return () => {
            window.removeEventListener("hashchange", showPage);
            app.dispose();
        };
    }, []);

    return (
        <>
            <div className="model-container" ref={containerRef} />
            <ModelStatus key={page} percent={percent} error={error} />
            <Flex
                component="nav"
                wrap
                gap="small"
                style={{ position: "fixed", top: 16, left: 16, right: 16 }}
            >
                {factory ? (
                    <Button href="#/overview">返回概览</Button>
                ) : (
                    factories.map(({ page, label }) => (
                        <Button key={page} href={page} type="primary">
                            {label}
                        </Button>
                    ))
                )}
            </Flex>
        </>
    );
}
