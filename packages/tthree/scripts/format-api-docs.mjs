#!/usr/bin/env node
/**
 * 将 TypeDoc Markdown 整理为接近 Ant Design 组件 API 的展示风格，
 * 并避免 VitePress/Vue 把类型中的 <> 解析成 HTML 标签。
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apiDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../docs/api",
);

const rawDir = path.resolve(apiDir, "../../node_modules/.cache/tthree-api");

const methodGroups = {
    生命周期: ["init", "start", "stop", "getIsRunning", "dispose"],
    模型管理: ["loadModel", "loadModels", "switchModel", "removeModel", "clearModels"],
    场景管理: ["addMesh", "removeMesh", "getContainer", "getContainerSize"],
    相机控制: ["fitCameraToObject", "resetCamera"],
    渲染控制: ["invalidate", "afterNextRender", "updateShadows", "setPixelRatio"],
    动画与扩展: ["addFrameUpdater", "removeFrameUpdater", "clearFrameUpdaters", "addDisposer"],
};

const SECTION_RE =
    /(?:^|\n)(#### (?:Methods|Accessors|Constructors|Properties)\n)([\s\S]*?)(?=\n#### |\n### |\n## |$)/g;

function cleanInline(text) {
    return text.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function cleanSignature(block) {
    return cleanInline(
        block
            .split("\n")
            .map((line) => line.replace(/^>\s*/, "").trim())
            .filter(Boolean)
            .join(" ")
            .replace(/`/g, ""),
    );
}

function joinDescription(paragraphs) {
    return paragraphs.reduce((text, paragraph) => {
        if (!text) return paragraph;
        return /[。！？；.!?]["')\]]*$/.test(text)
            ? `${text}${paragraph}`
            : `${text}。${paragraph}`;
    }, "");
}

function extractDefault(description, type = "") {
    let text = description;
    let defaultValue = "-";
    const isBoolean = /boolean/i.test(type);

    const coded = text.match(/，?\s*默认\s*(?:`([^`]+)`|(\d+(?:\.\d+)?))/);
    if (coded) {
        defaultValue = coded[1] ?? coded[2];
        text = text.replace(coded[0], "");
    } else {
        const state = text.match(/，?默认(关闭|开启)/);
        const resource = text.match(/，默认使用([^，。；]+)/);
        if (state) {
            defaultValue = isBoolean ? String(state[1] === "开启") : state[1];
            text = text.replace(state[0], "");
        } else if (resource) {
            defaultValue = resource[1].trim();
            text = text.replace(resource[0], "");
        }
    }

    text = text
        .replace(/[；;]\s*$/g, "")
        .replace(/^[；;，,\s]+|[；;，,\s]+$/g, "")
        .trim();
    return { description: text || "-", defaultValue };
}

function findMatchingParen(text, openIndex) {
    let depth = 0;
    let angle = 0;
    let square = 0;
    let inCode = false;
    for (let i = openIndex; i < text.length; i += 1) {
        const ch = text[i];
        if (ch === "`") inCode = !inCode;
        if (inCode) continue;
        if (ch === "<") angle += 1;
        else if (ch === ">" && angle > 0) angle -= 1;
        else if (ch === "[") square += 1;
        else if (ch === "]" && square > 0) square -= 1;
        else if (angle === 0 && square === 0) {
            if (ch === "(") depth += 1;
            else if (ch === ")") {
                depth -= 1;
                if (depth === 0) return i;
            }
        }
    }
    return -1;
}

function splitSignature(signature) {
    const cleaned = signature.replace(/^get\s+/, "");
    const isCtor = /^new\s+/.test(cleaned);
    const body = isCtor ? cleaned.replace(/^new\s+/, "") : cleaned;
    const nameMatch = body.match(/^([A-Za-z_][\w.]*)/);
    const name = nameMatch?.[1] ?? body;

    const paramsStart = body.indexOf("(");
    let params = "-";
    let returns = "-";

    if (paramsStart >= 0) {
        const paramsEnd = findMatchingParen(body, paramsStart);
        if (paramsEnd > paramsStart) {
            params = body.slice(paramsStart + 1, paramsEnd).trim() || "-";
            const after = body.slice(paramsEnd + 1).trim();
            if (after.startsWith(":")) returns = after.slice(1).trim() || "-";
        }
    } else if (body.includes(":")) {
        returns = body.slice(body.indexOf(":") + 1).trim() || "-";
    }

    return {
        name: isCtor ? `new ${name}` : name,
        params,
        returns,
    };
}

function escapeCell(value) {
    return String(value).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** 避免 Vue 把泛型尖括号当成标签；联合类型用全角竖线避免断列。 */
function formatTypeCell(value) {
    if (!value || value === "-") return "-";
    const text = value
        .replace(/`/g, "")
        .replace(/\\([|<>])/g, "$1")
        .replace(/\s*\|\s*/g, " ｜ ")
        .replace(/\n/g, " ")
        .trim();

    // 单独渲染类型链接，避免整段包进代码后链接失效。
    return text.split(/(\[[^\]]+\]\([^)]+\))/g)
        .map((part, index) => {
            if (!part) return "";
            if (index % 2) return part;
            return `\`${part}\``;
        })
        .join("");
}

function extractMember(raw) {
    const match = raw.match(
        /#####\s*([^\n{]*?)(?:\s*\{#([^}]+)\})?\n(?:\n######[^\n]+\n)?\n((?:>[^\n]*(?:\n>[^\n]*)*)+)\n\n([\s\S]*)/,
    );
    if (!match) return null;

    const [, heading, explicitId, signatureBlock, rest] = match;
    const id =
        explicitId ||
        heading
            .replace(/\(\)/g, "")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") ||
        "member";
    const signature = cleanSignature(signatureBlock);
    const exampleMatch = rest.match(
        /###### Example\n\n```[\s\S]*?```(?:\n\n```[\s\S]*?```)*/,
    );
    const withoutExample = exampleMatch
        ? rest.slice(0, exampleMatch.index).trimEnd()
        : rest.trimEnd();
    const parts = withoutExample.split(
        /\n###### (?:Parameters|Returns|Type declaration)\n/,
    );
    const description =
        joinDescription(
            parts[0]
                .split(/\n\n+/)
                .map((paragraph) => paragraph.replace(/\n/g, " ").trim())
                .filter(Boolean),
        ).replace(/\|/g, "\\|") || "-";

    const parsed = splitSignature(signature);
    if (parsed.returns === "object") {
        const fields = [...rest.matchAll(/^\| `([^`]+)` \| `([^`]+)` \|$/gm)];
        if (fields.length) {
            parsed.returns = `{ ${fields.map(([, key, type]) => `${key}: ${type}`).join("; ")} }`;
        }
    }
    return {
        id,
        description,
        example: exampleMatch?.[0],
        ...parsed,
    };
}

function toMethodTable(heading, members) {
    const notes = [];
    const rows = members.map((member) => {
        const { id, name, params, returns, description } = member;
        const [summary, ...details] = description.split(/(?<=。)/);
        if (details.length) {
            notes.push(`- \`${name}\`：${details.join("").trim()}`);
        }
        const prefix = name.startsWith("new ") ? "new " : "";
        const type = `${prefix}(${params === "-" ? "" : params}) => ${returns}`;
        return `| <a id="${id}"></a>${name} | ${escapeCell(summary)} | ${formatTypeCell(type)} |`;
    });
    let output = `#### ${heading}\n\n| 名称 | 说明 | 类型 |\n| --- | --- | --- |\n${rows.join("\n")}\n`;
    if (notes.length) output += `\n${notes.join("\n")}\n`;

    const examples = members.filter((member) => member.example);
    if (examples.length) {
        output += `\n##### ${heading}示例\n\n`;
        for (const member of examples) {
            output += `###### ${member.name}\n\n${member.example.replace(/^###### Example\n\n/, "")}\n\n`;
        }
    }
    return `${output.trimEnd()}\n`;
}

function toAccessorTable(members) {
    const rows = members
        .map((member) => {
            const { description } = extractDefault(member.description);
            return `| <a id="${member.id}"></a>${member.name} | ${escapeCell(description)} | ${formatTypeCell(member.returns)} |`;
        })
        .join("\n");
    return `#### 实例属性\n\n以下属性通过只读访问器提供。请在初始化后访问场景、相机等原生对象。修改对象后可调用 [invalidate()](#invalidate) 请求重绘。\n\n| 名称 | 说明 | 类型 |\n| --- | --- | --- |\n${rows}\n`;
}

function parsePipeRow(line) {
    const cells = [];
    let current = "";
    let depth = 0;
    let inCode = false;
    for (let i = 0; i < line.length; i += 1) {
        const ch = line[i];
        if (ch === "`") inCode = !inCode;
        if (!inCode) {
            if (ch === "<") depth += 1;
            if (ch === ">" && depth > 0) depth -= 1;
            if (ch === "|" && depth === 0 && line[i - 1] !== "\\") {
                cells.push(current.trim());
                current = "";
                continue;
            }
        }
        current += ch;
    }
    cells.push(current.trim());
    if (cells[0] === "") cells.shift();
    if (cells.at(-1) === "") cells.pop();
    return cells;
}

function formatPropertyTables(source) {
    return source.replace(
        /(\| Property\b.*\|\n\| [-| ]+\|\n)((?:\|.*\|\n)+)/g,
        (_full, _header, body, offset) => {
            const heading = source.lastIndexOf("\n### ", offset);
            const isConfig = /^\n### \w+(?:Config|Options)\b/.test(source.slice(heading, offset));
            const notes = [];
            const rows = body
                .trimEnd()
                .split("\n")
                .map((line) => parsePipeRow(line))
                .filter((cells) => cells.length >= 3)
                .map((cells) => {
                    const name = cells[0].replace(/`/g, "");
                    const prop = name.replace(/^<a id="[^"]+"><\/a>\s*/, "");
                    const optional = prop.endsWith("?");
                    const label = isConfig ? prop.replace(/\?$/, "") : prop;
                    const badge = isConfig && !optional ? ' <Badge type="danger" text="必填" />' : "";

                    const nameCell = `${label}${badge}`;
                    const [type, description] = cells.slice(-2);
                    const extracted = extractDefault(description, type);
                    const [summary, ...details] = extracted.description.split(/(?<=。)/);
                    if (details.length) notes.push(`- \`${label}\`：${details.join("").trim()}`);
                    const def = /^(true|false|\d+(?:\.\d+)?)$/.test(extracted.defaultValue)
                        ? `\`${extracted.defaultValue}\``
                        : extracted.defaultValue;
                    return {
                        optional,
                        row: `| ${nameCell} | ${summary} | ${formatTypeCell(type)} | ${def} |`,
                    };
                })
                .sort((a, b) => isConfig ? Number(a.optional) - Number(b.optional) : 0)
                .map(({ row }) => row)
                .join("\n");

            return `| 参数 | 说明 | 类型 | 默认值 |\n| --- | --- | --- | --- |\n${rows}\n\n${notes.join("\n")}\n`;
        },
    );
}

// 只读取 TypeDoc 的顶层声明，避免把加载器类和模块索引发布到站点。
function declarations(source) {
    const blocks = new Map();
    for (const [, id, body] of source.matchAll(/^### [^\n]+ \{#([\w-]+)\}\n([\s\S]*?)(?=^#{2,3} |(?![\s\S]))/gm)) {
        blocks.set(id, body.trim());
    }
    return blocks;
}

function members(body) {
    return body.trim().split(/\n(?=##### )/).map((chunk) => {
        const member = extractMember(`${chunk.trim()}\n`);
        if (!member) throw new Error(`无法解析成员：${chunk.split("\n")[0]}`);
        return member;
    });
}

function classPage(source) {
    const sections = new Map();
    for (const [, heading, body] of source.matchAll(SECTION_RE)) {
        sections.set(heading.trim(), members(body));
    }
    const methods = new Map(sections.get("#### Methods").map((item) => [item.name, item]));
    const parts = [
        "# Tthree",
        source.split(/^#### Example/m)[0],
        "## 何时使用",
        "需要展示 glTF 模型、在同一画布切换模型，或为已有 Three.js 网格统一管理相机和渲染循环时，可以使用 Tthree。需要自行接管整个渲染循环时，请直接使用 Three.js。",
        "## 代码演示",
        "<a href=\"/model.glb\" download=\"model.glb\">下载示例模型</a> · [快速上手](../guide/getting-started.md) · [模型切换](../guide/models.md#在同一画布切换模型) · [常见问题](../guide/faq.md)",
        source.split(/^#### Example/m)[1].split(/^#### Methods/m)[0],
        toMethodTable("构造函数", sections.get("#### Constructors")),
        toAccessorTable(sections.get("#### Accessors")),
    ];
    for (const [title, names] of Object.entries(methodGroups)) {
        const group = names.map((name) => {
            const method = methods.get(name);
            if (!method) throw new Error(`找不到公开方法：${name}`);
            methods.delete(name);
            return method;
        });
        parts.push(toMethodTable(title, group));
    }
    if (methods.size) throw new Error(`未分类的公开方法：${[...methods.keys()]}`);
    return parts.join("\n\n").replace(/^####/gm, "##");
}

function referencePage(title, names) {
    const parts = [`# ${title}`];
    for (const name of names) {
        const id = name.toLowerCase();
        const body = blocks.get(id);
        if (!body) throw new Error(`找不到类型：${name}`);
        const source = `\n### ${name} {#${id}}\n\n${body}\n`;
        parts.push(formatPropertyTables(source)
            .replace(SECTION_RE, (full, heading, content) => heading.trim() === "#### Methods"
                ? `\n${toMethodTable("方法", members(content))}` : full)
            .replace(/^#### Properties\n/gm, "")
            .replace(/^#### Extended by/gm, "#### 被以下类型扩展")
            .replace(/^#### Extends/gm, "#### 继承")
            .replace(/^###/gm, "##"));
    }
    return parts.join("\n\n");
}

const blocks = declarations(await readFile(path.join(rawDir, "index.md"), "utf8"));
const loaders = declarations(await readFile(path.join(rawDir, "loaders.md"), "utf8"));
const results = ["ModelLoadProgress", "ModelLoadResult", "ModelResource"];
for (const name of results) {
    const id = name.toLowerCase();
    blocks.set(id, loaders.get(id));
}
const config = ["TthreeConfig", "ModelOptions", "EnvironmentConfig", "DracoConfig"];
const types = ["LoadModelOptions", "LoadModelsOptions", "SwitchModelOptions", "LoadProgress", "LoadStage", ...results, "HelperType", "PerformanceType", "HELPERS", "MONITORS", "PIXEL_RATIO_LEVELS", "SHADOW_MAP_SIZE_LEVELS"];
const pages = {
    index: classPage(blocks.get("tthree")),
    config: referencePage("构造配置", config),
    types: referencePage("类型参考", types),
};

// 拆页后按锚点重定向类型链接，保留页内成员链接。
const targets = new Map();
for (const [file, source] of Object.entries(pages)) {
    for (const [, id] of source.matchAll(/^## .*\{#([\w-]+)\}/gm)) targets.set(id, file);
}
await mkdir(apiDir, { recursive: true });
for (const [file, source] of Object.entries(pages)) {
    const markdown = source.replace(/\]\((?:loaders\.md|index\.md)?#([\w-]+)\)/g, (_, id) => {
        const target = targets.get(id);
        return `](${target && target !== file ? `${target}.md` : ""}#${id})`;
    });
    await writeFile(path.join(apiDir, `${file}.md`), markdown);
}
