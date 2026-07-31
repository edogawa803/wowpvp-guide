"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export interface NavItem {
  href: string;
  label: string;
}

/**
 * 移动端汉堡菜单：小屏点击 ☰ 展开全量导航，路由变化自动收起。
 * 大屏由 SiteHeader 的横向导航负责，本组件 md 断点以上隐藏。
 */
export default function MobileNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);

  // 路由变化后收起菜单
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // 点击菜单外部收起
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  return (
    <div ref={panelRef} className="relative md:hidden">
      <button
        type="button"
        aria-label={open ? "关闭菜单" : "打开菜单"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 w-9 items-center justify-center rounded-md border border-base-700 bg-base-800 text-base-200 transition-colors hover:border-accent-500/60 hover:text-accent-400"
      >
        {open ? (
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path
              fillRule="evenodd"
              d="M4.3 4.3a1 1 0 011.4 0L10 8.6l4.3-4.3a1 1 0 111.4 1.4L11.4 10l4.3 4.3a1 1 0 01-1.4 1.4L10 11.4l-4.3 4.3a1 1 0 01-1.4-1.4L8.6 10 4.3 5.7a1 1 0 010-1.4z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden>
            <path
              fillRule="evenodd"
              d="M3 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm0 5a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm1 4a1 1 0 100 2h12a1 1 0 100-2H4z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>

      {open && (
        <nav className="absolute right-0 top-11 z-50 w-44 overflow-hidden rounded-lg border border-base-700 bg-base-900 shadow-xl shadow-black/50">
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block border-b border-base-800 px-4 py-2.5 text-sm text-base-200 transition-colors last:border-0 hover:bg-base-800 hover:text-accent-400"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
