import fs from "node:fs";
import path from "node:path";

/* ============ 12.1「乌拉泰克的诅咒」职业与 PVP 改动数据契约 ============ */
/* 对应 data/class-changes-12.1.json（暴雪官方蓝贴 24293281 简体中文本地化） */

export interface ChangeItem {
  text?: string;
  note?: string;
  /** 改动批次（如 "2026-08-25"），缺省为 12.1 初始补丁 */
  batch?: string;
}

export interface ChangeSection {
  name: string;
  specSlug?: string;
  note?: string;
  batch?: string;
  items?: ChangeItem[];
  subsections?: ChangeSection[];
}

export interface ClassChanges {
  classId: string;
  className: string;
  general?: ChangeItem[];
  sections?: ChangeSection[];
}

export interface PvpClassChanges {
  classId: string;
  className: string;
  items?: ChangeItem[];
  subsections?: ChangeSection[];
}

export interface PvpChanges {
  general?: ChangeItem[];
  sections?: ChangeSection[];
  classes?: PvpClassChanges[];
}

export interface ClassChangesData {
  title: string;
  published: string;
  source: string;
  /** 最新热修批次日期（如 "2026-08-25"），专精页只展示该批次 */
  latestBatch?: string;
  batchLabel?: string;
  batchSource?: string;
  classGeneral?: ChangeItem[];
  classes?: ClassChanges[];
  pvp?: PvpChanges;
}

let cache: ClassChangesData | null | undefined;

/** 容错读取 12.1 改动数据（文件缺失/损坏时返回 null） */
export function readClassChanges(): ClassChangesData | null {
  if (cache !== undefined) return cache;
  try {
    const filePath = path.join(
      process.cwd(),
      "data",
      "class-changes-12.1.json"
    );
    if (!fs.existsSync(filePath)) {
      cache = null;
      return cache;
    }
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    cache =
      parsed && typeof parsed === "object"
        ? (parsed as ClassChangesData)
        : null;
    return cache;
  } catch {
    cache = null;
    return cache;
  }
}

function collectSectionItems(
  section: ChangeSection,
  out: ChangeItem[]
): void {
  const tag = (item: ChangeItem): ChangeItem =>
    section.batch ? { ...item, batch: section.batch } : item;
  if (section.note) out.push(tag({ note: section.note }));
  for (const item of section.items ?? []) out.push(tag(item));
  for (const sub of section.subsections ?? []) collectSectionItems(sub, out);
}

/**
 * 汇总某专精的「近期改动」（仅专精专属条目）：
 * 1. 该专精小节全部条目（含英雄天赋子节、开发者备注）
 * 2. PVP 大节中该专精小节的条目
 * 不含：全职业通用、职业通用、PVP 通用及无专精归属的职业级条目
 */
export function getSpecChanges(
  specSlug: string,
  classId: string
): ChangeItem[] {
  const data = readClassChanges();
  if (!data) return [];
  const out: ChangeItem[] = [];

  const cls = (data.classes ?? []).find((c) => c.classId === classId);
  if (cls) {
    for (const section of cls.sections ?? []) {
      if (section.specSlug === specSlug) {
        collectSectionItems(section, out);
      }
    }
  }

  const pvpCls = (data.pvp?.classes ?? []).find(
    (c) => c.classId === classId
  );
  if (pvpCls) {
    const pvpItems: ChangeItem[] = [];
    for (const sub of pvpCls.subsections ?? []) {
      if (sub.specSlug === specSlug) {
        collectSectionItems(sub, pvpItems);
      }
    }
    if (pvpItems.length > 0) {
      const batches = new Set(
        pvpItems.map((i) => i.batch).filter(Boolean)
      );
      const sep: ChangeItem = { text: "—— PVP 专项改动 ——" };
      if (batches.size === 1) sep.batch = [...batches][0];
      out.push(sep);
      out.push(...pvpItems);
    }
  }

  return out;
}

/**
 * 专精页「近期改动」：只展示最新批次（latestBatch）的改动；
 * 历史批次改动引导至 /changes 查看。返回 latest 条目与是否存在历史改动。
 */
export function getSpecLatestChanges(
  specSlug: string,
  classId: string
): { latest: ChangeItem[]; hasMore: boolean; batchLabel?: string } {
  const data = readClassChanges();
  if (!data) return { latest: [], hasMore: false };
  const all = getSpecChanges(specSlug, classId);
  const latestBatch = data.latestBatch;
  if (!latestBatch) return { latest: all, hasMore: false, batchLabel: undefined };
  const latest = all.filter((item) => item.batch === latestBatch);
  const hasMore = all.some((item) => item.batch !== latestBatch);
  return { latest, hasMore, batchLabel: data.batchLabel };
}
