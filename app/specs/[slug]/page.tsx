import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import fs from "node:fs";
import path from "node:path";
import {
  getAllSpecSlugs,
  getSpecBySlug,
  getSpecsByClass,
  getClassById,
  isRecentlyUpdated,
} from "@/lib/content";
import { markdownToHtml } from "@/lib/markdown";
import ClassIcon from "@/components/ClassIcon";
import { classIconById, specIconBySlug } from "@/components/icons-manifest";
import { getSpecLatestChanges } from "@/lib/changes";

/* ============ 聚合数据类型（与数据契约一致） ============ */

interface PatchNote {
  id: string;
  date: string;
  title: string;
  url: string;
  source: string;
  specIds: string[];
  summary: string;
}

interface NgaThread {
  id: string;
  title: string;
  url: string;
  author: string;
  date: string;
  specIds: string[];
  digest: string;
}

interface BilibiliVideo {
  bvid: string;
  title: string;
  url: string;
  cover: string;
  upName: string;
  mid: string | number;
  date: string;
  duration: string | number;
}

/* ============ 容错读取聚合数据（文件可能尚不存在） ============ */

function readJsonSafe<T>(relPath: string): T[] {
  try {
    const filePath = path.join(process.cwd(), relPath);
    if (!fs.existsSync(filePath)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function matchesSpec(specIds: unknown, specId: string, slug: string): boolean {
  if (!Array.isArray(specIds)) return false;
  return specIds.some(
    (id) => typeof id === "string" && (id === specId || id === slug)
  );
}

/* ============ 章节导航：从 Markdown 提取 h2，生成锚点目录 ============ */

interface TocItem {
  id: string;
  text: string;
}

function extractH2(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  let inCodeFence = false;
  for (const line of markdown.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    const m = /^##\s+(.+)$/.exec(trimmed);
    if (m) {
      const text = m[1]
        .replace(/[*_`#]/g, "")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .trim();
      if (text) {
        items.push({ id: `sec-${items.length + 1}`, text });
      }
    }
  }
  return items;
}

/** 按文档顺序为渲染后 HTML 中的 h2 注入锚点 id */
function injectH2Ids(html: string): string {
  let n = 0;
  return html.replace(/<h2>/g, () => {
    n += 1;
    return `<h2 id="sec-${n}">`;
  });
}

/* ============ 展示辅助 ============ */

const ROLE_LABEL: Record<string, string> = {
  dps: "输出",
  healer: "治疗",
  tank: "坦克",
};

function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role;
}

function formatDate(raw: unknown): string {
  if (raw == null) return "";
  const s = String(raw);
  // 兼容 "2026-07-22"、"2026/07/22" 与 ISO 时间戳
  const d = new Date(s.includes("T") ? s : s.replace(/\//g, "-"));
  if (Number.isNaN(d.getTime())) return s;
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${day}`;
}

function formatDuration(raw: string | number): string {
  if (typeof raw === "string") return raw;
  if (!Number.isFinite(raw) || raw <= 0) return "";
  const m = Math.floor(raw / 60);
  const s = Math.floor(raw % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/* ============ 静态生成 ============ */

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllSpecSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const spec = getSpecBySlug(slug);
  if (!spec) return { title: "专精不存在" };
  const cls = getClassById(spec.frontmatter.classId);
  const className = cls?.name ?? spec.frontmatter.classId;
  return {
    title: `${spec.frontmatter.title} PVP 攻略`,
    description: `魔兽世界 12.1 至暗之夜 S2 赛季${spec.frontmatter.title}（${className} · ${roleLabel(
      spec.frontmatter.role
    )}）PVP 中文指南：天赋加点、属性优先级、输出手法与竞技场思路，更新于 ${formatDate(
      spec.frontmatter.updated
    )}。`,
  };
}

/* ============ 页面 ============ */

export default async function SpecPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const spec = getSpecBySlug(slug);
  if (!spec) notFound();

  const { frontmatter } = spec;
  const cls = getClassById(frontmatter.classId);
  const className = cls?.name ?? frontmatter.classId;
  const classColor = cls?.color ?? "#c99a3f";

  const html = injectH2Ids(await markdownToHtml(spec.content));
  const toc = extractH2(spec.content);

  // 聚合数据（容错读取）
  const specId = frontmatter.specId;
  const patchNotes = readJsonSafe<PatchNote>(
    path.join("data", "aggregation", "patch-notes.json")
  ).filter((n) => matchesSpec(n.specIds, specId, slug));
  const ngaThreads = readJsonSafe<NgaThread>(
    path.join("data", "aggregation", "nga-threads.json")
  ).filter((t) => matchesSpec(t.specIds, specId, slug));
  const videos = readJsonSafe<BilibiliVideo>(
    path.join("data", "aggregation", "bilibili-videos.json")
  ).slice(0, 6);

  // 同职业其他专精
  const siblings = getSpecsByClass(frontmatter.classId).filter(
    (s) => s.slug !== slug
  );

  // 12.1「乌拉泰克的诅咒」该专精近期改动（只展示最新批次，历史改动去 /changes）
  const {
    latest: recentChanges,
    hasMore: hasOlderChanges,
    batchLabel: recentBatchLabel,
  } = getSpecLatestChanges(slug, frontmatter.classId);

  // S2 套装效果（2 件套 / 4 件套）
  const tierSet = (() => {
    try {
      const filePath = path.join(process.cwd(), "data", "tier-set-s2.json");
      if (!fs.existsSync(filePath)) return null;
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
        rows?: Record<string, { two?: string; four?: string }>;
      };
      return parsed.rows?.[slug] ?? null;
    } catch {
      return null;
    }
  })();

  // 章节级更新日期（由 scripts/gen-section-updates.py 依据 git 历史生成）
  const sectionUpdates: Record<string, string> = (() => {
    try {
      const filePath = path.join(
        process.cwd(),
        "data",
        "spec-section-updates.json"
      );
      if (!fs.existsSync(filePath)) return {};
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<
        string,
        Record<string, string>
      >;
      return parsed[slug] ?? {};
    } catch {
      return {};
    }
  })();

  return (
    <div className="space-y-10">
      {/* 长页锚点平滑滚动（不影响其他页面布局） */}
      <style>{`html{scroll-behavior:smooth}.prose-wow h2{scroll-margin-top:5rem}`}</style>

      {/* ======== 1) 页头：职业色横幅 + 官方图标 ======== */}
      <header className="relative overflow-hidden rounded-xl border border-base-700 bg-base-900">
        {/* 职业色低透明度底纹（右上晕染 + 左侧渐变，保持暗色暖调） */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(90% 150% at 100% 0%, ${classColor}2b 0%, ${classColor}0f 38%, transparent 65%), linear-gradient(to right, ${classColor}17 0%, transparent 45%)`,
          }}
        />
        {/* 职业色主题条 */}
        <div
          className="relative h-1.5 w-full"
          style={{
            background: `linear-gradient(to right, ${classColor}, transparent)`,
          }}
        />
        <div className="relative px-6 py-7 sm:px-8">
          {/* 面包屑：首页 / 职业 / 专精 */}
          <nav
            aria-label="面包屑"
            className="flex flex-wrap items-center gap-1.5 text-sm text-base-400"
          >
            <Link href="/" className="transition-colors hover:text-accent-400">
              首页
            </Link>
            <span aria-hidden="true">/</span>
            <Link
              href={`/classes#${frontmatter.classId}`}
              className="transition-colors hover:text-accent-400"
            >
              {className}
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-base-300">{frontmatter.title}</span>
          </nav>

          <div className="mt-5 flex items-center gap-4 sm:gap-5">
            {/* 专精官方图标（无专属图标时 manifest 已回退为职业图标） */}
            <ClassIcon
              src={specIconBySlug[slug] ?? null}
              color={classColor}
              alt={frontmatter.title}
              size={64}
              className="hidden sm:inline-block"
            />
            <ClassIcon
              src={specIconBySlug[slug] ?? null}
              color={classColor}
              alt={frontmatter.title}
              size={52}
              className="sm:hidden"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
                  {frontmatter.title}
                </h1>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-medium"
                  style={{
                    color: classColor,
                    borderColor: `${classColor}66`,
                    backgroundColor: `${classColor}14`,
                  }}
                >
                  <ClassIcon
                    src={classIconById[frontmatter.classId] ?? null}
                    color={classColor}
                    alt={className}
                    size={16}
                  />
                  {className}
                </span>
                <span className="rounded-full border border-base-600 bg-base-800 px-3 py-0.5 text-sm text-base-300">
                  {roleLabel(frontmatter.role)}
                </span>
                {slug === "mage-fire" && (
                  <Link href="/specs/mage-fire/illustrated" className="rounded-md bg-accent-300 px-3 py-1 text-sm font-bold text-base-950 hover:bg-accent-400">
                    看图文版攻略 →
                  </Link>
                )}
                <Link href={"/lab?spec=" + slug + "#talents"} className="rounded-md border border-accent-600 px-3 py-1 text-sm text-accent-300 hover:bg-base-800">
                  天梯天赋与装备 →
                </Link>
              </div>

              <p className="mt-2.5 text-sm text-base-400">
                12.1 至暗之夜 · S2 赛季 · 更新于{" "}
                {formatDate(frontmatter.updated)}
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* ======== 2) 正文 + 右侧栏（章节导航 + 近期改动） ======== */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
        <article className="order-1 min-w-0 rounded-xl border border-base-700 bg-base-900 px-6 py-7 sm:px-8">
          <div
            className="prose-wow"
            data-article
            dangerouslySetInnerHTML={{ __html: html }}
          />
        </article>

        <aside className="order-2">
          <div className="space-y-4 lg:sticky lg:top-20">
            {toc.length > 0 && (
              <nav
                aria-label="章节导航"
                className="rounded-xl border border-base-700 bg-base-900 p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-accent-400">
                  本章节目录
                </p>
                <ol className="mt-3 space-y-1">
                  {toc.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="group flex items-baseline rounded-md px-2 py-1.5 text-sm text-base-300 transition-colors hover:bg-base-800 hover:text-accent-400"
                      >
                        <span className="min-w-0 truncate">{item.text}</span>
                        {isRecentlyUpdated(sectionUpdates[item.text], 3) && (
                          <span className="ml-1.5 shrink-0 rounded bg-accent-500 px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wide text-base-950">
                            NEW
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            )}

            {/* S2 套装效果：2 件套 / 4 件套 */}
            {tierSet && (tierSet.two || tierSet.four) && (
              <section
                aria-label="S2套装效果"
                className="rounded-xl border border-base-700 bg-base-900 p-5"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-accent-400">
                  S2套装效果
                </p>
                <ul className="mt-3 space-y-2">
                  {tierSet.two && (
                    <li className="text-xs leading-relaxed text-base-300">
                      <span className="font-semibold text-base-100">
                        2件套：
                      </span>
                      {tierSet.two}
                    </li>
                  )}
                  {tierSet.four && (
                    <li className="text-xs leading-relaxed text-base-300">
                      <span className="font-semibold text-base-100">
                        4件套：
                      </span>
                      {tierSet.four}
                    </li>
                  )}
                </ul>
              </section>
            )}

            {/* 近期改动：12.1「乌拉泰克的诅咒」官方蓝贴 */}
            <section
              aria-label="近期改动"
              className="rounded-xl border border-base-700 bg-base-900 p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-widest text-accent-400">
                近期改动
                {recentBatchLabel && (
                  <span className="ml-2 rounded bg-accent-500/15 px-1.5 py-0.5 text-[10px] font-normal normal-case tracking-normal text-accent-300">
                    {recentBatchLabel}
                  </span>
                )}
              </p>
              {recentChanges.length > 0 ? (
                <>
                  <ul className="mt-3 max-h-96 list-disc space-y-2 overflow-y-auto pl-4 marker:text-accent-500">
                    {recentChanges.map((item, i) => (
                      <li key={i} className="space-y-1">
                        {item.text && (
                          <p className="text-xs leading-relaxed text-base-300">
                            {item.text}
                          </p>
                        )}
                        {item.note && (
                          <p className="border-l-2 border-accent-500/50 pl-2 text-xs leading-relaxed text-base-500">
                            {item.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-base-800 pt-3 text-right">
                    <Link
                      href="/changes"
                      className="text-xs text-accent-400 transition-colors hover:text-accent-300"
                    >
                      {hasOlderChanges ? "更多历史改动 →" : "查看全部改动 →"}
                    </Link>
                  </p>
                </>
              ) : (
                <p className="mt-3 text-xs leading-relaxed text-base-400">
                  本次热修无该专精改动
                  {hasOlderChanges && (
                    <>
                      ，
                      <Link
                        href="/changes"
                        className="text-accent-400 transition-colors hover:text-accent-300"
                      >
                        查看历史改动 →
                      </Link>
                    </>
                  )}
                </p>
              )}
            </section>
          </div>
        </aside>
      </div>

      {/* ======== 3) 版本改动 ======== */}
      <section className="rounded-xl border border-base-700 bg-base-900 p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold text-base-100">
            <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
            版本改动
          </h2>
          <span className="text-xs text-base-400">蓝帖 / 热修追踪</span>
        </div>
        {patchNotes.length > 0 ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2">
            {patchNotes.map((note) => (
              <li
                key={note.id}
                className="rounded-lg border border-base-700 border-l-2 border-l-accent-500 bg-base-800 p-4 transition-colors hover:border-base-600"
              >
                <div className="flex items-center justify-between gap-3 text-xs text-base-400">
                  <time>{formatDate(note.date)}</time>
                  <span className="rounded bg-base-700 px-1.5 py-0.5">
                    {note.source}
                  </span>
                </div>
                <a
                  href={note.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 block font-medium text-base-100 transition-colors hover:text-accent-400"
                >
                  {note.title}
                </a>
                {note.summary && (
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-base-400">
                    {note.summary}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-base-600 bg-base-800/50 px-4 py-8 text-center text-sm text-base-400">
            暂无收录的版本改动
          </p>
        )}
      </section>

      {/* ======== 4) 社区精华 ======== */}
      <section className="rounded-xl border border-base-700 bg-base-900 p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold text-base-100">
            <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
            社区精华
          </h2>
          <span className="text-xs text-base-400">NGA 精选讨论</span>
        </div>
        {ngaThreads.length > 0 ? (
          <ul className="mt-5 divide-y divide-base-700">
            {ngaThreads.map((thread) => (
              <li key={thread.id}>
                <a
                  href={thread.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                >
                  <span className="min-w-0 font-medium text-base-200 transition-colors group-hover:text-accent-400">
                    {thread.title}
                  </span>
                  <span className="shrink-0 text-xs text-base-400">
                    {thread.author}
                    {thread.date && ` · ${formatDate(thread.date)}`}
                  </span>
                </a>
                {thread.digest && (
                  <p className="-mt-1 pb-3 text-sm text-base-400 line-clamp-2">
                    {thread.digest}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-base-600 bg-base-800/50 px-4 py-8 text-center text-sm text-base-400">
            暂无收录的社区精华帖
          </p>
        )}
      </section>

      {/* ======== 5) 推荐视频 ======== */}
      <section className="rounded-xl border border-base-700 bg-base-900 p-6 sm:p-8">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-bold text-base-100">
            <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
            推荐视频
          </h2>
          <span className="text-xs text-base-400">B 站最新攻略视频</span>
        </div>
        {videos.length > 0 ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video) => (
              <li key={video.bvid}>
                <a
                  href={video.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block overflow-hidden rounded-lg border border-base-700 bg-base-800 transition-colors hover:border-base-600"
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-base-950">
                    {video.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={video.cover}
                        alt={video.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-base-400">
                        暂无封面
                      </div>
                    )}
                    {formatDuration(video.duration) && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-xs text-base-200">
                        {formatDuration(video.duration)}
                      </span>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-base-200 transition-colors group-hover:text-accent-400">
                      {video.title}
                    </p>
                    <p className="mt-1.5 text-xs text-base-400">
                      {video.upName}
                      {video.date && ` · ${formatDate(video.date)}`}
                    </p>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-base-600 bg-base-800/50 px-4 py-8 text-center text-sm text-base-400">
            暂无收录的推荐视频
          </p>
        )}
      </section>

      {/* ======== 7) 相关专精推荐 ======== */}
      {siblings.length > 0 && (
        <section className="rounded-xl border border-base-700 bg-base-900 p-6 sm:p-8">
          <h2 className="text-xl font-bold text-base-100">
            <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
            {className}其他专精
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {siblings.map((sib) => (
              <li key={sib.slug}>
                <Link
                  href={`/specs/${sib.slug}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-base-700 bg-base-800 px-4 py-3 transition-colors hover:border-base-600 hover:bg-base-700"
                >
                  <span className="flex min-w-0 items-center gap-2.5 font-medium text-base-200">
                    <ClassIcon
                      src={specIconBySlug[sib.slug] ?? null}
                      color={classColor}
                      alt={sib.frontmatter.title}
                      size={26}
                    />
                    <span className="truncate">{sib.frontmatter.title}</span>
                  </span>
                  <span className="flex items-center gap-2 text-xs text-base-400">
                    <span className="rounded bg-base-700 px-1.5 py-0.5">
                      {roleLabel(sib.frontmatter.role)}
                    </span>
                    <span aria-hidden="true">→</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* 划线评论由 layout 全局挂载（components/HighlightCommentsGlobal） */}
    </div>
  );
}
