import Link from "next/link";
import SpecBadge from "./SpecBadge";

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
}

/**
 * 职业卡片：职业色左边框 + 职业中文名 + 旗下专精链接列表。
 * 专精链接指向 /specs/<slug>，供首页与职业总览页复用。
 */
export default function ClassCard({ id, name, color, specs }: ClassCardProps) {
  return (
    <section
      className="rounded-lg border border-base-700 border-l-4 bg-base-900 p-5"
      style={{ borderLeftColor: color }}
    >
      <header className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="h-3 w-3 shrink-0 rounded-sm"
          style={{ backgroundColor: color }}
        />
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
            <li key={spec.specId ?? spec.id ?? slug}>
              <Link href={`/specs/${slug}`} className="group block">
                <SpecBadge name={spec.name} role={spec.role} color={color} />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
