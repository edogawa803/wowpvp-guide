export interface ClassIconProps {
  /** 本地图标路径（/icons/...），缺失时渲染职业色圆点兜底 */
  src?: string | null;
  /** 职业色（hex），用于圆环与兜底圆点 */
  color: string;
  alt?: string;
  /** 直径（px），默认 40 */
  size?: number;
  className?: string;
}

/**
 * 圆形职业/专精图标：圆形裁切 + 职业色圆环。
 * src 为空时回退为职业色圆点，保证任何情况下都有视觉锚点。
 */
export default function ClassIcon({
  src,
  color,
  alt = "",
  size = 40,
  className = "",
}: ClassIconProps) {
  if (!src) {
    return (
      <span
        aria-hidden
        className={`inline-block shrink-0 rounded-full ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: color,
          boxShadow: `0 0 0 2px ${color}55, inset 0 0 0 2px rgba(0,0,0,0.35)`,
        }}
      />
    );
  }

  return (
    <span
      className={`inline-block shrink-0 overflow-hidden rounded-full bg-base-800 ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: `0 0 0 2px ${color}99, 0 2px 8px rgba(0,0,0,0.45)`,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </span>
  );
}
