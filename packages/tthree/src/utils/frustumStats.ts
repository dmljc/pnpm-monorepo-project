import {
    Frustum,
    Matrix4,
    Mesh,
    PerspectiveCamera,
    Scene,
    Sphere,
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
const worldSphere = new Sphere();

/**
 * 包围球视锥估算结果。三角形按整 Mesh 归类，不是逐三角形裁剪结果。
 */
export function measureFrustum(
    scene: Scene,
    camera: PerspectiveCamera,
): FrustumStats {
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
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
        stats.totalMeshes++;
        const geometry = object.geometry;
        if (!geometry.boundingSphere) geometry.computeBoundingSphere();
        const sphere = geometry.boundingSphere;
        if (!sphere) return;

        worldSphere.copy(sphere).applyMatrix4(object.matrixWorld);
        const inFrustum = frustum.intersectsSphere(worldSphere);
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

function estimateTriangles(mesh: Mesh): number {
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
    return Math.floor(count / 3);
}
