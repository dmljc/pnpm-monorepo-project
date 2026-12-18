---
layout: home

hero:
    name: "tthree"
    text: "Three.js 封装库"
    tagline: 用 TypeScript 创建三维场景、加载模型并控制视角
    actions:
        - theme: brand
          text: 快速开始
          link: /guide/getting-started
        - theme: alt
          text: API 文档
          link: /api/

features:
    - title: 模型加载
      details: 加载 GLB 或 GLTF 模型，首批模型入景后自动取景。通过进度回调区分下载、处理和首帧绘制。
    - title: 场景控制
      details: 调用 init() 启动渲染，用 stop() 和 start() 暂停与恢复，离开页面时调用 dispose() 释放资源。
    - title: 画质与性能
      details: 调整像素比、抗锯齿和阴影分辨率，在画面细节与 GPU 开销之间取舍。
    - title: TypeScript 支持
      details: 通过类型提示查看配置项、加载进度和模型返回值，也可以接入已有的 Three.js 相机和渲染器。
---
