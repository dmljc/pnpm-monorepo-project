# Tthree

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
pnpm add tthree three@^0.187.0
# TypeScript 项目同时安装对应的类型声明
pnpm add -D @types/three@^0.187.0
```

## 入口

- `tthree`：场景、相机、渲染循环、自适应和销毁
- `tthree/loaders`：GLTF / Draco 模型加载

页面上的加载进度由 `onLoadProgress` 交给调用方绘制。

## 开发阶段的兼容性原则

Tthree 尚未在业务项目中投入使用。现阶段设计或重构 API 时，优先考虑接口的一致性、易用性和可维护性，无需考虑对现有业务项目的影响。

可以直接修改或删除旧接口，不必为向后兼容保留旧参数、别名或过渡逻辑。接口变更时，同步更新仓库内的示例和文档。

## 代码编写原则

- 业务侧只通过 `Tthree` 实例的公开属性和方法使用 SDK，不跨模块调用内部管理器。需要多个模块协作的操作由 `Tthree` 统一编排，例如用 `app.switchModel(url)` 切换模型，业务侧只负责选择地址和展示进度。
- 优先使用原生 TypeScript 语法。可空对象只调用一个方法时优先用 `?.`，例如 `this.animationManager?.clearFrameUpdaters()`；多个操作依赖同一条件或判断较复杂时使用 `if`。
- 生命周期按执行顺序自上而下编写。由 `Tthree` 编排初始化、失败回滚和资源释放，生命周期管理器负责状态转换和清理回调。
- 简单逻辑直接写，复杂逻辑按职责拆分。允许少量重复，只有在能简化调用、复用明确的业务逻辑时才提取公共函数。不为统一调用形式而包装判空、回调执行或普通资源释放。
- 可选回调直接使用 `onProgress?.(event)`，必选回调直接使用 `callback()`。不要为了转发参数引入额外的箭头函数、泛型或异步包装。
- 多个监听器互不依赖时，在循环内对每次调用单独使用 `try/catch`，避免单个同步异常中断后续通知。`try/catch` 不能捕获未等待的 Promise 拒绝；对于不等待返回值的同步通知，业务侧应自行处理异步任务中的异常。
- 注释遵循下方「注释风格」。核心流程用中文说明执行顺序、资源归属和特殊处理原因，不逐行复述代码。
- 异常处理不应掩盖正常流程。初始化失败时保留原始错误并回滚已创建资源；`addDisposer()` 注册的清理回调单独捕获异常，避免阻断后续释放。可空对象销毁优先用 `?.`。

### 控制流与可读性

- `src` 下的 `if`、`else if`、`else`、`for`、`for...of`、`for...in`、`while`、`do...while` 必须使用花括号。即使执行体只有一条 `return`、`continue`、`break` 或 `throw` 语句也不省略。运行 `pnpm run lint` 检查，`pnpm run lint:fix` 自动补齐。
- 优先提前返回以减少嵌套，避免不必要的 `else`。独立的逻辑块之间留一个空行，不将多条语句压缩到同一行。
- 普通遍历优先使用 `for...of`。转换、筛选和聚合数据时按需使用 `map`、`filter`、`reduce`。
- 简单的值选择可以使用三元表达式，避免嵌套三元表达式。处理可空值时，按语义使用 `?.` 和 `??`。

## 注释风格

统一使用中文 JSDoc。成员上方留空行；说明写「是什么 / 做什么」，不重复类型名。

### 属性与访问器

单行 `/** … */`，紧贴声明：

```typescript
/** 场景管理器实例 */
private readonly sceneManager: SceneManager;

/** 生命周期管理器实例 */
private lifecycleManager: LifecycleManager;

/** Stats 性能监测实例 */
public get stats(): Stats | undefined {
    return this.monitors.stats;
}
```

### 方法与构造函数

公开方法（及有一定复杂度的私有方法）统一写成：**函数作用 + `@param` + `@returns`**。每个参数一行；有返回值必写 `@returns`；无返回值统一写 `@returns void`；链式 API 写 `@returns this，支持链式调用`。可按需补充 `@example`。

```typescript
/**
 * 移除 addMesh 添加的网格
 *
 * @param mesh - 要移除的网格
 * @returns 是否移除成功
 */
public removeMesh(mesh: Mesh): boolean {
    if (!this.scene || mesh.parent !== this.scene) return false;
    this.sceneManager.removeMesh(mesh);
    this.invalidate();
    return true;
}
```

```typescript
/**
 * 停止应用和动画循环
 *
 * @returns this，支持链式调用
 */
public stop(): this { /* ... */ }
```

```typescript
/**
 * 创建 Tthree 实例。构造函数不启动渲染，容器挂载后请显式调用 init()。
 *
 * @param config - 应用配置选项
 */
constructor(config: TthreeConfig) { /* ... */ }
```

极短、仅服务当前文件的私有方法可简化，但不混用英文，也不省略关键语义。

### 函数体内

用 `//` 标出步骤或非显而易见的原因，不写「调用 xx」「返回 yy」这类复述：

```typescript
// 先停止渲染，再执行业务侧清理，最后释放 SDK 管理的资源
this.stop();
this.lifecycleManager.runDisposers();
```

### 配置与接口字段

接口属性继续写「是什么 / 开启关闭或调高调低的差异」，不必硬套方法模板。默认值用 `默认 \`…\``，由文档脚本提取到表格。类型别名、配置常量用单行说明即可。

## 配置设计原则

新增或修改公开配置时，`Tthree` 和独立加载器遵循以下约定：

- 单一功能开关使用 `boolean`，例如 `gtao`。
- 数值配置使用 `number` 或统一的数字字面量类型。`pixelRatio` 和 `shadows` 使用 `number`，由引擎校验支持的档位。
- 多属性配置使用对象（`object`），例如 `environment` 和 `draco`。
- 多选功能使用 `readonly Type[]`，例如 `helpers` 和 `performance`。即使只选一项也传数组。
- 事件通知使用 `onXxx` 回调，同一事件在不同入口保持同名，例如 `onLoadProgress`。
- 默认值由引擎内部统一管理，调用方只传需要覆盖的配置。

## 快速上手

### 基础使用

业务侧负责显式初始化。请在容器挂载后调用 `app.init()`，再加载模型、添加网格或注册帧回调。`app.start()` 仅用于恢复 `app.stop()` 暂停的渲染循环，不能替代 `init()`。详见[第一个例子](./docs/guide/getting-started.md#第一个例子)。

```typescript
import { Tthree } from "tthree";

const container = document.getElementById("app");
if (!container) throw new Error("未找到画布容器");

const app = new Tthree({ container });

// init 内部会自动启动渲染循环
app.init();

// 加载模型
await app.loadModel("/models/scene.glb");

// 在组件卸载或页面不再使用场景时调用：
// app.dispose();
```

暂停使用 `stop()`，恢复使用 `start()`。`dispose()` 可重复调用，销毁后 `isDisposed` 为 `true`，再次使用需创建新实例。通过 `addMesh()` 添加的网格资源由调用方释放。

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

## 构建与发布

在仓库根目录执行：

```bash
pnpm -F tthree build          # 类型检查并重新生成 dist
pnpm -F tthree dev            # 监听源码并更新 JS 和类型声明
pnpm -F tthree check:package  # 构建并验证实际 npm 压缩包，不发布
```

- 使用 tsdown 输出 ES2020 ESM，按模块保留目录结构和动态导入。仅公开 `tthree` 和 `tthree/loaders`，每个入口同时提供 `.js` 和 `.d.ts`，不支持 CommonJS `require`。
- `three` 及其子路径由消费项目提供，不打入库中。工作区应用统一使用与 `peerDependencies` 匹配的 Three.js 及类型版本。
- 默认 HDR 单独复制到 `dist/assets/`，保留原有光照效果，不内联到 JavaScript。`environment: { enabled: false }` 可跳过运行时请求，但不会减小安装包。
- Admin 和 Dashboard 的 Vite 开发服务器直接读取源码，生产构建先生成 `dist`。编辑器读取发布声明，首次开发或修改公开类型时运行 `build`，持续修改可使用 `dev`。
- `prepack` 自动构建，发布范围为 `dist` 和 npm 默认包含的元数据、README 等文件。发布前运行 `check:package`，检查 publint、ESM 类型解析、压缩包体积、HDR 路径和两个入口在临时消费项目中的导入。检查需要 npm 和 tar。

## 文档编写与生成规范

Tthree 的手写指南和自动生成的 API 文档统一采用 Ant Design 风格：先用示例说明用法，再用紧凑表格提供查询。使用指南按任务组织，API 参考只展示 [Tthree 公开成员](docs/api/index.md)、[构造配置](docs/api/config.md) 和[关联类型](docs/api/types.md)。独立加载器不列入应用指南。维护者请参阅 [TypeDoc 标签参考](TYPEDOC-TAGS-REFERENCE.md)。

### 页面结构与示例

- 每页只用一个一级标题，开头用一两句话说明用途。二级标题划分章节，三级标题区分示例或具体类型，四级标题用于属性、方法等成员分组，不跳级。
- 快速上手按「环境准备 → 第一个例子 → 进一步使用 → 销毁应用 → 下一步」组织。首例使用站点自带的 `docs/public/model.glb`，进阶配置用增量示例说明，常见误区收录到 [FAQ](docs/guide/faq.md)。多个包管理器的安装命令使用 VitePress `::: code-group` 分组，顺序为 pnpm、npm、yarn。
- 代码块标明语言。先给出可运行的 TypeScript 基础示例，再单独展示进阶配置。说明容器、资源地址等前置条件，销毁操作单独展示并注明调用时机。
- 指南只列常用配置，通过链接指向完整 API。类、配置项、类型等沿用源码英文标识符，标题和说明使用简洁中文。

### API 表格与注释

- 配置和属性按「参数、说明、类型、默认值」排列；实例方法、构造函数和访问器按「名称、说明、类型」排列。方法展示完整函数签名，构造函数标注 `new`。
- 每个成员独占一行。配置表中必填项排在前面，名称后加 `<Badge type="danger" text="必填" />`；可选项不加标记。方法签名及返回对象保留 TypeScript 的 `?`。
- 首句概括用途和取值范围，表格展示摘要。复杂方法的执行条件、资源归属和异常行为放在表格下方，配置取舍放在指南中。回调说明触发时机，返回字段说明含义、单位和取值范围。
- 默认值以引擎实际行为为准。字面量使用行内代码，如 `true`、`1.5`；没有默认值或不适用时写 `-`。长示例、资源所有权和使用限制移到表格下方说明。
- 自定义类型链接到对应定义。泛型用行内代码包裹，表格中的联合类型分隔符按生成脚本使用全角 `｜`，避免 Vue 误解析或 Markdown 表格断列。示例代码保留合法的 TypeScript 语法。
- 公共 API 的说明、参数、返回值和示例维护在源码 TypeDoc 注释中。修改签名或默认值时，同步更新注释和指南，保留可供目录和跨页链接使用的锚点。

### 布局与视觉样式

统一复用 [VitePress 主题样式](docs/.vitepress/theme/custom.css)，不在单页重复定义栏宽、表格颜色或间距。正文自适应占满剩余宽度，代码块与表格跟随正文，不单独设置固定正文宽度。

- 小于 960px：左侧导航使用抽屉，右侧目录收起，正文单栏显示。
- 960–1279px：左侧导航 280px，右侧目录收起。
- 1280–1439px：左侧导航 300px，右侧目录 200px。
- 1440px 及以上：左侧导航 320px，右侧目录 220px。

表格占满正文宽度，使用主题分隔线、浅底表头和无斑马纹表身。首列用品牌色等宽字体，类型、参数签名和返回值等使用等宽字体。小于 768px 时表格内部可横向滚动，避免撑宽页面。

### 生成与验收

在 `packages/tthree` 目录执行以下命令：

```bash
pnpm run docs        # 生成并格式化 API Markdown
pnpm run docs:dev    # 重新生成 API 并启动本地预览
pnpm run docs:build  # 重新生成 API 并构建文档站点
```

`docs` 依次运行 [TypeDoc](typedoc.json)、[API 格式化脚本](scripts/format-api-docs.mjs) 和 Prettier。**不要直接修改 `docs/api/` 下的生成文件**，重新生成会覆盖这些改动。TypeDoc 的原始模块文档输出到 `node_modules/.cache/tthree-api`，不进入站点搜索。新增公开方法时同步更新脚本中的 `methodGroups`。内容问题修改源码注释，表格结构或转义问题修改格式化脚本，视觉问题修改共享主题。

提交前运行 `pnpm run docs:build`，检查生成差异，并在手机、平板和桌面宽度下预览指南及 API 页，确认目录锚点和类型链接可用、表格列对齐、代码块和长类型不会撑宽页面。

## 扩展钩子

渲染循环和销毁都留了接入点：

- `addFrameUpdater(updater)`：每帧更新
- `addDisposer(disposer)`：随 `dispose()` 一起清理

## License

MIT
