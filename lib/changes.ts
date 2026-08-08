import fs from "node:fs";
import path from "node:path";

/* ============ 12.1「乌拉泰克的诅咒」职业与 PVP 改动数据契约 ============ */
/* 对应 data/class-changes-12.1.json（暴雪官方蓝贴 24293281 简体中文本地化） */

export interface ChangeItem {
  text?: string;
  note?: string;
}

export interface ChangeSection {
  name: string;
  specSlug?: string;
  note?: string;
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
  if (section.note) out.push({ note: section.note });
  for (const item of section.items ?? []) out.push(item);
  for (const sub of section.subsections ?? []) collectSectionItems(sub, out);
}

/**
 * 汇总某专精的「近期改动」：
 * 1. 该专精小节全部条目（含英雄天赋子节、开发者备注）
 * 2. 该职业的职业通用条目
 * 3. PVP 大节中该职业的职业级条目、该专精小节条目、以及英雄天赋等无专精归属的小节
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
    for (const item of cls.general ?? []) out.push(item);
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
    for (const item of pvpCls.items ?? []) pvpItems.push(item);
    for (const sub of pvpCls.subsections ?? []) {
      if (sub.specSlug === specSlug || !sub.specSlug) {
        collectSectionItems(sub, pvpItems);
      }
    }
    if (pvpItems.length > 0) {
      out.push({ text: "—— PVP 专项改动 ——" });
      out.push(...pvpItems);
    }
  }

  return out;
}
