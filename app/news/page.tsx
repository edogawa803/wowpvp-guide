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

/** 聚合数据文件的最新修改时间（YYYY-MM-DD HH:mm），文件缺失返回 null */
function aggregationMtime(): string | null {
  let latest = 0;
  for (const f of ["patch-notes.json", "nga-threads.json", "bilibili-videos.json"]) {
    try {
      const st = fs.statSync(path.join(process.cwd(), "data", "aggregation", f));
      if (st.mtimeMs > latest) latest = st.mtimeMs;
    } catch {
      /* ignore */
    }
  }
  if (!latest) return null;
  const d = new Date(latest);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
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
  // exwind 只展示最近 4 条；NGA 精华帖展示最近 3 条
  const patchNotes = readArray<PatchNote>("data/aggregation/patch-notes.json").slice(0, 4);
  const ngaThreads = readArray<NgaThread>("data/aggregation/nga-threads.json").slice(0, 3);
  const biliVideos = readArray<BiliVideo>("data/aggregation/bilibili-videos.json");
  const nameMap = buildSpecNameMap();

  // B站：按 UP 主分组，每位 UP 主取最近 3 个视频
  const biliGroups: { upName: string; videos: BiliVideo[] }[] = [];
  const byUp = new Map<string, BiliVideo[]>();
  for (const v of biliVideos) {
    const key = v.upName || "未知UP主";
    if (!byUp.has(key)) byUp.set(key, []);
    byUp.get(key)!.push(v);
  }
  for (const [upName, videos] of byUp) {
    videos.sort((a, b) => (a.date < b.date ? 1 : -1));
    biliGroups.push({ upName, videos: videos.slice(0, 3) });
  }
  // UP 组按各自最新视频日期排序
  biliGroups.sort((a, b) =>
    (a.videos[0]?.date || "") < (b.videos[0]?.date || "") ? 1 : -1
  );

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
          {aggregationMtime() && (
            <span className="rounded-full border border-base-700 bg-base-900 px-3 py-1 text-base-300">
              数据更新时间：
              <span className="text-accent-400">{aggregationMtime()}</span>
            </span>
          )}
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
          desc="来自 exwind 的蓝帖与热修，展示最近 4 条并自动标记相关专精。"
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
          desc="刀锋山竞技场版块最近 3 篇精华帖，按判定起始日期筛选。"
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

      {/* 分区三：B站 UP 主更新（每位 UP 主最近 3 个视频） */}
      <section className="space-y-6">
        <SectionHeader
          title="B站 UP 主更新"
          desc="关注 UP 主的最新 PVP 视频，每位展示最近 3 个。"
        />
        {biliGroups.length === 0 ? (
          <EmptyHint />
        ) : (
          biliGroups.map((group) => (
            <div key={group.upName} className="space-y-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-base-100">
                <span className="inline-block h-3.5 w-1 rounded-full bg-accent-500" />
                {group.upName}
              </h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.videos.map((video) => (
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
                      <h4 className="line-clamp-2 text-sm font-semibold text-base-100 transition-colors group-hover:text-accent-400">
                        {video.title}
                      </h4>
                      <div className="flex items-center justify-between text-xs text-base-400">
                        <span className="text-accent-400">{video.upName}</span>
                        <time>{video.date}</time>
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
