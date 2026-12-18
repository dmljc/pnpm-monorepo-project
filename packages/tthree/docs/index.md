---
layout: home

hero:
    name: "Tthree"
    text: "Three.js 应用入口"
    tagline: 通过一个 Tthree 实例管理场景、相机、模型和渲染循环。
    actions:
        - theme: brand
          text: 快速开始
          link: /guide/getting-started
        - theme: alt
          text: API 参考
          link: /api/

features:
    - title: 场景初始化
      details: 指定页面容器，调用 init() 创建场景、相机、渲染器和控制器。容器大小变化时，画布和相机自动适配。
    - title: 模型与视角
      details: 单个或批量加载 glTF、GLB 模型，自动调整视角。切换模型时复用渲染器，也可以让相机对准指定对象。
    - title: 按需渲染
      details: 场景静止时跳过重复绘制。直接修改 Three.js 对象后，调用 invalidate() 请求重绘，同一帧内的多次请求只绘制一次。
    - title: 扩展与清理
      details: 直接访问 Three.js 原生对象，通过帧回调更新动画。用 addDisposer() 注册清理函数，在实例销毁时释放自定义资源。
---
