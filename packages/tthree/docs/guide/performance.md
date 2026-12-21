# 画质与性能

在[构造配置](/api/config)中设置初始画质。以下示例使用较低的像素比和阴影分辨率，适合与默认配置对比。

```typescript
import { Tthree } from "tthree";

const app = new Tthree({
    container: document.getElementById("canvas")!,
    pixelRatio: 1,
    shadows: 2048,
    performance: ["stats", "panel"],
});
app.init();
```

## 按需渲染

场景静止时会跳过重复绘制，面板显示 0 FPS 并不意味着卡顿。请在持续旋转或缩放时对比帧率、交互帧耗时和绘制次数。

直接修改 Three.js 对象后，用 `app.invalidate()` 请求重绘。同一帧内的多次请求只触发一次绘制。物体移动后需要更新阴影时，调用 `app.updateShadows()` 即可同时请求重绘。

## 调整画质

参阅[构造配置](/api/config#tthreeconfig)和[渲染控制](/api/#渲染控制)。每次只改一个设置，在相同视角和窗口尺寸下比较。

- 用 `app.setPixelRatio(1)` 降低实际渲染尺寸，观察帧率和清晰度的变化。抗锯齿和阴影分辨率在构造时设置。
- `interactionCulling` 可在相机移动时临时隐藏小网格。需要逐个选取和修改网格时，可设置 `mergeMeshesByMaterial: false` 保留独立网格。
- 默认保留 CPU 几何副本。仅在无需射线拾取、跨渲染器复用或上下文恢复的纯展示场景中考虑 `releaseGeometryCpu: true`。

## 排查模型切换时的内存占用

配置 `performance: ["panel"]` 后，面板约每秒刷新一次。先直接进入小模型页面记录基线，再反复切换到大模型并返回，等任务数归零、首帧提交后比较同一页面的数值。

- **几何 / 纹理 / 程序**：来自 Three.js 渲染器的资源计数，可能包含环境贴图、阴影和内部缓存，不一定归零。
- **实例 / 缓存 / 任务**：SDK 持有的模型实例（含预加载）、缓存模板和未结束的加载任务。同地址共享加载只计一次。
- **几何 CPU / GPU≈**：场景中仍被引用的几何缓冲，以及按属性全部上传估算的显存。开启 `releaseGeometryCpu` 后，已释放的 CPU 数组不再计入。
- **材质纹理 GPU≈**：按场景材质直接引用的贴图尺寸、格式和 mip 层估算，不含解码副本、画布、阴影和后处理缓冲。无法估算的贴图会标为“部分”。
- **JS 已用堆**：浏览器提供的近似值，不支持时显示“不支持”。这些值不能相加当作标签页总内存，也不能仅凭一次峰值判定泄漏。
