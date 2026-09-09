import Link from "next/link";
import SpecBadge from "./SpecBadge";
import ClassIcon from "./ClassIcon";
import { classIconById, specIconBySlug } from "./icons-manifest";
import { getPageviews, isRecentlyUpdated } from "@/lib/content";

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

/** 千分位格式化，如 2144 → "2,144" */
function formatViews(n: number): string {
  return n.toLocaleString("en-US");
}

/**
 * 职业卡片：职业色左侧边框 + 左上角职业色柔光晕染 + 圆形职业图标 +
 * 旗下专精链接列表（带专精小图标）。供首页与职业总览页复用。
 */
export default function ClassCard({ id, name, color, specs, updatedMap }: ClassCardProps) {
  const classIcon = classIconById[id] ?? null;
  // 历史浏览量：旗下各专精页 PV 之和（data/pageviews.json，服务器生成）
  const pageviews = getPageviews();
  const heat = specs.reduce((n, spec) => {
    const slug = spec.slug ?? `${id}-${spec.specId ?? spec.id ?? spec.name}`;
    return n + (pageviews[`/specs/${slug}`] ?? 0);
  }, 0);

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
        <span className="ml-auto flex shrink-0 items-center gap-3 text-xs text-base-400">
          {heat > 0 && (
            <span title="旗下专精页历史浏览量合计">
              🔥 热度 {formatViews(heat)}
            </span>
          )}
          <span>{specs.length} 专精</span>
        </span>
      </header>
      <ul className="mt-4 space-y-2">
        {specs.map((spec) => {
          const slug =
            spec.slug ?? `${id}-${spec.specId ?? spec.id ?? spec.name}`;
          return (
            <li key={spec.specId ?? spec.id ?? slug}>
              <Link href={`/specs/${slug}`} className="group block">
                <SpecBadge
                  name={spec.name}
                  role={spec.role}
                  color={color}
                  icon={specIconBySlug[slug] ?? null}
                  isNew={isRecentlyUpdated(updatedMap?.[slug])}
                  views={pageviews[`/specs/${slug}`]}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
