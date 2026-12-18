import type Stats from "three/addons/libs/stats.module.js";
import type { PerformanceType } from "../core/interface";
import { PerformancePanel } from "../core/PerformancePanel";
import type { AnimationManager } from "./AnimationManager";

/**
 * 性能监测管理器
 *
 * 每次初始化绑定当前动画管理器，旧的动态导入结果不会挂到新场景。
 */
export class PerformanceManager {
    /** Stats 性能监测实例 */
    stats?: Stats;

    /** 性能面板实例 */
    panel?: PerformancePanel;

    /** 当前绑定的动画管理器 */
    private animation?: AnimationManager;

    /**
     * 按配置挂载性能监测工具
     *
     * @param options - 监测类型，可组合 `stats`、`panel`
     * @param animation - 当前动画管理器
     * @returns void
     */
    mount(
        options: readonly PerformanceType[] = [],
        animation: AnimationManager,
    ): void {
        this.animation = animation;
        if (options.includes("stats")) {
            void import("three/addons/libs/stats.module.js").then(
                ({ default: Stats }) => {
                    if (animation !== this.animation) return;
                    this.stats = new Stats();
                    document.body.appendChild(this.stats.dom);
                    animation.setStats(this.stats);
                },
            );
        }
        if (options.includes("panel")) {
            this.panel = new PerformancePanel();
            this.panel.mount();
            animation.setPerformancePanel(this.panel);
        }
    }

    /**
     * 释放性能监测资源
     *
     * @returns void
     */
    dispose(): void {
        this.animation = undefined;
        this.stats?.dom.remove();
        this.stats = undefined;
        this.panel?.dispose();
        this.panel = undefined;
    }
}
