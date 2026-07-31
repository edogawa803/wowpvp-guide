export default function SiteFooter() {
  return (
    <footer className="border-t border-base-700 bg-base-900">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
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
