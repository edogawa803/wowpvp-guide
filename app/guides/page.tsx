import Link from "next/link";
import type { Metadata } from "next";
import { getAllGuides } from "@/lib/content";

export const metadata: Metadata = {
  title: "通用攻略",
  description:
    "魔兽世界 PVP 通用攻略：装备获取、专精强度排行、种族选择与常用网站导航。",
};

/** 将 Markdown 正文压缩为纯文本，用于卡片摘要 */
function toPlainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ") // 图片
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // 链接保留文字
    .replace(/<[^>]+>/g, " ") // HTML 标签
    .replace(/[#>*`_~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function GuidesIndexPage() {
  const guides = getAllGuides();

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-base-100 sm:text-3xl">
          通用<span className="text-accent-400">攻略</span>
        </h1>
        <p className="text-sm text-base-400">
          装备获取、强度排行、种族选择与常用网站 —— 适用于所有专精的 PVP 基础知识。
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {guides.map((guide) => {
          const plain = toPlainText(guide.content);
          const summary =
            plain.length > 120 ? `${plain.slice(0, 120)}…` : plain;
          return (
            <Link
              key={guide.slug}
              href={`/guides/${guide.slug}`}
              className="group flex flex-col gap-3 rounded-lg border border-base-700 bg-base-900 p-5 transition-colors hover:border-accent-400/60 hover:bg-base-800"
            >
              <h2 className="text-lg font-semibold text-base-100 transition-colors group-hover:text-accent-400">
                {guide.frontmatter.title}
              </h2>
              <p className="flex-1 text-sm leading-relaxed text-base-300">
                {summary}
              </p>
              {guide.frontmatter.updated && (
                <p className="text-xs text-base-400">
                  更新于 {String(guide.frontmatter.updated)}
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
