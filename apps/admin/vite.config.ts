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
        port: 1111,
        proxy: {
            "/api": {
                target: "http://localhost:3000",
                changeOrigin: true,
                rewrite: (path: string) => path.replace(/^\/api/, ""),
            },
        },
        cors: true,
    },
}));
