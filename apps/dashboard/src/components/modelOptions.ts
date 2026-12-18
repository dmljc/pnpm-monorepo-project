// 大模型开发时默认读取 public，生产环境使用 GitHub Release。
const releaseBase =
    import.meta.env.VITE_MODEL_RELEASE_BASE ??
    "https://github.com/dmljc/pnpm-monorepo-project/releases/download/models-v1";

function largeModelUrl(fileName: string) {
    if (!import.meta.env.DEV)
        return `${releaseBase.replace(/\/$/, "")}/${fileName}`;
    return import.meta.env.VITE_USE_RELEASE_MODELS === "true"
        ? `/release-models/${fileName}`
        : `/${fileName}`;
}

export interface ModelOption {
    label: string;
    url: string;
}

export const DEFAULT_SCENE: ModelOption = { label: "park", url: "/park.glb" };

export const OPTIONS: ModelOption[] = [
    { label: "a_jingzi", url: largeModelUrl("a_jingzi.glb") },
    { label: "big-park", url: largeModelUrl("big-park.glb") },
    DEFAULT_SCENE,
    {
        label: "bolt_action_rifle_7_62_4k",
        url: "/bolt_action_rifle_7_62_4k.gltf/bolt_action_rifle_7_62_4k.gltf",
    },
    {
        label: "ship_pinnace_4k",
        url: "/ship_pinnace_4k.gltf/ship_pinnace_4k.gltf",
    },
];
