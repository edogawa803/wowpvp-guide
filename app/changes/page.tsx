import type { Metadata } from "next";
import { getClasses } from "@/lib/content";
import { readClassChanges } from "@/lib/changes";
import ChangesClient from "./ChangesClient";

export const metadata: Metadata = {
  title: "12.1 乌拉泰克的诅咒 职业与PVP改动",
  description:
    "魔兽世界 12.1「乌拉泰克的诅咒」内容更新说明（2026-08-06 暴雪官方中文蓝贴）职业改动与 PVP 改动，通用改动与职业改动分组列示。",
};

export default function ChangesPage() {
  const classes = getClasses().map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
  }));
  const data = readClassChanges();

  if (!data) {
    return (
      <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
        暂无数据（data/class-changes-12.1.json 缺失或损坏）
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* 页头 + 数据说明条 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          12.1 乌拉泰克的诅咒<span className="text-accent-400">改动</span>
        </h1>
        <p className="text-sm text-base-400">
          暴雪官方内容更新说明中「职业」与「PVP」
          两节的官方简体中文内容，按通用改动与职业分组列示。
        </p>
        <div className="rounded-lg border border-accent-500/30 bg-accent-500/5 px-4 py-3 text-xs leading-relaxed text-base-300">
          <span className="font-semibold text-accent-400">官方蓝贴</span>
          <span className="mx-2 text-base-600">|</span>
          发布于 <span className="text-accent-400">{data.published}</span>
          <span className="mx-2 text-base-600">|</span>
          来源：
          <a
            href={data.source}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-400 underline decoration-accent-500/50 underline-offset-2 hover:decoration-accent-400"
          >
            「乌拉泰克的诅咒」内容更新说明（官方中文）
          </a>
          {data.latestBatch && (
            <>
              <span className="mx-2 text-base-600">|</span>
              最新热修：
              <span className="text-accent-400">{data.latestBatch}</span>
              {data.batchSource && (
                <a
                  href={data.batchSource}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-2 text-accent-400 underline decoration-accent-500/50 underline-offset-2 hover:decoration-accent-400"
                >
                  {data.batchLabel ?? "查看来源"}
                </a>
              )}
            </>
          )}
        </div>
      </header>

      <ChangesClient classes={classes} data={data} />
    </div>
  );
}
