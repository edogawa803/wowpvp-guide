import Link from "next/link";
import SearchBox from "./SearchBox";

const navItems = [
  { href: "/", label: "首页" },
  { href: "/classes", label: "职业攻略" },
  { href: "/news", label: "资讯聚合" },
  { href: "/guides/pvp-gearing", label: "装备指南" },
  { href: "/admin", label: "管理" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-base-700 bg-base-900/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="text-lg font-bold tracking-wide text-base-100 transition-colors hover:text-accent-400"
        >
          魔兽<span className="text-accent-400">PVP</span>指南
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-md px-2.5 py-1.5 text-sm text-base-300 transition-colors hover:bg-base-800 hover:text-accent-400 sm:px-3"
            >
              {item.label}
            </Link>
          ))}
          <SearchBox />
        </nav>
      </div>
    </header>
  );
}
