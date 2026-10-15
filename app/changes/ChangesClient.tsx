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

/** 批次倒序：越近的改动越靠上；无批次 = 12.1 初始补丁（最旧）。稳定排序，同批次保持原相对顺序。 */
function byBatchDesc<T extends { batch?: string }>(arr: T[]): T[] {
  return [...arr].sort((a, b) => {
    const ba = a.batch ?? "";
    const bb = b.batch ?? "";
    return bb > ba ? 1 : bb < ba ? -1 : 0;
  });
}

/** 小节的“最新批次”= 自身与所有嵌套条目 batch 的最大值（ISO 日期字符串可直接比较） */
function maxBatch(s: ChangeSection): string {
  let m = s.batch ?? "";
  for (const it of s.items ?? []) {
    if ((it.batch ?? "") > m) m = it.batch ?? "";
  }
  for (const sub of s.subsections ?? []) {
    const b = maxBatch(sub);
    if (b > m) m = b;
  }
  return m;
}

/** 小节倒序：按小节内最新条目的批次排，越近的改动越靠上；稳定排序保持同批次原顺序 */
function bySectionBatchDesc(arr: ChangeSection[]): ChangeSection[] {
  return [...arr].sort((a, b) => {
    const ba = maxBatch(a);
    const bb = maxBatch(b);
    return bb > ba ? 1 : bb < ba ? -1 : 0;
  });
}

function ItemList({ items }: { items: ChangeItem[] }) {
  const sorted = byBatchDesc(items);
  if (sorted.length === 0) return null;
  return (
    <ul className="list-disc space-y-2.5 pl-5 marker:text-accent-500">
      {sorted.map((item, i) => (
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

function Note({ note }: { note: string }) {
  return (
    <blockquote className="rounded-r-md border-l-2 border-accent-500/60 bg-base-800/60 px-3 py-2 text-xs leading-relaxed text-base-400">
      {note}
    </blockquote>
  );
}

/** 小节块：标题（含批次徽标）+ 备注 + 条目 + 嵌套子节 */
function Block({ section }: { section: ChangeSection }) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold tracking-wide text-base-200">
        {section.name}
        {formatBatch(section.batch) && (
          <BatchBadge label={formatBatch(section.batch)!} />
        )}
      </p>
      {section.note && <Note note={section.note} />}
      <ItemList items={section.items ?? []} />
      {bySectionBatchDesc(section.subsections ?? []).map((sub, i) => (
        <div key={i} className="space-y-2 pl-3">
          <p className="text-xs font-semibold tracking-wide text-base-300">
            {sub.name}
            {formatBatch(sub.batch) && (
              <BatchBadge label={formatBatch(sub.batch)!} />
            )}
          </p>
          {sub.note && <Note note={sub.note} />}
          <ItemList items={sub.items ?? []} />
        </div>
      ))}
    </div>
  );
}

function blockHasContent(s: ChangeSection): boolean {
  if ((s.items ?? []).length > 0 || s.note) return true;
  return (s.subsections ?? []).some(blockHasContent);
}

/**
 * 汇总某职业某专精的全部改动块（按展示顺序）：
 * 1. 职业通用条目与无专精归属的职业级小节（职业改动 → 每个专精都包含）
 * 2. 职业级 PVP 条目（如牧师控心术，同属职业改动）
 * 3. 该专精的 PVE 小节
 * 4. 该专精的 PVP 小节（PVP 改动已整合进一般改动）
 */
function collectSpecBlocks(
  cls: ClassChanges | undefined,
  pvpCls: PvpClassChanges | undefined,
  slug: string
): ChangeSection[] {
  const blocks: ChangeSection[] = [];

  if (cls?.general?.length) {
    blocks.push({ name: "职业通用", items: cls.general });
  }
  for (const s of cls?.sections ?? []) {
    if (!s.specSlug) blocks.push(s);
  }
  if (pvpCls?.items?.length) {
    blocks.push({ name: "PVP 职业通用", items: pvpCls.items });
  }
  for (const s of pvpCls?.subsections ?? []) {
    if (!s.specSlug) blocks.push(s);
  }
  for (const s of cls?.sections ?? []) {
    if (s.specSlug === slug) blocks.push(s);
  }
  for (const s of pvpCls?.subsections ?? []) {
    if (s.specSlug === slug) blocks.push(s);
  }
  return bySectionBatchDesc(blocks.filter(blockHasContent));
}

/** 专精卡片：专精名下聚合该专精的全部改动 */
function SpecCard({
  spec,
  color,
  blocks,
}: {
  spec: SpecInfo;
  color?: string;
  blocks: ChangeSection[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
      <div className="border-b border-base-700 bg-base-800/60 px-4 py-2.5">
        <span
          className="text-sm font-semibold"
          style={color ? { color } : undefined}
        >
          {spec.name}
        </span>
        <Link
          href={`/specs/${spec.slug}`}
          className="ml-3 text-xs text-base-400 transition-colors hover:text-accent-400"
        >
          查看攻略 →
        </Link>
      </div>
      <div className="space-y-4 p-4 sm:p-5">
        {blocks.map((b, i) => (
          <div
            key={i}
            className={i > 0 ? "space-y-2.5 border-t border-base-800 pt-3" : ""}
          >
            <Block section={b} />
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
  const metaMap = useMemo(
    () => new Map(classes.map((c) => [c.id, c])),
    [classes]
  );

  const pveMap = useMemo(
    () =>
      new Map(
        (data.classes ?? []).map((c) => [c.classId, c] as const)
      ),
    [data.classes]
  );
  const pvpMap = useMemo(
    () =>
      new Map(
        (data.pvp?.classes ?? []).map((c) => [c.classId, c] as const)
      ),
    [data.pvp?.classes]
  );

  /** 按元数据职业顺序排列、且有任一改动的职业 id */
  const classIdsWithData = useMemo(() => {
    const ids = new Set<string>();
    for (const [id, cls] of pveMap) {
      if ((cls.general ?? []).length || (cls.sections ?? []).length)
        ids.add(id);
    }
    for (const [id, cls] of pvpMap) {
      if ((cls.items ?? []).length || (cls.subsections ?? []).length)
        ids.add(id);
    }
    return ids;
  }, [pveMap, pvpMap]);

  const visibleClassIds = useMemo(() => {
    const ids = classes.map((c) => c.id).filter((id) => classIdsWithData.has(id));
    return activeClass === "all" ? ids : ids.filter((id) => id === activeClass);
  }, [classes, classIdsWithData, activeClass]);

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

      {/* ======== 通用改动（全职业通用 + PVP 通用） ======== */}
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

            {((data.pvp?.general ?? []).length > 0 ||
              (data.pvp?.sections ?? []).length > 0) && (
              <section className="space-y-3">
                <h3 className="flex items-center gap-2 text-lg font-bold text-accent-400">
                  <span className="inline-block h-3.5 w-3.5 rounded-sm bg-accent-500" />
                  PVP 通用
                </h3>
                {(data.pvp?.general ?? []).length > 0 && (
                  <div className="rounded-lg border-2 border-accent-500/50 bg-accent-500/5 p-4 sm:p-5">
                    <ItemList items={data.pvp?.general ?? []} />
                  </div>
                )}
                {bySectionBatchDesc(data.pvp?.sections ?? []).map((section, i) => (
                  <div key={i} className="overflow-hidden rounded-lg border border-base-700 bg-base-900">
                    <div className="border-b border-base-700 bg-base-800/60 px-4 py-2.5">
                      <span className="text-sm font-semibold text-base-100">
                        {section.name}
                      </span>
                      {formatBatch(section.batch) && (
                        <BatchBadge label={formatBatch(section.batch)!} />
                      )}
                    </div>
                    <div className="space-y-4 p-4 sm:p-5">
                      {section.note && <Note note={section.note} />}
                      <ItemList items={section.items ?? []} />
                    </div>
                  </div>
                ))}
              </section>
            )}
          </div>
        )}

      {/* ======== 职业改动（按专精分组，PVP 已整合） ======== */}
      <div className="space-y-6">
        <h2 className="text-xl font-bold text-base-100">
          <span className="mr-2 inline-block h-4 w-1 rounded-full bg-accent-500 align-middle" />
          职业改动
        </h2>

        {visibleClassIds.map((classId) => {
          const meta = metaMap.get(classId);
          const color = colorMap.get(classId);
          const cls = pveMap.get(classId);
          const pvpCls = pvpMap.get(classId);
          if (!meta) return null;
          return (
            <section key={classId} className="space-y-4">
              <h3
                className="flex items-center gap-2 text-lg font-bold"
                style={{ color }}
              >
                <span
                  className="inline-block h-3.5 w-3.5 rounded-sm"
                  style={{ backgroundColor: color }}
                />
                {meta.name}
              </h3>
              <div className="grid gap-4 xl:grid-cols-2">
                {meta.specs.map((spec) => {
                  const blocks = collectSpecBlocks(cls, pvpCls, spec.slug);
                  if (blocks.length === 0) return null;
                  return (
                    <SpecCard
                      key={spec.slug}
                      spec={spec}
                      color={color}
                      blocks={blocks}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
