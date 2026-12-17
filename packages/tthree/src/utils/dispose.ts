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
    dispose(): void;
}

/** 同一次清理中，共享的几何、材质和纹理只释放一次。 */
function release(resource: Disposable, seen: Set<Disposable>) {
    if (seen.has(resource)) return;
    seen.add(resource);
    resource.dispose();
}

export function disposeMaterialTextures(
    material: Material,
    seen = new Set<Disposable>(),
): void {
    for (const value of Object.values(material)) {
        if (value instanceof Texture) release(value, seen);
    }
}

export function disposeMaterial(
    material: Material | Material[] | undefined,
    seen = new Set<Disposable>(),
): void {
    if (!material) return;
    for (const item of Array.isArray(material) ? material : [material]) {
        if (seen.has(item)) continue;
        disposeMaterialTextures(item, seen);
        release(item, seen);
    }
}

export function disposeGeometry(
    geometry: BufferGeometry | undefined,
    seen = new Set<Disposable>(),
): void {
    if (geometry) release(geometry, seen);
}

/** 支持多场景 glTF，共享一份资源去重记录。 */
export function disposeObject(root: Object3D | Object3D[]): void {
    const seen = new Set<Disposable>();
    function visit(object: Object3D) {
        for (let i = object.children.length - 1; i >= 0; i--)
            visit(object.children[i]);
        if (
            object instanceof Mesh ||
            object instanceof Points ||
            object instanceof Line
        ) {
            disposeGeometry(object.geometry, seen);
            disposeMaterial(object.material, seen);
        }
        if (object instanceof SkinnedMesh && object.skeleton)
            release(object.skeleton, seen);
        if (thisIsDisposable(object)) release(object, seen);
    }
    for (const object of Array.isArray(root) ? root : [root]) visit(object);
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
