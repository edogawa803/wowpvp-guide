import Link from "next/link";
import SearchBox from "./SearchBox";

const navItems = [
  { href: "/", label: "首页" },
  { href: "/classes", label: "职业攻略" },
  { href: "/guides/addons-guide", label: "插件指南" },
  { href: "/skills-table", label: "技能一览" },
  { href: "/changes", label: "近期改动" },
  { href: "/news", label: "资讯聚合" },
  { href: "/guides/pvp-gearing", label: "装备指南" },
  { href: "/admin", label: "管理" },
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-base-700 bg-base-900/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="shrink-0 text-lg font-bold tracking-wide text-base-100 transition-colors hover:text-accent-400"
        >
          魔兽<span className="text-accent-400">PVP</span>指南
        </Link>
        <nav className="flex min-w-0 flex-1 items-center justify-end gap-0.5 overflow-x-auto sm:gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 text-sm text-base-300 transition-colors hover:bg-base-800 hover:text-accent-400 sm:px-3"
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
