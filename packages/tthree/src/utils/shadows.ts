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
 * 选择最接近的可用阴影贴图边长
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
    let edge: number = mapSizeMin;
    while (edge < mapSizeMax && clamped > edge * 1.5) edge *= 2;
    return edge;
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
    // 将世界包围盒投到光源视角，分别收紧宽、高和深度，避免为天空等空白区域分配贴图。
    shadowCamera.position.copy(light.position);
    shadowCamera.lookAt(center);
    shadowCamera.updateMatrixWorld();
    const bounds = box.clone().applyMatrix4(shadowCamera.matrixWorldInverse);
    const size = bounds.getSize(new Vector3());
    const padding = radius * 0.01;
    const halfWidth = size.x / 2 + padding;
    const halfHeight = size.y / 2 + padding;
    shadowCamera.left = -halfWidth;
    shadowCamera.right = halfWidth;
    shadowCamera.top = halfHeight;
    shadowCamera.bottom = -halfHeight;
    shadowCamera.near = Math.max(-bounds.max.z - padding, 0.001);
    shadowCamera.far = -bounds.min.z + padding;
    shadowCamera.updateProjectionMatrix();

    const texel = Math.max(
        (2 * halfWidth) / light.shadow.mapSize.x,
        (2 * halfHeight) / light.shadow.mapSize.y,
    );
    light.shadow.normalBias = texel * SCENE_DEFAULTS.SHADOW.normalBiasTexels;

    // 静态大场景只在内容变化时重算阴影贴图，避免每帧全场景深度绘制。
    light.shadow.autoUpdate = false;
    light.shadow.needsUpdate = true;
}
