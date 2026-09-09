import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

/* ============ 类型定义（与数据契约对应） ============ */

/** content/specs/<slug>.md frontmatter */
export interface SpecFrontmatter {
  title: string;
  classId: string;
  specId: string;
  role: "dps" | "healer" | "tank" | string;
  updated: string;
  order: number;
}

export interface SpecEntry {
  slug: string;
  frontmatter: SpecFrontmatter;
  /** Markdown 原文（不含 frontmatter），渲染请走 lib/markdown.ts */
  content: string;
}

/** content/guides/<slug>.md frontmatter（字段较宽松） */
export interface GuideFrontmatter {
  title: string;
  updated?: string;
  order?: number;
  [key: string]: unknown;
}

export interface GuideEntry {
  slug: string;
  frontmatter: GuideFrontmatter;
  content: string;
}

/** content/meta/classes.json 单职业条目（由内容管线代理生成） */
export interface ClassSpecInfo {
  id: string;
  name: string;
  slug?: string;
  role?: string;
}

export interface ClassMeta {
  id: string;
  name: string;
  englishName?: string;
  color: string;
  specs: ClassSpecInfo[];
  [key: string]: unknown;
}

/* ============ 路径常量 ============ */

const CONTENT_ROOT = path.join(process.cwd(), "content");
const SPECS_DIR = path.join(CONTENT_ROOT, "specs");
const GUIDES_DIR = path.join(CONTENT_ROOT, "guides");
const CLASSES_JSON = path.join(CONTENT_ROOT, "meta", "classes.json");

/* ============ 内部工具 ============ */

function listMarkdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => path.join(dir, f));
}

function readMarkdownFile<T extends object>(
  filePath: string
): { slug: string; frontmatter: T; content: string } | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  const { data, content } = matter(raw);
  const slug = path.basename(filePath, ".md");
  return { slug, frontmatter: data as T, content };
}

/* ============ 专精攻略 content/specs/*.md ============ */

/** 全部专精条目（按 frontmatter.order 升序，缺失 order 的排最后） */
export function getAllSpecs(): SpecEntry[] {
  return listMarkdownFiles(SPECS_DIR)
    .map((f) => readMarkdownFile<SpecFrontmatter>(f))
    .filter((e): e is SpecEntry => e !== null)
    .sort((a, b) => (a.frontmatter.order ?? 999) - (b.frontmatter.order ?? 999));
}

/** 按 slug 读取单个专精攻略，不存在返回 null */
export function getSpecBySlug(slug: string): SpecEntry | null {
  return readMarkdownFile<SpecFrontmatter>(path.join(SPECS_DIR, `${slug}.md`));
}

/** 全部专精 slug 列表（供 generateStaticParams 使用） */
export function getAllSpecSlugs(): string[] {
  return listMarkdownFiles(SPECS_DIR).map((f) => path.basename(f, ".md"));
}

/** 按 classId 过滤专精 */
export function getSpecsByClass(classId: string): SpecEntry[] {
  return getAllSpecs().filter((s) => s.frontmatter.classId === classId);
}

/** 把 frontmatter 日期（字符串或 gray-matter 解析出的 Date）格式化为 YYYY-MM-DD */
export function formatDate(raw: unknown): string {
  if (raw == null) return "";
  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) return "";
    const p = (n: number) => String(n).padStart(2, "0");
    return `${raw.getFullYear()}-${p(raw.getMonth() + 1)}-${p(raw.getDate())}`;
  }
  const s = String(raw);
  const d = new Date(s.includes("T") ? s : s.replace(/\//g, "-"));
  if (Number.isNaN(d.getTime())) return s;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * slug → 最近内容更新日期（供列表页标注 NEW 徽章）。
 * 优先取 data/spec-section-updates.json 中该专精各章节的最新日期
 * （按内容实际改动生成，frontmatter.updated 批量改动时会失真），
 * 无章节数据时回退 frontmatter.updated。
 */
export function getSpecUpdatedMap(): Record<string, string> {
  const map: Record<string, string> = {};
  const sectionDates = getSpecSectionUpdates();
  for (const s of getAllSpecs()) {
    const sections = sectionDates[s.slug];
    let f = "";
    if (sections) {
      for (const d of Object.values(sections)) {
        const fd = formatDate(d);
        if (fd > f) f = fd;
      }
    }
    if (!f) f = formatDate(s.frontmatter.updated);
    if (f) map[s.slug] = f;
  }
  return map;
}

/** data/spec-section-updates.json：slug → {章节标题: 更新日期}；缺失返回 {} */
export function getSpecSectionUpdates(): Record<string, Record<string, string>> {
  const f = path.join(process.cwd(), "data", "spec-section-updates.json");
  if (!fs.existsSync(f)) return {};
  try {
    return JSON.parse(fs.readFileSync(f, "utf8"));
  } catch {
    return {};
  }
}

/** data/pageviews.json：页面路径 → 历史浏览量；缺失返回 {}（服务器由 update-pageviews.py 生成） */
export function getPageviews(): Record<string, number> {
  const f = path.join(process.cwd(), "data", "pageviews.json");
  if (!fs.existsSync(f)) return {};
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(f, "utf8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) out[k] = n;
      }
      return out;
    }
  } catch {
    /* 忽略损坏的 JSON */
  }
  return {};
}

/** 判断 updated 日期是否在近 N 天内（默认 7 天），用于 NEW 徽章 */
export function isRecentlyUpdated(
  updated: unknown,
  days = 7
): boolean {
  const f = formatDate(updated);
  if (!f) return false;
  const d = new Date(f);
  const diff = Date.now() - d.getTime();
  // 容忍最多 1 天的“未来日期”（构建服务器时区与内容日期错位时，当天更新不至于不显示 NEW）
  return diff >= -24 * 3600 * 1000 && diff <= days * 24 * 3600 * 1000;
}

/* ============ 通用攻略 content/guides/*.md ============ */

/** 全部通用攻略条目（按 order 升序） */
export function getAllGuides(): GuideEntry[] {
  return listMarkdownFiles(GUIDES_DIR)
    .map((f) => readMarkdownFile<GuideFrontmatter>(f))
    .filter((e): e is GuideEntry => e !== null)
    .sort((a, b) => (a.frontmatter.order ?? 999) - (b.frontmatter.order ?? 999));
}

/** 按 slug 读取单个通用攻略，不存在返回 null */
export function getGuideBySlug(slug: string): GuideEntry | null {
  return readMarkdownFile<GuideFrontmatter>(path.join(GUIDES_DIR, `${slug}.md`));
}

/** 全部通用攻略 slug 列表 */
export function getAllGuideSlugs(): string[] {
  return listMarkdownFiles(GUIDES_DIR).map((f) => path.basename(f, ".md"));
}

/* ============ 职业元数据 content/meta/classes.json ============ */

/**
 * 读取 13 职业元数据。
 * 兼容两种 JSON 结构：数组，或以职业 id 为键的对象。文件不存在返回 []。
 */
export function getClasses(): ClassMeta[] {
  if (!fs.existsSync(CLASSES_JSON)) return [];
  const raw = fs.readFileSync(CLASSES_JSON, "utf8");
  const parsed: unknown = JSON.parse(raw);
  if (Array.isArray(parsed)) return parsed as ClassMeta[];
  if (parsed && typeof parsed === "object") {
    return Object.values(parsed) as ClassMeta[];
  }
  return [];
}

/** 按 id 取单职业元数据，不存在返回 null */
export function getClassById(classId: string): ClassMeta | null {
  return getClasses().find((c) => c.id === classId) ?? null;
}
