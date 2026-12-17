#!/usr/bin/env node
/**
 * 将 TypeDoc Markdown 整理为接近 Ant Design 组件 API 的展示风格，
 * 并避免 VitePress/Vue 把类型中的 <> 解析成 HTML 标签。
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const apiDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../docs/api",
);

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

    const coded = text.match(/，?\s*默认\s*`([^`]+)`/);
    if (coded) {
        defaultValue = coded[1];
        text = text.replace(coded[0], "");
    } else if (isBoolean && /，?\s*默认关闭/.test(text)) {
        defaultValue = "false";
        text = text.replace(/，?\s*默认关闭/, "");
    } else if (isBoolean && /，?\s*默认开启/.test(text)) {
        defaultValue = "true";
        text = text.replace(/，?\s*默认开启/, "");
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
    let text = value
        .replace(/`/g, "")
        .replace(/\\([|<>])/g, "$1")
        .replace(/\s*\|\s*/g, " ｜ ")
        .replace(/\n/g, " ")
        .trim();

    // 含 <> 或联合类型时包进代码，避免 VitePress 当 Vue 标签解析
    if (/[<>]|｜/.test(text) && !/^\[[^\]]+\]\([^)]+\)$/.test(text)) {
        return `\`${text}\``;
    }
    return text;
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

    return {
        id,
        signature,
        description,
        example: exampleMatch?.[0],
        ...splitSignature(signature),
    };
}

function toMethodTable(heading, members) {
    const rows = members
        .map((member) => {
            const { description } = extractDefault(member.description);
            return `| ${member.name} {#${member.id}} | ${escapeCell(description)} | ${formatTypeCell(member.params)} | ${formatTypeCell(member.returns)} |`;
        })
        .join("\n");

    let output = `#### ${heading}\n\n| 名称 | 说明 | 参数 | 返回值 |\n| --- | --- | --- | --- |\n${rows}\n`;

    const examples = members.filter((member) => member.example);
    if (examples.length) {
        output += `\n##### 代码演示\n\n`;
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
            return `| ${member.name} {#${member.id}} | ${escapeCell(description)} | ${formatTypeCell(member.returns)} |`;
        })
        .join("\n");
    return `#### 访问器\n\n| 名称 | 说明 | 类型 |\n| --- | --- | --- |\n${rows}\n`;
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
        (_full, _header, body) => {
            const rows = body
                .trimEnd()
                .split("\n")
                .map((line) => parsePipeRow(line))
                .filter((cells) => cells.length >= 3)
                .map((cells) => {
                    let name = cells[0];
                    let type;
                    let description;
                    if (cells.length >= 4) {
                        type = cells[2];
                        description = cells.slice(3).join(" | ");
                    } else {
                        type = cells[1];
                        description = cells.slice(2).join(" | ");
                    }

                    const htmlAnchor = name.match(
                        /^<a id="([^"]+)"><\/a>\s*`?([^`|*]+?)`?\??$/,
                    );
                    let prop;
                    let anchor = "";
                    if (htmlAnchor) {
                        anchor = htmlAnchor[1];
                        prop = htmlAnchor[2].trim();
                    } else {
                        prop = name.replace(/`/g, "").trim();
                    }
                    if (/\?$/.test(name.replace(/`/g, "").trim()) && !prop.endsWith("?")) {
                        prop += "?";
                    }

                    const extracted = extractDefault(description, type);
                    let desc = description.replace(/，?\s*默认\s*`[^`]+`/g, "");
                    if (/boolean/i.test(type)) {
                        desc = desc
                            .replace(/，?\s*默认关闭/g, "")
                            .replace(/，?\s*默认开启/g, "");
                    }
                    desc =
                        desc
                            .replace(/[；;]\s*$/g, "")
                            .replace(/^[；;，,\s]+|[；;，,\s]+$/g, "")
                            .trim() || "-";

                    const def =
                        extracted.defaultValue === "-"
                            ? "-"
                            : `\`${extracted.defaultValue}\``;
                    const nameCell = anchor ? `${prop} {#${anchor}}` : prop;
                    return `| ${nameCell} | ${desc} | ${formatTypeCell(type)} | ${def} |`;
                })
                .join("\n");

            return `| 参数 | 说明 | 类型 | 默认值 |\n| --- | --- | --- | --- |\n${rows}\n`;
        },
    );
}

function compactMemberSections(source) {
    return source.replace(SECTION_RE, (full, heading, body) => {
        const kind = heading.match(/#### (\w+)/)?.[1];
        if (kind === "Properties") {
            return full
                .replace("#### Properties", "#### 属性")
                .replace(
                    /(\| Property\b.*\|\n\| [-| ]+\|\n)((?:\|.*\|\n)+)/,
                    (block) => formatPropertyTables(block),
                );
        }

        if (!body.includes("#####")) {
            if (kind === "Methods") return full.replace("#### Methods", "#### 方法");
            if (kind === "Accessors")
                return full.replace("#### Accessors", "#### 访问器");
            if (kind === "Constructors")
                return full.replace("#### Constructors", "#### 构造函数");
            return full;
        }

        const memberChunks = body.match(
            /#####[\s\S]*?(?=\n##### |\n#### |\n### |\n## |$)/g,
        );
        if (!memberChunks?.length) return full;

        const members = [];
        for (const chunk of memberChunks) {
            const member = extractMember(`${chunk.trim()}\n`);
            if (member) members.push(member);
        }
        if (!members.length) return full;

        const prefix = full.startsWith("\n") ? "\n" : "";
        if (kind === "Accessors") return prefix + toAccessorTable(members);
        if (kind === "Constructors")
            return prefix + toMethodTable("构造函数", members);
        return prefix + toMethodTable("方法", members);
    });
}

function stripHtmlAnchors(source) {
    return source.replace(/<a id="([^"]+)"><\/a>\s*/g, "");
}

function localizeStructure(source) {
    return source
        .replace(/^# index\s*$/m, "# API")
        .replace(/^## Classes\s*$/m, "## 类")
        .replace(/^## Interfaces\s*$/m, "## 配置项")
        .replace(/^## Type Aliases\s*$/m, "## 类型")
        .replace(/^## Variables\s*$/m, "## 常量")
        .replace(/^#### Example\s*$/gm, "#### 代码演示")
        .replace(/^#### Extended by\s*$/gm, "#### 被以下类型扩展")
        .replace(/^#### Extends\s*$/gm, "#### 继承")
        .replace(/^##### Examples\s*$/gm, "##### 代码演示")
        .replace(/^## 使用示例\s*$/gm, "#### 代码演示");
}

function formatMarkdown(source) {
    let result = compactMemberSections(source);
    result = formatPropertyTables(result);
    result = stripHtmlAnchors(result);
    result = localizeStructure(result);
    result = result.replaceAll("#### Properties", "#### 属性");
    return result;
}

const files = (await readdir(apiDir))
    .filter((name) => name.endsWith(".md") && name !== "README.md")
    .map((name) => path.join(apiDir, name));

for (const file of files) {
    const before = await readFile(file, "utf8");
    const after = formatMarkdown(before);
    if (after !== before) await writeFile(file, after);
}
