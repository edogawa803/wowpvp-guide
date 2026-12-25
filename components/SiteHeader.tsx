import Link from "next/link";
import SearchBox from "./SearchBox";
import MobileNav from "./MobileNav";

const navItems = [
  { href: "/", label: "首页" },
  { href: "/lab", label: "竞技场研习社" },
  { href: "/guides/addons-guide", label: "插件指南" },
  { href: "/classes", label: "职业攻略" },
  { href: "/guides/pvp-gearing", label: "装备指南" },
  { href: "/quickref", label: "技能速查" },
  { href: "/changes", label: "近期改动" },
  { href: "/news", label: "资讯聚合" },
  // 管理后台不在导航展示，管理员直接访问 /admin
];

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-base-700 bg-base-900/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* 小屏：左侧汉堡菜单 */}
        <div className="flex items-center md:hidden">
          <MobileNav items={navItems} />
        </div>

        <Link
          href="/"
          className="shrink-0 text-base font-bold tracking-wide text-base-100 transition-colors hover:text-accent-400 sm:text-lg"
        >
          魔兽世界<span className="text-accent-400">PVP</span>竞技场指南
        </Link>

        {/* 大屏：横向导航 */}
        <nav className="hidden min-w-0 flex-1 items-center justify-end gap-0.5 overflow-x-auto md:flex lg:gap-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={"shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-base-800 hover:text-accent-400 " + (item.href === "/lab" ? "text-accent-300" : "text-base-300")}
            >
              {item.label}
            </Link>
          ))}
          <SearchBox />
        </nav>

        {/* 小屏：右侧占位，保持标题居中视觉平衡 */}
        <div className="w-9 md:hidden" aria-hidden />
      </div>
    </header>
  );
}
