import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import fs from "node:fs";
import path from "node:path";
import { isAdminAuthed } from "@/lib/admin";
import CommentList, { type AdminComment } from "./CommentList";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "划线评论管理",
};

const COMMENTS_DIR = path.join(process.cwd(), "data", "comments");
const PAGE_RE = /^(specs|guides)--[a-z0-9][a-z0-9-]*\.json$/;

function readAllComments(): AdminComment[] {
  let files: string[] = [];
  try {
    files = fs.readdirSync(COMMENTS_DIR);
  } catch {
    return [];
  }
  const all: AdminComment[] = [];
  for (const file of files) {
    if (!PAGE_RE.test(file)) continue;
    const page = file.replace(/\.json$/, "").replace("--", "/");
    try {
      const parsed: unknown = JSON.parse(
        fs.readFileSync(path.join(COMMENTS_DIR, file), "utf8")
      );
      if (!Array.isArray(parsed)) continue;
      for (const c of parsed as Omit<AdminComment, "page">[]) {
        if (c && typeof c.id === "string")
          all.push({ ...c, likes: typeof c.likes === "number" ? c.likes : 0, page });
      }
    } catch {
      // 损坏文件跳过
    }
  }
  // 点赞数降序，同赞按时间倒序
  return all
    .sort((a, b) => b.likes - a.likes || b.ts - a.ts)
    .slice(0, 300);
}

export default async function AdminCommentsPage() {
  if (!(await isAdminAuthed())) {
    redirect("/admin");
  }
  const comments = readAllComments();

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-xl font-bold text-base-100">划线评论管理</h1>
        <Link
          href="/admin"
          className="text-sm text-base-400 transition-colors hover:text-accent-400"
        >
          ← 返回管理后台
        </Link>
      </div>
      <p className="text-sm text-base-400">
        共 {comments.length} 条（按点赞数排序，最多显示 300 条）
      </p>
      <CommentList initialComments={comments} />
    </div>
  );
}
