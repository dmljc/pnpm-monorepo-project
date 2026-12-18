# 快速开始

用 Tthree 在网页中显示一个可以拖动查看的 3D 模型。

## 安装

::: code-group

```bash [pnpm]
pnpm add tthree three@^0.187.0
pnpm add -D @types/three@^0.187.0
```

```bash [npm]
npm install tthree three@^0.187.0
npm install -D @types/three@^0.187.0
```

```bash [yarn]
yarn add tthree three@^0.187.0
yarn add -D @types/three@^0.187.0
```

:::

## 基本使用

先在页面中添加一个有高度的容器：

```html
<div id="canvas" style="height: 480px"></div>
```

以 Vite 为例，把模型放到 `public/park.glb`。

```typescript
import { Tthree } from "tthree";

// 1. 获取画布容器
const container = document.getElementById("canvas")!;

// 2. 创建实例
const app = new Tthree({
    container,
    // environment: { url: "/sky.hdr", background: true },
    // performance: ["stats", "panel"],
});

// 3. 初始化场景并启动渲染
app.init(); // 此时 app.isInitialized 为 true

// 4. 加载模型并自动调整视角
const result = await app.loadModel("/park.glb", {
    onProgress: ({ progress, stage }) => {
        // stage 为 complete 或 error 时，可隐藏进度条
        console.log(stage, `${progress}%`);
    },
});
if (!result) console.warn("模型加载失败，请检查模型地址");
```

## 暂停与销毁

暂时离开视图时，用 `app.stop()` 暂停渲染，返回时调用 `app.start()`。组件卸载、不再使用场景时释放资源：

```typescript
app.dispose();
```

销毁后不能再次初始化。重新挂载时请创建新的 `Tthree` 实例。

## 扩展场景

初始化后，可通过 `app.scene`、`app.camera`、`app.renderer` 和 `app.controls` 访问 Three.js 原生对象。下面的示例在已有场景中添加一个旋转的立方体：

```typescript
import { BoxGeometry, Mesh, MeshNormalMaterial } from "three";

const mesh = new Mesh(new BoxGeometry(), new MeshNormalMaterial());
app.addMesh(mesh);
app.addFrameUpdater((delta) => {
    mesh.rotation.y += delta;
});

// 仅释放这个网格独占的资源。
app.addDisposer(() => {
    mesh.geometry.dispose();
    mesh.material.dispose();
});
```

`removeMesh()` 只移除网格。调用 `app.dispose()` 时，应用会停止渲染并执行已注册的清理函数。外部传入的渲染器仍由调用方释放。

## 下一步

- [模型加载与切换](./models.md)：追加模型、批量取景或替换当前模型。
- [画质与性能](./performance.md)：设置画质、按需重绘和查看资源占用。
- [Tthree 实例 API](/api/) · [构造配置](/api/config) · [类型参考](/api/types)
