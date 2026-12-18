import { defineConfig } from "vitepress";

export default defineConfig({
    title: "Tthree",
    description: "通过 Tthree 实例管理 Three.js 场景、模型、相机和渲染循环。",
    lang: "zh-CN",

    themeConfig: {
        nav: [
            { text: "首页", link: "/" },
            { text: "使用指南", link: "/guide/getting-started" },
            { text: "API 参考", link: "/api/" },
        ],
        sidebar: {
            "/guide/": [
                    {
                        text: "使用指南",
                        items: [
                            { text: "快速开始", link: "/guide/getting-started" },
                            { text: "模型加载与切换", link: "/guide/models" },
                            { text: "画质与性能", link: "/guide/performance" },
                        ],
                    },
            ],
            "/api/": [
                    {
                        text: "API 参考",
                        items: [
                            { text: "Tthree", link: "/api/" },
                            { text: "构造配置", link: "/api/config" },
                            { text: "类型参考", link: "/api/types" },
                        ],
                    },
            ],
        },

        footer: {
            message: "基于 TypeDoc 生成",
            copyright: "Copyright © 2025 Tthree",
        },

        search: {
            provider: "local",
        },

        // 配置右侧导航（outline）
        outline: {
            level: [2, 3],
            label: "本页目录",
        },
    },

    // Markdown 配置
    markdown: {
        lineNumbers: true,
        // 配置容器标签
        container: {
            tipLabel: "提示",
            warningLabel: "警告",
            dangerLabel: "危险",
            infoLabel: "信息",
            detailsLabel: "详情",
        },
    },
});
