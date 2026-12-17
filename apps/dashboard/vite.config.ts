import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig(({ command }) => ({
    plugins: [react()],
    resolve: {
        alias: {
            "@": path.resolve(import.meta.dirname, "./src"),
            ...(command === "serve" && {
                tthree: path.resolve(
                    import.meta.dirname,
                    "../../packages/tthree/src",
                ),
            }),
        },
    },
    server: {
        port: 2222,
        proxy: {
            "/api": {
                target: "http://localhost:3000",
                changeOrigin: true,
                rewrite: (path: string) => path.replace(/^\/api/, ""),
            },
            // 代理 GitHub Release，避免浏览器直连下载大模型时的 CORS 限制
            "/release-models": {
                target: "https://github.com/dmljc/pnpm-monorepo-project/releases/download/models-v1",
                changeOrigin: true,
                rewrite: (path: string) =>
                    path.replace(/^\/release-models/, ""),
            },
        },
        cors: true,
    },
    // 确保 tthree 源代码的更改能被检测到
    optimizeDeps: {
        exclude: ["tthree"],
    },
}));
