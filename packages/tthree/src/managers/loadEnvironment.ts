import { EquirectangularReflectionMapping } from "three";
import type { SceneManager } from "../core/SceneManager";
import type { EnvironmentConfig } from "../core/interface";
import type { LifecycleManager } from "./LifecycleManager";
import { SCENE_DEFAULTS } from "../config/defaults";

/**
 * 异步加载 HDR 环境贴图，由 Three.js 自动执行 PMREM 预过滤
 *
 * @param manager - 场景管理器
 * @param environment - 环境贴图配置
 * @param lifecycle - 用于登记环境贴图释放回调的生命周期管理器
 * @param invalidate - 请求重绘的回调
 * @returns 环境贴图加载任务
 */
export async function loadEnvironment(
    manager: SceneManager,
    environment: EnvironmentConfig | undefined,
    lifecycle: LifecycleManager,
    invalidate: () => void,
): Promise<void> {
    const scene = manager.scene;
    if (!scene || environment?.enabled === false) {
        return;
    }

    const defaults = SCENE_DEFAULTS.ENVIRONMENT;
    const url = environment?.url ?? defaults.url;
    try {
        const { HDRLoader } = await import("three/addons/loaders/HDRLoader.js");
        if (scene !== manager.scene) {
            return;
        }

        const texture = await new HDRLoader().loadAsync(url);
        if (scene !== manager.scene) {
            texture.dispose();
            return;
        }
        texture.mapping = EquirectangularReflectionMapping;
        scene.environment = texture;
        scene.environmentIntensity =
            environment?.intensity ?? defaults.intensity;
        if (url === defaults.url && scene.environmentIntensity > 0) {
            manager.applySkyLighting();
        }
        if (environment?.background) {
            scene.background = texture;
        }
        lifecycle.addDisposer(() => texture.dispose());
        invalidate();
    } catch (error) {
        if (scene === manager.scene) {
            console.warn("[Tthree] HDR 加载失败，保留原有灯光：", url, error);
        }
    }
}
