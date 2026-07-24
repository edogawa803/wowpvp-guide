"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { SkillCategory, SpecSkillGroup } from "./page";

interface ClassInfo {
  id: string;
  name: string;
  color: string;
}

interface Props {
  classes: ClassInfo[];
  groups: SpecSkillGroup[];
}

/** 由数据推导类别列（保持首个专精的类别顺序，并合并 hint） */
function deriveCategories(groups: SpecSkillGroup[]): SkillCategory[] {
  const result: SkillCategory[] = [];
  const seen = new Map<string, SkillCategory>();
  for (const g of groups) {
    for (const cat of g.categories) {
      const existing = seen.get(cat.name);
      if (!existing) {
        const entry = { name: cat.name, hint: cat.hint, skills: [] };
        seen.set(cat.name, entry);
        result.push(entry);
      } else if (!existing.hint && cat.hint) {
        existing.hint = cat.hint;
      }
    }
  }
  return result;
}

function skillsOf(spec: SpecSkillGroup, catName: string) {
  return spec.categories.find((c) => c.name === catName)?.skills ?? [];
}

export default function SkillsTableClient({ classes, groups }: Props) {
  const [activeClass, setActiveClass] = useState<string>("all");

  const colorMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.color])),
    [classes]
  );

  const categories = useMemo(() => deriveCategories(groups), [groups]);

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

      {/* 按职业分组的矩阵表：行=专精，列=技能类别 */}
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

          <div className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1200px] table-fixed text-sm">
                <thead>
                  <tr className="border-b border-base-700 bg-base-800/60 text-left text-xs text-base-400">
                    <th className="w-32 px-4 py-2.5 font-medium">专精</th>
                    {categories.map((cat) => (
                      <th
                        key={cat.name}
                        className="px-3 py-2.5 font-medium whitespace-nowrap"
                        title={cat.hint || undefined}
                      >
                        {cat.name}
                        {cat.hint && (
                          <span className="ml-1 cursor-help text-base-600">
                            ⓘ
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {specs.map((spec) => (
                    <tr
                      key={spec.specSlug}
                      className="border-b border-base-800 align-top last:border-0 hover:bg-base-800/30"
                    >
                      <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">
                        <Link
                          href={`/specs/${spec.specSlug}`}
                          className="transition-colors hover:text-accent-400"
                          style={{ color: colorMap.get(spec.classId) }}
                        >
                          {spec.specName}
                        </Link>
                      </th>
                      {categories.map((cat) => {
                        const skills = skillsOf(spec, cat.name);
                        return (
                          <td
                            key={cat.name}
                            className="px-3 py-3 text-xs leading-relaxed"
                          >
                            {skills.length === 0 ? (
                              <span className="text-base-600">—</span>
                            ) : (
                              <ul className="space-y-1">
                                {skills.map((skill, i) => (
                                  <li
                                    key={`${spec.specSlug}-${cat.name}-${i}`}
                                    className="text-base-300"
                                  >
                                    {skill.text}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
