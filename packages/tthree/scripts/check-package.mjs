import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SCENE_DEFAULTS } from "../dist/config/defaults.js";

// 在当前包下创建临时消费项目，复用已安装的 Three.js，不从网络安装依赖。
const cwd = mkdtempSync(resolve(".pack-test-"));
try {
    const [pkg] = JSON.parse(
        execFileSync(
            "npm",
            ["pack", "--ignore-scripts", "--json", "--pack-destination", cwd],
            { encoding: "utf8" },
        ),
    );
    const hdr = relative(
        process.cwd(),
        fileURLToPath(SCENE_DEFAULTS.ENVIRONMENT.url),
    ).replaceAll("\\", "/");
    assert(
        pkg.files.some((file) => file.path === hdr && file.size > 0),
        `缺少默认 HDR：${hdr}`,
    );
    console.log(`npm 包：${pkg.size} 字节，解压后 ${pkg.unpackedSize} 字节`);
    const run = (command, args) =>
        execFileSync(command, args, { cwd, stdio: "inherit" });
    run("attw", [pkg.filename, "--profile", "esm-only"]);
    mkdirSync(resolve(cwd, "node_modules/tthree"), { recursive: true });
    run("tar", [
        "-xzf",
        pkg.filename,
        "--strip-components=1",
        "-C",
        "node_modules/tthree",
    ]);
    writeFileSync(
        resolve(cwd, "package.json"),
        JSON.stringify({ type: "module" }),
    );
    writeFileSync(
        resolve(cwd, "consumer.ts"),
        `
        import { Tthree, type TthreeConfig } from "tthree";
        import { ModelLoader } from "tthree/loaders";
        const config: TthreeConfig = { container: document.body };
        new Tthree(config);
        new ModelLoader();
    `,
    );
    run("tsc", [
        "--ignoreConfig",
        "--strict",
        "--noEmit",
        "--module",
        "NodeNext",
        "--target",
        "ES2020",
        "consumer.ts",
    ]);
    run(process.execPath, [
        "--input-type=module",
        "-e",
        `
        import { Tthree } from "tthree";
        import { ModelLoader } from "tthree/loaders";
        if (typeof Tthree !== "function" || typeof ModelLoader !== "function") throw Error("入口导出异常");
    `,
    ]);
} finally {
    rmSync(cwd, { recursive: true, force: true });
}
