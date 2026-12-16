/**
 * 阴影工具
 *
 * 提供阴影贴图尺寸钳制、模型阴影开关与方向光范围适配
 */
import {
    BackSide,
    Box3,
    DoubleSide,
    Material,
    Mesh,
    OrthographicCamera,
    Sphere,
    Vector3,
    type DirectionalLight,
    type Object3D,
} from "three";
import { SCENE_DEFAULTS } from "../config/constants";

/**
 * 把阴影贴图边长限制在孪生大屏常用区间，并落到 1024 / 2048
 *
 * @param size - 业务传入的边长
 * @returns 可用的阴影贴图边长
 */
export function clampShadowMapSize(size?: number): number {
    const { mapSize, mapSizeMin, mapSizeMax } = SCENE_DEFAULTS.SHADOW;
    if (!Number.isFinite(size) || size == null) return mapSize;
    const clamped = Math.min(
        mapSizeMax,
        Math.max(mapSizeMin, Math.round(size)),
    );
    return clamped <= (mapSizeMin + mapSizeMax) / 2 ? mapSizeMin : mapSizeMax;
}

/**
 * 让网格接收阴影。不透明网格同时投射阴影。
 * 双面材质只让背面写入阴影贴图，避免受光的那一面被自己整片压暗。
 * 透明材质不投射，避免在地面上留下一块色块。
 *
 * @param root - 模型或单个网格
 */
export function enableObjectShadows(root: Object3D): void {
    root.traverse((child) => {
        if (!(child instanceof Mesh)) return;

        const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
        let transparent = false;
        for (const material of materials) {
            if (!(material instanceof Material)) continue;
            if (material.transparent || material.opacity < 1) {
                transparent = true;
            }
            if (material.side === DoubleSide) {
                material.shadowSide = BackSide;
            }
        }

        child.receiveShadow = true;
        child.castShadow = !transparent;
    });
}

/**
 * 按模型包围盒摆一次方向光和阴影相机。
 * 光源放在包围球外，阴影范围盖住整个模型。
 *
 * @param light - 投射阴影的方向光
 * @param box - 已加载内容的世界包围盒
 */
export function fitDirectionalShadow(light: DirectionalLight, box: Box3): void {
    if (box.isEmpty()) return;

    const center = box.getCenter(new Vector3());
    const radius = Math.max(box.getBoundingSphere(new Sphere()).radius, 1);
    const sun = new Vector3(
        SCENE_DEFAULTS.SHADOW.sunDirection.x,
        SCENE_DEFAULTS.SHADOW.sunDirection.y,
        SCENE_DEFAULTS.SHADOW.sunDirection.z,
    ).normalize();

    // 光源略超出包围球即可，过远会让灯光/阴影 Helper 看起来离模型很远。
    const lightDistance = radius * 1.2;
    light.position.copy(center).addScaledVector(sun, lightDistance);
    light.target.position.copy(center);

    const shadowCamera = light.shadow.camera as OrthographicCamera;
    // 正交范围略大于半径，保证盖住模型，又不过分撑大 Helper。
    const extent = radius * 1.05;
    shadowCamera.left = -extent;
    shadowCamera.right = extent;
    shadowCamera.top = extent;
    shadowCamera.bottom = -extent;
    // 近远平面贴着包围球前后，避免 Helper 拉得很长。
    shadowCamera.near = Math.max(lightDistance - radius * 1.05, 0.5);
    shadowCamera.far = lightDistance + radius * 1.05;
    shadowCamera.updateProjectionMatrix();

    const mapSize = Math.max(light.shadow.mapSize.x, 1);
    const texel = (radius * 2) / mapSize;
    light.shadow.normalBias = texel * SCENE_DEFAULTS.SHADOW.normalBiasTexels;

    // 静态大场景只在内容变化时重算阴影贴图，避免每帧全场景深度绘制。
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
}
