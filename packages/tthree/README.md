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
