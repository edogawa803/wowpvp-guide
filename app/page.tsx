import Link from "next/link";
import { getClasses, getAllGuides } from "@/lib/content";
import ClassCard from "@/components/ClassCard";
import ClassIcon from "@/components/ClassIcon";
import { classIconById } from "@/components/icons-manifest";

/** 通用攻略入口的展示文案（按 slug 匹配，缺失时回退到 frontmatter 标题） */
const GUIDE_CARDS: Record<string, { label: string; desc: string }> = {
  "pvp-gearing": {
    label: "装备获取",
    desc: "征服点数装备获取路线、属性优先级与毕业配装思路。",
  },
  "tier-list": {
    label: "强度排行",
    desc: "当前赛季各专精梯度参考，理性看待强度，拒绝焦虑。",
  },
  "race-choice": {
    label: "种族选择",
    desc: "种族技能对 PVP 的实际影响与选择建议。",
  },
  "useful-websites": {
    label: "常用网站",
    desc: "天梯、天赋、配装与数据查询的实用站点合集。",
  },
};

export default function HomePage() {
  const classes = getClasses();
  const guides = getAllGuides();
  const specCount = classes.reduce((n, c) => n + (c.specs?.length ?? 0), 0);

  return (
    <div className="space-y-14">
      {/* ============ Hero ============ */}
      <section className="rounded-xl border border-base-700 bg-base-900 px-6 py-12 text-center sm:py-16">
        <p className="inline-flex items-center gap-2 rounded-full border border-accent-600/40 bg-accent-600/10 px-4 py-1 text-xs font-medium tracking-widest text-accent-300">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
          12.1 至暗之夜 · 第 2 赛季
        </p>
        <h1 className="mt-6 text-3xl font-bold tracking-wide text-base-100 sm:text-4xl">
          魔兽世界<span className="text-accent-400">PVP</span>竞技场指南
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-base-400 sm:text-base">
          中文魔兽世界 PVP 攻略站：覆盖 {classes.length} 个职业、{specCount}{" "}
          个专精的完整指南，并聚合蓝帖职业改动、NGA 精华帖与 B 站教学视频。
        </p>
        {/* 13 职业官方图标带：职业色圆环，悬停提示职业名 */}
        <ul className="mt-8 flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
          {classes.map((cls) => (
            <li key={cls.id}>
              <Link
                href={`/classes#${cls.id}`}
                title={cls.name}
                aria-label={cls.name}
                className="block opacity-80 transition hover:scale-110 hover:opacity-100"
              >
                <ClassIcon
                  src={classIconById[cls.id] ?? null}
                  color={cls.color}
                  alt={cls.name}
                  size={36}
                />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/classes"
            className="rounded-md bg-accent-600 px-5 py-2.5 text-sm font-semibold text-base-950 transition-colors hover:bg-accent-500"
          >
            浏览职业攻略
          </Link>
          <Link
            href="/news"
            className="rounded-md border border-base-600 px-5 py-2.5 text-sm font-semibold text-base-200 transition-colors hover:border-accent-600/60 hover:text-accent-300"
          >
            查看资讯聚合
          </Link>
        </div>
      </section>

      {/* ============ 职业专精导航 ============ */}
      <section>
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="border-l-3 border-accent-500 pl-3 text-xl font-bold text-base-100">
              职业攻略
            </h2>
            <p className="mt-2 pl-3 text-sm text-base-400">
              按职业选择你的专精，查看天赋、配装、手法与对局思路。
            </p>
          </div>
          <Link
            href="/classes"
            className="hidden shrink-0 text-sm text-accent-400 transition-colors hover:text-accent-300 sm:block"
          >
            全部职业 →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((cls) => (
            <ClassCard
              key={cls.id}
              id={cls.id}
              name={cls.name}
              color={cls.color}
              specs={cls.specs}
            />
          ))}
        </div>
      </section>

      {/* ============ 通用攻略入口 ============ */}
      <section>
        <h2 className="mb-6 border-l-3 border-accent-500 pl-3 text-xl font-bold text-base-100">
          通用攻略
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {guides.map((guide) => {
            const meta = GUIDE_CARDS[guide.slug];
            return (
              <Link
                key={guide.slug}
                href={`/guides/${guide.slug}`}
                className="group rounded-lg border border-base-700 bg-base-900 p-5 transition-colors hover:border-accent-600/50"
              >
                <h3 className="font-semibold text-base-100 transition-colors group-hover:text-accent-300">
                  {meta?.label ?? guide.frontmatter.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-base-400">
                  {meta?.desc ?? guide.frontmatter.title}
                </p>
                <p className="mt-4 text-xs text-accent-400 opacity-0 transition-opacity group-hover:opacity-100">
                  阅读全文 →
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ============ 资讯聚合入口 ============ */}
      <section>
        <Link
          href="/news"
          className="group flex flex-col gap-4 rounded-xl border border-base-700 bg-base-900 p-6 transition-colors hover:border-accent-600/50 sm:flex-row sm:items-center sm:justify-between sm:p-8"
        >
          <div>
            <h2 className="text-xl font-bold text-base-100 transition-colors group-hover:text-accent-300">
              资讯聚合
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-base-400">
              汇总官方蓝帖职业改动、NGA 精华帖与 B 站 PVP
              教学视频，第一时间掌握赛季环境变化。
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 text-xs text-base-300">
            <span className="rounded-full border border-base-600 px-3 py-1">
              蓝帖改动
            </span>
            <span className="rounded-full border border-base-600 px-3 py-1">
              NGA 精华
            </span>
            <span className="rounded-full border border-base-600 px-3 py-1">
              B 站视频
            </span>
            <span className="rounded-full bg-accent-600/15 px-3 py-1 font-medium text-accent-300 transition-colors group-hover:bg-accent-600/25">
              进入 →
            </span>
          </div>
        </Link>
      </section>
    </div>
  );
}
