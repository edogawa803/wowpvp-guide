"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { SkillType, SpecSkillGroup } from "./page";

interface ClassInfo {
  id: string;
  name: string;
  color: string;
}

interface Props {
  classes: ClassInfo[];
  groups: SpecSkillGroup[];
}

/** 技能类型徽章配色（暗色暖调，低饱和，不使用蓝紫渐变） */
const TYPE_BADGE: Record<SkillType, string> = {
  爆发: "border-accent-500/40 bg-accent-500/10 text-accent-400",
  控制: "border-rose-400/40 bg-rose-400/10 text-rose-300",
  减伤: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  驱散: "border-teal-400/40 bg-teal-400/10 text-teal-300",
  打断: "border-red-400/40 bg-red-400/10 text-red-300",
  位移: "border-sky-400/40 bg-sky-400/10 text-sky-300",
  其他: "border-base-600 bg-base-800 text-base-300",
};

function TypeBadge({ type }: { type: SkillType }) {
  const cls = TYPE_BADGE[type] ?? TYPE_BADGE["其他"];
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${cls}`}
    >
      {type}
    </span>
  );
}

export default function SkillsTableClient({ classes, groups }: Props) {
  const [activeClass, setActiveClass] = useState<string>("all");

  const colorMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.color])),
    [classes]
  );

  const visibleGroups = useMemo(
    () =>
      activeClass === "all"
        ? groups
        : groups.filter((g) => g.classId === activeClass),
    [groups, activeClass]
  );

  /** 按职业分组，保持 classes 传入顺序 */
  const byClass = useMemo(() => {
    const result: { cls: ClassInfo; specs: SpecSkillGroup[] }[] = [];
    for (const cls of classes) {
      const specs = visibleGroups.filter((g) => g.classId === cls.id);
      if (specs.length > 0) result.push({ cls, specs });
    }
    return result;
  }, [classes, visibleGroups]);

  return (
    <div className="space-y-8">
      {/* 职业筛选器：全部 + 13 职业，小屏横向滚动 */}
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
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => setActiveClass(active ? "all" : cls.id)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors ${
                  active
                    ? "bg-base-800"
                    : "border-base-700 bg-base-900 text-base-300 hover:border-base-600 hover:text-base-100"
                }`}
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

      {/* 按职业分组的技能表 */}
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
              {specs.length} 个专精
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
                    {spec.skills.length} 个关键技能
                  </span>
                </div>

                {/* 技能表 */}
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-base-700 text-left text-xs text-base-400">
                        <th className="px-4 py-2 font-medium">技能</th>
                        <th className="px-4 py-2 font-medium">类型</th>
                        <th className="px-4 py-2 font-medium">冷却</th>
                        <th className="px-4 py-2 font-medium">备注</th>
                      </tr>
                    </thead>
                    <tbody>
                      {spec.skills.map((skill, i) => (
                        <tr
                          key={`${spec.specSlug}-${skill.name}-${i}`}
                          className="border-b border-base-800 last:border-0 hover:bg-base-800/40"
                        >
                          <td className="px-4 py-2.5 font-medium whitespace-nowrap text-base-100">
                            {skill.name}
                          </td>
                          <td className="px-4 py-2.5">
                            <TypeBadge type={skill.type} />
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap text-base-300">
                            {skill.cd}
                          </td>
                          <td className="px-4 py-2.5 text-xs leading-relaxed text-base-400">
                            {skill.note}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
