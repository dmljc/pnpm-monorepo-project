/**
 * 按材质合并网格
 *
 * 将同材质静态网格合并以降低 draw call；透明、蒙皮与变形目标保持独立
 */
import {
    Box3,
    Vector3,
    BufferAttribute,
    BufferGeometry,
    Group,
    Matrix3,
    Matrix4,
    Mesh,
    type Material,
    type Object3D,
} from "three";

/** Three.js 对象类型标记子集 */
interface ObjectFlags {
    isMesh?: boolean;
    isSkinnedMesh?: boolean;
    isInstancedMesh?: boolean;
    isLine?: boolean;
    isPoints?: boolean;
    isSprite?: boolean;
    isLight?: boolean;
    isCamera?: boolean;
}

/** 待合并的网格及其世界矩阵快照 */
interface MergeMember {
    mesh: Mesh;
    matrixWorld: Matrix4;
}

/** 合并后仍需保留的对象及其世界矩阵快照 */
interface KeptObject {
    object: Object3D;
    matrixWorld: Matrix4;
}

const relativeMatrix = new Matrix4();
const normalMatrix = new Matrix3();

/** UNSIGNED_SHORT 能索引的最大顶点数（0..65535）。 */
const MAX_UINT16_VERTICES = 65536;
// 按时间和新几何数据量双重限制单次工作量，避免每个小批次都等待定时器。
const SLICE_MS = 8;
const SLICE_BYTES = 16 * 1024 * 1024;

/**
 * 把同一材质、同一套顶点属性的网格合成一个 Mesh。
 * 透明网格、蒙皮、实例和变形目标保持独立，避免打乱排序或动画。
 *
 * @param root - 待合并的模型根节点
 * @param onProgress - 已处理候选网格的百分比
 * @param signal - 切换模型或销毁加载器时停止合并
 * @returns 合并后的根节点。没有可合并网格时返回原来的根
 */
export async function mergeMeshesByMaterial(
    root: Object3D,
    onProgress?: (progress: number) => void,
    signal?: AbortSignal,
): Promise<Object3D> {
    signal?.throwIfAborted();
    root.updateMatrixWorld(true);

    if (containsSkinnedMesh(root)) {
        return root;
    }

    const mergeable: MergeMember[] = [];
    const kept: KeptObject[] = [];

    root.traverse((object) => {
        if (object === root) {
            return;
        }

        if (isMergeableMesh(object)) {
            mergeable.push({
                mesh: object,
                matrixWorld: object.matrixWorld.clone(),
            });
            return;
        }

        if (shouldKeep(object)) {
            kept.push({
                object,
                matrixWorld: object.matrixWorld.clone(),
            });
        }
    });

    if (mergeable.length < 2) {
        return root;
    }

    const groups = new Map<string, MergeMember[]>();
    for (const member of mergeable) {
        const key = groupKey(member.mesh);
        const group = groups.get(key);
        if (group) {
            group.push(member);
        } else {
            groups.set(key, [member]);
        }
    }

    let willMerge = false;
    for (const members of groups.values()) {
        if (members.length >= 2) {
            willMerge = true;
            break;
        }
    }
    if (!willMerge) {
        return root;
    }

    onProgress?.(0);
    const sourceMeshCount = countMeshes(kept) + mergeable.length;
    // 顶点会烘焙进根节点的局部空间，新根再套用原来的局部矩阵，避免变换乘两次。
    const rootInverse = root.matrixWorld.clone().invert();
    const mergedRoot = new Group();
    mergedRoot.name = root.name;
    mergedRoot.visible = root.visible;
    mergedRoot.userData = root.userData;
    root.matrix.decompose(
        mergedRoot.position,
        mergedRoot.quaternion,
        mergedRoot.scale,
    );

    // 同一份几何可能被多个网格共用，引用归零后才能释放。
    const geometryUsers = new Map<BufferGeometry, number>();
    root.traverse((object) => {
        const mesh = object as Mesh;
        if (!mesh.isMesh || !mesh.geometry) {
            return;
        }
        geometryUsers.set(
            mesh.geometry,
            (geometryUsers.get(mesh.geometry) ?? 0) + 1,
        );
    });

    let sliceStart = performance.now();
    let sliceBytes = 0;
    let processed = 0;
    for (const members of groups.values()) {
        if (members.length < 2) {
            processed++;
            kept.push({
                object: members[0].mesh,
                matrixWorld: members[0].matrixWorld,
            });
            continue;
        }

        // 超过 65536 个顶点就必须用 Uint32 索引，体积会翻倍。按这个上限拆开，索引保持 Uint16。
        for (const chunk of chunkMembers(members)) {
            processed += chunk.length;
            if (chunk.length < 2) {
                kept.push({
                    object: chunk[0].mesh,
                    matrixWorld: chunk[0].matrixWorld,
                });
                continue;
            }

            const material = chunk[0].mesh.material as Material;
            const geometry = mergeGroup(chunk, rootInverse);
            const mesh = new Mesh(geometry, material);
            mesh.layers.mask = chunk[0].mesh.layers.mask;
            mesh.renderOrder = chunk[0].mesh.renderOrder;
            mesh.name = material.name || "merged";
            mesh.castShadow = chunk.some((member) => member.mesh.castShadow);
            mesh.receiveShadow = chunk.some(
                (member) => member.mesh.receiveShadow,
            );
            mergedRoot.add(mesh);

            // 这一组已经拷进新网格。马上丢掉旧顶点，下一组才不会和它叠在同一块内存里。
            for (const member of chunk) {
                const source = member.mesh;
                source.removeFromParent();
                const sourceGeometry = source.geometry;
                const remaining = (geometryUsers.get(sourceGeometry) ?? 1) - 1;
                geometryUsers.set(sourceGeometry, remaining);
                if (remaining === 0) {
                    releaseGeometry(sourceGeometry);
                }
            }

            sliceBytes += geometry.index?.array.byteLength ?? 0;
            for (const attribute of Object.values(geometry.attributes)) {
                sliceBytes += attribute.array.byteLength;
            }
            if (
                processed < mergeable.length &&
                (sliceBytes >= SLICE_BYTES ||
                    performance.now() - sliceStart >= SLICE_MS)
            ) {
                onProgress?.(Math.floor((100 * processed) / mergeable.length));
                await yieldToBrowser();
                if (signal?.aborted) {
                    // 已合并的网格不再属于原树，交还给加载器统一去重释放。
                    root.add(mergedRoot);
                    signal.throwIfAborted();
                }
                sliceStart = performance.now();
                sliceBytes = 0;
            }
        }
    }

    for (const item of kept) {
        // 没参与合并的对象也要改到新根下面，世界位置保持不变。
        relativeMatrix.multiplyMatrices(rootInverse, item.matrixWorld);
        relativeMatrix.decompose(
            item.object.position,
            item.object.quaternion,
            item.object.scale,
        );
        mergedRoot.add(item.object);
    }

    // 旧层级里只剩空分组。
    root.clear();

    console.info(
        `[tthree] 按材质合并网格：${sourceMeshCount} -> ${countMeshesIn(mergedRoot)}`,
    );

    onProgress?.(100);
    return mergedRoot;
}

/**
 * 读取对象上的 Three.js 类型标记。
 *
 * @param object - 场景节点
 * @returns 带有 isMesh 等标记的对象
 */
function flagsOf(object: Object3D): ObjectFlags {
    return object as ObjectFlags;
}

/**
 * 判断模型里是否有蒙皮网格。有的话整棵模型都不合并。
 *
 * @param root - 模型根节点
 * @returns 是否存在蒙皮网格
 */
function containsSkinnedMesh(root: Object3D): boolean {
    let found = false;
    root.traverse((object) => {
        if (flagsOf(object).isSkinnedMesh) {
            found = true;
        }
    });
    return found;
}

/**
 * 判断这个网格能否按材质并进其他网格。
 *
 * @param object - 场景节点
 * @returns 能合并时收窄为 Mesh
 */
function isMergeableMesh(object: Object3D): object is Mesh {
    const flags = flagsOf(object);
    const mesh = object as Mesh;
    if (!flags.isMesh || flags.isSkinnedMesh || flags.isInstancedMesh) {
        return false;
    }
    if (mesh.morphTargetInfluences && mesh.morphTargetInfluences.length > 0) {
        return false;
    }
    if (!mesh.visible || Array.isArray(mesh.material) || !mesh.material) {
        return false;
    }
    if (mesh.material.transparent || mesh.material.opacity < 1) {
        return false;
    }

    const geometry = mesh.geometry;
    if (!geometry || geometry.groups.length > 1) {
        return false;
    }
    if (
        geometry.getAttribute("skinIndex") ||
        geometry.getAttribute("skinWeight") ||
        Object.keys(geometry.morphAttributes).length > 0
    ) {
        return false;
    }
    if (
        geometry.drawRange.start !== 0 ||
        (geometry.drawRange.count !== Infinity &&
            geometry.getAttribute("position") &&
            geometry.drawRange.count !==
                geometry.getAttribute("position").count)
    ) {
        return false;
    }

    return canFastMerge(geometry);
}

/**
 * 判断几何是否是紧凑的 Float32 布局，可以直接拷贝合并。
 *
 * @param geometry - 网格几何
 * @returns 是否可以快速合并
 */
function canFastMerge(geometry: BufferGeometry): boolean {
    const position = geometry.getAttribute("position") as
        BufferAttribute | undefined;
    if (!isPackedFloat(position, 3)) {
        return false;
    }

    for (const name of Object.keys(geometry.attributes)) {
        const attribute = geometry.getAttribute(name) as BufferAttribute;
        if (!isTightAttribute(attribute)) {
            return false;
        }
        if (
            (name === "normal" || name === "tangent") &&
            !(attribute.array instanceof Float32Array)
        ) {
            return false;
        }
        if (name === "tangent" && attribute.itemSize !== 4) {
            return false;
        }
    }

    if (geometry.index && !isTightAttribute(geometry.index)) {
        return false;
    }

    return true;
}

/**
 * 判断属性是否为指定维度的紧凑 Float32 数组。
 *
 * @param attribute - 顶点属性，可能不存在
 * @param itemSize - 每个顶点的分量数
 * @returns 是否为紧凑 Float32 属性
 */
function isPackedFloat(
    attribute: BufferAttribute | undefined,
    itemSize: number,
): attribute is BufferAttribute {
    return (
        !!attribute &&
        attribute.itemSize === itemSize &&
        attribute.array instanceof Float32Array &&
        isTightAttribute(attribute)
    );
}

/**
 * 判断属性是否没有交错缓冲或多余空隙。
 *
 * @param attribute - 顶点属性
 * @returns 数组长度是否刚好等于顶点数乘分量数
 */
function isTightAttribute(attribute: BufferAttribute): boolean {
    if (
        (attribute as unknown as { isInterleavedBufferAttribute?: boolean })
            .isInterleavedBufferAttribute
    ) {
        return false;
    }
    return attribute.array.length === attribute.count * attribute.itemSize;
}

/**
 * 判断节点在合并后是否还要挂到新根上。
 *
 * @param object - 场景节点
 * @returns 是否保留
 */
function shouldKeep(object: Object3D): boolean {
    const flags = flagsOf(object);
    return Boolean(
        flags.isMesh ||
        flags.isLine ||
        flags.isPoints ||
        flags.isSprite ||
        flags.isLight ||
        flags.isCamera,
    );
}

/**
 * 生成合并分组键。材质、层级、绘制顺序或顶点布局不同的网格不能合成同一段缓冲。
 *
 * @param mesh - 待分组的网格
 * @returns 分组键
 */
function groupKey(mesh: Mesh): string {
    const material = mesh.material as Material;
    const geometry = mesh.geometry;
    const names = Object.keys(geometry.attributes).sort();
    const layout = names
        .map((name) => {
            const attribute = geometry.getAttribute(name) as BufferAttribute;
            const typed = attribute.array.constructor.name;
            return `${name}:${attribute.itemSize}:${attribute.normalized ? 1 : 0}:${typed}`;
        })
        .join(",");
    const indexed = geometry.index ? 1 : 0;
    return `${material.uuid}|${mesh.layers.mask}|${mesh.renderOrder}|${indexed}|${layout}`;
}

/**
 * 把同一组网格烘焙成一份几何。
 *
 * @param members - 同一分组里的网格
 * @param rootInverse - 模型根节点世界矩阵的逆
 * @returns 合并后的几何
 */
function mergeGroup(
    members: MergeMember[],
    rootInverse: Matrix4,
): BufferGeometry {
    const template = members[0].mesh.geometry;
    let vertexCount = 0;
    let indexCount = 0;
    const indexed = template.index !== null;

    for (const member of members) {
        const geometry = member.mesh.geometry;
        vertexCount += geometry.getAttribute("position").count;
        if (indexed && geometry.index) {
            indexCount += geometry.index.count;
        }
    }

    const merged = new BufferGeometry();
    for (const name of Object.keys(template.attributes)) {
        const attribute = template.getAttribute(name) as BufferAttribute;
        merged.setAttribute(name, cloneAttribute(attribute, vertexCount));
    }

    const indexArray = indexed
        ? new (vertexCount > MAX_UINT16_VERTICES ? Uint32Array : Uint16Array)(
              indexCount,
          )
        : null;

    let vertexOffset = 0;
    let indexOffset = 0;

    for (const member of members) {
        const geometry = member.mesh.geometry;
        // 把每个网格的世界矩阵烘焙进顶点，法线用同一变换的逆转置。
        relativeMatrix.multiplyMatrices(rootInverse, member.matrixWorld);
        normalMatrix.getNormalMatrix(relativeMatrix);

        const position = geometry.getAttribute("position") as BufferAttribute;
        writePosition(
            position.array as Float32Array,
            (merged.getAttribute("position") as BufferAttribute)
                .array as Float32Array,
            position.count,
            vertexOffset,
        );

        const normal = geometry.getAttribute("normal") as
            BufferAttribute | undefined;
        if (normal) {
            writeNormal(
                normal.array as Float32Array,
                (merged.getAttribute("normal") as BufferAttribute)
                    .array as Float32Array,
                normal.count,
                vertexOffset,
            );
        }

        const tangent = geometry.getAttribute("tangent") as
            BufferAttribute | undefined;
        if (tangent) {
            writeTangent(
                tangent.array as Float32Array,
                (merged.getAttribute("tangent") as BufferAttribute)
                    .array as Float32Array,
                tangent.count,
                vertexOffset,
            );
        }

        for (const name of Object.keys(geometry.attributes)) {
            if (
                name === "position" ||
                name === "normal" ||
                name === "tangent"
            ) {
                continue;
            }
            copyAttribute(
                geometry.getAttribute(name) as BufferAttribute,
                merged.getAttribute(name) as BufferAttribute,
                vertexOffset,
            );
        }

        if (indexArray && geometry.index) {
            const source = geometry.index.array as Uint16Array | Uint32Array;
            for (let i = 0; i < geometry.index.count; i++) {
                // 拼到同一段索引里后，要加上前面网格已经占用的顶点。
                indexArray[indexOffset + i] = source[i] + vertexOffset;
            }
            indexOffset += geometry.index.count;
        }

        vertexOffset += position.count;
    }

    if (indexArray) {
        merged.setIndex(new BufferAttribute(indexArray, 1));
    }

    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return merged;
}

/**
 * 对高面数组按世界 XZ 分区，分区内仍遵守 Uint16 顶点预算。
 *
 * @param members - 共享材质的待合并网格
 * @returns 按空间分区和顶点数拆分的网格组
 */
function chunkMembers(members: MergeMember[]): MergeMember[][] {
    const triangles = members.reduce((sum, { mesh }) => {
        const geometry = mesh.geometry;
        return (
            sum +
            (geometry.index ?? geometry.getAttribute("position")).count / 3
        );
    }, 0);
    const cells = new Map<number, MergeMember[]>();
    // 按材质复杂度限制格数，避免低面数小组产生大量额外绘制。
    if (triangles >= 45000 && members.length >= 4) {
        const bounds = new Box3();
        const boxes = members.map(({ mesh, matrixWorld }) => {
            if (!mesh.geometry.boundingBox) {
                mesh.geometry.computeBoundingBox();
            }
            const box = mesh.geometry
                .boundingBox!.clone()
                .applyMatrix4(matrixWorld);
            bounds.union(box);
            return box;
        });
        const divisions = Math.min(8, Math.ceil(Math.sqrt(triangles / 35000)));
        const size = bounds.getSize(new Vector3());
        const cell = Math.max(size.x, size.z, 0.001) / divisions;
        const center = new Vector3();
        boxes.forEach((box, index) => {
            box.getCenter(center).sub(bounds.min);
            const x = Math.min(divisions - 1, Math.floor(center.x / cell));
            const z = Math.min(divisions - 1, Math.floor(center.z / cell));
            // 跨区长管道独立分组，避免撑大局部设备的包围球。
            const wide =
                box.max.x - box.min.x > cell || box.max.z - box.min.z > cell;
            const key = x + z * divisions + (wide ? divisions * divisions : 0);
            const group = cells.get(key);
            if (group) {
                group.push(members[index]);
            } else {
                cells.set(key, [members[index]]);
            }
        });
    } else {
        cells.set(0, members);
    }

    const chunks: MergeMember[][] = [];
    for (const group of cells.values()) {
        let chunk: MergeMember[] = [];
        let vertices = 0;
        for (const member of group) {
            const count = member.mesh.geometry.getAttribute("position").count;
            if (chunk.length && vertices + count > MAX_UINT16_VERTICES) {
                chunks.push(chunk);
                chunk = [];
                vertices = 0;
            }
            chunk.push(member);
            vertices += count;
        }
        if (chunk.length) {
            chunks.push(chunk);
        }
    }
    return chunks;
}

/**
 * 按合并后的顶点数新建一份空属性。
 *
 * @param attribute - 作为布局模板的属性
 * @param vertexCount - 合并后的顶点数量
 * @returns 尚未写入数据的属性
 */
function cloneAttribute(
    attribute: BufferAttribute,
    vertexCount: number,
): BufferAttribute {
    const TypedArray = attribute.array.constructor as Float32ArrayConstructor;
    const array = new TypedArray(vertexCount * attribute.itemSize);
    return new BufferAttribute(array, attribute.itemSize, attribute.normalized);
}

/**
 * 把位置乘上矩阵后写入合并缓冲。
 *
 * @param source - 源位置数组
 * @param target - 合并后的位置数组
 * @param count - 源顶点数量
 * @param vertexOffset - 写入合并缓冲时的顶点起点
 * @returns void
 */
function writePosition(
    source: Float32Array,
    target: Float32Array,
    count: number,
    vertexOffset: number,
): void {
    const elements = relativeMatrix.elements;
    const base = vertexOffset * 3;
    for (let i = 0; i < count; i++) {
        const sourceIndex = i * 3;
        const targetIndex = base + sourceIndex;
        const x = source[sourceIndex];
        const y = source[sourceIndex + 1];
        const z = source[sourceIndex + 2];
        target[targetIndex] =
            elements[0] * x + elements[4] * y + elements[8] * z + elements[12];
        target[targetIndex + 1] =
            elements[1] * x + elements[5] * y + elements[9] * z + elements[13];
        target[targetIndex + 2] =
            elements[2] * x + elements[6] * y + elements[10] * z + elements[14];
    }
}

/**
 * 把法线乘上法线矩阵、归一化后写入合并缓冲。
 *
 * @param source - 源法线数组
 * @param target - 合并后的法线数组
 * @param count - 源顶点数量
 * @param vertexOffset - 写入合并缓冲时的顶点起点
 * @returns void
 */
function writeNormal(
    source: Float32Array,
    target: Float32Array,
    count: number,
    vertexOffset: number,
): void {
    const elements = normalMatrix.elements;
    const base = vertexOffset * 3;
    for (let i = 0; i < count; i++) {
        const sourceIndex = i * 3;
        const targetIndex = base + sourceIndex;
        const x = source[sourceIndex];
        const y = source[sourceIndex + 1];
        const z = source[sourceIndex + 2];
        let nx = elements[0] * x + elements[3] * y + elements[6] * z;
        let ny = elements[1] * x + elements[4] * y + elements[7] * z;
        let nz = elements[2] * x + elements[5] * y + elements[8] * z;
        const length = Math.hypot(nx, ny, nz) || 1;
        nx /= length;
        ny /= length;
        nz /= length;
        target[targetIndex] = nx;
        target[targetIndex + 1] = ny;
        target[targetIndex + 2] = nz;
    }
}

/**
 * 把切线乘上法线矩阵后写入，并保留原来的手性。
 *
 * @param source - 源切线数组
 * @param target - 合并后的切线数组
 * @param count - 源顶点数量
 * @param vertexOffset - 写入合并缓冲时的顶点起点
 * @returns void
 */
function writeTangent(
    source: Float32Array,
    target: Float32Array,
    count: number,
    vertexOffset: number,
): void {
    const elements = normalMatrix.elements;
    const base = vertexOffset * 4;
    for (let i = 0; i < count; i++) {
        const sourceIndex = i * 4;
        const targetIndex = base + sourceIndex;
        const x = source[sourceIndex];
        const y = source[sourceIndex + 1];
        const z = source[sourceIndex + 2];
        let tx = elements[0] * x + elements[3] * y + elements[6] * z;
        let ty = elements[1] * x + elements[4] * y + elements[7] * z;
        let tz = elements[2] * x + elements[5] * y + elements[8] * z;
        const length = Math.hypot(tx, ty, tz) || 1;
        tx /= length;
        ty /= length;
        tz /= length;
        target[targetIndex] = tx;
        target[targetIndex + 1] = ty;
        target[targetIndex + 2] = tz;
        target[targetIndex + 3] = source[sourceIndex + 3];
    }
}

/**
 * 按顶点偏移拷贝位置、法线、切线以外的属性。
 *
 * @param source - 源属性
 * @param target - 合并后的属性
 * @param vertexOffset - 写入合并缓冲时的顶点起点
 * @returns void
 */
function copyAttribute(
    source: BufferAttribute,
    target: BufferAttribute,
    vertexOffset: number,
): void {
    const itemSize = source.itemSize;
    const values = itemSize * source.count;
    (target.array as Float32Array).set(
        (source.array as Float32Array).subarray(0, values),
        vertexOffset * itemSize,
    );
}

/**
 * 统计列表中的网格数量。
 *
 * @param items - 保留下来的节点
 * @returns 网格数量
 */
function countMeshes(items: KeptObject[]): number {
    let count = 0;
    for (const item of items) {
        if (flagsOf(item.object).isMesh) {
            count += 1;
        }
    }
    return count;
}

/**
 * 统计节点树中的网格数量。
 *
 * @param root - 节点树根
 * @returns 网格数量
 */
function countMeshesIn(root: Object3D): number {
    let count = 0;
    root.traverse((object) => {
        if (flagsOf(object).isMesh) {
            count += 1;
        }
    });
    return count;
}

/**
 * 释放几何占用的显存句柄和 CPU 顶点。
 *
 * @param geometry - 不再使用的几何
 * @returns void
 */
function releaseGeometry(geometry: BufferGeometry): void {
    // dispose 只通知渲染器删显存，CPU 上的 TypedArray 要自己摘掉。
    geometry.dispose();
    for (const name of Object.keys(geometry.attributes)) {
        geometry.deleteAttribute(name);
    }
    geometry.setIndex(null);
    geometry.boundingBox = null;
    geometry.boundingSphere = null;
    geometry.morphAttributes = {};
}

/**
 * 让出主线程，给浏览器一次回收旧顶点的机会。
 *
 * @returns 下一轮宏任务开始时完成的 Promise
 */
function yieldToBrowser(): Promise<void> {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}
