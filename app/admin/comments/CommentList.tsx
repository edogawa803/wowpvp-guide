"use client";

import { useState } from "react";

export interface AdminComment {
  id: string;
  page: string;
  quote: string;
  text: string;
  nickname: string;
  ts: number;
  likes: number;
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function CommentList({
  initialComments,
}: {
  initialComments: AdminComment[];
}) {
  const [comments, setComments] = useState<AdminComment[]>(initialComments);
  const [deleting, setDeleting] = useState<string | null>(null);

  const remove = async (c: AdminComment) => {
    if (deleting) return;
    if (!window.confirm(`确定删除 ${c.nickname} 的这条评论？`)) return;
    setDeleting(c.id);
    try {
      const res = await fetch(
        `/api/comments?page=${encodeURIComponent(c.page)}&id=${encodeURIComponent(
          c.id
        )}`,
        { method: "DELETE" }
      );
      if (res.status === 401) {
        alert("未登录或登录已过期，请先去 /admin 登录");
        return;
      }
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        alert(data.error || "删除失败");
        return;
      }
      setComments((prev) => prev.filter((x) => x.id !== c.id));
    } catch {
      alert("网络异常，删除失败");
    } finally {
      setDeleting(null);
    }
  };

  if (comments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-base-600 bg-base-800/50 px-4 py-10 text-center text-sm text-base-400">
        暂无划线评论
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {comments.map((c) => (
        <li
          key={c.id}
          className="rounded-lg border border-base-700 bg-base-900 p-4"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-base-400">
            <a
              href={`/${c.page}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded bg-base-700 px-1.5 py-0.5 text-base-300 transition-colors hover:text-accent-400"
            >
              {c.page}
            </a>
            <span className="text-base-300">{c.nickname}</span>
            <time>{formatTime(c.ts)}</time>
            <span className="rounded bg-base-700 px-1.5 py-0.5 text-accent-400">
              👍 {c.likes ?? 0}
            </span>
            <button
              type="button"
              disabled={deleting === c.id}
              onClick={() => remove(c)}
              className="ml-auto rounded border border-red-900/60 px-2 py-0.5 text-red-400 transition-colors hover:bg-red-950/40 disabled:opacity-50"
            >
              {deleting === c.id ? "删除中…" : "删除"}
            </button>
          </div>
          <p className="mt-2 border-l-2 border-accent-500/50 pl-2 text-xs text-base-400">
            {truncate(c.quote, 80)}
          </p>
          <p className="mt-1.5 whitespace-pre-wrap text-sm text-base-200">
            {c.text}
          </p>
        </li>
      ))}
    </ul>
  );
}
