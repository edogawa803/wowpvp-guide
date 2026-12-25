"use client";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronRight,
  Copy,
  RefreshCw,
  Shield,
  Swords,
  Trophy,
  BookOpen,
  Check,
  Layers3,
  ChevronDown,
  CircleAlert,
} from "lucide-react";
import { specs, type Spec } from "@/lib/ladder/catalog";
import {
  slots,
  type Selection,
  type Region,
  type Board,
  type Entry,
  type Item,
  type Talent,
  type Profile,
} from "@/lib/ladder/model";
import { comparison, type Section } from "@/lib/ladder/compare";
import TalentTrees from "./TalentTrees";

const errors: Record<string, string> = {
  SEASON: "两个地区的赛季暂不一致，已暂停合并。请稍后重试。",
  FORMAT: "官网返回的数据格式有变，暂时无法核对。",
  IDENTITY: "角色信息与榜单不一致，已隐藏配置。",
  SPEC_CHANGED: "角色当前专精已变化，已排除这套配置。",
  BATCH: "翻页时榜单已更新，仅展示同一批次的数据。",
  UNAVAILABLE: "官方页面暂不可用。",
  TIMEOUT: "访问官网超时，请稍后重试。",
  LIMIT: "官网暂时限制访问，请稍后再试。",
  BUSY: "查询较多，请稍后重试。",
  UPSTREAM: "暂时无法连接暴雪官网。",
};
const explain = (s: string) => errors[s] ?? errors.UPSTREAM;
const fmt = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })
    : "未知";
const categories = {
  pvp: "PvP 天赋",
  hero: "英雄天赋",
  specialization: "专精天赋",
  class: "职业天赋",
};
const groups = Object.keys(categories) as (keyof typeof categories)[];
const panels = ["配置概览", "天赋树", "全身装备", "玩家对比"];
const findSpec = (slug: string | null) =>
  specs.find((s) => s.slug === slug) ??
  specs.find((s) => s.slug === "mage-fire")!;
const regions = { us: "美服", eu: "欧服" };
function RegionBadge({ region }: { region: Region }) {
  return <span className={"ld-region " + region}>{regions[region]}</span>;
}
function initial(): Selection {
  const params = new URLSearchParams(window.location.search);
  return {
    bracket: params.get("bracket") === "shuffle" ? "shuffle" : "3v3",
    spec: findSpec(params.get("spec")),
  };
}
function Icon({ src, alt = "" }: { src: string | null; alt?: string }) {
  const [bad, set] = useState("");
  return src && bad !== src ? (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => set(src)}
    />
  ) : (
    <span className="ld-placeholder">
      <Shield />
    </span>
  );
}
function CopyCode({
  code,
  author = false,
}: {
  code: string | null;
  author?: boolean;
}) {
  const [state, set] = useState("");
  const label = author ? "复制作者天赋码" : "复制玩家天赋码";
  return (
    <div className="ld-copy">
      <button
        className={author ? "" : "gold"}
        aria-label={label}
        disabled={!code}
        onClick={async () => {
          if (!code) return;
          try {
            await navigator.clipboard.writeText(code);
            set("ok");
            setTimeout(() => set(""), 2800);
          } catch {
            set("manual");
          }
        }}
      >
        {state === "ok" ? <Check /> : <Copy />}
        {!code ? "暂无导入码" : state === "ok" ? "已复制" : label}
      </button>
      {state === "manual" && (
        <input
          aria-label="手动复制天赋码"
          readOnly
          value={code ?? ""}
          onFocus={(e) => e.currentTarget.select()}
          autoFocus
        />
      )}
    </div>
  );
}

export default function Ladder({ codes }: { codes: string[] }) {
  const [q, select] = useState(initial),
    [round, reload] = useState(0);
  const [board, put] = useState<Board | null>(null),
    [busy, loading] = useState(true),
    [error, fail] = useState("");
  const [who, pick] = useState(""),
    [tab, switchTab] = useState(() =>
      new URLSearchParams(location.search).get("view") === "tree" ? 1 : 0,
    );
  const { bracket, spec } = q;
  const queryKey = [bracket, spec.slug].join("/");
  function update(next: Partial<Selection>) {
    select({ ...q, ...next });
    put(null);
    reload(0);
    fail("");
    loading(true);
    pick("");
    if (tab !== 1) switchTab(0);
  }
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (tab === 1) params.set("view", "tree");
    else params.delete("view");
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + (params.size ? "?" + params : "") + "#talents",
    );
  }, [tab]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("spec", spec.slug);
    params.delete("region");
    params.delete("range");
    params.set("bracket", bracket);
    window.history.replaceState(
      window.history.state,
      "",
      "?" + params + "#talents",
    );
    const abort = new AbortController();
    const api = "/api/v1/leaderboards/" + bracket + "/" + spec.slug;
    async function load(summary: boolean) {
      const res = await fetch(
        api +
          (summary ? "?view=roster" : "?view=full") +
          (round ? "&refresh=1" : ""),
        {
          signal: abort.signal,
          cache: "no-store",
        },
      );
      const out = await res.json();
      if (!res.ok) throw new Error(out.error);
      return out.data as Board;
    }
    async function read() {
      loading(true);
      fail("");
      try {
        const list = await load(true);
        if (abort.signal.aborted) return;
        put((old) =>
          old &&
          old.sources.every(
            (s, i) =>
              s.updated === list.sources[i]?.updated &&
              s.warning === list.sources[i]?.warning,
          ) &&
          old.entries.every(
            (e, i) =>
              e.key === list.entries[i]?.key &&
              e.rating === list.entries[i]?.rating,
          ) &&
          old.entries.length === list.entries.length
            ? old
            : list,
        );
        if (list.entries.length) {
          const full = await load(false);
          if (!abort.signal.aborted) put(full);
        }
      } catch (e) {
        if (!abort.signal.aborted)
          fail(explain(e instanceof Error ? e.message : ""));
      } finally {
        if (!abort.signal.aborted) loading(false);
      }
    }
    read();
    return () => abort.abort();
  }, [bracket, spec.slug, round]);
  const players = board?.entries ?? [];
  const current =
    players.find((e) => e.key === who) ??
    players.find((e) => e.profile) ??
    players[0];
  const count = players.filter((p) => p.profile).length;
  const partial =
    board && (board.invalid > 0 || board.sources.some((s) => s.warning));
  const authorCode =
    spec.slug === "mage-fire"
      ? codes[0]
      : spec.slug === "mage-frost"
        ? codes[1]
        : null;
  return (
    <div className="ladder">
      <div className="ld-top">
        <h1>
          <img src={"/icons/spec_" + spec.slug + ".jpg"} alt="" />
          天梯高分玩家
        </h1>
        <div className="ld-filters">
          <select
            value={bracket}
            aria-label="竞技场模式"
            onChange={(e) =>
              update({ bracket: e.target.value === "3v3" ? "3v3" : "shuffle" })
            }
          >
            <option value="3v3">3v3</option>
            <option value="shuffle">单排轮斗</option>
          </select>
          <select
            value={spec.slug}
            aria-label="选择专精"
            onChange={(e) => update({ spec: findSpec(e.target.value) })}
          >
            {Array.from(new Set(specs.map((s) => s.className))).map((c) => (
              <optgroup key={c} label={c}>
                {specs
                  .filter((s) => s.className === c)
                  .map((s) => (
                    <option value={s.slug} key={s.slug}>
                      {s.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <button
            title="重新查询，官网数据至少缓存 1 分钟"
            aria-label="刷新榜单"
            onClick={() => reload((r) => r + 1)}
            disabled={busy}
          >
            <RefreshCw className={busy ? "ld-spin" : ""} />
          </button>
        </div>
      </div>
      <div className="ld-source">
        <span role="status">
          {board
            ? board.season +
              "　·　已查 " +
              board.scanned +
              " 条" +
              (board.invalid ? "，未识别 " + board.invalid + " 条" : "")
            : error
              ? "天梯读取失败"
              : "正在按评分查找" + spec.name + "前 5 名…"}
          {busy && board ? "　·　正在核对角色…" : ""}
        </span>
        {board && (
          <details className="ld-sources">
            <summary>榜单来源</summary>
            <div>
              {board.sources.map((s) => (
                <a key={s.region} target="_blank" rel="noreferrer" href={s.url}>
                  {regions[s.region]} ·{" "}
                  {s.updated ? "更新于 " + fmt(s.updated) : "暂不可用"}
                  <ArrowUpRight />
                </a>
              ))}
            </div>
          </details>
        )}
      </div>
      {error && (
        <div className="ld-warn" role="alert">
          <CircleAlert />
          {error}
          {board && " 已保留上一次结果。"}
          <button disabled={busy} onClick={() => reload((r) => r + 1)}>
            重试
          </button>
        </div>
      )}
      {board?.sources.map(
        (s) =>
          s.warning && (
            <div key={s.region} className="ld-warn" role="alert">
              {regions[s.region]}
              {s.scanned ? "数据不完整" : "暂未计入"}，仅展示已查到的角色。
              {explain(s.warning)}
            </div>
          ),
      )}
      {!board && !error && (
        <div className="ld-skeleton" aria-label="读取榜单中">
          <div />
          <div />
        </div>
      )}
      {board && (
        <>
          <div className="ld-caption">
            {spec.name} · {bracket === "3v3" ? "3v3" : "单排轮斗"}
            ，按评分从高到低展示
            {partial
              ? "已核实的 " + players.length + " 名角色"
              : players.length === 5
                ? "前 5 名"
                : players.length + " 名角色"}
            。英雄榜配置可能与比赛时不同。
          </div>
          {current && (
            <div className={"ld-layout" + (tab === 1 ? " ld-wide" : "")}>
              <div className="ld-list">
                <h2>
                  <Trophy />
                  高分角色
                  <span>
                    {busy
                      ? "核对中"
                      : count + " / " + players.length + " 份配置"}
                  </span>
                </h2>
                <div className="ld-people">
                  {players.map((p, i) => (
                    <button
                      key={p.key}
                      aria-pressed={p.key === current.key}
                      onClick={() => {
                        pick(p.key);
                        if (tab === 3) switchTab(0);
                      }}
                    >
                      <span className="ld-rank">#{i + 1}</span>
                      <Icon src={p.avatar} />
                      <span className="ld-identity">
                        <span className="ld-name">
                          <strong title={p.name}>{p.name}</strong>
                          <RegionBadge region={p.region} />
                          {p.reason && (
                            <CircleAlert
                              className="ld-incomplete"
                              aria-label="资料缺失"
                            />
                          )}
                        </span>
                        <small>
                          #{i + 1} · {p.realm}
                          {p.reason ? " · 资料缺失" : ""}
                        </small>
                      </span>
                      <b>{p.rating}</b>
                      <ChevronRight />
                    </button>
                  ))}
                </div>
                <button
                  className="ld-compare"
                  aria-pressed={tab === 3}
                  onClick={() => switchTab(3)}
                >
                  <ChartNoAxesColumn />
                  对比天赋与装备
                </button>
              </div>
              <article className="ld-detail">
                <div className="ld-tabs">
                  {panels.map((label, i) => (
                    <button
                      key={i}
                      aria-pressed={tab === i}
                      onClick={() => switchTab(i)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {tab === 3 ? (
                  <Compare key={queryKey} players={players} busy={busy} />
                ) : (
                  <Player
                    key={queryKey + (tab === 1 ? "tree" : current.key)}
                    player={current}
                    players={players}
                    tab={tab}
                    busy={busy}
                    spec={spec}
                    go={switchTab}
                  />
                )}
              </article>
            </div>
          )}
          {!current && !busy && (
            <div className="ld-empty">
              <Swords />
              <h2>
                {partial ? "当前已查范围" : "公开榜单"}暂无匹配的{spec.name}
              </h2>
              <p>可以切换竞技场模式查看其他榜单。</p>
            </div>
          )}
          {!busy && players.length < 5 && (
            <div className="ld-more">
              <button
                onClick={() =>
                  update({ bracket: bracket === "shuffle" ? "3v3" : "shuffle" })
                }
              >
                查看{bracket === "3v3" ? "单排轮斗" : "3v3"}榜
              </button>
            </div>
          )}
        </>
      )}
      <div className="ld-guide">
        <BookOpen />
        <div>
          <b>
            {spec.name}攻略{authorCode ? " · 作者推荐" : ""}
          </b>
          {authorCode && (
            <p>
              {spec.slug === "mage-fire"
                ? "日怒 · 队友有野德或盗贼时，可考虑冰墙配合点杀。"
                : "极咒 · 面对近战且队友不是敏锐贼时，可选积雪补控制。"}
            </p>
          )}
        </div>
        {authorCode && <CopyCode key={spec.slug} code={authorCode} author />}
        {spec.slug === "mage-fire" && (
          <a href="/specs/mage-fire/illustrated">
            图文版 <ArrowUpRight />
          </a>
        )}
        <a href={"/specs/" + spec.slug}>
          原攻略 <ArrowUpRight />
        </a>
      </div>
      <p className="ld-foot">
        数据来自暴雪公开天梯与英雄榜 · 时间按本机时区显示
        {board ? " · 榜单读取于 " + fmt(board.observedAt) : ""} · 按需读取，缓存
        10 分钟，手动刷新间隔至少 1 分钟。请在游戏内核对天赋版本与 PvP 槽位。
      </p>
    </div>
  );
}

function Player({
  player: p,
  players,
  tab,
  busy,
  spec,
  go,
}: {
  player: Entry;
  players: Entry[];
  tab: number;
  busy: boolean;
  spec: Spec;
  go: (index: number) => void;
}) {
  const r = p.profile;
  return (
    <>
      <div className="ld-person">
        <Icon src={p.avatar} />
        <div>
          <h2>
            {p.name}
            <RegionBadge region={p.region} />
            <a href={p.url} target="_blank" rel="noreferrer">
              英雄榜
              <ArrowUpRight />
            </a>
          </h2>
          <div>
            {spec.name} · {p.realm} · 所在地区榜 #{p.rank}
          </div>
        </div>
        {r && <CopyCode key={p.key} code={r.code} />}
      </div>
      {!r ? (
        <div className="ld-warn">
          {busy
            ? "正在读取角色天赋、装备与属性…"
            : explain(p.reason ?? "UPSTREAM")}
        </div>
      ) : (
        <>
          {r.outdated && (
            <div className="ld-warn">英雄榜已将该角色标为过期。</div>
          )}
          {tab !== 1 && (
            <div className="ld-facts">
              {[
                ["天梯评分", p.rating],
                ["英雄天赋", r.hero || "未知"],
                ["平均装等", r.level ?? "—"],
                [
                  "赛季胜场",
                  p.won !== null && p.played !== null
                    ? p.won + " / " + p.played
                    : "—",
                ],
              ].map(([label, v]) => (
                <div key={label}>
                  <span>{label}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          )}
          {tab === 0 && (
            <>
              <div className="ld-section">
                <h3>
                  <Swords />
                  PvP 天赋
                </h3>
                <button onClick={() => go(1)}>
                  查看天赋树
                  <ChevronRight />
                </button>
              </div>
              <TalentList items={r.talents.pvp} />
              <div className="ld-section">
                <h3>
                  <Layers3 />
                  角色副属性
                </h3>
                <span>英雄榜面板</span>
              </div>
              <Stats profile={r} />
              <div className="ld-section">
                <h3>
                  <Shield />
                  武器与饰品
                </h3>
                <button onClick={() => go(2)}>
                  全部装备
                  <ChevronRight />
                </button>
              </div>
              <Items
                items={r.gear.filter((g) =>
                  /HAND$|^TRINKET|^RANGED/.test(g.slot),
                )}
              />
            </>
          )}
          {tab === 1 && (
            <TalentTrees
              spec={spec}
              profile={r}
              samples={players.flatMap((p) => (p.profile ? [p.profile] : []))}
              pvp={<TalentList items={r.talents.pvp} />}
            >
              {groups.map((k) => (
                <div key={k}>
                  <div className="ld-section">
                    <h3>
                      {categories[k]} · {r.talents[k].length}
                    </h3>
                  </div>
                  <TalentList items={r.talents[k]} />
                </div>
              ))}
            </TalentTrees>
          )}
          {tab === 2 && (
            <>
              <div className="ld-section">
                <h3>角色副属性</h3>
                <span>英雄榜面板</span>
              </div>
              <Stats profile={r} />
              <div className="ld-section">
                <h3>已穿戴装备 · {r.gear.length} 件</h3>
                <span>点击查看属性</span>
              </div>
              <Items items={r.gear} />
            </>
          )}
          <p className="ld-foot">
            角色更新于 {fmt(r.updated)} ·
            装等及属性以英雄榜为准，未换算场内加成。
          </p>
        </>
      )}
    </>
  );
}
function Stats({ profile }: { profile: Profile }) {
  if (!profile.attributes.length) return <p>暂无属性数据</p>;
  const top = Math.max(...profile.attributes.map((s) => s.value), 1);
  return (
    <div className="ld-stats">
      {profile.attributes.map((a) => (
        <div key={a.label}>
          <span>{a.label}</span> <b>{a.value.toFixed(1)}%</b>
          <i style={{ width: Math.max(0, (a.value / top) * 100) + "%" }} />
        </div>
      ))}
    </div>
  );
}
function TalentList({ items }: { items: Talent[] }) {
  const [open, show] = useState<Talent | null>(null);
  if (!items.length) return <p className="ld-missing">英雄榜暂无这组天赋。</p>;
  return (
    <>
      <div className="ld-talents">
        {items.map((t, i) => (
          <button
            key={i}
            aria-pressed={open === t}
            onClick={() => show(open === t ? null : t)}
          >
            <Icon src={t.icon} />
            <span>
              {t.name}
              {(t.rank ?? 0) > 1 ? " ×" + t.rank : ""}
            </span>
          </button>
        ))}
      </div>
      {open && items.includes(open) && (
        <div className="ld-tip">
          <b>
            {open.name}　{open.cooldown}
          </b>
          <p>{open.description || "暂无说明"}</p>
        </div>
      )}
    </>
  );
}
function Items({ items }: { items: Item[] }) {
  if (!items.length) return <p className="ld-missing">英雄榜暂无对应装备。</p>;
  return (
    <div className="ld-items">
      {items.map((g) => (
        <details key={g.slot}>
          <summary>
            <Icon src={g.icon} />
            <div>
              <span>{slots[g.slot]}</span>
              <strong data-quality={g.quality}>{g.name}</strong>
              {g.enchants.map((ench, i) => (
                <small key={i}>{ench}</small>
              ))}
              {g.gems.map((gem, i) => (
                <small key={i}>◇ {gem.name}</small>
              ))}
            </div>
            <b>{g.level ?? "—"}</b>
            <ChevronDown />
          </summary>
          <div className="ld-attrs">
            {g.set && <b>{g.set}</b>}
            <p>{g.stats.join("　") || "暂无属性明细"}</p>
            {g.gems.map((gem, i) => (
              <p key={i}>{gem.detail}</p>
            ))}
            <small>{g.id && "物品 ID " + g.id}</small>
          </div>
        </details>
      ))}
    </div>
  );
}
function Compare({ players, busy }: { players: Entry[]; busy: boolean }) {
  const [section, set] = useState<Section>("pvp"),
    [slot, change] = useState("TRINKET_1"),
    [diff, filter] = useState(false);
  const result = comparison(players, section, slot);
  const rows = result.rows.filter((r) => !diff || r.changed);
  return (
    <>
      <div className="ld-options">
        <select
          aria-label="对比类别"
          value={section}
          onChange={(e) => set(e.target.value as Section)}
        >
          {groups.map((g) => (
            <option key={g} value={g}>
              {categories[g]}
            </option>
          ))}
          <option value="gear">装备</option>
        </select>
        {section === "gear" && (
          <select
            aria-label="装备部位"
            value={slot}
            onChange={(e) => change(e.target.value)}
          >
            {Object.entries(slots).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        )}
        <button aria-pressed={diff} onClick={() => filter(!diff)}>
          {diff ? "显示全部" : "只看差异"}
        </button>
      </div>
      {busy ? (
        <p>正在核对数据…</p>
      ) : result.count < 3 ? (
        <p>
          只有 {result.count} 份可比较资料，至少需要 3
          份。可以点选角色单独查看。
        </p>
      ) : (
        <>
          <p className="ld-foot">
            {result.count} 份有效 · {players.length - result.count}{" "}
            份缺失。勾选表示已选，数字表示点数，问号表示未知。
          </p>
          {!rows.length ? (
            <p>可比较的选择相同。</p>
          ) : (
            <div className="ld-table">
              <table>
                <thead>
                  <tr>
                    <th>选择</th>
                    <th>人数</th>
                    {players.map((p) => (
                      <th key={p.key}>
                        {p.name} <RegionBadge region={p.region} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td>
                        <div>
                          <Icon src={r.icon} />
                          {r.name}
                        </div>
                      </td>
                      <td>
                        {r.selected}/{result.count}
                      </td>
                      {r.values.map((v, i) => (
                        <td key={i}>
                          {v === null ? (
                            "?"
                          ) : v === 0 ? (
                            "–"
                          ) : v === 1 ? (
                            <Check aria-label="已选" />
                          ) : (
                            v
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
