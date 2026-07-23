import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { isAdminAuthed } from "@/lib/admin";

export const dynamic = "force-dynamic";

const CONTENT_TYPES = ["specs", "guides"] as const;
type ContentType = (typeof CONTENT_TYPES)[number];

function isValidType(t: string): t is ContentType {
  return (CONTENT_TYPES as readonly string[]).includes(t);
}

function isValidSlug(s: string): boolean {
  return /^[a-z0-9][a-z0-9-]*$/.test(s);
}

function filePath(type: ContentType, slug: string): string {
  return path.join(process.cwd(), "content", type, `${slug}.md`);
}

/** GET /api/admin/content?type=specs&slug=xxx → { frontmatter, content } */
export async function GET(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") ?? "";
  const slug = searchParams.get("slug") ?? "";
  if (!isValidType(type) || !isValidSlug(slug)) {
    return NextResponse.json({ error: "参数非法" }, { status: 400 });
  }
  const fp = filePath(type, slug);
  if (!fs.existsSync(fp)) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 });
  }
  const parsed = matter(fs.readFileSync(fp, "utf8"));
  return NextResponse.json({ frontmatter: parsed.data, content: parsed.content });
}

/** POST /api/admin/content  body: { type, slug, frontmatter, content } */
export async function POST(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  let body: {
    type?: unknown;
    slug?: unknown;
    frontmatter?: unknown;
    content?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体非法" }, { status: 400 });
  }
  const { type, slug, frontmatter, content } = body;
  if (
    typeof type !== "string" ||
    !isValidType(type) ||
    typeof slug !== "string" ||
    !isValidSlug(slug) ||
    typeof content !== "string"
  ) {
    return NextResponse.json({ error: "参数非法" }, { status: 400 });
  }

  const fp = filePath(type, slug);
  // 合并 frontmatter：以原文件为基础，叠加编辑器提交的 title/updated 等字段，
  // 避免丢失 classId/specId/role/order 等结构化字段。
  let existing: Record<string, unknown> = {};
  if (fs.existsSync(fp)) {
    existing = matter(fs.readFileSync(fp, "utf8")).data;
  }
  const submitted =
    frontmatter && typeof frontmatter === "object"
      ? (frontmatter as Record<string, unknown>)
      : {};
  const merged: Record<string, unknown> = { ...existing };
  for (const key of ["title", "updated"]) {
    if (typeof submitted[key] === "string" && submitted[key]) {
      merged[key] = submitted[key];
    }
  }
  if (!merged.title) merged.title = slug;

  try {
    fs.writeFileSync(fp, matter.stringify(content.replace(/\r\n/g, "\n"), merged), "utf8");
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: `写入失败：${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
