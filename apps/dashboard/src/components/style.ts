import type { CSSProperties } from "react";

/**
 * 包装器样式
 */
export const wrapperStyle: CSSProperties = {
    position: "relative",
    width: "100vw",
    height: "100vh",
};

/**
 * 容器样式
 */
export const containerStyle: CSSProperties = {
    width: "100%",
    height: "100%",
    overflow: "hidden",
    background: "#000",
};

/** 模型加载进度遮罩，不拦截画布操作 */
export const loadOverlayStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
    zIndex: 2,
};

export const loadLabelStyle: CSSProperties = {
    marginBottom: 12,
    color: "#4ade80",
    fontSize: 14,
};

export const loadTrackStyle: CSSProperties = {
    width: 250,
    height: 4,
    background: "#f0f0f0",
};

export const loadFillStyle: CSSProperties = {
    height: "100%",
    background: "#4ade80",
};
