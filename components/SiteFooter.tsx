export default function SiteFooter() {
  const friendLinks = [
    { label: "国服天梯：wow-rank.win", href: "https://wow-rank.win" },
    {
      label: "快速查看欧美高手天赋/配装：murlok.io",
      href: "https://murlok.io",
    },
    { label: "美服天梯：pvpq.net", href: "https://pvpq.net" },
    {
      label: "skillcapped网站PVP攻略版：skill-capped.com/wowarticles",
      href: "https://www.skill-capped.com/wowarticles",
    },
    {
      label: "竞技场战斗记录复盘网站：wowarenalogs.com",
      href: "https://wowarenalogs.com",
    },
  ];

  return (
    <footer className="border-t border-base-700 bg-base-900">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h2 className="text-sm font-semibold tracking-wide text-base-200">
            友情链接
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {friendLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-base-400 transition-colors hover:text-accent-400"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-base-400">
          魔兽世界PVP竞技场指南 · 12.1 至暗之夜 S2 赛季
        </p>
        <p className="mt-2 text-xs text-base-600">
          本站为玩家社区攻略站点，与暴雪娱乐无关。World of Warcraft 及暴雪娱乐是
          Blizzard Entertainment, Inc. 的商标。
        </p>
        <p className="mt-2 text-xs text-base-600">
          <a
            href="https://beian.miit.gov.cn/"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-base-400"
          >
            渝ICP备2026016835号-1
          </a>
        </p>
      </div>
    </footer>
  );
}
