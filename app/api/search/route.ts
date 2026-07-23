import { NextRequest, NextResponse } from "next/server";
import { getAllSpecs, getAllGuides } from "@/lib/content";

export interface SearchResultItem {
  type: "spec" | "guide";
  slug: string;
  title: string;
  excerpt: string;
  classId?: string;
}

/** 将 Markdown 正文压缩为纯文本，供搜索与摘录使用 */
function toPlainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[#>*`_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** 取命中位置前后各 40 字作为上下文摘录；未命中正文则取开头 */
function makeExcerpt(plain: string, query: string): string {
  const idx = plain.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) {
    return plain.length > 80 ? `${plain.slice(0, 80)}…` : plain;
  }
  const start = Math.max(0, idx - 40);
  const end = Math.min(plain.length, idx + query.length + 40);
  return `${start > 0 ? "…" : ""}${plain.slice(start, end)}${end < plain.length ? "…" : ""}`;
}

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim();
  if (!q) return NextResponse.json([]);

  const lower = q.toLowerCase();
  const results: SearchResultItem[] = [];

  const candidates: Array<{
    type: "spec" | "guide";
    slug: string;
    title: string;
    content: string;
    classId?: string;
  }> = [
    ...getAllSpecs().map((s) => ({
      type: "spec" as const,
      slug: s.slug,
      title: s.frontmatter.title,
      content: s.content,
      classId: s.frontmatter.classId,
    })),
    ...getAllGuides().map((g) => ({
      type: "guide" as const,
      slug: g.slug,
      title: g.frontmatter.title,
      content: g.content,
    })),
  ];

  for (const item of candidates) {
    if (results.length >= 20) break;
    const plain = toPlainText(item.content);
    const hit =
      item.title.toLowerCase().includes(lower) ||
      plain.toLowerCase().includes(lower);
    if (!hit) continue;
    results.push({
      type: item.type,
      slug: item.slug,
      title: item.title,
      excerpt: makeExcerpt(plain, q),
      ...(item.classId ? { classId: item.classId } : {}),
    });
  }

  return NextResponse.json(results);
}
