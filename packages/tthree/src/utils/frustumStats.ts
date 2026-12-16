import {
    Frustum,
    Matrix4,
    Mesh,
    InstancedMesh,
    PerspectiveCamera,
    Scene,
} from "three";

export interface FrustumStats {
    totalMeshes: number;
    visibleMeshes: number;
    culledMeshes: number;
    visibleTriangles: number;
    culledTriangles: number;
}

const projectionView = new Matrix4();
const frustum = new Frustum();

/**
 * 按包围球估算视锥剔除结果，贴近 Three.js 对普通 Mesh 的默认裁剪方式。
 * 三角形按整 Mesh 归类，不是逐三角形裁剪结果。
 */
export function measureFrustum(
    scene: Scene,
    camera: PerspectiveCamera,
): FrustumStats {
    // 仅在绘制后采样，复用渲染器已更新的世界矩阵。
    projectionView.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
    );
    frustum.setFromProjectionMatrix(projectionView);

    const stats: FrustumStats = {
        totalMeshes: 0,
        visibleMeshes: 0,
        culledMeshes: 0,
        visibleTriangles: 0,
        culledTriangles: 0,
    };

    scene.traverseVisible((object) => {
        if (!(object instanceof Mesh) || !object.geometry) return;
        if (!object.layers.test(camera.layers)) return;
        stats.totalMeshes++;
        const inFrustum =
            !object.frustumCulled || frustum.intersectsObject(object);
        const triangles = estimateTriangles(object);
        if (inFrustum) {
            stats.visibleMeshes++;
            stats.visibleTriangles += triangles;
        } else {
            stats.culledMeshes++;
            stats.culledTriangles += triangles;
        }
    });

    return stats;
}

export function estimateTriangles(mesh: Mesh): number {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute("position");
    if (!position) return 0;

    const available = geometry.index?.count ?? position.count;
    const start = Math.max(0, geometry.drawRange.start);
    const requested =
        geometry.drawRange.count === Infinity
            ? available - start
            : geometry.drawRange.count;
    const count = Math.max(0, Math.min(requested, available - start));
    return (
        Math.floor(count / 3) * (mesh instanceof InstancedMesh ? mesh.count : 1)
    );
}
