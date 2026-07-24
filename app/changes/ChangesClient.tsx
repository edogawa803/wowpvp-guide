"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { PtrChangeRow } from "./page";

interface ClassInfo {
  id: string;
  name: string;
  color: string;
}

interface Props {
  classes: ClassInfo[];
  dates: string[];
  general: PtrChangeRow | null;
  rows: PtrChangeRow[];
  changeTotal: number;
}

/** 单条改动时间线（按日期倒序，保留原文换行） */
function ChangeTimeline({
  row,
  dates,
}: {
  row: PtrChangeRow;
  dates: string[];
}) {
  const dateOrder = useMemo(
    () => new Map(dates.map((d, i) => [d, i])),
    [dates]
  );
  const sorted = useMemo(
    () =>
      [...row.changes].sort(
        (a, b) => (dateOrder.get(b.date) ?? -1) - (dateOrder.get(a.date) ?? -1)
      ),
    [row.changes, dateOrder]
  );

  return (
    <ol className="relative space-y-4 border-l border-base-700 pl-4">
      {sorted.map((change) => (
        <li key={change.date} className="relative">
          {/* 时间线圆点 */}
          <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-accent-500/60 bg-base-900" />
          <div className="space-y-1.5">
            <span className="inline-block rounded-full border border-accent-500/40 bg-accent-500/10 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-accent-400">
              {change.date}
            </span>
            <p className="text-sm leading-relaxed whitespace-pre-line text-base-300">
              {change.content}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** 通用PVP卡片（置顶，琥珀色边框突出） */
function GeneralCard({
  row,
  dates,
}: {
  row: PtrChangeRow;
  dates: string[];
}) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-accent-400">
        <span className="inline-block h-3.5 w-3.5 rounded-sm bg-accent-500" />
        通用PVP改动
        <span className="text-xs font-normal text-base-400">
          {row.changes.length} 条 · 影响所有专精
        </span>
      </h2>
      <div className="rounded-lg border-2 border-accent-500/50 bg-accent-500/5 p-4 sm:p-5">
        <ChangeTimeline row={row} dates={dates} />
      </div>
    </section>
  );
}

export default function ChangesClient({
  classes,
  dates,
  general,
  rows,
  changeTotal,
}: Props) {
  const [activeClass, setActiveClass] = useState<string>("all");

  const colorMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.color])),
    [classes]
  );

  const visibleRows = useMemo(
    () =>
      activeClass === "all"
        ? rows
        : rows.filter((r) => r.classId === activeClass),
    [rows, activeClass]
  );

  /** 按职业分组，保持 classes 传入顺序；空内容专精已在导入时剔除 */
  const byClass = useMemo(() => {
    const result: { cls: ClassInfo; specs: PtrChangeRow[] }[] = [];
    for (const cls of classes) {
      const specs = visibleRows.filter((r) => r.classId === cls.id);
      if (specs.length > 0) result.push({ cls, specs });
    }
    return result;
  }, [classes, visibleRows]);

  /** 当前筛选下仍有改动的职业 id 集合（用于置灰无数据职业） */
  const classIdsWithData = useMemo(
    () => new Set(rows.map((r) => r.classId)),
    [rows]
  );

  return (
    <div className="space-y-8">
      {/* 通用PVP卡片置顶 */}
      {general && <GeneralCard row={general} dates={dates} />}

      {/* 职业筛选器：全部 + 13 职业，小屏横向滚动（与技能一览页一致） */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <div className="flex gap-2 sm:flex-wrap">
          <button
            type="button"
            onClick={() => setActiveClass("all")}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
              activeClass === "all"
                ? "border-accent-400/60 bg-accent-500/15 text-accent-400"
                : "border-base-700 bg-base-900 text-base-300 hover:border-base-600 hover:text-base-100"
            }`}
          >
            全部职业
          </button>
          {classes.map((cls) => {
            const active = activeClass === cls.id;
            const hasData = classIdsWithData.has(cls.id);
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setActiveClass(active ? "all" : cls.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? "bg-base-800"
                    : "border-base-700 bg-base-900 text-base-300 hover:border-base-600 hover:text-base-100"
                } ${!hasData && !active ? "opacity-45" : ""}`}
                style={
                  active
                    ? { borderColor: cls.color, color: cls.color }
                    : undefined
                }
              >
                {cls.name}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-base-400">
        当前显示 {visibleRows.length} 个有改动的专精
        {activeClass === "all" ? `（全站共 ${changeTotal} 条改动）` : ""}
        ，未列出的专精在 PTR 周期内暂无改动记录。
      </p>

      {/* 按职业分组的改动卡片 */}
      {byClass.map(({ cls, specs }) => (
        <section key={cls.id} className="space-y-4">
          <h2
            className="flex items-center gap-2 text-lg font-bold"
            style={{ color: cls.color }}
          >
            <span
              className="inline-block h-3.5 w-3.5 rounded-sm"
              style={{ backgroundColor: cls.color }}
            />
            {cls.name}
            <span className="text-xs font-normal text-base-400">
              {specs.length} 个专精有改动
            </span>
          </h2>

          <div className="space-y-4">
            {specs.map((spec) => (
              <div
                key={spec.specSlug}
                className="overflow-hidden rounded-lg border border-base-700 bg-base-900"
              >
                {/* 专精表头 */}
                <div className="flex items-center justify-between border-b border-base-700 bg-base-800/60 px-4 py-2.5">
                  <Link
                    href={`/specs/${spec.specSlug}`}
                    className="text-sm font-semibold transition-colors hover:text-accent-400"
                    style={{ color: colorMap.get(spec.classId) }}
                  >
                    {spec.specName}
                  </Link>
                  <span className="text-xs text-base-400">
                    {spec.changes.length} 次改动
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <ChangeTimeline row={spec} dates={dates} />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {byClass.length === 0 && (
        <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
          该职业在当前 PTR 周期内暂无改动记录。
        </div>
      )}
    </div>
  );
}
