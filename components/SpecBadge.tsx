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
  /** 职业色（hex），用于小圆点点缀 */
  color: string;
}

/**
 * 专精徽章：职业色小圆点 + 专精名 + 职责标签（输出/治疗/坦克）。
 * 供首页、职业总览页及其他页面复用。
 */
export default function SpecBadge({ name, role, color }: SpecBadgeProps) {
  const roleLabel = role ? (ROLE_LABELS[role] ?? role) : null;
  const roleStyle = role ? (ROLE_STYLES[role] ?? ROLE_STYLES.dps) : "";

  return (
    <span className="flex w-full items-center gap-2.5 rounded-md border border-base-700 bg-base-800/50 px-3 py-2 transition-colors group-hover:border-base-600 group-hover:bg-base-800">
      <span
        aria-hidden
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="min-w-0 flex-1 truncate text-sm text-base-200 transition-colors group-hover:text-base-100">
        {name}
      </span>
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
