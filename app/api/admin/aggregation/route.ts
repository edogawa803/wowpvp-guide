import { NextResponse } from "next/server";
import {
  isAdminAuthed,
  isAggregationKey,
  readAggregation,
  writeAggregation,
  readAdminConfig,
  writeAdminConfigEditable,
} from "@/lib/admin";

export const dynamic = "force-dynamic";

/** GET /api/admin/aggregation?key=patch-notes|nga-threads|bilibili-videos|config */
export async function GET(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (key === "config") {
    const cfg = readAdminConfig();
    // 不下发密码字段
    delete cfg.adminPassword;
    return NextResponse.json({ config: cfg });
  }
  if (!isAggregationKey(key)) {
    return NextResponse.json({ error: "参数非法" }, { status: 400 });
  }
  return NextResponse.json({ entries: readAggregation(key) });
}

/**
 * POST /api/admin/aggregation
 * body: { key: "patch-notes"|..., entries: [...] } 覆盖某个聚合数据
 *    或 { key: "config", config: { currentSeason?, ngaCutoffDate?, bilibiliUps? } }
 */
export async function POST(req: Request) {
  if (!(await isAdminAuthed())) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }
  let body: { key?: unknown; entries?: unknown; config?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "请求体非法" }, { status: 400 });
  }
  if (body.key === "config") {
    const c = (body.config ?? {}) as Record<string, unknown>;
    const saved = writeAdminConfigEditable({
      currentSeason: typeof c.currentSeason === "string" ? c.currentSeason : undefined,
      ngaCutoffDate: typeof c.ngaCutoffDate === "string" ? c.ngaCutoffDate : undefined,
      bilibiliUps: Array.isArray(c.bilibiliUps)
        ? (c.bilibiliUps as { name: string; mid: string | number }[])
        : undefined,
    });
    delete saved.adminPassword;
    return NextResponse.json({ ok: true, config: saved });
  }
  if (typeof body.key !== "string" || !isAggregationKey(body.key)) {
    return NextResponse.json({ error: "参数非法" }, { status: 400 });
  }
  if (!Array.isArray(body.entries)) {
    return NextResponse.json({ error: "entries 必须是数组" }, { status: 400 });
  }
  try {
    writeAggregation(body.key, body.entries as Record<string, unknown>[]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: `写入失败：${err instanceof Error ? err.message : String(err)}` },
      { status: 500 }
    );
  }
}
