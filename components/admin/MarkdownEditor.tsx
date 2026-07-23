"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

type ContentType = "specs" | "guides";

type Status = { kind: "ok" | "err" | "info"; text: string } | null;

const inputCls =
  "w-full rounded-md border border-base-700 bg-base-900 px-3 py-2 text-sm text-base-100 placeholder:text-base-600 focus:border-accent-500 focus:outline-none";
const btnPrimary =
  "rounded-md bg-accent-600 px-4 py-2 text-sm font-semibold text-base-950 transition-colors hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "rounded-md border border-base-600 px-3 py-2 text-sm text-base-300 transition-colors hover:border-accent-600/60 hover:text-accent-300 disabled:cursor-not-allowed disabled:opacity-50";

/** 从用户输入（BV 号或视频链接）中提取 BV 号 */
function extractBvid(input: string): string | null {
  const m = input.match(/BV[0-9A-Za-z]{10}/);
  return m ? m[0] : null;
}

export default function MarkdownEditor({
  type,
  slug,
}: {
  type: ContentType;
  slug: string;
}) {
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [updated, setUpdated] = useState("");
  const [content, setContent] = useState("");
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewState, setPreviewState] = useState<
    "idle" | "loading" | "error"
  >("idle");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [videoInput, setVideoInput] = useState("");
  const [videoError, setVideoError] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewSeq = useRef(0);

  /* ---------- 初始加载内容 ---------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/content?type=${encodeURIComponent(type)}&slug=${encodeURIComponent(slug)}`
        );
        if (res.status === 401) {
          if (!cancelled)
            setStatus({ kind: "err", text: "登录已过期，请返回后台首页重新登录。" });
          return;
        }
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          if (!cancelled)
            setStatus({
              kind: "err",
              text: data?.error ?? "内容加载失败",
            });
          return;
        }
        const data = (await res.json()) as {
          frontmatter: { title?: string; updated?: string };
          content: string;
        };
        if (cancelled) return;
        setTitle(data.frontmatter?.title ?? "");
        setUpdated(data.frontmatter?.updated ?? "");
        setContent(data.content ?? "");
      } catch {
        if (!cancelled)
          setStatus({ kind: "err", text: "网络错误，内容加载失败。" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [type, slug]);

  /* ---------- 防抖实时预览（500ms） ---------- */
  useEffect(() => {
    if (loading) return;
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      const seq = ++previewSeq.current;
      setPreviewState("loading");
      try {
        const res = await fetch("/api/admin/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ markdown: content }),
        });
        if (seq !== previewSeq.current) return;
        if (!res.ok) {
          setPreviewState("error");
          return;
        }
        const data = (await res.json()) as { html: string };
        setPreviewHtml(data.html);
        setPreviewState("idle");
      } catch {
        if (seq === previewSeq.current) setPreviewState("error");
      }
    }, 500);
    return () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    };
  }, [content, loading]);

  /* ---------- 在光标处插入文本 ---------- */
  const insertAtCursor = useCallback(
    (snippet: string) => {
      const ta = textareaRef.current;
      if (!ta) {
        setContent((c) => c + snippet);
        return;
      }
      const start = ta.selectionStart ?? content.length;
      const end = ta.selectionEnd ?? content.length;
      const next = content.slice(0, start) + snippet + content.slice(end);
      setContent(next);
      const pos = start + snippet.length;
      requestAnimationFrame(() => {
        ta.focus();
        ta.setSelectionRange(pos, pos);
      });
    },
    [content]
  );

  /* ---------- 插入图片 ---------- */
  const onPickImage = () => fileInputRef.current?.click();

  const onImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || uploading) return;
    setUploading(true);
    setStatus({ kind: "info", text: "图片上传中…" });
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => null)) as {
        path?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.path) {
        setStatus({
          kind: "err",
          text: data?.error ?? "图片上传失败",
        });
        return;
      }
      const alt = file.name.replace(/\.[a-z0-9]+$/i, "") || "图片";
      insertAtCursor(`\n![${alt}](${data.path})\n`);
      setStatus({ kind: "ok", text: "图片已上传并插入正文。" });
    } catch {
      setStatus({ kind: "err", text: "网络错误，图片上传失败。" });
    } finally {
      setUploading(false);
    }
  };

  /* ---------- 插入 B 站视频 ---------- */
  const onInsertVideo = () => {
    const bvid = extractBvid(videoInput.trim());
    if (!bvid) {
      setVideoError("未识别到有效的 BV 号，请输入 BV 号或完整视频链接。");
      return;
    }
    // 注意：渲染管线只放行 https://player.bilibili.com/ 开头的 iframe，
    // 且 style 属性会被消毒剥离，因此用 width/height 属性控制尺寸。
    insertAtCursor(
      `\n<iframe src="https://player.bilibili.com/player.html?bvid=${bvid}&autoplay=0" width="100%" height="420" frameborder="0" scrolling="no" allowfullscreen></iframe>\n`
    );
    setVideoModalOpen(false);
    setVideoInput("");
    setVideoError("");
    setStatus({ kind: "ok", text: `已插入 B 站视频 ${bvid}。` });
  };

  /* ---------- 保存 ---------- */
  const onSave = async () => {
    if (saving) return;
    setSaving(true);
    setStatus({ kind: "info", text: "保存中…" });
    try {
      const res = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          slug,
          frontmatter: { title, updated },
          content,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (res.ok) {
        setStatus({ kind: "ok", text: "保存成功。" });
      } else if (res.status === 401) {
        setStatus({
          kind: "err",
          text: "登录已过期，请返回后台首页重新登录后再保存。",
        });
      } else {
        setStatus({ kind: "err", text: data?.error ?? "保存失败" });
      }
    } catch {
      setStatus({ kind: "err", text: "网络错误，保存失败。" });
    } finally {
      setSaving(false);
    }
  };

  const typeLabel = type === "specs" ? "专精攻略" : "通用攻略";

  return (
    <div className="space-y-4">
      {/* 页头 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-base-400">
            <Link href="/admin" className="hover:text-accent-300">
              管理后台
            </Link>{" "}
            / {typeLabel} / {slug}
          </p>
          <h1 className="mt-1 text-xl font-bold text-base-100">
            编辑{ typeLabel }
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPickImage}
            disabled={loading || uploading}
            className={btnGhost}
          >
            {uploading ? "上传中…" : "插入图片"}
          </button>
          <button
            type="button"
            onClick={() => {
              setVideoModalOpen(true);
              setVideoError("");
            }}
            disabled={loading}
            className={btnGhost}
          >
            插入B站视频
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={loading || saving}
            className={btnPrimary}
          >
            {saving ? "保存中…" : "保存"}
          </button>
        </div>
      </div>

      {/* 状态提示 */}
      {status && (
        <p
          className={
            status.kind === "ok"
              ? "rounded-md border border-emerald-900/60 bg-emerald-950/40 px-3 py-2 text-sm text-emerald-300"
              : status.kind === "err"
                ? "rounded-md border border-red-900/50 bg-red-950/40 px-3 py-2 text-sm text-red-300"
                : "rounded-md border border-base-700 bg-base-800 px-3 py-2 text-sm text-base-300"
          }
        >
          {status.text}
        </p>
      )}

      {/* 元信息 */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-base-400">
            标题（frontmatter.title）
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="攻略标题"
            disabled={loading}
            className={inputCls}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-base-400">
            更新日期（frontmatter.updated）
          </label>
          <input
            type="text"
            value={updated}
            onChange={(e) => setUpdated(e.target.value)}
            placeholder="例如 2025-01-15"
            disabled={loading}
            className={inputCls}
          />
        </div>
      </div>

      {/* 编辑 / 预览 分栏 */}
      {loading ? (
        <div className="rounded-xl border border-base-700 bg-base-900 px-4 py-16 text-center text-sm text-base-400">
          内容加载中…
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* 左：Markdown 编辑 */}
          <div className="flex flex-col">
            <p className="mb-1.5 text-xs font-medium text-base-400">
              Markdown 正文
            </p>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              spellCheck={false}
              className="min-h-[32rem] w-full flex-1 resize-y rounded-lg border border-base-700 bg-base-900 p-4 font-mono text-sm leading-6 text-base-100 placeholder:text-base-600 focus:border-accent-500 focus:outline-none"
              placeholder="在此编辑 Markdown 正文…"
            />
          </div>
          {/* 右：实时预览 */}
          <div className="flex flex-col">
            <p className="mb-1.5 flex items-center gap-2 text-xs font-medium text-base-400">
              实时预览
              {previewState === "loading" && (
                <span className="text-base-600">渲染中…</span>
              )}
              {previewState === "error" && (
                <span className="text-red-400">预览渲染失败</span>
              )}
            </p>
            <div className="min-h-[32rem] w-full flex-1 overflow-auto rounded-lg border border-base-700 bg-base-900 p-4">
              <div
                className="prose-wow"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            </div>
          </div>
        </div>
      )}

      {/* 隐藏的图片文件选择 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={onImageChange}
      />

      {/* B 站视频弹窗 */}
      {videoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setVideoModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-base-700 bg-base-900 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-base-100">
              插入 B 站视频
            </h2>
            <p className="mt-1 text-xs leading-5 text-base-400">
              输入 BV 号或完整视频链接（如
              https://www.bilibili.com/video/BV1xx411c7mD），将自动提取 BV
              号并插入播放器。
            </p>
            <input
              type="text"
              value={videoInput}
              onChange={(e) => setVideoInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onInsertVideo();
                }
              }}
              placeholder="BV 号或视频链接"
              autoFocus
              className={`${inputCls} mt-4`}
            />
            {videoError && (
              <p className="mt-2 text-xs text-red-300">{videoError}</p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setVideoModalOpen(false)}
                className={btnGhost}
              >
                取消
              </button>
              <button
                type="button"
                onClick={onInsertVideo}
                disabled={!videoInput.trim()}
                className={btnPrimary}
              >
                插入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
