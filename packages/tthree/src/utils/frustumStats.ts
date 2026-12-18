/**
 * 视锥统计工具
 *
 * 按包围球估算网格与三角形的视锥内外占比，用于性能诊断
 */
import {
    Frustum,
    Matrix4,
    Mesh,
    InstancedMesh,
    PerspectiveCamera,
    Scene,
} from "three";

/**
 * 视锥剔除统计结果
 */
export interface FrustumStats {
    /** 参与统计的网格总数 */
    totalMeshes: number;
    /** 视锥内网格数 */
    visibleMeshes: number;
    /** 视锥外网格数 */
    culledMeshes: number;
    /** 视锥内三角形估算 */
    visibleTriangles: number;
    /** 视锥外三角形估算 */
    culledTriangles: number;
}

/** 复用矩阵，避免每帧分配 */
const projectionView = new Matrix4();

/** 复用视锥体 */
const frustum = new Frustum();

/**
 * 按包围球估算视锥剔除结果
 *
 * 贴近 Three.js 对普通 Mesh 的默认裁剪；三角形按整 Mesh 归类，非逐三角形裁剪。
 *
 * @param scene - 场景
 * @param camera - 透视相机
 * @returns 剔除统计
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
        if (!(object instanceof Mesh) || !object.geometry) {
            return;
        }
        if (!object.layers.test(camera.layers)) {
            return;
        }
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

/**
 * 估算网格三角形数量（含 InstancedMesh 实例倍数）
 *
 * @param mesh - 网格
 * @returns 三角形个数
 */
export function estimateTriangles(mesh: Mesh): number {
    const geometry = mesh.geometry;
    const position = geometry.getAttribute("position");
    if (!position) {
        return 0;
    }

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
