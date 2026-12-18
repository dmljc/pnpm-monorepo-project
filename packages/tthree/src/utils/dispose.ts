/**
 * 资源释放工具
 *
 * 递归释放几何、材质与纹理，避免 Three.js 对象泄漏
 */
import {
    Mesh,
    Material,
    Texture,
    BufferGeometry,
    Object3D,
    Points,
    Line,
    SkinnedMesh,
} from "three";

/** 具有 dispose 方法的对象 */
interface Disposable {
    /**
     * 释放资源
     *
     * @returns void
     */
    dispose(): void;
}

/**
 * 释放资源并登记，避免同一次清理中重复释放
 *
 * @param resource - 待释放的资源
 * @param seen - 本次清理中已释放的资源集合
 * @returns void
 */
function release(resource: Disposable, seen: Set<Disposable>) {
    if (seen.has(resource)) {
        return;
    }
    seen.add(resource);
    resource.dispose();
}

/**
 * 释放材质属性直接引用的纹理
 *
 * @param material - 待清理的材质
 * @param seen - 本次清理中已释放的资源集合
 * @returns void
 */
export function disposeMaterialTextures(
    material: Material,
    seen = new Set<Disposable>(),
): void {
    for (const value of Object.values(material)) {
        if (value instanceof Texture) {
            release(value, seen);
        }
    }
}

/**
 * 释放单个或多个材质及其纹理
 *
 * @param material - 待清理的材质
 * @param seen - 本次清理中已释放的资源集合
 * @returns void
 */
export function disposeMaterial(
    material: Material | Material[] | undefined,
    seen = new Set<Disposable>(),
): void {
    if (!material) {
        return;
    }

    for (const item of Array.isArray(material) ? material : [material]) {
        if (seen.has(item)) {
            continue;
        }
        disposeMaterialTextures(item, seen);
        release(item, seen);
    }
}

/**
 * 释放几何体，跳过已释放的共享资源
 *
 * @param geometry - 待释放的几何体
 * @param seen - 本次清理中已释放的资源集合
 * @returns void
 */
export function disposeGeometry(
    geometry: BufferGeometry | undefined,
    seen = new Set<Disposable>(),
): void {
    if (geometry) {
        release(geometry, seen);
    }
}

/**
 * 递归释放一个或多个对象树的资源，跨场景共享的资源只释放一次
 *
 * @param root - 待清理的根节点或根节点数组
 * @returns void
 */
export function disposeObject(root: Object3D | Object3D[]): void {
    const seen = new Set<Disposable>();
    function visit(object: Object3D) {
        for (let i = object.children.length - 1; i >= 0; i--) {
            visit(object.children[i]);
        }
        if (
            object instanceof Mesh ||
            object instanceof Points ||
            object instanceof Line
        ) {
            disposeGeometry(object.geometry, seen);
            disposeMaterial(object.material, seen);
        }
        if (object instanceof SkinnedMesh && object.skeleton) {
            release(object.skeleton, seen);
        }
        if (thisIsDisposable(object)) {
            release(object, seen);
        }
    }
    for (const object of Array.isArray(root) ? root : [root]) {
        visit(object);
    }
}

/**
 * 判断对象是否具有 dispose 方法
 *
 * @param obj - 待检测对象
 * @returns 是否可 dispose
 */
function thisIsDisposable(obj: unknown): obj is Disposable {
    return (
        obj !== null &&
        typeof obj === "object" &&
        "dispose" in obj &&
        typeof (obj as Disposable).dispose === "function"
    );
}
