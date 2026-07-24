import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { getClasses } from "@/lib/content";
import ChangesClient from "./ChangesClient";

export const metadata: Metadata = {
  title: "PVP近期改动",
  description:
    "魔兽世界 12.1 PTR 前瞻 PVP 改动汇总：通用 PVP 调整与各专精逐日改动时间线，数据来自腾讯文档「PVP一表通」。",
};

/* ================= 数据契约（与 data/ptr-changes.json 对应） ================= */

export interface PtrChange {
  date: string;
  content: string;
}

export interface PtrChangeRow {
  specSlug: string;
  classId: string;
  specName: string;
  changes: PtrChange[];
}

export interface PtrChangesData {
  dates: string[];
  updated: string;
  rows: PtrChangeRow[];
}

function readPtrChanges(): PtrChangesData {
  try {
    const filePath = path.join(process.cwd(), "data", "ptr-changes.json");
    if (!fs.existsSync(filePath)) return { dates: [], updated: "", rows: [] };
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    if (!parsed || typeof parsed !== "object")
      return { dates: [], updated: "", rows: [] };
    const data = parsed as Partial<PtrChangesData>;
    return {
      dates: Array.isArray(data.dates) ? data.dates : [],
      updated: typeof data.updated === "string" ? data.updated : "",
      rows: Array.isArray(data.rows) ? data.rows : [],
    };
  } catch {
    return { dates: [], updated: "", rows: [] };
  }
}

export default function ChangesPage() {
  const classes = getClasses().map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
  }));
  const data = readPtrChanges();
  const general = data.rows.find((r) => r.specSlug === "general") ?? null;
  const specRows = data.rows.filter((r) => r.specSlug !== "general");
  const changeTotal = data.rows.reduce((n, r) => n + r.changes.length, 0);

  return (
    <div className="space-y-8">
      {/* 页头 + 数据说明条 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          PVP近期<span className="text-accent-400">改动</span>
        </h1>
        <p className="text-sm text-base-400">
          12.1 PTR 前瞻：通用 PVP 调整与各专精逐日改动时间线，按职业分组。
        </p>
        <div className="rounded-lg border border-accent-500/30 bg-accent-500/5 px-4 py-3 text-xs leading-relaxed text-base-300">
          <span className="font-semibold text-accent-400">PTR 前瞻数据</span>
          <span className="mx-2 text-base-600">|</span>
          当前更新：<span className="text-accent-400">{data.updated || "未知"}</span>
          <span className="mx-2 text-base-600">|</span>
          来源：腾讯文档「PVP一表通 · 12.1PTR前瞻」（作者人工整理，含作者点评；
          PTR 内容上线前仍可能调整，请以正式服蓝帖为准）
        </div>
      </header>

      {data.rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
          暂无数据，请运行{" "}
          <code className="rounded bg-base-800 px-1.5 py-0.5 text-accent-400">
            node scripts/import-ptr-changes.mjs
          </code>
        </div>
      ) : (
        <ChangesClient
          classes={classes}
          dates={data.dates}
          general={general}
          rows={specRows}
          changeTotal={changeTotal}
        />
      )}
    </div>
  );
}
