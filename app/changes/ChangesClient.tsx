"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type {
  ChangeItem,
  ChangeSection,
  ClassChanges,
  ClassChangesData,
  PvpClassChanges,
} from "@/lib/changes";

interface ClassInfo {
  id: string;
  name: string;
  color: string;
}

interface Props {
  classes: ClassInfo[];
  data: ClassChangesData;
}

/** 单条改动：正文 bullet + 可选开发者备注引用块 */
function Item({ item }: { item: ChangeItem }) {
  return (
    <li className="space-y-1.5">
      {item.text && (
        <p className="text-sm leading-relaxed text-base-300">{item.text}</p>
      )}
      {item.note && (
        <blockquote className="rounded-r-md border-l-2 border-accent-500/60 bg-base-800/60 px-3 py-2 text-xs leading-relaxed text-base-400">
          {item.note}
        </blockquote>
      )}
    </li>
  );
}

function ItemList({ items }: { items: ChangeItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="list-disc space-y-2.5 pl-5 marker:text-accent-500">
      {items.map((item, i) => (
        <Item key={i} item={item} />
      ))}
    </ul>
  );
}

/** 批次徽标（如 8月25日热修） */
function BatchBadge({ label }: { label: string }) {
  return (
    <span className="ml-2 rounded bg-accent-500/15 px-1.5 py-0.5 text-[10px] font-normal text-accent-300">
      {label}
    </span>
  );
}

function formatBatch(batch?: string): string | null {
  if (!batch) return null;
  const m = batch.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return batch;
  return `${Number(m[2])}月${Number(m[3])}日热修`;
}

/** 小节（专精/英雄天赋/战场等），含可选开发者备注与嵌套子节 */
function Section({
  section,
  color,
}: {
  section: ChangeSection;
  color?: string;
}) {
  const items = section.items ?? [];
  const subs = section.subsections ?? [];
  if (items.length === 0 && subs.length === 0 && !section.note) return null;
  return (
    <div className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
      <div className="border-b border-base-700 bg-base-800/60 px-4 py-2.5">
        <span
          className="text-sm font-semibold"
          style={color ? { color } : undefined}
        >
          {section.name}
        </span>
        {formatBatch(section.batch) && (
          <BatchBadge label={formatBatch(section.batch)!} />
        )}
        {section.specSlug && (
          <Link
            href={`/specs/${section.specSlug}`}
            className="ml-3 text-xs text-base-400 transition-colors hover:text-accent-400"
          >
            查看攻略 →
          </Link>
        )}
      </div>
      <div className="space-y-4 p-4 sm:p-5">
        {section.note && (
          <blockquote className="rounded-r-md border-l-2 border-accent-500/60 bg-base-800/60 px-3 py-2 text-xs leading-relaxed text-base-400">
            {section.note}
          </blockquote>
        )}
        <ItemList items={items} />
        {subs.map((sub, i) => (
          <div key={i} className="space-y-2.5 border-t border-base-800 pt-3">
            <p className="text-xs font-semibold tracking-wide text-base-200">
              {sub.name}
            </p>
            {sub.note && (
              <blockquote className="rounded-r-md border-l-2 border-accent-500/60 bg-base-800/60 px-3 py-2 text-xs leading-relaxed text-base-400">
                {sub.note}
              </blockquote>
            )}
            <ItemList items={sub.items ?? []} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ChangesClient({ classes, data }: Props) {
  const [activeClass, setActiveClass] = useState<string>("all");

  const colorMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c.color])),
    [classes]
  );

  const visibleClasses: ClassChanges[] = useMemo(
    () =>
      activeClass === "all"
        ? (data.classes ?? [])
        : (data.classes ?? []).filter((c) => c.classId === activeClass),
    [data.classes, activeClass]
  );

  const visiblePvpClasses: PvpClassChanges[] = useMemo(
    () =>
      activeClass === "all"
        ? (data.pvp?.classes ?? [])
        : (data.pvp?.classes ?? []).filter(
            (c) => c.classId === activeClass
          ),
    [data.pvp?.classes, activeClass]
  );

  const classIdsWithData = useMemo(() => {
    const ids = new Set<string>();
    for (const c of data.classes ?? []) ids.add(c.classId);
    for (const c of data.pvp?.classes ?? []) ids.add(c.classId);
    return ids;
  }, [data]);

  return (
    <div className="space-y-10">
      {/* 职业筛选器 */}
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

      {/* ======== 第一部分：通用改动（全职业通用 + PVP 通用） ======== */}
      {activeClass === "all" &&
        ((data.classGeneral ?? []).length > 0 ||
          (data.pvp?.general ?? []).length > 0 ||
          (data.pvp?.sections ?? []).length > 0) && (
          <div className="space-y-6">
            <h2 className="text-xl font-bold text-base-100">
              <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
              通用改动
            </h2>

            {(data.classGeneral ?? []).length > 0 && (
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-lg font-bold text-accent-400">
                  <span className="inline-block h-3.5 w-3.5 rounded-sm bg-accent-500" />
                  全职业通用
                </h3>
                <div className="rounded-lg border-2 border-accent-500/50 bg-accent-500/5 p-4 sm:p-5">
                  <ItemList items={data.classGeneral ?? []} />
                </div>
              </section>
            )}

            {(data.pvp?.general ?? []).length > 0 && (
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-lg font-bold text-accent-400">
                  <span className="inline-block h-3.5 w-3.5 rounded-sm bg-accent-500" />
                  PVP 通用
                </h3>
                <div className="rounded-lg border-2 border-accent-500/50 bg-accent-500/5 p-4 sm:p-5">
                  <ItemList items={data.pvp?.general ?? []} />
                </div>
              </section>
            )}

            {(data.pvp?.sections ?? []).map((section, i) => (
              <Section key={i} section={section} />
            ))}
          </div>
        )}

      {/* ======== 第二部分：职业改动 ======== */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-base-100">
          <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
          职业改动
        </h2>

        {visibleClasses.map((cls) => {
          const color = colorMap.get(cls.classId);
          return (
            <section key={cls.classId} className="space-y-4">
              <h3
                className="flex items-center gap-2 text-lg font-bold"
                style={{ color }}
              >
                <span
                  className="inline-block h-3.5 w-3.5 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                {cls.className}
              </h3>
              <div className="space-y-4">
                {(cls.general ?? []).length > 0 && (
                  <div className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
                    <div className="border-b border-base-700 bg-base-800/60 px-4 py-2.5">
                      <span
                        className="text-sm font-semibold"
                        style={{ color }}
                      >
                        职业通用
                      </span>
                    </div>
                    <div className="p-4 sm:p-5">
                      <ItemList items={cls.general ?? []} />
                    </div>
                  </div>
                )}
                {(cls.sections ?? []).map((section, i) => (
                  <Section key={i} section={section} color={color} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {/* ======== 第三部分：PVP 改动（仅职业专项） ======== */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-base-100">
          <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
          PVP 改动
        </h2>

        {visiblePvpClasses.map((cls) => {
          const color = colorMap.get(cls.classId);
          const hasContent =
            (cls.items ?? []).length > 0 ||
            (cls.subsections ?? []).some(
              (s) => (s.items ?? []).length > 0 || s.note
            );
          if (!hasContent) return null;
          return (
            <section key={cls.classId} className="space-y-4">
              <h3
                className="flex items-center gap-2 text-lg font-bold"
                style={{ color }}
              >
                <span
                  className="inline-block h-3.5 w-3.5 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                {cls.className}
              </h3>
              <div className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
                <div className="space-y-4 p-4 sm:p-5">
                  <ItemList items={cls.items ?? []} />
                  {(cls.subsections ?? []).map((sub, i) => (
                    <div
                      key={i}
                      className="space-y-2.5 border-t border-base-800 pt-3 first:border-t-0 first:pt-0"
                    >
                      <p className="text-xs font-semibold tracking-wide text-base-200">
                        {sub.name}
                        {formatBatch(sub.batch) && (
                          <BatchBadge label={formatBatch(sub.batch)!} />
                        )}
                        {sub.specSlug && (
                          <Link
                            href={`/specs/${sub.specSlug}`}
                            className="ml-3 font-normal text-base-400 transition-colors hover:text-accent-400"
                          >
                            查看攻略 →
                          </Link>
                        )}
                      </p>
                      {sub.note && (
                        <blockquote className="rounded-r-md border-l-2 border-accent-500/60 bg-base-800/60 px-3 py-2 text-xs leading-relaxed text-base-400">
                          {sub.note}
                        </blockquote>
                      )}
                      <ItemList items={sub.items ?? []} />
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
