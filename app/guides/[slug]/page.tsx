import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { getAllGuideSlugs, getGuideBySlug, formatDate } from "@/lib/content";
import { markdownToHtml } from "@/lib/markdown";
import HighlightComments from "@/components/HighlightComments";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllGuideSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  return { title: guide.frontmatter.title };
}

/** 从 Markdown 原文提取 h2 标题（## 开头、非 ###） */
function extractH2(markdown: string): string[] {
  return markdown
    .split("\n")
    .map((line) => line.match(/^##\s+(.+?)\s*$/)?.[1])
    .filter((t): t is string => Boolean(t));
}

/** 从 Markdown 原文提取 h1 标题（# 开头、非 ##） */
function extractH1(markdown: string): string[] {
  return markdown
    .split("\n")
    .map((line) => line.match(/^#(?!#)\s+(.+?)\s*$/)?.[1])
    .filter((t): t is string => Boolean(t));
}

/** 按出现顺序给渲染后 HTML 中的标题标签注入锚点 id，可跳过首个（文档大标题） */
function injectAnchors(
  html: string,
  tag: "h1" | "h2",
  skipFirst: boolean,
): string {
  let i = 0;
  let seen = 0;
  const re = new RegExp(`<${tag}>`, "g");
  return html.replace(re, () => {
    seen += 1;
    if (skipFirst && seen === 1) return `<${tag}>`;
    return `<${tag} id="${tag}-${i++}">`;
  });
}

export default async function GuideDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const rawHtml = await markdownToHtml(guide.content);
  // 有多个 h1（大标题 + 一、二、三…章）时，目录只列章节 h1；否则回退 h2
  const h1s = extractH1(guide.content);
  const useH1 = h1s.length >= 2;
  const html = useH1
    ? injectAnchors(rawHtml, "h1", true)
    : injectAnchors(rawHtml, "h2", false);
  const toc = useH1 ? h1s.slice(1) : extractH2(guide.content);
  const anchorTag = useH1 ? "h1" : "h2";

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap items-center gap-x-2 text-sm text-base-400">
        <Link href="/" className="transition-colors hover:text-accent-400">
          首页
        </Link>
        <span>/</span>
        <span className="text-base-300">{guide.frontmatter.title}</span>
        {guide.frontmatter.updated && (
          <span className="ml-auto text-xs text-base-500">
            更新时间：<span className="text-accent-400">{formatDate(guide.frontmatter.updated)}</span>
          </span>
        )}
      </nav>

      <div className="flex flex-col gap-8 lg:flex-row">
        <article className="min-w-0 flex-1">
          <div className="prose-wow" data-article dangerouslySetInnerHTML={{ __html: html }} />
          {guide.frontmatter.updated && (
            <p className="mt-8 border-t border-base-700 pt-4 text-xs text-base-400">
              最后更新：{formatDate(guide.frontmatter.updated)}
            </p>
          )}
        </article>

        {toc.length > 0 && (
          <aside className="w-full shrink-0 lg:w-56">
            <div className="rounded-lg border border-base-700 bg-base-900 p-4 lg:sticky lg:top-20">
              <p className="mb-3 text-xs font-semibold tracking-wider text-base-400">
                本页目录
              </p>
              <ul className="space-y-2">
                {toc.map((title, i) => (
                  <li key={i}>
                    <a
                      href={`#${anchorTag}-${i}`}
                      className="block text-sm leading-snug text-base-300 transition-colors hover:text-accent-400"
                    >
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        )}
      </div>
      <HighlightComments page={`guides/${slug}`} />
    </div>
  );
}
