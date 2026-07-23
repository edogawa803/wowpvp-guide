import type { Metadata } from "next";
import Link from "next/link";
import { isAdminAuthed } from "@/lib/admin";
import { getAllSpecs, getAllGuides } from "@/lib/content";
import LoginForm from "@/components/admin/LoginForm";
import LogoutButton from "@/components/admin/LogoutButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "管理后台",
};

/** frontmatter.updated 可能被 gray-matter 解析为 Date，统一格式化为字符串 */
function fmtUpdated(v: unknown): string {
  if (!v) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

/** 内容条目行：标题 / 更新时间 / 编辑链接 */
function ContentRow({
  title,
  updated,
  href,
}: {
  title: string;
  updated?: string;
  href: string;
}) {
  return (
    <li className="flex items-center justify-between gap-4 rounded-md border border-base-700 bg-base-900 px-4 py-2.5">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-base-100">{title}</p>
        <p className="mt-0.5 text-xs text-base-400">
          更新于 {updated || "未知"}
        </p>
      </div>
      <Link
        href={href}
        className="shrink-0 rounded-md border border-base-600 px-3 py-1.5 text-xs font-medium text-base-300 transition-colors hover:border-accent-600/60 hover:text-accent-300"
      >
        编辑
      </Link>
    </li>
  );
}

export default async function AdminPage() {
  const authed = await isAdminAuthed();

  /* ---------- 未登录：密码登录 ---------- */
  if (!authed) {
    return (
      <div className="mx-auto max-w-sm py-16">
        <div className="rounded-xl border border-base-700 bg-base-900 p-6 sm:p-8">
          <h1 className="text-center text-xl font-bold text-base-100">
            管理后台
          </h1>
          <p className="mt-1 mb-6 text-center text-sm text-base-400">
            请登录后管理站点内容
          </p>
          <LoginForm />
        </div>
      </div>
    );
  }

  /* ---------- 已登录：后台首页 ---------- */
  const specs = getAllSpecs();
  const guides = getAllGuides();

  return (
    <div className="space-y-10">
      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-base-100">管理后台</h1>
          <p className="mt-1 text-sm text-base-400">
            编辑攻略内容、维护聚合数据与抓取参数
          </p>
        </div>
        <LogoutButton />
      </div>

      {/* 功能入口卡 */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/admin/aggregation"
          className="group rounded-xl border border-base-700 bg-base-900 p-5 transition-colors hover:border-accent-600/60"
        >
          <h2 className="text-base font-semibold text-base-100 group-hover:text-accent-300">
            聚合数据管理 →
          </h2>
          <p className="mt-2 text-sm leading-6 text-base-400">
            维护职业版本改动、NGA 精华帖与 B 站视频数据，并配置当前赛季、NGA
            截止日期与 B 站 UP 主列表等抓取参数。
          </p>
        </Link>
        <div className="rounded-xl border border-base-700 bg-base-900 p-5">
          <h2 className="text-base font-semibold text-base-100">
            运行聚合脚本
          </h2>
          <p className="mt-2 text-sm leading-6 text-base-400">
            聚合脚本会读取{" "}
            <code className="rounded bg-base-800 px-1 py-0.5 text-xs text-accent-300">
              data/admin-config.json
            </code>{" "}
            中的参数（可先在「聚合数据管理」页修改），自动抓取并覆盖{" "}
            <code className="rounded bg-base-800 px-1 py-0.5 text-xs text-accent-300">
              data/aggregation/*.json
            </code>
            。脚本部署后在项目根目录运行对应命令即可；运行结果可在「聚合数据管理」页查看与手工修正。
          </p>
        </div>
      </section>

      {/* 专精攻略列表 */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-base-100">
          专精攻略{" "}
          <span className="ml-1 text-sm font-normal text-base-400">
            共 {specs.length} 篇
          </span>
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {specs.map((s) => (
            <ContentRow
              key={s.slug}
              title={s.frontmatter.title || s.slug}
              updated={fmtUpdated(s.frontmatter.updated)}
              href={`/admin/edit/specs/${s.slug}`}
            />
          ))}
        </ul>
      </section>

      {/* 通用攻略列表 */}
      <section>
        <h2 className="mb-3 text-lg font-semibold text-base-100">
          通用攻略{" "}
          <span className="ml-1 text-sm font-normal text-base-400">
            共 {guides.length} 篇
          </span>
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {guides.map((g) => (
            <ContentRow
              key={g.slug}
              title={g.frontmatter.title || g.slug}
              updated={fmtUpdated(g.frontmatter.updated)}
              href={`/admin/edit/guides/${g.slug}`}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
