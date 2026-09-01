import fs from "node:fs";
import path from "node:path";

/* ============ 技能速查数据契约 ============ */
/* 对应 data/skills-quickref.json（腾讯文档《至暗之夜12.1S2赛季 PVP一表通》） */

export interface QuickrefSpellRef {
  start: number;
  end: number;
  id: number;
}

export interface QuickrefSkill {
  text: string;
  /** 聚合分类（驱散应对/拆火应对）中的来源子类标签 */
  label?: string;
  /** 行首技能名 → spell ID 区间（前 7 类关键技能） */
  spells?: QuickrefSpellRef[];
}

export interface QuickrefCategory {
  name: string;
  hint: string | null;
  /** t1=关键技能一览表，t2=驱散拆火一览表 */
  source: "t1" | "t2";
  skills: QuickrefSkill[];
}

export interface QuickrefSpec {
  specSlug: string;
  classId: string;
  specName: string;
  categories: QuickrefCategory[];
}

export interface QuickrefData {
  source: {
    name: string;
    url: string;
    updated: string;
  };
  specs: QuickrefSpec[];
}

let cache: QuickrefData | null | undefined;

/** 容错读取技能速查数据（文件缺失/损坏时返回 null） */
export function readSkillsQuickref(): QuickrefData | null {
  if (cache !== undefined) return cache;
  try {
    const file = path.join(process.cwd(), "data", "skills-quickref.json");
    cache = JSON.parse(fs.readFileSync(file, "utf8")) as QuickrefData;
  } catch {
    cache = null;
  }
  return cache;
}
