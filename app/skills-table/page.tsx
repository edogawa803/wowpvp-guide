import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { getClasses } from "@/lib/content";
import SkillsTableClient from "./SkillsTableClient";

export const metadata: Metadata = {
  title: "技能一览",
  description:
    "魔兽世界 PVP 全 39 专精关键技能一览：爆发、控制、减伤、驱散、打断与位移技能的冷却与用途速查。",
};

/* ================= 数据契约（与 data/skills-table.json 对应） ================= */

export type SkillType =
  | "爆发"
  | "控制"
  | "减伤"
  | "驱散"
  | "打断"
  | "位移"
  | "其他";

export interface SkillEntry {
  name: string;
  type: SkillType;
  cd: string;
  note: string;
}

export interface SpecSkillGroup {
  specSlug: string;
  classId: string;
  specName: string;
  updated?: string;
  skills: SkillEntry[];
}

function readSkillsTable(): SpecSkillGroup[] {
  try {
    const filePath = path.join(process.cwd(), "data", "skills-table.json");
    if (!fs.existsSync(filePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? (parsed as SpecSkillGroup[]) : [];
  } catch {
    return [];
  }
}

export default function SkillsTablePage() {
  const classes = getClasses().map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
  }));
  const groups = readSkillsTable();
  const updated = groups.find((g) => g.updated)?.updated ?? "未知";

  return (
    <div className="space-y-8">
      {/* 页头 + 数据说明条 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          全专精关键技能<span className="text-accent-400">一览</span>
        </h1>
        <p className="text-sm text-base-400">
          39 个专精的爆发、控制、减伤、驱散、打断与位移技能速查，按职业分组。
        </p>
        <div className="rounded-lg border border-accent-500/30 bg-accent-500/5 px-4 py-3 text-xs leading-relaxed text-base-300">
          <span className="font-semibold text-accent-400">数据持续校准中</span>
          <span className="mx-2 text-base-600">|</span>
          当前更新：<span className="text-accent-400">{updated}</span>
          <span className="mx-2 text-base-600">|</span>
          来源：人工占位整理，部分数值可能随版本热修变化，管理员将依据腾讯文档源表持续校准替换。
        </div>
      </header>

      {groups.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
          暂无数据，请检查{" "}
          <code className="rounded bg-base-800 px-1.5 py-0.5 text-accent-400">
            data/skills-table.json
          </code>
        </div>
      ) : (
        <SkillsTableClient classes={classes} groups={groups} />
      )}
    </div>
  );
}
