import Link from "next/link";
import { getClasses, getSpecUpdatedMap } from "@/lib/content";
import ClassCard from "@/components/ClassCard";
import ClassIcon from "@/components/ClassIcon";
import { classIconById } from "@/components/icons-manifest";

export default function HomePage() {
  const classes = getClasses();
  const specCount = classes.reduce((n, c) => n + (c.specs?.length ?? 0), 0);
  const updatedMap = getSpecUpdatedMap();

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
              updatedMap={updatedMap}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
