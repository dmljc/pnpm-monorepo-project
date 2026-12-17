import { defineConfig } from "tsdown";

export default defineConfig({
    entry: ["src/index.ts", "src/loaders/index.ts"],
    platform: "browser",
    target: "es2020",
    format: "esm",
    dts: true,
    clean: true,
    deps: { neverBundle: [/^three(?:\/|$)/] },
    // 保留模块目录，使动态导入和 defaults 中的 HDR 相对路径在发布后仍有效。
    unbundle: true,
    copy: ["src/assets"],
    report: false,
});
