/**
 * 静态几何 CPU 释放
 *
 * 顶点上传显卡后丢弃 CPU 副本，降低大模型内存占用
 */
import { BufferAttribute, BufferGeometry, type Object3D } from "three";

/** 可能携带几何的场景对象 */
interface GeometryObject extends Object3D {
    geometry?: BufferGeometry;
    isMesh?: boolean;
    isLine?: boolean;
    isPoints?: boolean;
    isSkinnedMesh?: boolean;
    isInstancedMesh?: boolean;
}

/** 可在上传完成后替换 CPU 数组的目标 */
interface UploadTarget {
    array: ArrayBufferView;
    onUploadCallback?: () => void;
    onUpload: (callback: () => void) => void;
}

/** 已登记等待上传清空的属性，避免共用缓冲重复清空 */
const scheduled = new WeakSet<object>();

/** 本轮累计释放的 CPU 字节数 */
let freedBytes = 0;

/** 合并释放日志的定时器 */
let logTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * 静态网格上传到显卡后，丢掉 CPU 上的顶点副本。
 * 蒙皮、实例和变形目标继续保留，动画还要读这些数据。
 * 包围盒会先算好，视锥裁剪仍然有效。
 *
 * @param root - 已经加载好的模型根节点
 */
export function releaseStaticGeometryCpu(root: Object3D): void {
    // 这些几何还要在 CPU 上读顶点，不能在上传后清空。
    const blocked = new Set<BufferGeometry>();

    root.traverse((object) => {
        const host = object as GeometryObject;
        if (!host.geometry) return;
        if (
            host.isSkinnedMesh ||
            host.isInstancedMesh ||
            Object.keys(host.geometry.morphAttributes).length > 0
        ) {
            blocked.add(host.geometry);
        }
    });

    root.traverse((object) => {
        const host = object as GeometryObject;
        if (!host.isMesh && !host.isLine && !host.isPoints) return;
        const geometry = host.geometry;
        if (!geometry || blocked.has(geometry)) return;

        const position = geometry.getAttribute("position") as
            (BufferAttribute & { isGLBufferAttribute?: boolean }) | undefined;
        if (position?.isGLBufferAttribute) return;
        // 包围体必须在清空顶点前算好，之后视锥裁剪不再读 position。
        if (position && geometry.boundingBox === null) {
            geometry.computeBoundingBox();
        }
        if (position && geometry.boundingSphere === null) {
            geometry.computeBoundingSphere();
        }

        const attributes: BufferAttribute[] = [];
        for (const name of Object.keys(geometry.attributes)) {
            attributes.push(geometry.getAttribute(name) as BufferAttribute);
        }
        if (geometry.index) attributes.push(geometry.index);

        const targets: UploadTarget[] = [];
        for (const attribute of attributes) {
            const target = uploadTarget(attribute);
            if (!target?.array || target.array.byteLength === 0) continue;
            // 多个网格共用同一份属性时只登记一次，避免重复清空。
            if (scheduled.has(target)) continue;
            targets.push(target);
        }
        if (targets.length === 0) return;

        // 第一帧先关掉裁剪，保证视锥外的网格也会上传，CPU 副本才能马上丢掉。
        const wasCulled = host.frustumCulled;
        host.frustumCulled = false;
        let pending = targets.length;

        for (const target of targets) {
            scheduled.add(target);
            const previous = target.onUploadCallback;
            target.onUpload(() => {
                previous?.();
                const array = target.array;
                if (array && array.byteLength > 0) {
                    const ArrayType = array.constructor as new (
                        length: number,
                    ) => ArrayBufferView;
                    // 不能改 version。改了的话下一帧会用这个空数组覆盖显存。
                    target.array = new ArrayType(0);
                    noteFreed(array.byteLength);
                }
                pending -= 1;
                // 这个网格的属性都已上传，恢复原来的视锥裁剪。
                if (pending === 0) host.frustumCulled = wasCulled;
            });
        }
    });
}

/**
 * 取出真正持有顶点数组的对象。交错属性挂在 data 上。
 *
 * @param attribute - 顶点属性
 * @returns 可在上传完成后替换其数组的对象
 */
function uploadTarget(attribute: BufferAttribute): UploadTarget | undefined {
    const interleaved = attribute as unknown as {
        isInterleavedBufferAttribute?: boolean;
        data?: UploadTarget;
    };
    if (interleaved.isInterleavedBufferAttribute) {
        return interleaved.data;
    }
    return attribute as unknown as UploadTarget;
}

/**
 * 把本轮释放的 CPU 顶点字节数汇总后打一条日志。
 *
 * @param bytes - 本次释放的字节数
 */
function noteFreed(bytes: number): void {
    freedBytes += bytes;
    if (logTimer !== undefined) return;
    logTimer = setTimeout(() => {
        const megabytes = freedBytes / (1024 * 1024);
        freedBytes = 0;
        logTimer = undefined;
        if (megabytes >= 1) {
            console.info(
                `[tthree] 顶点数据已交给显卡，释放内存中的副本 ${megabytes.toFixed(0)} MB`,
            );
        }
    }, 500);
}
