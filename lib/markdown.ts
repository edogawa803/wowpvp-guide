import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { Root, Element, RootContent } from "hast";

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
    .process(markdown);
  return String(file);
}
