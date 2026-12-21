# 快速上手

用 Tthree 加载一栋小房子，拖动鼠标旋转视角，滚动滚轮放大或缩小模型。

## 环境准备

以下示例使用 Vite 的原生 TypeScript 模板和支持 WebGL 2 的浏览器。已有项目可直接从安装依赖开始。本仓库的 `apps/dashboard` 已通过工作区引用 Tthree，可直接参考它的依赖配置。

若要独立运行下面的示例，先安装适用于当前 Vite 版本的 Node.js 和 pnpm。在本仓库根目录执行：

```bash
pnpm install
cd packages/tthree
pnpm pack
```

在仓库外新建示例项目：

```bash
pnpm create vite tthree-demo --template vanilla-ts
cd tthree-demo
```

## 第一个例子

### 1. 安装依赖

将刚才生成的 `tthree-*.tgz` 复制到 `tthree-demo` 根目录并重命名为 `tthree.tgz`，再选择一种包管理器安装：

::: code-group

```bash [pnpm]
pnpm add ./tthree.tgz three@^0.187.0
pnpm add -D @types/three@^0.187.0
```

```bash [npm]
npm install ./tthree.tgz three@^0.187.0
npm install -D @types/three@^0.187.0
```

```bash [yarn]
yarn add ./tthree.tgz three@^0.187.0
yarn add -D @types/three@^0.187.0
```

:::

### 2. 准备模型

<a href="/model.glb" download="model.glb">下载示例模型 model.glb</a>，保存到项目的 `public/model.glb`。Vite 会把 `public` 目录中的文件放在站点根路径，因此加载地址是 `/model.glb`。

### 3. 创建容器

在 `index.html` 中，将默认的 `<div id="app"></div>` 替换为下面的容器。保留原有的 `src/main.ts` 模块入口。

```html
<div id="canvas" style="height: 480px"></div>
```

### 4. 初始化并加载模型

将 `src/main.ts` 的内容替换为：

```typescript
import { Tthree } from "tthree";

const app = new Tthree({
    container: document.getElementById("canvas")!,
});

app.init();
await app.loadModel("/model.glb");
```

运行 `pnpm dev`（或 `npm run dev`、`yarn dev`），打开终端显示的本地地址。相机会自动对准小房子。若画面为空，请检查[容器和模型路径](./faq.md#blank)。

## 进一步使用

在上面的代码中分别尝试以下改动，不需要创建第二个实例。

### 监听加载进度

```diff
- await app.loadModel("/model.glb");
+ await app.loadModel("/model.glb", {
+     onProgress: ({ stage, progress }) => console.log(stage, `${progress}%`),
+     onError: (error) => console.error(error.message),
+ });
```

模型默认加入场景。等到 `stage` 为 `complete` 再隐藏进度条；失败时在 `onError` 中提示用户。详见[模型加载与切换](./models.md)。

### 恢复视角

在加载代码之后添加以下监听器。拖动视角后，双击画布回到初始视角。

```typescript
const container = app.getContainer();
const reset = () => app.resetCamera();
container.addEventListener("dblclick", reset);
app.addDisposer(() => container.removeEventListener("dblclick", reset));
```

### 开启性能监测

```diff
  const app = new Tthree({
      container: document.getElementById("canvas")!,
+     performance: ["stats", "panel"],
  });
```

持续旋转模型时观察帧率和绘制次数。静止时跳过绘制是正常行为，详见[画质与性能](./performance.md)。

## 销毁应用

仅在组件卸载或不再使用场景时调用，**不要直接接在加载代码后面**：

```typescript
app.dispose();
```

如果只是暂停渲染，用 `app.stop()` 和 `app.start()`；销毁后的实例不能重新初始化。

## 下一步

- [模型加载与切换](./models.md)：追加模型、批量取景或替换当前模型。
- [画质与性能](./performance.md)：设置画质、按需重绘和查看资源占用。
- [Tthree 实例 API](/api/) · [构造配置](/api/config) · [类型参考](/api/types)
- [常见问题](./faq.md)：排查空白画面、进度停顿和资源释放问题。
