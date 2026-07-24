import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "资讯聚合",
  description:
    "魔兽世界 PVP 资讯聚合：职业版本改动、NGA 刀锋山精华帖与 B站 UP 主更新。",
};

/* ================= 数据契约 ================= */

interface PatchNote {
  id: string;
  date: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  specIds: string[];
}

interface NgaThread {
  id: string;
  title: string;
  url: string;
  author: string;
  date: string;
  digest: string;
  specIds: string[];
}

interface BiliVideo {
  bvid: string;
  title: string;
  url: string;
  cover: string;
  upName: string;
  mid: number | null;
  date: string;
  duration: string;
}

interface AdminConfig {
  currentSeason?: string;
  ngaCutoffDate?: string;
}

/* ================= 容错读取 ================= */

function readJsonSafe<T>(relPath: string, fallback: T): T {
  try {
    const filePath = path.join(process.cwd(), relPath);
    if (!fs.existsSync(filePath)) return fallback;
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, "utf8"));
    return (parsed as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function readArray<T>(relPath: string): T[] {
  const parsed = readJsonSafe<unknown>(relPath, []);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

interface ClassMeta {
  id: string;
  name: string;
  specs: { specId: string; slug: string; name: string; role: string }[];
}

/** slug → 专精中文名（聚合数据 specIds 存的是 slug） */
function buildSpecNameMap(): Map<string, string> {
  const classes = readJsonSafe<ClassMeta[]>("content/meta/classes.json", []);
  const map = new Map<string, string>();
  for (const cls of classes) {
    for (const spec of cls.specs || []) {
      map.set(spec.slug, spec.name);
    }
  }
  return map;
}

/* ================= 小组件 ================= */

function SectionHeader({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="space-y-1">
      <h2 className="text-xl font-bold text-base-100">
        <span className="text-accent-400">#</span> {title}
      </h2>
      <p className="text-sm text-base-400">{desc}</p>
    </div>
  );
}

function EmptyHint() {
  return (
    <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
      暂无数据，请运行{" "}
      <code className="rounded bg-base-800 px-1.5 py-0.5 text-accent-400">
        npm run aggregate
      </code>
    </div>
  );
}

function SpecBadges({
  specIds,
  nameMap,
}: {
  specIds: unknown;
  nameMap: Map<string, string>;
}) {
  if (!Array.isArray(specIds) || specIds.length === 0) return null;
  const names = specIds
    .filter((s): s is string => typeof s === "string")
    .map((s) => nameMap.get(s) ?? s);
  return (
    <div className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <span
          key={name}
          className="rounded-full border border-accent-500/30 bg-accent-500/10 px-2 py-0.5 text-xs text-accent-400"
        >
          {name}
        </span>
      ))}
    </div>
  );
}

/* ================= 页面 ================= */

export default function NewsPage() {
  const config = readJsonSafe<AdminConfig>("data/admin-config.json", {});
  const patchNotes = readArray<PatchNote>("data/aggregation/patch-notes.json");
  const ngaThreads = readArray<NgaThread>("data/aggregation/nga-threads.json");
  const biliVideos = readArray<BiliVideo>("data/aggregation/bilibili-videos.json");
  const nameMap = buildSpecNameMap();

  return (
    <div className="space-y-10">
      {/* 页头：当前赛季与 NGA 判定起始日期 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          资讯<span className="text-accent-400">聚合</span>
        </h1>
        <p className="text-sm text-base-400">
          职业版本改动、NGA 刀锋山精华帖与 B站 UP 主更新，一站速览。
        </p>
        <div className="flex flex-wrap gap-3 text-xs">
          <span className="rounded-full border border-base-700 bg-base-900 px-3 py-1 text-base-300">
            当前赛季：
            <span className="text-accent-400">
              {config.currentSeason || "未配置"}
            </span>
          </span>
          <span className="rounded-full border border-base-700 bg-base-900 px-3 py-1 text-base-300">
            NGA 判定起始日期：
            <span className="text-accent-400">
              {config.ngaCutoffDate || "未配置"}
            </span>
          </span>
        </div>
        <Link
          href="/changes"
          className="group flex items-center justify-between rounded-lg border border-accent-600/40 bg-accent-600/10 px-4 py-3 transition-colors hover:border-accent-500 hover:bg-accent-600/20"
        >
          <span className="text-sm text-base-100">
            <span className="mr-2 inline-block rounded bg-accent-600/30 px-1.5 py-0.5 text-xs text-accent-300">
              PTR
            </span>
            PVP 近期改动（12.1 PTR 前瞻）—— 通用改动与各专精调整时间线
          </span>
          <span className="text-accent-400 transition-transform group-hover:translate-x-1">
            →
          </span>
        </Link>
      </header>

      {/* 分区一：职业版本改动 */}
      <section className="space-y-4">
        <SectionHeader
          title="职业版本改动"
          desc="来自 exwind 的蓝帖与热修，自动标记相关专精。"
        />
        {patchNotes.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {patchNotes.map((note) => (
              <a
                key={note.id}
                href={note.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col gap-3 rounded-lg border border-base-700 bg-base-900 p-5 transition-colors hover:border-accent-400/60 hover:bg-base-800"
              >
                <div className="flex items-center gap-2 text-xs text-base-400">
                  <time>{note.date}</time>
                  <span className="rounded bg-base-800 px-1.5 py-0.5 text-base-300">
                    {note.source}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-base-100 transition-colors group-hover:text-accent-400">
                  {note.title}
                </h3>
                {note.summary && (
                  <p className="flex-1 text-sm leading-relaxed text-base-300">
                    {note.summary}
                  </p>
                )}
                <SpecBadges specIds={note.specIds} nameMap={nameMap} />
                <span className="text-xs text-accent-400">阅读原文 →</span>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* 分区二：NGA 刀锋山精华帖 */}
      <section className="space-y-4">
        <SectionHeader
          title="NGA 刀锋山精华帖"
          desc="刀锋山竞技场版块精华讨论，按判定起始日期筛选。"
        />
        {ngaThreads.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="space-y-3">
            {ngaThreads.map((thread) => (
              <a
                key={thread.id}
                href={thread.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col gap-2 rounded-lg border border-base-700 bg-base-900 p-4 transition-colors hover:border-accent-400/60 hover:bg-base-800 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-base-100 transition-colors group-hover:text-accent-400">
                    {thread.title}
                  </h3>
                  {thread.digest && (
                    <p className="text-xs text-base-400">{thread.digest}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-3 text-xs text-base-400">
                  <span>{thread.author}</span>
                  <time>{thread.date}</time>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* 分区三：B站 UP 主更新 */}
      <section className="space-y-4">
        <SectionHeader
          title="B站 UP 主更新"
          desc="关注 UP 主的最新 PVP 视频。"
        />
        {biliVideos.length === 0 ? (
          <EmptyHint />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {biliVideos.map((video) => (
              <a
                key={video.bvid}
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group overflow-hidden rounded-lg border border-base-700 bg-base-900 transition-colors hover:border-accent-400/60 hover:bg-base-800"
              >
                {video.cover ? (
                  <div className="relative aspect-video w-full overflow-hidden bg-base-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={video.cover}
                      alt={video.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      referrerPolicy="no-referrer"
                    />
                    {video.duration && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 py-0.5 text-xs text-base-100">
                        {video.duration}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="flex aspect-video w-full items-center justify-center bg-base-800 text-sm text-base-400">
                    无封面
                  </div>
                )}
                <div className="space-y-2 p-4">
                  <h3 className="line-clamp-2 text-sm font-semibold text-base-100 transition-colors group-hover:text-accent-400">
                    {video.title}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-base-400">
                    <span className="text-accent-400">{video.upName}</span>
                    <time>{video.date}</time>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
