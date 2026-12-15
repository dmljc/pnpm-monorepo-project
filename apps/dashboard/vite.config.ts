import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src"),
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
        },
        cors: true,
    },
    // 确保 tthree 源代码的更改能被检测到
    optimizeDeps: {
        exclude: ["tthree"],
    },
});
