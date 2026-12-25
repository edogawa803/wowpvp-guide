"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ============ 类型 ============ */

interface HlComment {
  id: string;
  quote: string;
  text: string;
  nickname: string;
  ts: number;
  likes: number;
}

interface QuoteGroup {
  quote: string;
  comments: HlComment[];
  orphaned: boolean; // 原文已变更，页面上找不到 quote
}

interface BubbleState {
  x: number;
  y: number;
  quote: string;
}

interface ModalState {
  kind: "form" | "view";
  quote: string;
}

/* ============ 工具 ============ */

function normalizeWs(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function relativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "刚刚";
  if (min < 60) return `${min}分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour}小时前`;
  return `${Math.floor(hour / 24)}天前`;
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

/* ---- 点赞状态（localStorage，每浏览器每评论一次，可再点取消） ---- */

const LIKES_KEY = "hl_likes";

function readLikedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LIKES_KEY);
    const arr: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? (arr as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeLikedIds(ids: Set<string>) {
  try {
    localStorage.setItem(LIKES_KEY, JSON.stringify([...ids]));
  } catch {
    // 隐私模式等场景静默失败
  }
}

/** 组内评论排序：赞数降序，同赞按时间升序 */
function sortByLikes(cs: HlComment[]): HlComment[] {
  return [...cs].sort((a, b) => b.likes - a.likes || a.ts - b.ts);
}

/* ---- 正文文本节点遍历 ---- */

interface TextSeg {
  node: Text;
  start: number; // 在全文字符串中的起始偏移
  end: number;
}

function collectTextNodes(root: HTMLElement): { segs: TextSeg[]; full: string } {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      // 跳过已有的高亮包裹内部在重建时已 unwrap，此处只跳过空文本
      return (n.textContent ?? "").length > 0
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });
  const segs: TextSeg[] = [];
  let full = "";
  let node = walker.nextNode();
  while (node) {
    const t = node as Text;
    const text = t.data;
    segs.push({ node: t, start: full.length, end: full.length + text.length });
    full += text;
    node = walker.nextNode();
  }
  return { segs, full };
}

/* ---- 移除全部旧高亮，恢复原文节点结构 ---- */

function unwrapHighlights(container: HTMLElement) {
  if (container.querySelector("[data-arena-lab], [data-fire-guide]")) return;
  container
    .querySelectorAll("sup.hl-count")
    .forEach((el) => el.parentNode?.removeChild(el));
  container.querySelectorAll("span.hl-mark").forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
  container.normalize();
}

/* ---- 高亮渲染：对每组 quote 在 [data-article] 内做跨节点包裹 ---- */

function renderHighlights(container: HTMLElement, groups: QuoteGroup[]): string[] {
  unwrapHighlights(container);
  const matched: string[] = [];
  // 逐组执行：每组渲染后重新收集文本节点（DOM 已变化）
  for (const g of groups) {
    const needle = normalizeWs(g.quote);
    if (!needle) continue;
    const { segs, full } = collectTextNodes(container);
    // 归一化全文并建立归一化索引 → 原文偏移的映射
    const normChars: string[] = [];
    const normToRaw: number[] = [];
    let prevSpace = true; // 开头视为已 trim
    for (let i = 0; i < full.length; i++) {
      const ch = full[i];
      if (/\s/.test(ch)) {
        if (!prevSpace) {
          normChars.push(" ");
          normToRaw.push(i);
        }
        prevSpace = true;
      } else {
        normChars.push(ch);
        normToRaw.push(i);
        prevSpace = false;
      }
    }
    let norm = normChars.join("");
    if (norm.endsWith(" ")) {
      norm = norm.slice(0, -1);
      normToRaw.pop();
    }
    const idx = norm.indexOf(needle);
    if (idx < 0) continue; // 找不到 → 孤立
    const rawStart = normToRaw[idx];
    const lastNorm = idx + needle.length - 1;
    const rawEnd = normToRaw[lastNorm] + 1; // 原文结束偏移（exclusive）

    // 找出与 [rawStart, rawEnd) 相交的文本段，逐段 splitText 包裹
    const hitSegs = segs.filter((s) => s.end > rawStart && s.start < rawEnd);
    let lastMark: HTMLElement | null = null;
    for (const seg of hitSegs) {
      const localStart = Math.max(0, rawStart - seg.start);
      const localEnd = Math.min(seg.node.data.length, rawEnd - seg.start);
      if (localEnd <= localStart) continue;
      // splitText 两段切出中间部分
      let target = seg.node;
      if (localStart > 0) {
        target = target.splitText(localStart);
      }
      if (localEnd - localStart < target.data.length) {
        target.splitText(localEnd - localStart);
      }
      const mark = document.createElement("span");
      mark.className = "hl-mark";
      mark.dataset.hlQuote = g.quote;
      target.parentNode?.insertBefore(mark, target);
      mark.appendChild(target);
      lastMark = mark;
    }
    if (lastMark) {
      const sup = document.createElement("sup");
      sup.className = "hl-count";
      sup.dataset.hlQuote = g.quote;
      sup.textContent = String(g.comments.length);
      lastMark.parentNode?.insertBefore(sup, lastMark.nextSibling);
      matched.push(g.quote);
    }
  }
  return matched;
}

/* ============ 组件 ============ */

export default function HighlightComments({ page }: { page: string }) {
  const [groups, setGroups] = useState<QuoteGroup[]>([]);
  const [orphans, setOrphans] = useState<QuoteGroup[]>([]);
  const [bubble, setBubble] = useState<BubbleState | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState("");
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [liking, setLiking] = useState<string | null>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 首次挂载读取本机已点赞记录
  useEffect(() => {
    setLikedIds(readLikedIds());
  }, []);

  const total = groups.reduce((n, g) => n + g.comments.length, 0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  }, []);

  /* ---- 拉取评论并分组、渲染高亮 ---- */
  const load = useCallback(async () => {
    const container = document.querySelector<HTMLElement>("[data-article]");
    if (!container) return;
    containerRef.current = container;
    let comments: HlComment[] = [];
    try {
      const res = await fetch(`/api/comments?page=${encodeURIComponent(page)}`);
      const data = (await res.json()) as { ok?: boolean; comments?: HlComment[] };
      if (data.ok && Array.isArray(data.comments)) comments = data.comments;
    } catch {
      return;
    }
    // 路由切换后旧页面请求可能刚返回，不要改动交互页面的 React 节点。
    if (!container.isConnected || container.querySelector("[data-arena-lab], [data-fire-guide]")) return;
    // 按 quote 分组（保持 ts 升序）
    const map = new Map<string, HlComment[]>();
    for (const c of comments) {
      const key = c.quote;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(c);
    }
    const gs: QuoteGroup[] = [...map.entries()].map(([quote, cs]) => ({
      quote,
      comments: cs,
      orphaned: false,
    }));
    const matched = renderHighlights(container, gs);
    const matchedSet = new Set(matched);
    for (const g of gs) g.orphaned = !matchedSet.has(g.quote);
    setGroups(gs);
    setOrphans(gs.filter((g) => g.orphaned));
  }, [page]);

  useEffect(() => {
    load();
    const c = containerRef.current;
    return () => {
      if (c) unwrapHighlights(c);
    };
  }, [load]);

  /* ---- 划词气泡 ---- */
  useEffect(() => {
    const onSelect = () => {
      // 等 selection 稳定
      setTimeout(() => {
        const sel = window.getSelection();
        const container = containerRef.current;
        if (!sel || sel.isCollapsed || !container) {
          setBubble(null);
          return;
        }
        const range = sel.getRangeAt(0);
        if (
          !container.contains(range.startContainer) ||
          !container.contains(range.endContainer)
        ) {
          setBubble(null);
          return;
        }
        const quote = normalizeWs(sel.toString());
        if (quote.length < 4 || quote.length > 200) {
          setBubble(null);
          return;
        }
        const rect = range.getBoundingClientRect();
        setBubble({
          x: rect.right,
          y: rect.bottom + window.scrollY + 8,
          quote,
        });
      }, 10);
    };
    const hide = (e: MouseEvent | TouchEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest(".hl-bubble")) return;
      setBubble(null);
    };
    document.addEventListener("mouseup", onSelect);
    document.addEventListener("touchend", onSelect);
    document.addEventListener("mousedown", hide);
    return () => {
      document.removeEventListener("mouseup", onSelect);
      document.removeEventListener("touchend", onSelect);
      document.removeEventListener("mousedown", hide);
    };
  }, []);

  /* ---- 点击高亮 → 查看评论 ---- */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = (e.target as HTMLElement).closest(
        ".hl-mark, .hl-count"
      ) as HTMLElement | null;
      if (!t) return;
      const q = t.dataset.hlQuote;
      if (q) setModal({ kind: "view", quote: q });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  /* ---- Esc 关闭 ---- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModal(null);
        setPanelOpen(false);
        setBubble(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /* ---- 打开评论表单 ---- */
  const openForm = (quote: string) => {
    setNickname(localStorage.getItem("hl_nickname") ?? "");
    setText("");
    setBubble(null);
    setModal({ kind: "form", quote });
  };

  /* ---- 提交 ---- */
  const submit = async () => {
    if (!modal || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page,
          quote: modal.quote,
          text,
          nickname: nickname.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        alert(data.error || "提交失败，请稍后再试");
        return;
      }
      if (nickname.trim()) localStorage.setItem("hl_nickname", nickname.trim());
      setModal(null);
      await load();
      showToast("评论已发布");
    } catch {
      alert("网络异常，请稍后再试");
    } finally {
      setSubmitting(false);
    }
  };

  /* ---- 点赞 / 取消点赞（乐观更新，失败回滚） ---- */
  const toggleLike = async (c: HlComment) => {
    if (liking) return;
    const liked = likedIds.has(c.id);
    const delta = liked ? -1 : 1;
    setLiking(c.id);
    // 乐观更新
    const prevGroups = groups;
    setGroups((gs) =>
      gs.map((g) => ({
        ...g,
        comments: g.comments.map((x) =>
          x.id === c.id ? { ...x, likes: Math.max(0, x.likes + delta) } : x
        ),
      }))
    );
    const nextIds = new Set(likedIds);
    if (liked) nextIds.delete(c.id);
    else nextIds.add(c.id);
    setLikedIds(nextIds);
    writeLikedIds(nextIds);
    try {
      const res = await fetch("/api/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page, id: c.id, delta }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        likes?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "点赞失败");
      }
      // 以服务器返回的赞数为准
      setGroups((gs) =>
        gs.map((g) => ({
          ...g,
          comments: g.comments.map((x) =>
            x.id === c.id ? { ...x, likes: data.likes ?? x.likes } : x
          ),
        }))
      );
    } catch (err) {
      // 回滚
      setGroups(prevGroups);
      const rb = new Set(nextIds);
      if (liked) rb.add(c.id);
      else rb.delete(c.id);
      setLikedIds(rb);
      writeLikedIds(rb);
      showToast(err instanceof Error ? err.message : "网络异常，点赞失败");
    } finally {
      setLiking(null);
    }
  };

  /* ---- 面板点击组：滚动 + 闪烁 + 打开弹层 ---- */
  const jumpToGroup = (g: QuoteGroup) => {
    setPanelOpen(false);
    if (!g.orphaned) {
      const el = document.querySelector<HTMLElement>(
        `.hl-mark[data-hl-quote="${CSS.escape(g.quote)}"]`
      );
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        document
          .querySelectorAll(`.hl-mark[data-hl-quote="${CSS.escape(g.quote)}"]`)
          .forEach((m) => {
            m.classList.remove("hl-flash");
            // 触发重排以重启动画
            void (m as HTMLElement).offsetWidth;
            m.classList.add("hl-flash");
          });
      }
    }
    setTimeout(() => setModal({ kind: "view", quote: g.quote }), g.orphaned ? 0 : 350);
  };

  const modalGroup = modal
    ? groups.find((g) => g.quote === modal.quote) ?? null
    : null;

  return (
    <>
      {/* 划词气泡 */}
      {bubble && (
        <button
          type="button"
          className="hl-bubble"
          style={{ left: bubble.x, top: bubble.y }}
          onClick={() => openForm(bubble.quote)}
        >
          ✏️ 划线评论
        </button>
      )}

      {/* 评论表单 / 查看弹层 */}
      {modal && (
        <div
          className="hl-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModal(null);
          }}
        >
          <div className="hl-card" role="dialog" aria-modal="true">
            <div className="hl-quote-box">
              <span className="hl-quote-label">引用原文</span>
              <p className="hl-quote-text">{truncate(modal.quote, 120)}</p>
            </div>

            {modal.kind === "form" ? (
              <div className="hl-form">
                <input
                  className="hl-input"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={20}
                  placeholder="匿名玩家"
                />
                <textarea
                  className="hl-textarea"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder="写下你的看法…"
                  autoFocus
                />
                <div className="hl-actions">
                  <button
                    type="button"
                    className="hl-btn hl-btn-ghost"
                    onClick={() => setModal(null)}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    className="hl-btn hl-btn-primary"
                    disabled={submitting || text.trim().length === 0}
                    onClick={submit}
                  >
                    {submitting ? "提交中…" : "发布评论"}
                  </button>
                </div>
              </div>
            ) : (
              <ul className="hl-comment-list">
                {sortByLikes(modalGroup?.comments ?? []).map((c) => (
                  <li key={c.id} className="hl-comment-item">
                    <div className="hl-comment-meta">
                      <span className="hl-comment-nick">{c.nickname}</span>
                      <span className="hl-comment-time">
                        {relativeTime(c.ts)}
                      </span>
                      <button
                        type="button"
                        className={`hl-like-btn${
                          likedIds.has(c.id) ? " hl-like-btn-liked" : ""
                        }`}
                        disabled={liking === c.id}
                        onClick={() => toggleLike(c)}
                        aria-label={likedIds.has(c.id) ? "取消点赞" : "点赞"}
                      >
                        👍 {c.likes > 0 ? c.likes : ""}
                      </button>
                    </div>
                    <p className="hl-comment-text">{c.text}</p>
                  </li>
                ))}
                {(modalGroup?.comments.length ?? 0) === 0 && (
                  <li className="hl-comment-empty">暂无评论</li>
                )}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* 全部划线评论抽屉 */}
      {panelOpen && (
        <div
          className="hl-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPanelOpen(false);
          }}
        >
          <aside className="hl-drawer">
            <div className="hl-drawer-head">
              <span>全部划线评论 · {total}</span>
              <button
                type="button"
                className="hl-drawer-close"
                onClick={() => setPanelOpen(false)}
                aria-label="关闭"
              >
                ×
              </button>
            </div>
            <ul className="hl-drawer-list">
              {[...groups]
                .sort((a, b) => {
                  const la = a.comments.reduce((n, c) => n + c.likes, 0);
                  const lb = b.comments.reduce((n, c) => n + c.likes, 0);
                  if (lb !== la) return lb - la;
                  return (
                    (b.comments[b.comments.length - 1]?.ts ?? 0) -
                    (a.comments[a.comments.length - 1]?.ts ?? 0)
                  );
                })
                .map((g) => {
                  // 摘要展示该组获赞最多的评论
                  const top = sortByLikes(g.comments)[0];
                  const groupLikes = g.comments.reduce((n, c) => n + c.likes, 0);
                  return (
                    <li key={g.quote}>
                      <button
                        type="button"
                        className="hl-drawer-group"
                        onClick={() => jumpToGroup(g)}
                      >
                        <p className="hl-drawer-quote">
                          {truncate(g.quote, 60)}
                          {g.orphaned && (
                            <span className="hl-orphan-tag">原文已更新</span>
                          )}
                        </p>
                        <p className="hl-drawer-summary">
                          {g.comments.length} 条评论
                          {groupLikes > 0 && ` · 👍${groupLikes}`} ·{" "}
                          {top.nickname}：{truncate(top.text, 40)}
                        </p>
                      </button>
                    </li>
                  );
                })}
              {groups.length === 0 && (
                <li className="hl-comment-empty">还没有划线评论，选中正文文字试试</li>
              )}
            </ul>
          </aside>
        </div>
      )}

      {/* 右下角浮动按钮 */}
      {total > 0 && (
        <button
          type="button"
          className="hl-fab"
          onClick={() => setPanelOpen(true)}
        >
          💬 划线评论 · {total}
          {orphans.length > 0 && (
            <span className="hl-fab-orphan">（{orphans.length} 组原文已更新）</span>
          )}
        </button>
      )}

      {/* Toast */}
      {toast && <div className="hl-toast">{toast}</div>}
    </>
  );
}
