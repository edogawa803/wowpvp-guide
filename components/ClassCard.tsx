import Link from "next/link";
import SpecBadge from "./SpecBadge";
import ClassIcon from "./ClassIcon";
import { classIconById, specIconBySlug } from "./icons-manifest";
import { isRecentlyUpdated } from "@/lib/content";

/** 与 content/meta/classes.json 中 specs 条目兼容的宽松结构 */
export interface ClassCardSpec {
  specId?: string;
  id?: string;
  slug?: string;
  name: string;
  role?: string;
}

export interface ClassCardProps {
  id: string;
  name: string;
  color: string;
  specs: ClassCardSpec[];
  /** slug → 更新日期，用于近一周有内容更新的 NEW 徽章 */
  updatedMap?: Record<string, string>;
}

/**
 * 职业卡片：职业色左侧边框 + 左上角职业色柔光晕染 + 圆形职业图标 +
 * 旗下专精链接列表（带专精小图标）。供首页与职业总览页复用。
 */
export default function ClassCard({ id, name, color, specs, updatedMap }: ClassCardProps) {
  const classIcon = classIconById[id] ?? null;

  return (
    <section
      id={id}
      className="relative scroll-mt-20 overflow-hidden rounded-lg border border-base-700 border-l-4 bg-base-900 p-5 transition-colors hover:border-base-600"
      style={{
        borderLeftColor: color,
        /* 职业色低透明度柔光（左上角晕染，随卡片淡入暖调底） */
        backgroundImage: `radial-gradient(130% 120% at 0% 0%, ${color}24 0%, ${color}0d 36%, transparent 62%)`,
      }}
    >
      <header className="flex items-center gap-3">
        <ClassIcon src={classIcon} color={color} alt={name} size={40} />
        <h3 className="text-base font-semibold text-base-100">{name}</h3>
        <span className="ml-auto text-xs text-base-400">
          {specs.length} 专精
        </span>
      </header>
      <ul className="mt-4 space-y-2">
        {specs.map((spec) => {
          const slug =
            spec.slug ?? `${id}-${spec.specId ?? spec.id ?? spec.name}`;
          return (
            <li key={spec.specId ?? spec.id ?? slug} className={slug === "mage-fire" ? "flex items-center gap-2" : undefined}>
              <Link href={`/specs/${slug}`} className="group block min-w-0 flex-1">
                <SpecBadge
                  name={spec.name}
                  role={spec.role}
                  color={color}
                  icon={specIconBySlug[slug] ?? null}
                  isNew={isRecentlyUpdated(updatedMap?.[slug])}
                />
              </Link>
              {slug === "mage-fire" && (
                <Link href="/specs/mage-fire/illustrated" aria-label="火焰法师图文版" className="shrink-0 rounded border border-accent-600/60 px-2 py-1 text-xs font-medium text-accent-300 hover:bg-base-700">
                  图文版
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
