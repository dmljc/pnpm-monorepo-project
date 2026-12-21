# 模型加载与切换

以下示例使用[已经初始化的实例](./getting-started.md)。模型文件放在站点的 `public` 目录，glTF 引用的贴图和二进制文件需保留相对路径。

## 加载单个模型

```typescript
const result = await app.loadModel("/model.glb", {
    onProgress: ({ stage, progress }) => console.log(stage, progress),
    onError: (error) => console.error(error.message),
});
```

`loadModel()` 会追加模型，失败时返回 `null`。默认入景时，Promise 返回表示模型已就绪，不代表画面已绘制。需要在首帧提交后隐藏进度条时，请判断 [加载进度](/api/types#loadprogress) 的 `stage` 是否为 `complete`，并在失败时处理 `error`。

使用 Draco 压缩模型时，在创建实例时配置 `draco: { enabled: true }`。使用本地解码器还需设置 `decoderPath`，仅指定目录不会启用解码。

## 批量加载与取景

以下示例中的建筑、道路和厂房文件需换成自己的模型地址。

```typescript
const models = await app.loadModels(["/building.glb", "/road.glb"]);
```

每批最多并行处理两个模型，返回成功项，顺序与输入一致。内置相机会在首批模型入景后统一取景。追加模型或传入自定义相机时，默认保持当前视角。

用 `fitCamera: true` 强制取景，或用 `fitCamera: false` 保持视角。仅预加载时不调整相机。调用 `app.resetCamera()` 可恢复初始视角。

## 在同一画布切换模型

```typescript
// 在页面切换事件中调用，不需要重复 init()。
await app.switchModel("/factory.glb");
```

`switchModel()` 先移除已入景模型，再加载目标模型，保留渲染器和 `addMesh()` 添加的网格。连续切换时只有最后一次请求能入景，失败时不会恢复旧模型。

## 添加自定义网格

通过 `app.scene`、`app.camera`、`app.renderer` 和 `app.controls` 访问原生对象。下面的立方体由应用创建，切换模型时仍会保留。

```typescript
import { BoxGeometry, Mesh, MeshNormalMaterial } from "three";

const mesh = new Mesh(new BoxGeometry(), new MeshNormalMaterial());
app.addMesh(mesh);
app.addFrameUpdater((delta) => {
    mesh.rotation.y += delta;
});
app.addDisposer(() => {
    mesh.geometry.dispose();
    mesh.material.dispose();
});
```

`app.removeMesh()` 不释放资源。仅在不再共享时销毁自定义几何体、材质和纹理。参阅[动画与扩展](/api/#动画与扩展)。

## 移除与释放

同一地址的实例可以共享几何体、材质和纹理。如需单独修改材质，请先克隆并自行管理副本。

- `app.removeModel(result)` 或 `result.dispose()` 移除指定实例，最后一个同地址实例移除后释放模板缓存。
- `app.clearModels()` 清空已入景模型，不取消加载中的请求，也不移除预加载实例和自定义网格。
- 退出整个应用时调用 `app.dispose()`。

参阅 [模型管理](/api/#模型管理) 和 [模型加载结果](/api/types#modelloadresult)。
