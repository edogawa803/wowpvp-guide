import { NextResponse } from "next/server";
import { isAdminAuthed } from "@/lib/admin";
import { markdownToHtml } from "@/lib/markdown";

export const dynamic = "force-dynamic";

/** POST /api/admin/preview  body: { markdown } → { html } */
export async function POST(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  let markdown: unknown;
  try {
    const body = await req.json();
    markdown = body?.markdown;
  } catch {
    markdown = undefined;
  }

  if (typeof markdown !== "string") {
    return NextResponse.json({ error: "缺少 markdown 字段" }, { status: 400 });
  }

  try {
    const html = await markdownToHtml(markdown);
    return NextResponse.json({ html });
  } catch (err) {
    return NextResponse.json(
      { error: `渲染失败：${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
