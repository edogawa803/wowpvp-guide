"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface SearchResultItem {
  type: "spec" | "guide";
  slug: string;
  title: string;
  excerpt: string;
  classId?: string;
}

function hrefOf(item: SearchResultItem): string {
  return item.type === "spec" ? `/specs/${item.slug}` : `/guides/${item.slug}`;
}

export default function SearchBox() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // 防抖 300ms 请求搜索接口
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as SearchResultItem[];
        setResults(data);
        setOpen(true);
        setActiveIndex(data.length > 0 ? 0 : -1);
      } catch {
        /* 请求被取消或失败时保持现状 */
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // 点击组件外部时收起下拉
  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  // 键盘选中项滚动进可视区
  useEffect(() => {
    if (activeIndex < 0 || !listRef.current) return;
    listRef.current.children[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const go = useCallback(
    (item: SearchResultItem) => {
      setOpen(false);
      setQuery("");
      setResults([]);
      router.push(hrefOf(item));
    },
    [router]
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (results.length ? (i + 1) % results.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        results.length ? (i - 1 + results.length) % results.length : -1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = results[activeIndex] ?? results[0];
      if (target) go(target);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative w-40 sm:w-52">
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="搜索攻略…"
        aria-label="全站搜索"
        className="w-full rounded-md border border-base-700 bg-base-800 px-3 py-1.5 text-sm text-base-200 placeholder:text-base-400 focus:border-accent-400 focus:outline-none"
      />
      {open && query.trim() && (
        <ul
          ref={listRef}
          className="absolute right-0 top-full z-50 mt-2 max-h-96 w-72 overflow-y-auto rounded-lg border border-base-700 bg-base-900 py-1 shadow-lg shadow-black/40 sm:w-80"
        >
          {results.length === 0 ? (
            <li className="px-4 py-3 text-sm text-base-400">没有找到相关内容</li>
          ) : (
            results.map((item, i) => (
              <li key={`${item.type}-${item.slug}`}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => go(item)}
                  className={`block w-full px-4 py-2.5 text-left transition-colors ${
                    i === activeIndex ? "bg-base-800" : ""
                  }`}
                >
                  <span className="flex items-baseline gap-2">
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] leading-none ${
                        item.type === "spec"
                          ? "bg-accent-400/15 text-accent-400"
                          : "bg-base-700 text-base-300"
                      }`}
                    >
                      {item.type === "spec" ? "专精" : "攻略"}
                    </span>
                    <span className="truncate text-sm font-medium text-base-100">
                      {item.title}
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-base-400">
                    {item.excerpt}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
