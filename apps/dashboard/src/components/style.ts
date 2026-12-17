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
    transition: "width 150ms ease-out",
    height: "100%",
    background: "#4ade80",
};

/** 场景切换按钮。具体纵向位置由页面按性能面板底部计算。 */
export const sceneBarStyle: CSSProperties = {
    position: "fixed",
    left: 0,
    zIndex: 4,
    display: "flex",
    gap: 8,
};

export const sceneButtonStyle: CSSProperties = {
    padding: "8px 12px",
    border: "1px solid rgba(255, 255, 255, 0.16)",
    borderRadius: 6,
    background: "rgba(0, 0, 0, 0.72)",
    color: "#f4f4f5",
    font: "13px/18px ui-monospace, SFMono-Regular, Menlo, monospace",
    cursor: "pointer",
};

export const sceneButtonActiveStyle: CSSProperties = {
    border: "1px solid transparent",
    background: "#4ade80",
    color: "#052e16",
};
