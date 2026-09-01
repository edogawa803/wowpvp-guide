import type { Metadata } from "next";
import { getClasses } from "@/lib/content";
import { readSkillsQuickref, withTierSetCategory } from "@/lib/quickref";
import QuickrefClient from "./QuickrefClient";

export const metadata: Metadata = {
  title: "技能速查",
  description:
    "魔兽世界 12.1 S2 赛季 PVP 技能速查：各专精位移、打断、控制、免控解控、爆发、减伤、致死驱散（技能名悬停查看数据库卡片），以及驱散应对、拆火应对与专项应对一览，按专精与分类筛选。",
};

export default function QuickrefPage() {
  const raw = readSkillsQuickref();

  if (!raw) {
    return (
      <div className="rounded-lg border border-dashed border-base-700 bg-base-900 p-6 text-center text-sm text-base-400">
        暂无数据（data/skills-quickref.json 缺失或损坏）
      </div>
    );
  }

  const data = withTierSetCategory(raw);

  const specSlugs = new Set(data.specs.map((s) => s.specSlug));
  const classes = getClasses()
    .map((c) => ({
      id: c.id,
      name: c.name,
      color: c.color,
      specs: c.specs
        .filter((s) => s.slug && specSlugs.has(s.slug))
        .map((s) => ({ slug: s.slug as string, name: s.name })),
    }))
    .filter((c) => c.specs.length > 0);

  return (
    <div className="space-y-8">
      {/* 页头 + 数据说明条 */}
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          技能<span className="text-accent-400">速查</span>
        </h1>
        <p className="text-sm text-base-400">
          各专精关键技能（位移 / 打断 / 控制 / 免控解控 / 爆发 / 减伤 /
          致死驱散，悬停技能名可查看数据库卡片）与驱散应对、拆火应对、
          专项应对一览，选择专精后按分类筛选查看。
        </p>
        <div className="rounded-lg border border-accent-500/30 bg-accent-500/5 px-4 py-3 text-xs leading-relaxed text-base-300">
          <span className="font-semibold text-accent-400">数据来源</span>
          <span className="mx-2 text-base-600">|</span>
          <a
            href={data.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent-400 underline decoration-accent-500/50 underline-offset-2 hover:decoration-accent-400"
          >
            {data.source.name}
          </a>
          <span className="mx-2 text-base-600">|</span>
          更新于 <span className="text-accent-400">{data.source.updated}</span>
        </div>
      </header>

      <QuickrefClient classes={classes} data={data} />
    </div>
  );
}
