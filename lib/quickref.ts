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

/* ============ S2 套装效果（来自各职业攻略侧栏 data/tier-set-s2.json） ============ */

interface TierSetRow {
  two: string;
  four: string;
}

let tierCache: Record<string, TierSetRow> | null | undefined;

function readTierSets(): Record<string, TierSetRow> | null {
  if (tierCache !== undefined) return tierCache;
  try {
    const file = path.join(process.cwd(), "data", "tier-set-s2.json");
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as {
      rows: Record<string, TierSetRow>;
    };
    tierCache = raw.rows ?? null;
  } catch {
    tierCache = null;
  }
  return tierCache;
}

/** 给速查数据注入「S2套装效果」分类（与职业攻略侧栏内容一致） */
export function withTierSetCategory(data: QuickrefData): QuickrefData {
  const rows = readTierSets();
  if (!rows) return data;
  return {
    ...data,
    specs: data.specs.map((spec) => {
      const t = rows[spec.specSlug];
      if (!t) return spec;
      if (spec.categories.some((c) => c.name === "S2套装效果")) return spec;
      return {
        ...spec,
        categories: [
          ...spec.categories,
          {
            name: "S2套装效果",
            hint: null,
            source: "t1" as const,
            skills: [{ text: `2件套：${t.two}` }, { text: `4件套：${t.four}` }],
          },
        ],
      };
    }),
  };
}
