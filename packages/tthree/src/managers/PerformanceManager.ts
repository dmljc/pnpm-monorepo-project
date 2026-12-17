import type Stats from "three/addons/libs/stats.module.js";
import type { PerformanceType } from "../core/interface";
import { PerformancePanel } from "../core/PerformancePanel";
import type { AnimationManager } from "./AnimationManager";

/** 每次初始化绑定当前动画管理器，旧的动态导入不能挂到新场景。 */
export class PerformanceManager {
    stats?: Stats;
    panel?: PerformancePanel;
    private animation?: AnimationManager;

    mount(
        options: readonly PerformanceType[] = [],
        animation: AnimationManager,
    ) {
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

    dispose() {
        this.animation = undefined;
        this.stats?.dom.remove();
        this.stats = undefined;
        this.panel?.dispose();
        this.panel = undefined;
    }
}
