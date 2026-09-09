import ClassIcon from "./ClassIcon";

/** 职责标签映射：dps → 输出，healer → 治疗，tank → 坦克 */
const ROLE_LABELS: Record<string, string> = {
  dps: "输出",
  healer: "治疗",
  tank: "坦克",
};

const ROLE_STYLES: Record<string, string> = {
  dps: "border-base-600 text-base-300",
  healer: "border-emerald-900/60 text-emerald-300/80",
  tank: "border-accent-600/50 text-accent-300",
};

export interface SpecBadgeProps {
  /** 专精中文名，如「武器战士」 */
  name: string;
  /** dps | healer | tank */
  role?: string;
  /** 职业色（hex），用于图标圆环与小圆点兜底 */
  color: string;
  /** 专精/职业图标路径，缺省时显示职业色小圆点 */
  icon?: string | null;
  /** 近一周有更新时显示 NEW 徽章 */
  isNew?: boolean;
  /** 该专精页历史浏览量；>0 时以紧凑格式显示热度 */
  views?: number;
}

/** 紧凑格式：≥1万 → "1.2万"，≥1千 → 千分位，其余原样 */
function formatCompact(n: number): string {
  if (n >= 10000) return `${(n / 10000).toFixed(1)}万`;
  if (n >= 1000) return n.toLocaleString("en-US");
  return String(n);
}

/**
 * 专精徽章：专精小图标（或职业色圆点）+ 专精名 + 职责标签（输出/治疗/坦克）。
 * 供首页、职业总览页及其他页面复用。
 */
export default function SpecBadge({ name, role, color, icon, isNew, views }: SpecBadgeProps) {
  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : null;
  const roleStyle = role ? (ROLE_STYLES[role] ?? ROLE_STYLES.dps) : "";

  return (
    <span className="flex w-full items-center gap-2.5 rounded-md border border-base-700 bg-base-800/50 px-2.5 py-2 transition-colors group-hover:border-base-600 group-hover:bg-base-800">
      <ClassIcon src={icon} color={color} alt={name} size={22} />
      <span className="min-w-0 flex-1 truncate text-sm text-base-200 transition-colors group-hover:text-base-100">
        {name}
      </span>
      {views != null && views > 0 && (
        <span
          className="shrink-0 text-[11px] leading-none text-base-400"
          title="该专精页历史浏览量"
        >
          🔥{formatCompact(views)}
        </span>
      )}
      {isNew && (
        <span className="shrink-0 rounded bg-accent-500 px-1.5 py-0.5 text-[10px] font-bold leading-none tracking-wide text-base-950">
          NEW
        </span>
      )}
      {roleLabel && (
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[11px] leading-none ${roleStyle}`}
        >
          {roleLabel}
        </span>
      )}
    </span>
  );
}
