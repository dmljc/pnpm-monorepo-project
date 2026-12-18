import {
    InstancedMesh,
    InterleavedBufferAttribute,
    Line,
    Mesh,
    Points,
    Sprite,
    Texture,
    TextureUtils,
    type BufferAttribute,
    type BufferGeometry,
    type Material,
    type InterleavedBuffer,
    type Object3D,
} from "three";

/** 单次面板采样的资源统计。只计算场景数据，不将估算值当作实际显存。 */
export class SceneMemory {
    /** 仍由场景引用的 CPU 几何缓冲字节数 */
    cpu = 0;

    /** 几何属性按完整上传估算的字节数 */
    gpu = 0;

    /** 材质纹理及其 mip 层的估算字节数 */
    textures = 0;

    /** 是否有无法估算的纹理 */
    partial = false;

    /** 同一底层缓冲可能被多个视图引用 */
    private readonly buffers = new Set<ArrayBufferLike>();

    /** 交错属性共享同一上传目标 */
    private readonly attributes = new Set<
        BufferAttribute | InterleavedBuffer
    >();

    /** 同一次遍历只统计一次共享几何和材质 */
    private readonly geometries = new Set<number>();

    /** 已遍历贴图的材质 */
    private readonly materials = new Set<number>();

    /** 同图源且采样参数相同的纹理可共享显存 */
    private readonly textureKeys = new Set<string>();

    /**
     * 收集节点引用的几何、实例属性和材质贴图
     *
     * @param object - 场景节点
     * @returns void
     */
    include(object: Object3D): void {
        if (!(
            object instanceof Mesh ||
            object instanceof Line ||
            object instanceof Points ||
            object instanceof Sprite
        )) {
            return;
        }

        this.addGeometry(object.geometry);

        if (object instanceof InstancedMesh) {
            this.addAttribute(object.instanceMatrix);

            if (object.instanceColor) {
                this.addAttribute(object.instanceColor);
            }
        }

        const { material } = object;
        if (Array.isArray(material)) {
            for (const item of material) {
                this.addMaterial(item);
            }
        } else {
            this.addMaterial(material);
        }
    }

    /**
     * 统计共享几何的索引、顶点及变形属性
     *
     * @param geometry - 节点几何体
     * @returns void
     */
    private addGeometry(geometry: BufferGeometry): void {
        if (this.geometries.has(geometry.id)) {
            return;
        }

        this.geometries.add(geometry.id);

        if (geometry.index) {
            this.addAttribute(geometry.index);
        }

        for (const attr of Object.values(geometry.attributes)) {
            this.addAttribute(attr);
        }

        for (const group of Object.values(geometry.morphAttributes)) {
            for (const attr of group ?? []) {
                this.addAttribute(attr);
            }
        }
    }

    /**
     * 只扫描一次共享材质直接引用的纹理
     *
     * @param material - 节点材质
     * @returns void
     */
    private addMaterial(material: Material): void {
        if (this.materials.has(material.id)) {
            return;
        }

        this.materials.add(material.id);

        for (const value of Object.values(material)) {
            if (value instanceof Texture) {
                this.addTexture(value);
            }
        }
    }

    /**
     * CPU 按底层缓冲去重，GPU 按 Three.js 上传目标去重
     *
     * @param attr - 顶点或索引属性
     * @returns void
     */
    private addAttribute(
        attr: BufferAttribute | InterleavedBufferAttribute,
    ): void {
        const target =
            attr instanceof InterleavedBufferAttribute ? attr.data : attr;
        if (this.attributes.has(target) || !target.array) {
            return;
        }

        this.attributes.add(target);
        const { buffer, BYTES_PER_ELEMENT } = target.array;
        if (!this.buffers.has(buffer)) {
            this.buffers.add(buffer);
            this.cpu += buffer.byteLength;
        }

        // releaseGeometryCpu 上传后会清空数组，但保留原始顶点数和元素类型。
        const stride = "stride" in target ? target.stride : target.itemSize;
        this.gpu += target.count * stride * BYTES_PER_ELEMENT;
    }

    /**
     * 根据纹理格式、尺寸与 mip 层估算材质贴图占用
     *
     * @param texture - 材质直接引用的纹理
     * @returns void
     */
    private addTexture(texture: Texture): void {
        const { source, format, type, generateMipmaps, mipmaps } = texture;
        const key = [
            source.uuid,
            format,
            type,
            texture.internalFormat,
            texture.colorSpace,
            texture.wrapS,
            texture.wrapT,
            "wrapR" in texture ? texture.wrapR : 0,
            texture.minFilter,
            texture.magFilter,
            texture.anisotropy,
            texture.flipY,
            texture.premultiplyAlpha,
            texture.unpackAlignment,
            generateMipmaps,
            texture.mipmapsAutoUpdate,
        ].join(":");
        if (this.textureKeys.has(key)) {
            return;
        }

        this.textureKeys.add(key);

        const { image } = texture;
        const face = Array.isArray(image) ? image[0] : image;
        let { width, height } = face ?? {};
        if (
            !Number.isFinite(width) ||
            !Number.isFinite(height) ||
            width < 1 ||
            height < 1
        ) {
            this.partial = true;
            return;
        }

        const layers = Array.isArray(image) ? 6 : face.depth || 1;
        const levels = generateMipmaps
            ? 1 + Math.floor(Math.log2(Math.max(width, height)))
            : mipmaps?.length || 1;
        try {
            for (let i = 0; i < levels; i++) {
                this.textures +=
                    TextureUtils.getByteLength(width, height, format, type) *
                    layers;
                width = Math.max(1, Math.floor(width / 2));
                height = Math.max(1, Math.floor(height / 2));
            }
        } catch {
            // 自定义格式不应阻断面板刷新或渲染。
            this.partial = true;
        }
    }
}
