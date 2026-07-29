import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Root, Element, RootContent } from "hast";
import fs from "node:fs";
import path from "node:path";

/* ============ 技能书名号 -> 自建 tooltip 锚点 ============ */

/**
 * data/spell-ids.json：技能中文名 -> spell ID（暴雪官方 DBC 数据，经 wago.tools 校验）。
 * 构建期读取；缺文件时为空表（不做任何替换）。
 */
function loadSpellIds(): Record<string, number> {
  try {
    const p = path.join(process.cwd(), "data", "spell-ids.json");
    if (!fs.existsSync(p)) return {};
    const parsed: unknown = JSON.parse(fs.readFileSync(p, "utf8"));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, number>)
      : {};
  } catch {
    return {};
  }
}

const SPELL_IDS = loadSpellIds();

/**
 * 将正文中的【技能名】替换为 <span data-spell-id> 锚点，
 * 由客户端组件 SpellTooltips 悬停展示自建技能卡片（官方客户端数据）。
 * 仅处理非代码片段：按 ``` 围栏与 `行内代码` 切分，代码内容原样保留。
 * 未收录在 spell-ids.json 中的名称保持纯文本。
 */
function linkifySpells(markdown: string): string {
  const names = Object.keys(SPELL_IDS);
  if (names.length === 0) return markdown;
  // 名称按长度降序，避免短名抢占长名匹配
  const pattern = new RegExp(
    `【(${names
      .slice()
      .sort((a, b) => b.length - a.length)
      .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|")})】`,
    "g"
  );
  // 先按代码围栏切分，再在非围栏段内按行内代码切分
  return markdown
    .split(/(```[\s\S]*?```)/g)
    .map((chunk, i) => {
      if (i % 2 === 1) return chunk; // 代码围栏段原样保留
      return chunk
        .split(/(`[^`\n]*`)/g)
        .map((seg, j) => {
          if (j % 2 === 1) return seg; // 行内代码原样保留
          return seg.replace(pattern, (m, name: string) => {
            const id = SPELL_IDS[name];
            return id
              ? `<span data-spell-id="${id}" class="spell-tip">【${name}】</span>`
              : m;
          });
        })
        .join("");
    })
    .join("");
}


/**
 * 白名单消毒策略：在 rehype-sanitize 默认白名单基础上
 * 额外放行 img（含自定义属性）与 iframe。
 * iframe 的 src 随后由 rehypeBilibiliOnly 限定为 player.bilibili.com。
 */
const sanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "iframe"],
  attributes: {
    ...defaultSchema.attributes,
    a: [
      ...(defaultSchema.attributes?.a ?? []),
      "target",
      "rel",
      "className",
    ],
    img: [
      ...(defaultSchema.attributes?.img ?? []),
      "src",
      "alt",
      "title",
      "width",
      "height",
      "loading",
      "decoding",
      "className",
    ],
    span: [
      ...(defaultSchema.attributes?.span ?? []),
      "dataSpellId",
      "className",
    ],
    iframe: [
      "src",
      "width",
      "height",
      "frameBorder",
      "allowFullScreen",
      "scrolling",
      "referrerPolicy",
      "className",
    ],
    "*": [...(defaultSchema.attributes?.["*"] ?? []), "className", "id"],
  },
  protocols: {
    ...defaultSchema.protocols,
    src: ["http", "https"],
  },
};

const BILIBILI_PLAYER_PREFIX = "https://player.bilibili.com/";

/**
 * 自定义 rehype 插件：只允许来自 player.bilibili.com 的 iframe，
 * 其余 iframe 一律移除（防 XSS / 第三方跟踪）。
 */
function rehypeBilibiliOnly() {
  const walk = (node: Root | Element) => {
    if (!node.children) return;
    node.children = node.children.filter((child: RootContent) => {
      if (child.type === "element" && child.tagName === "iframe") {
        const src = String(child.properties?.src ?? "");
        return src.startsWith(BILIBILI_PLAYER_PREFIX);
      }
      return true;
    });
    for (const child of node.children) {
      if (child.type === "element") walk(child);
    }
  };
  return (tree: Root) => {
    walk(tree);
  };
}

/**
 * 将 Markdown 渲染为安全 HTML。
 * - 支持 GFM（表格、删除线、任务列表等）
 * - 允许内嵌原始 HTML（图片、B站 iframe 视频）
 * - 白名单消毒：仅放行安全标签，iframe 仅限 player.bilibili.com
 *
 * 渲染结果建议配合 `prose-wow` 容器样式使用：
 * <div className="prose-wow" dangerouslySetInnerHTML={{ __html: html }} />
 */
export async function markdownToHtml(markdown: string): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeBilibiliOnly)
    .use(rehypeStringify)
    .process(linkifySpells(markdown));
  return String(file);
}
