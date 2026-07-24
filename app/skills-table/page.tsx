import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { getClasses } from "@/lib/content";
import SkillsTableClient from "./SkillsTableClient";

export const metadata: Metadata = {
  title: "技能一览",
  description:
    "魔兽世界 PVP 全专精关键技能一览：位移、打断、控制、免控解控、爆发、减伤、致死驱散与 S2 四件套效果速查。",
};

/* ================= 数据契约（与 data/skills-table.json 对应） ================= */

export interface SkillLine {
  /** 单元格内按行拆出的原文（保留「（2次/25）」等原始注记） */
  text: string;
}

export interface SkillCategory {
  /** 类别主名：位移 / 打断 / 控制 / 免控解控 / 爆发 / 减伤 / 致死驱散类 / S2四件套 */
  name: string;
  /** 列头说明文字（颜色图例等），用于 title 提示 */
  hint: string;
  skills: SkillLine[];
}

export interface SpecSkillGroup {
  specSlug: string;
  classId: string;
  specName: string;
  categories: SkillCategory[];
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

  return (
    <div className="space-y-8">
      {/* 页头 + 数据说明条 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          全专精关键技能<span className="text-accent-400">一览</span>
        </h1>
        <p className="text-sm text-base-400">
          各专精的位移、打断、控制、免控解控、爆发、减伤、致死驱散与 S2
          四件套效果速查，按职业分组。列头悬停可查看颜色图例说明。
        </p>
        <div className="rounded-lg border border-accent-500/30 bg-accent-500/5 px-4 py-3 text-xs leading-relaxed text-base-300">
          <span className="font-semibold text-accent-400">数据来源</span>
          <span className="mx-2 text-base-600">|</span>
          腾讯文档《至暗之夜12.1S2赛季 PVP一表通》关键技能一览表，更新于{" "}
          <span className="text-accent-400">2026-07-24</span>
          <span className="mx-2 text-base-600">|</span>
          括号内为（效果/冷却秒数）等源表原始注记，部分数值可能随版本热修变化。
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
