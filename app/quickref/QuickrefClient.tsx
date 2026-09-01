"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import type { QuickrefData, QuickrefSkill, QuickrefSpec } from "@/lib/quickref";

interface SpecInfo {
  slug: string;
  name: string;
}

interface ClassInfo {
  id: string;
  name: string;
  color: string;
  specs: SpecInfo[];
}

interface Props {
  classes: ClassInfo[];
  data: QuickrefData;
}

/** 分类筛选键：name|source（t1/t2 存在同名分类，如「打断」） */
function catKey(source: "t1" | "t2", name: string) {
  return `${source}|${name}`;
}

const SOURCE_LABEL: Record<"t1" | "t2", string> = {
  t1: "关键技能",
  t2: "驱散与拆火应对",
};

/** 技能文本渲染：行首技能名包上 data-spell-id 锚点（全局 SpellTooltips 悬停卡片） */
function SkillText({ skill }: { skill: QuickrefSkill }) {
  const spells = skill.spells;
  if (!spells || spells.length === 0) return <>{skill.text}</>;
  const parts: ReactNode[] = [];
  let last = 0;
  spells.forEach((sp, i) => {
    if (sp.start > last) parts.push(skill.text.slice(last, sp.start));
    parts.push(
      <span key={i} data-spell-id={sp.id} className="spell-tip">
        {skill.text.slice(sp.start, sp.end)}
      </span>
    );
    last = sp.end;
  });
  if (last < skill.text.length) parts.push(skill.text.slice(last));
  return <>{parts}</>;
}

export default function QuickrefClient({ classes, data }: Props) {
  const specMap = useMemo(
    () => new Map(data.specs.map((s) => [s.specSlug, s])),
    [data.specs]
  );
  const firstSlug = classes[0]?.specs[0]?.slug ?? "";
  const [activeSpec, setActiveSpec] = useState<string>(firstSlug);
  /** 选中的分类键；默认空 = 不显示任何分类 */
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const spec: QuickrefSpec | undefined = specMap.get(activeSpec);
  const colorMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.color])),
    [classes]
  );
  const activeColor = spec ? colorMap.get(spec.classId) : undefined;

  const allKeys = useMemo(
    () => (spec?.categories ?? []).map((c) => catKey(c.source, c.name)),
    [spec]
  );

  const visibleCategories = useMemo(() => {
    if (!spec) return [];
    return spec.categories.filter((c) => selected.has(catKey(c.source, c.name)));
  }, [spec, selected]);

  const toggleCat = (key: string) => {
    setSelected((prev) => {
      const base = new Set(prev);
      if (base.has(key)) base.delete(key);
      else base.add(key);
      return base;
    });
  };

  const pickSpec = (slug: string) => {
    setActiveSpec(slug);
    setSelected(new Set());
  };

  return (
    <div className="space-y-8">
      {/* 专精选择器：按职业分组 + 职业色 */}
      <div className="space-y-3">
        {classes.map((cls) => (
          <div key={cls.id} className="flex flex-wrap items-center gap-2">
            <span
              className="w-20 shrink-0 text-sm font-semibold"
              style={{ color: cls.color }}
            >
              {cls.name}
            </span>
            <div className="flex flex-wrap gap-2">
              {cls.specs.map((s) => {
                const active = activeSpec === s.slug;
                return (
                  <button
                    key={s.slug}
                    type="button"
                    onClick={() => pickSpec(s.slug)}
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
                    {s.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {spec && (
        <div className="space-y-6">
          {/* 当前专精标题 + 攻略链接 */}
          <div className="flex flex-wrap items-center gap-3">
            <h2
              className="flex items-center gap-2 text-xl font-bold"
              style={{ color: activeColor }}
            >
              <span
                className="inline-block h-3.5 w-3.5 rounded-sm"
                style={{ backgroundColor: activeColor }}
              />
              {spec.specName}
            </h2>
            <Link
              href={`/specs/${spec.specSlug}`}
              className="text-xs text-base-400 transition-colors hover:text-accent-400"
            >
              查看攻略 →
            </Link>
          </div>

          {/* 分类多选筛选器 */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelected((prev) =>
                    prev.size === allKeys.length ? new Set() : new Set(allKeys)
                  )
                }
                className={`shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors ${
                  allKeys.length > 0 && selected.size === allKeys.length
                    ? "border-accent-400/60 bg-accent-500/15 text-accent-400"
                    : "border-base-700 bg-base-900 text-base-300 hover:border-base-600 hover:text-base-100"
                }`}
              >
                全部分类
              </button>
              {(["t1", "t2"] as const).map((src) => {
                const cats = spec.categories.filter((c) => c.source === src);
                if (cats.length === 0) return null;
                return cats.map((c) => {
                  const key = catKey(c.source, c.name);
                  const active = selected.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleCat(key)}
                      className={`shrink-0 rounded-full border px-3 py-1 text-xs whitespace-nowrap transition-colors ${
                        active
                          ? "border-accent-400/60 bg-accent-500/15 text-accent-400"
                          : "border-base-700 bg-base-900 text-base-500 hover:border-base-600 hover:text-base-100"
                      }`}
                    >
                      {c.name}
                    </button>
                  );
                });
              })}
            </div>
          </div>

          {/* 分类条目：按来源分两组 */}
          {(["t1", "t2"] as const).map((src) => {
            const cats = visibleCategories.filter((c) => c.source === src);
            if (cats.length === 0) return null;
            return (
              <section key={src} className="space-y-4">
                <h3 className="text-lg font-bold text-base-100">
                  <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
                  {SOURCE_LABEL[src]}一览
                </h3>
                <div className="grid gap-4 lg:grid-cols-2">
                  {cats.map((c) => (
                    <div
                      key={catKey(c.source, c.name)}
                      className="overflow-hidden rounded-lg border border-base-700 bg-base-900"
                    >
                      <div className="border-b border-base-700 bg-base-800/60 px-4 py-2.5">
                        <span
                          className="text-sm font-semibold"
                          style={activeColor ? { color: activeColor } : undefined}
                        >
                          {c.name}
                        </span>
                        {c.hint && (
                          <p className="mt-1 text-[11px] leading-relaxed text-base-500">
                            {c.hint}
                          </p>
                        )}
                      </div>
                      <div className="p-4 sm:p-5">
                        <ul className="list-disc space-y-2 pl-5 marker:text-accent-500">
                          {c.skills.map((s, i) => (
                            <li
                              key={i}
                              className="text-sm leading-relaxed text-base-300"
                            >
                              {s.label && (
                                <span className="mr-1.5 inline-block rounded border border-base-600 bg-base-800 px-1.5 py-0.5 align-middle text-[11px] text-base-400">
                                  {s.label}
                                </span>
                              )}
                              <SkillText skill={s} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}

          {visibleCategories.length === 0 && (
            <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
              请勾选上方分类，查看对应技能内容
            </div>
          )}
        </div>
      )}
    </div>
  );
}
