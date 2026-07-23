"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

/* ============ 类型 ============ */

export interface SpecOption {
  value: string;
  label: string;
  className: string;
}

interface BilibiliUp {
  name: string;
  mid: string;
}

interface AdminConfigEditable {
  currentSeason: string;
  ngaCutoffDate: string;
  bilibiliUps: BilibiliUp[];
}

type AggKey = "patch-notes" | "nga-threads" | "bilibili-videos";

type Entry = Record<string, unknown>;

type Status = { kind: "ok" | "err" | "info"; text: string } | null;

const TABS: { key: AggKey; label: string }[] = [
  { key: "patch-notes", label: "职业版本改动" },
  { key: "nga-threads", label: "NGA 精华帖" },
  { key: "bilibili-videos", label: "B 站视频" },
];

/* ============ 样式常量 ============ */

const inputCls =
  "w-full rounded-md border border-base-700 bg-base-900 px-3 py-2 text-sm text-base-100 placeholder:text-base-600 focus:border-accent-500 focus:outline-none";
const btnPrimary =
  "rounded-md bg-accent-600 px-4 py-2 text-sm font-semibold text-base-950 transition-colors hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-50";
const btnGhost =
  "rounded-md border border-base-600 px-3 py-1.5 text-sm text-base-300 transition-colors hover:border-accent-600/60 hover:text-accent-300 disabled:cursor-not-allowed disabled:opacity-50";
const btnDanger =
  "rounded-md border border-red-900/60 px-2.5 py-1 text-xs text-red-300 transition-colors hover:bg-red-950/40 disabled:cursor-not-allowed disabled:opacity-50";
const thCls =
  "px-3 py-2 text-left text-xs font-medium tracking-wide text-base-400";
const tdCls = "px-3 py-2 align-top text-sm text-base-300";

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  const cls =
    status.kind === "ok"
      ? "border-emerald-900/60 bg-emerald-950/40 text-emerald-300"
      : status.kind === "err"
        ? "border-red-900/50 bg-red-950/40 text-red-300"
        : "border-base-700 bg-base-800 text-base-300";
  return (
    <p className={`rounded-md border px-3 py-2 text-sm ${cls}`}>
      {status.text}
    </p>
  );
}

function asStr(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

function asStrArray(v: unknown): string[] {
  return Array.isArray(v) ? v.map((x) => String(x)) : [];
}

/* ============ specIds 多选（checkbox 组） ============ */

function SpecIdsPicker({
  options,
  value,
  onChange,
}: {
  options: SpecOption[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const toggle = (v: string) => {
    onChange(
      value.includes(v) ? value.filter((x) => x !== v) : [...value, v]
    );
  };
  return (
    <div>
      <div className="max-h-44 overflow-y-auto rounded-md border border-base-700 bg-base-900 p-2">
        <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {options.map((o) => (
            <label
              key={o.value}
              className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-base-300 hover:bg-base-800"
            >
              <input
                type="checkbox"
                checked={value.includes(o.value)}
                onChange={() => toggle(o.value)}
                className="h-3.5 w-3.5 shrink-0 accent-accent-500"
              />
              <span className="truncate">{o.label}</span>
            </label>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-base-400">
        已选 {value.length} 个专精{value.length > 0 && `：${value.join("、")}`}
      </p>
    </div>
  );
}

/* ============ 主组件 ============ */

export default function AggregationManager({
  specOptions,
}: {
  specOptions: SpecOption[];
}) {
  /* ---- 参数设置 ---- */
  const [config, setConfig] = useState<AdminConfigEditable>({
    currentSeason: "",
    ngaCutoffDate: "",
    bilibiliUps: [],
  });
  const [configLoading, setConfigLoading] = useState(true);
  const [configSaving, setConfigSaving] = useState(false);
  const [configStatus, setConfigStatus] = useState<Status>(null);

  /* ---- 聚合数据 ---- */
  const [activeTab, setActiveTab] = useState<AggKey>("patch-notes");
  const [entriesMap, setEntriesMap] = useState<
    Partial<Record<AggKey, Entry[]>>
  >({});
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesSaving, setEntriesSaving] = useState(false);
  const [entriesStatus, setEntriesStatus] = useState<Status>(null);

  /* ---- 手动新增表单 ---- */
  const emptyForms: Record<AggKey, Record<string, unknown>> = {
    "patch-notes": {
      title: "",
      url: "",
      date: "",
      summary: "",
      specIds: [] as string[],
    },
    "nga-threads": {
      title: "",
      url: "",
      author: "",
      date: "",
      specIds: [] as string[],
    },
    "bilibili-videos": { bvid: "", title: "", url: "", upName: "", date: "" },
  };
  const [forms, setForms] =
    useState<Record<AggKey, Record<string, unknown>>>(emptyForms);

  const setForm = (key: AggKey, patch: Record<string, unknown>) =>
    setForms((f) => ({ ...f, [key]: { ...f[key], ...patch } }));

  /* ---- 加载配置 ---- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setConfigLoading(true);
      try {
        const res = await fetch("/api/admin/aggregation?key=config");
        if (!res.ok) {
          if (!cancelled)
            setConfigStatus({
              kind: "err",
              text:
                res.status === 401
                  ? "登录已过期，请返回后台首页重新登录。"
                  : "参数加载失败",
            });
          return;
        }
        const data = (await res.json()) as {
          config: {
            currentSeason?: string;
            ngaCutoffDate?: string;
            bilibiliUps?: { name: string; mid: string | number }[];
          };
        };
        if (cancelled) return;
        setConfig({
          currentSeason: data.config?.currentSeason ?? "",
          ngaCutoffDate: data.config?.ngaCutoffDate ?? "",
          bilibiliUps: Array.isArray(data.config?.bilibiliUps)
            ? data.config.bilibiliUps.map((u) => ({
                name: asStr(u.name),
                mid: asStr(u.mid),
              }))
            : [],
        });
      } catch {
        if (!cancelled)
          setConfigStatus({ kind: "err", text: "网络错误，参数加载失败。" });
      } finally {
        if (!cancelled) setConfigLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /* ---- 加载当前 tab 的 entries（每个 key 只拉一次） ---- */
  const loadEntries = useCallback(async (key: AggKey, force = false) => {
    setEntriesLoading(true);
    setEntriesStatus(null);
    try {
      const res = await fetch(
        `/api/admin/aggregation?key=${encodeURIComponent(key)}`
      );
      if (!res.ok) {
        setEntriesStatus({
          kind: "err",
          text:
            res.status === 401
              ? "登录已过期，请返回后台首页重新登录。"
              : "数据加载失败",
        });
        return;
      }
      const data = (await res.json()) as { entries: Entry[] };
      setEntriesMap((m) => ({
        ...m,
        [key]: Array.isArray(data.entries) ? data.entries : [],
      }));
      void force;
    } catch {
      setEntriesStatus({ kind: "err", text: "网络错误，数据加载失败。" });
    } finally {
      setEntriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (entriesMap[activeTab] === undefined) {
      void loadEntries(activeTab);
    }
  }, [activeTab, entriesMap, loadEntries]);

  /* ---- 保存配置 ---- */
  const onSaveConfig = async () => {
    if (configSaving) return;
    setConfigSaving(true);
    setConfigStatus({ kind: "info", text: "保存中…" });
    try {
      const res = await fetch("/api/admin/aggregation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "config", config }),
      });
      if (res.ok) {
        setConfigStatus({ kind: "ok", text: "参数已保存。" });
      } else {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setConfigStatus({
          kind: "err",
          text:
            res.status === 401
              ? "登录已过期，请重新登录。"
              : (data?.error ?? "参数保存失败"),
        });
      }
    } catch {
      setConfigStatus({ kind: "err", text: "网络错误，参数保存失败。" });
    } finally {
      setConfigSaving(false);
    }
  };

  /* ---- 覆盖保存某个 key 的 entries ---- */
  const persistEntries = async (key: AggKey, entries: Entry[]) => {
    setEntriesSaving(true);
    setEntriesStatus({ kind: "info", text: "保存中…" });
    try {
      const res = await fetch("/api/admin/aggregation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, entries }),
      });
      if (res.ok) {
        setEntriesMap((m) => ({ ...m, [key]: entries }));
        setEntriesStatus({ kind: "ok", text: "已保存。" });
        return true;
      }
      const data = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      setEntriesStatus({
        kind: "err",
        text:
          res.status === 401
            ? "登录已过期，请重新登录。"
            : (data?.error ?? "保存失败"),
      });
      return false;
    } catch {
      setEntriesStatus({ kind: "err", text: "网络错误，保存失败。" });
      return false;
    } finally {
      setEntriesSaving(false);
    }
  };

  const entries = entriesMap[activeTab] ?? [];

  /* ---- 删除一条 ---- */
  const onDelete = async (index: number) => {
    const next = entries.filter((_, i) => i !== index);
    await persistEntries(activeTab, next);
  };

  /* ---- 手动新增 ---- */
  const onAdd = async () => {
    const f = forms[activeTab];
    let entry: Entry;
    if (activeTab === "patch-notes") {
      if (!asStr(f.title).trim() || !asStr(f.url).trim()) {
        setEntriesStatus({ kind: "err", text: "请至少填写标题与链接。" });
        return;
      }
      entry = {
        id: `manual-${Date.now()}`,
        date: asStr(f.date).trim(),
        title: asStr(f.title).trim(),
        url: asStr(f.url).trim(),
        source: "手动添加",
        specIds: (f.specIds as string[]) ?? [],
        summary: asStr(f.summary).trim(),
      };
    } else if (activeTab === "nga-threads") {
      if (!asStr(f.title).trim() || !asStr(f.url).trim()) {
        setEntriesStatus({ kind: "err", text: "请至少填写标题与链接。" });
        return;
      }
      entry = {
        id: `manual-${Date.now()}`,
        title: asStr(f.title).trim(),
        url: asStr(f.url).trim(),
        author: asStr(f.author).trim(),
        date: asStr(f.date).trim(),
        specIds: (f.specIds as string[]) ?? [],
        digest: "",
      };
    } else {
      if (!asStr(f.bvid).trim() || !asStr(f.title).trim()) {
        setEntriesStatus({ kind: "err", text: "请至少填写 BV 号与标题。" });
        return;
      }
      const bvid = asStr(f.bvid).trim();
      entry = {
        bvid,
        title: asStr(f.title).trim(),
        url: asStr(f.url).trim() || `https://www.bilibili.com/video/${bvid}`,
        cover: "",
        upName: asStr(f.upName).trim(),
        mid: "",
        date: asStr(f.date).trim(),
        duration: "",
      };
    }
    const ok = await persistEntries(activeTab, [entry, ...entries]);
    if (ok) setForms((prev) => ({ ...prev, [activeTab]: emptyForms[activeTab] }));
  };

  /* ---- UP 主行编辑 ---- */
  const setUp = (i: number, patch: Partial<BilibiliUp>) =>
    setConfig((c) => ({
      ...c,
      bilibiliUps: c.bilibiliUps.map((u, idx) =>
        idx === i ? { ...u, ...patch } : u
      ),
    }));

  /* ============ 渲染 ============ */

  return (
    <div className="space-y-8">
      {/* 页头 */}
      <div>
        <p className="text-xs text-base-400">
          <Link href="/admin" className="hover:text-accent-300">
            管理后台
          </Link>{" "}
          / 聚合数据管理
        </p>
        <h1 className="mt-1 text-2xl font-bold text-base-100">
          聚合数据管理
        </h1>
        <p className="mt-1 text-sm text-base-400">
          配置抓取参数，并维护职业版本改动、NGA 精华帖与 B 站视频数据
        </p>
      </div>

      {/* ============ 参数设置区 ============ */}
      <section className="rounded-xl border border-base-700 bg-base-900 p-5">
        <h2 className="text-base font-semibold text-base-100">抓取参数设置</h2>
        {configLoading ? (
          <p className="mt-4 text-sm text-base-400">参数加载中…</p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-base-400">
                  当前赛季（currentSeason）
                </label>
                <input
                  type="text"
                  value={config.currentSeason}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, currentSeason: e.target.value }))
                  }
                  placeholder="例如 12.1 至暗之夜 S1"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-base-400">
                  NGA 帖子截止日期（ngaCutoffDate）
                </label>
                <input
                  type="text"
                  value={config.ngaCutoffDate}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, ngaCutoffDate: e.target.value }))
                  }
                  placeholder="例如 2025-01-01"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label className="text-xs font-medium text-base-400">
                  B 站 UP 主列表（bilibiliUps）
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setConfig((c) => ({
                      ...c,
                      bilibiliUps: [...c.bilibiliUps, { name: "", mid: "" }],
                    }))
                  }
                  className={btnGhost}
                >
                  + 添加 UP 主
                </button>
              </div>
              {config.bilibiliUps.length === 0 ? (
                <p className="rounded-md border border-dashed border-base-700 px-3 py-3 text-xs text-base-400">
                  暂无 UP 主，点击右上角「添加 UP 主」新增。
                </p>
              ) : (
                <ul className="space-y-2">
                  {config.bilibiliUps.map((u, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={u.name}
                        onChange={(e) => setUp(i, { name: e.target.value })}
                        placeholder="UP 主名称"
                        className={inputCls}
                      />
                      <input
                        type="text"
                        value={u.mid}
                        onChange={(e) => setUp(i, { mid: e.target.value })}
                        placeholder="mid（空间 UID）"
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((c) => ({
                            ...c,
                            bilibiliUps: c.bilibiliUps.filter(
                              (_, idx) => idx !== i
                            ),
                          }))
                        }
                        className={btnDanger}
                      >
                        删除
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onSaveConfig}
                disabled={configSaving}
                className={btnPrimary}
              >
                {configSaving ? "保存中…" : "保存参数"}
              </button>
              <div className="flex-1">
                <StatusLine status={configStatus} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ============ 数据 Tabs ============ */}
      <section className="rounded-xl border border-base-700 bg-base-900 p-5">
        {/* Tab 头 */}
        <div className="flex flex-wrap gap-2 border-b border-base-700 pb-3">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setActiveTab(t.key);
                setEntriesStatus(null);
              }}
              className={
                activeTab === t.key
                  ? "rounded-md bg-accent-600 px-3 py-1.5 text-sm font-semibold text-base-950"
                  : "rounded-md border border-base-600 px-3 py-1.5 text-sm text-base-300 transition-colors hover:border-accent-600/60 hover:text-accent-300"
              }
            >
              {t.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadEntries(activeTab, true)}
            disabled={entriesLoading}
            className={`${btnGhost} ml-auto`}
          >
            {entriesLoading ? "加载中…" : "刷新"}
          </button>
        </div>

        <div className="mt-3">
          <StatusLine status={entriesStatus} />
        </div>

        {/* 数据表 */}
        <div className="mt-3 overflow-x-auto rounded-lg border border-base-700">
          {entriesLoading && entries.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-base-400">
              数据加载中…
            </p>
          ) : entries.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-base-400">
              暂无数据，可在下方手动新增或运行聚合脚本抓取。
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-collapse">
              <thead className="bg-base-800">
                {activeTab === "patch-notes" && (
                  <tr>
                    <th className={thCls}>日期</th>
                    <th className={thCls}>标题</th>
                    <th className={thCls}>来源</th>
                    <th className={thCls}>关联专精</th>
                    <th className={thCls}>摘要</th>
                    <th className={thCls}>操作</th>
                  </tr>
                )}
                {activeTab === "nga-threads" && (
                  <tr>
                    <th className={thCls}>日期</th>
                    <th className={thCls}>标题</th>
                    <th className={thCls}>作者</th>
                    <th className={thCls}>关联专精</th>
                    <th className={thCls}>操作</th>
                  </tr>
                )}
                {activeTab === "bilibili-videos" && (
                  <tr>
                    <th className={thCls}>日期</th>
                    <th className={thCls}>BV 号</th>
                    <th className={thCls}>标题</th>
                    <th className={thCls}>UP 主</th>
                    <th className={thCls}>时长</th>
                    <th className={thCls}>操作</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-base-700">
                {entries.map((e, i) => (
                  <tr key={asStr(e.id) || asStr(e.bvid) || i}>
                    {activeTab === "patch-notes" && (
                      <>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.date)}
                        </td>
                        <td className={tdCls}>
                          {asStr(e.url) ? (
                            <a
                              href={asStr(e.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-accent-300 hover:underline"
                            >
                              {asStr(e.title)}
                            </a>
                          ) : (
                            asStr(e.title)
                          )}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.source)}
                        </td>
                        <td className={`${tdCls} text-xs`}>
                          {asStrArray(e.specIds).join("、") || "—"}
                        </td>
                        <td className={`${tdCls} max-w-56`}>
                          <span className="line-clamp-2 text-xs">
                            {asStr(e.summary)}
                          </span>
                        </td>
                      </>
                    )}
                    {activeTab === "nga-threads" && (
                      <>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.date)}
                        </td>
                        <td className={tdCls}>
                          {asStr(e.url) ? (
                            <a
                              href={asStr(e.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-accent-300 hover:underline"
                            >
                              {asStr(e.title)}
                            </a>
                          ) : (
                            asStr(e.title)
                          )}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.author)}
                        </td>
                        <td className={`${tdCls} text-xs`}>
                          {asStrArray(e.specIds).join("、") || "—"}
                        </td>
                      </>
                    )}
                    {activeTab === "bilibili-videos" && (
                      <>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.date)}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap font-mono text-xs`}>
                          {asStr(e.bvid)}
                        </td>
                        <td className={tdCls}>
                          {asStr(e.url) ? (
                            <a
                              href={asStr(e.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-accent-300 hover:underline"
                            >
                              {asStr(e.title)}
                            </a>
                          ) : (
                            asStr(e.title)
                          )}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.upName)}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>
                          {asStr(e.duration) || "—"}
                        </td>
                      </>
                    )}
                    <td className={tdCls}>
                      <button
                        type="button"
                        onClick={() => void onDelete(i)}
                        disabled={entriesSaving}
                        className={btnDanger}
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* 手动新增表单 */}
        <div className="mt-5 rounded-lg border border-base-700 bg-base-800/50 p-4">
          <h3 className="text-sm font-semibold text-base-100">手动新增</h3>
          <div className="mt-3 space-y-3">
            {activeTab === "patch-notes" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={asStr(forms["patch-notes"].title)}
                    onChange={(e) =>
                      setForm("patch-notes", { title: e.target.value })
                    }
                    placeholder="标题 *"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["patch-notes"].url)}
                    onChange={(e) =>
                      setForm("patch-notes", { url: e.target.value })
                    }
                    placeholder="链接 *（蓝帖/新闻地址）"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["patch-notes"].date)}
                    onChange={(e) =>
                      setForm("patch-notes", { date: e.target.value })
                    }
                    placeholder="日期，例如 2025-01-15"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["patch-notes"].summary)}
                    onChange={(e) =>
                      setForm("patch-notes", { summary: e.target.value })
                    }
                    placeholder="摘要"
                    className={inputCls}
                  />
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium text-base-400">
                    关联专精（specIds）
                  </p>
                  <SpecIdsPicker
                    options={specOptions}
                    value={(forms["patch-notes"].specIds as string[]) ?? []}
                    onChange={(v) => setForm("patch-notes", { specIds: v })}
                  />
                </div>
              </>
            )}
            {activeTab === "nga-threads" && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={asStr(forms["nga-threads"].title)}
                    onChange={(e) =>
                      setForm("nga-threads", { title: e.target.value })
                    }
                    placeholder="标题 *"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["nga-threads"].url)}
                    onChange={(e) =>
                      setForm("nga-threads", { url: e.target.value })
                    }
                    placeholder="链接 *（NGA 帖子地址）"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["nga-threads"].author)}
                    onChange={(e) =>
                      setForm("nga-threads", { author: e.target.value })
                    }
                    placeholder="作者"
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={asStr(forms["nga-threads"].date)}
                    onChange={(e) =>
                      setForm("nga-threads", { date: e.target.value })
                    }
                    placeholder="日期，例如 2025-01-15"
                    className={inputCls}
                  />
                </div>
                <div>
                  <p className="mb-1 text-xs font-medium text-base-400">
                    关联专精（specIds）
                  </p>
                  <SpecIdsPicker
                    options={specOptions}
                    value={(forms["nga-threads"].specIds as string[]) ?? []}
                    onChange={(v) => setForm("nga-threads", { specIds: v })}
                  />
                </div>
              </>
            )}
            {activeTab === "bilibili-videos" && (
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={asStr(forms["bilibili-videos"].bvid)}
                  onChange={(e) =>
                    setForm("bilibili-videos", { bvid: e.target.value })
                  }
                  placeholder="BV 号 *（如 BV1xx411c7mD）"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={asStr(forms["bilibili-videos"].title)}
                  onChange={(e) =>
                    setForm("bilibili-videos", { title: e.target.value })
                  }
                  placeholder="视频标题 *"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={asStr(forms["bilibili-videos"].url)}
                  onChange={(e) =>
                    setForm("bilibili-videos", { url: e.target.value })
                  }
                  placeholder="链接（留空则按 BV 号自动生成）"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={asStr(forms["bilibili-videos"].upName)}
                  onChange={(e) =>
                    setForm("bilibili-videos", { upName: e.target.value })
                  }
                  placeholder="UP 主名称"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={asStr(forms["bilibili-videos"].date)}
                  onChange={(e) =>
                    setForm("bilibili-videos", { date: e.target.value })
                  }
                  placeholder="日期，例如 2025-01-15"
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <button
                type="button"
                onClick={() => void onAdd()}
                disabled={entriesSaving}
                className={btnPrimary}
              >
                {entriesSaving ? "保存中…" : "新增并保存"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
