# tthree

基于 TypeScript 的 Three.js 封装库，提供模块化的 3D 应用开发能力与可扩展的运行时生命周期管理。

## 特性

- 🎨 模块化架构，职责清晰
- 🚀 开箱即用的 Three.js 应用管理
- 📦 完整的 TypeScript 支持
- 🔧 灵活的扩展系统（独立设计，符合 Three.js 风格）
- 🧩 帧更新与销毁钩子，便于接入扩展模块
- ⚡ 零依赖耦合，按需加载

## 安装

```bash
pnpm add tthree
```

## 入口

- `tthree`：场景、相机、渲染循环、自适应和销毁
- `tthree/loaders`：GLTF / Draco 模型加载

页面上的加载进度由 `onLoadProgress` 交给调用方绘制。

## 配置设计原则

新增或修改公开配置时，`Tthree` 和独立加载器遵循以下约定：

- 单一功能开关使用 `boolean`，例如 `gtao`。
- 数值配置使用 `number` 或统一的数字字面量类型。`pixelRatio` 和 `shadows` 使用 `number`，由引擎校验支持的档位。
- 多属性配置使用对象（`object`），例如 `environment` 和 `draco`，不再兼容字符串或布尔值简写。
- 多选功能使用 `readonly Type[]`，例如 `helpers` 和 `performance`。即使只选一项也传数组。
- 事件通知使用 `onXxx` 回调，同一事件在不同入口保持同名，例如 `onLoadProgress`。
- 默认值由引擎内部统一管理，调用方只传需要覆盖的配置。

## 快速开始

### 基础使用

```typescript
import { Tthree } from "tthree";

const app = new Tthree({
    container: document.getElementById("app"),
});

// init 内部会自动启动渲染循环
app.init();

// 加载模型
await app.loadModel("/models/scene.glb");

// 清理
app.dispose();
```

## 项目结构

```
src/
├── core/           # 核心应用类
│   ├── Tthree.ts
│   ├── CameraController.ts
│   ├── RenderEngine.ts
│   └── SceneManager.ts
├── managers/       # 功能管理器
│   ├── AnimationManager.ts
│   ├── AssetLoadManager.ts
│   ├── LifecycleManager.ts
│   └── ResizeManager.ts
├── loaders/        # 资源加载器
├── components/     # UI 组件
├── config/         # 配置常量
└── utils/          # 工具函数
```

## API 文档

所有公共 API 都包含详细的 TypeDoc 注释。查看源码或生成 API 文档：

```bash
pnpm run docs:build
```

## 扩展钩子

渲染循环和销毁都留了接入点：

- `addFrameUpdater(updater)`：每帧更新
- `addDisposer(disposer)`：随 `dispose()` 一起清理

## License

MIT
