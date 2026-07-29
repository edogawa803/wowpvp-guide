"use client";

import { useEffect, useRef, useState } from "react";
import tooltips from "@/data/spell-tooltips.json";

type SpellTip = {
  name: string;
  desc: string;
  cost?: string;
  castTime?: string;
  range?: string;
  cooldown?: string;
  duration?: string;
  icon?: string;
};

const DATA = tooltips as unknown as Record<string, SpellTip>;

type TipState = { id: string; x: number; y: number; below: boolean } | null;

/**
 * 自建技能 tooltip：监听正文中 [data-spell-id] 的悬停/触摸，
 * 展示来自官方客户端数据（wago.tools DBC, zhCN）的技能卡片。
 * 事件委托，全局挂载一次即可。
 */
export default function SpellTooltips() {
  const [tip, setTip] = useState<TipState>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const show = (el: HTMLElement) => {
      const id = el.dataset.spellId;
      if (!id || !DATA[id]) return;
      if (hideTimer.current) clearTimeout(hideTimer.current);
      const rect = el.getBoundingClientRect();
      const cardH = 220; // 估计卡片高度，用于上下翻转
      const below = rect.bottom + cardH + 12 < window.innerHeight;
      setTip({
        id,
        x: Math.min(Math.max(rect.left, 8), window.innerWidth - 330),
        y: below ? rect.bottom + 6 : rect.top - 6,
        below,
      });
    };
    const scheduleHide = () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      hideTimer.current = setTimeout(() => setTip(null), 120);
    };
    const onOver = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.(
        "[data-spell-id]"
      ) as HTMLElement | null;
      if (el) show(el);
    };
    const onOut = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.("[data-spell-id]");
      if (el) scheduleHide();
    };
    const onClick = (e: MouseEvent) => {
      // 触屏：点按切换
      const el = (e.target as HTMLElement).closest?.(
        "[data-spell-id]"
      ) as HTMLElement | null;
      if (el && window.matchMedia("(hover: none)").matches) {
        e.preventDefault();
        show(el);
      } else if (tip && !(e.target as HTMLElement).closest?.(".spell-tip-card")) {
        setTip(null);
      }
    };
    document.addEventListener("mouseover", onOver);
    document.addEventListener("mouseout", onOut);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mouseout", onOut);
      document.removeEventListener("click", onClick);
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [tip]);

  if (!tip) return null;
  const s = DATA[tip.id];
  if (!s) return null;

  const meta = [s.cost, s.castTime, s.range, s.cooldown, s.duration].filter(
    Boolean
  ) as string[];

  return (
    <div
      className="spell-tip-card"
      style={{
        left: tip.x,
        top: tip.y,
        transform: tip.below ? "none" : "translateY(-100%)",
      }}
      onMouseEnter={() => {
        if (hideTimer.current) clearTimeout(hideTimer.current);
      }}
      onMouseLeave={() => setTip(null)}
    >
      <div className="spell-tip-head">
        {s.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={s.icon} alt="" className="spell-tip-icon" loading="lazy" />
        ) : null}
        <div className="spell-tip-name">{s.name}</div>
      </div>
      {meta.length > 0 && <div className="spell-tip-meta">{meta.join(" · ")}</div>}
      {s.desc && <div className="spell-tip-desc">{s.desc}</div>}
    </div>
  );
}
