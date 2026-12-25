"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  Expand,
  Minimize2,
  GitFork,
  List,
  Percent,
  Swords,
  Check,
  X,
} from "lucide-react";
import type { Spec } from "@/lib/ladder/catalog";
import type { Profile } from "@/lib/ladder/model";
import {
  resolveGraph,
  type Graph,
  type TreeData,
  type TreePart,
  type Vertex,
} from "@/lib/ladder/tree";

const sections: TreePart[] = ["class", "hero", "specialization"];
const labels = { class: "职业", specialization: "专精", hero: "英雄" };
const cache = new Map<string, TreeData>();
const localized = new Map<number, string>();
type Tip = {
  v: Vertex;
  total: number;
  anchor: HTMLButtonElement;
  pinned: boolean;
};
function Tooltip({
  tip,
  close,
  slug,
}: {
  tip: Tip;
  close: () => void;
  slug: string;
}) {
  const { v, total, anchor, pinned } = tip;
  const ref = useRef<HTMLDivElement>(null);
  const [, redraw] = useState(0);
  useEffect(() => {
    const ctrl = new AbortController();
    const handle = setTimeout(() => {
      for (const opt of v.options) {
        if (
          opt.selected ||
          localized.has(opt.spell) ||
          /[一-龥]/.test(opt.name)
        )
          continue;
        fetch("/api/v1/talent-trees/" + slug + "?spell=" + opt.spell, {
          signal: ctrl.signal,
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.name) {
              localized.set(opt.spell, data.name);
              redraw((i) => i + 1);
            }
          })
          .catch(() => {});
      }
    }, 250);
    return () => {
      clearTimeout(handle);
      ctrl.abort();
    };
  }, [v, slug]);
  useLayoutEffect(() => {
    const box = ref.current!;
    const a = anchor.getBoundingClientRect();
    const w = box.offsetWidth,
      h = box.offsetHeight;
    let left = a.right + 12,
      top = a.top - h / 2 + a.height / 2;
    if (left + w > window.innerWidth - 10) left = a.left - w - 12;
    if (left < 10) {
      left = (window.innerWidth - w) / 2;
      top = a.top - h - 14 > 56 ? a.top - h - 14 : a.bottom + 14;
    }
    box.style.left = Math.max(8, left) + "px";
    box.style.top =
      Math.max(8, Math.min(top, window.innerHeight - h - 12)) + "px";
  });
  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      className={"tree-tip" + (pinned ? " pinned" : "")}
    >
      <header>
        <b>
          {v.type === "choice"
            ? "二选一"
            : v.type === "tiered"
              ? "巅峰天赋"
              : v.type === "active"
                ? "主动技能"
                : "被动技能"}
        </b>
        <span>{v.free ? "自动获得" : v.rank + " / " + v.max + " 点"}</span>
        {pinned && (
          <button aria-label="关闭天赋说明" onClick={close}>
            <X size={16} />
          </button>
        )}
      </header>
      {v.options.map((o) => (
        <div key={o.id}>
          <strong>
            <img src={o.icon} alt="" referrerPolicy="no-referrer" />
            {localized.get(o.spell) || o.name}
            {o.selected ? (
              <em>
                <Check size={13} />
                {v.type === "tiered" ? o.selected.rank + " 点" : "已选"}
              </em>
            ) : (
              <em>未选</em>
            )}
          </strong>
          {o.selected?.cooldown && <small>{o.selected.cooldown}</small>}
          {o.selected?.description && <p>{o.selected.description}</p>}
          {total >= 3 && (
            <small>
              同组 {o.votes} / {total} 人选用
            </small>
          )}
          {pinned && (
            <a
              href={"https://www.wowhead.com/cn/spell=" + o.spell}
              rel="noreferrer"
              target="_blank"
            >
              查看技能资料 ↗
            </a>
          )}
        </div>
      ))}
    </div>,
    document.body,
  );
}

function Canvas({
  g,
  rates,
  tip,
  display,
}: {
  g: Graph;
  rates: boolean;
  tip: Tip | null;
  display: (t: Tip | null) => void;
}) {
  const scale = rates && g.total >= 3;
  return (
    <div
      className="tree-canvas"
      style={{ aspectRatio: g.width + "/" + g.height }}
    >
      <svg
        className="tree-links"
        viewBox={"0 0 " + g.width * 100 + " " + g.height * 100}
        preserveAspectRatio="none"
        aria-hidden
      >
        {g.edges.map(({ from, to, active }) => (
          <line
            key={from.id + "-" + to.id}
            x1={from.x * 100}
            y1={from.y * 100}
            x2={to.x * 100}
            y2={to.y * 100}
            className={
              (active ? "lit " : "") +
              (tip && (tip.v.id === from.id || tip.v.id === to.id)
                ? "related"
                : "")
            }
          />
        ))}
      </svg>
      {g.vertices.map((v) => {
        const isOpen = tip?.v.id === v.id;
        const rate = Math.round((100 * v.votes) / g.total);
        return (
          <button
            type="button"
            key={v.id}
            aria-label={
              v.label +
              "，" +
              v.rank +
              "/" +
              v.max +
              (scale ? "，同组选用率 " + rate + "%" : "")
            }
            data-node={v.id}
            data-rank={v.rank}
            className={
              "tree-node " +
              v.type +
              (v.rank ? " chosen" : "") +
              (isOpen ? " inspecting" : "")
            }
            style={{
              left: (100 * v.x) / g.width + "%",
              top: (100 * v.y) / g.height + "%",
              width: 72 / g.width + "%",
            }}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse" && !tip?.pinned)
                display({
                  v,
                  total: g.total,
                  anchor: e.currentTarget,
                  pinned: false,
                });
            }}
            onPointerLeave={() => {
              if (!tip?.pinned) display(null);
            }}
            onFocus={(e) => {
              if (e.currentTarget.matches(":focus-visible"))
                display({
                  v,
                  total: g.total,
                  anchor: e.currentTarget,
                  pinned: false,
                });
            }}
            onBlur={() => {
              if (!tip?.pinned) display(null);
            }}
            onClick={(e) =>
              display(
                isOpen && tip?.pinned
                  ? null
                  : {
                      v,
                      total: g.total,
                      anchor: e.currentTarget,
                      pinned: true,
                    },
              )
            }
          >
            <span className="tree-frame">
              <img
                alt=""
                referrerPolicy="no-referrer"
                src={v.icon}
                onError={(e) => {
                  e.currentTarget.hidden = true;
                  e.currentTarget.parentElement!.dataset.fallback =
                    v.label.slice(0, 1);
                }}
              />
            </span>
            {v.type === "choice" && (
              <span className="tree-branch">
                <GitFork />
              </span>
            )}
            {scale ? (
              <span className={"tree-rank" + (v.votes ? "" : " zero")}>
                {rate}%
              </span>
            ) : v.max > 1 ? (
              <span className="tree-rank">
                {v.rank}/{v.max}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default function TalentTrees({
  spec,
  profile,
  samples,
  children,
  pvp,
}: {
  spec: Spec;
  profile: Profile;
  samples: Profile[];
  children: ReactNode;
  pvp: ReactNode;
}) {
  const [data, setData] = useState<TreeData | null>(
    cache.get(spec.slug) ?? null,
  );
  const [error, fail] = useState(false);
  const [list, toggle] = useState(false),
    [rates, rate] = useState(false);
  const [part, select] = useState<TreePart>("specialization"),
    [zoom, focus] = useState<TreePart | null>(null);
  const [tip, display] = useState<Tip | null>(null);
  useEffect(() => display(null), [profile]);
  useEffect(() => {
    if (data) return;
    const ctrl = new AbortController();
    fetch("/api/v1/talent-trees/" + spec.slug, { signal: ctrl.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((t: TreeData) => {
        if (t.specId !== spec.id) throw Error();
        cache.set(spec.slug, t);
        setData(t);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [spec, data]);
  useEffect(() => {
    const reset = () => display(null);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (tip) reset();
        else focus(null);
      }
    };
    const outside = (e: PointerEvent) => {
      if (!(e.target as HTMLElement)?.closest?.(".tree-tip,.tree-node"))
        reset();
    };
    window.addEventListener("resize", reset);
    window.addEventListener("scroll", reset);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("resize", reset);
      window.removeEventListener("scroll", reset);
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", outside);
    };
  }, [tip]);
  if (error)
    return (
      <>
        <p>未能加载当前版本的天赋树，已切换为列表。</p>
        {children}
      </>
    );
  if (!data) return <p>正在加载天赋树…</p>;
  const graphs = {
    class: resolveGraph(data, "class", profile, samples),
    hero: resolveGraph(data, "hero", profile, samples),
    specialization: resolveGraph(data, "specialization", profile, samples),
  };
  function panel(k: TreePart) {
    const g = graphs[k];
    const title =
      k === "class" ? spec.className : k === "hero" ? profile.hero : spec.name;
    return (
      <section
        key={k}
        className={
          "tree-panel tree-" +
          k +
          (part === k ? " visible-part" : "") +
          (zoom === k ? " big-tree" : "")
        }
      >
        <div className="tree-heading">
          <h3>{title || labels[k] + "天赋"}</h3>
          {g && <span>{g.points} 点</span>}
          <button
            aria-label={zoom ? "恢复三棵树" : "放大" + labels[k] + "树"}
            onClick={() => {
              focus(zoom ? null : k);
              select(k);
            }}
          >
            {zoom ? <Minimize2 /> : <Expand />}
          </button>
        </div>
        {g ? (
          <Canvas g={g} tip={tip} display={display} rates={rates} />
        ) : (
          <div className="tree-none">
            当前配置与这棵树不完全匹配，请切换到列表核对。
          </div>
        )}
        {k === "hero" && (
          <div className="tree-pvp">
            <h3>
              <Swords />
              PvP 天赋
            </h3>
            {pvp}
          </div>
        )}
      </section>
    );
  }
  return (
    <>
      <div className="tree-control">
        <div className="tree-legend">
          <i />
          已选
          <i />
          未选
          <GitFork />
          二选一
        </div>
        <div className="tree-controls">
          {!list && samples.length >= 3 && (
            <button aria-pressed={rates} onClick={() => rate((x) => !x)}>
              <Percent />
              同组选用率
            </button>
          )}
          <button onClick={() => toggle(!list)}>
            {list ? <GitFork /> : <List />}
            {list ? "返回树形" : "列表"}
          </button>
        </div>
      </div>
      {list ? (
        children
      ) : (
        <>
          <div className="tree-switch">
            {sections.map((k) => (
              <button
                key={k}
                aria-pressed={part === k}
                onClick={() => {
                  select(k);
                  focus(null);
                }}
              >
                {labels[k]}天赋
              </button>
            ))}
          </div>
          <div className={"tree-grid" + (zoom ? " zoomed" : "")}>
            {sections.map(panel)}
          </div>
          <div className="tree-hint">
            {rates
              ? "百分比代表同组角色选了该节点的比例，英雄树只比较同一分支。少于 3 人时显示点数。"
              : "悬停查看效果，点击固定说明。点数不含自动获得的节点。"}{" "}
            <a
              href="https://www.raidbots.com/developers"
              target="_blank"
              rel="noreferrer"
            >
              Raidbots · {data.build}
            </a>
          </div>
        </>
      )}
      {tip && (
        <Tooltip
          key={tip.v.id}
          tip={tip}
          slug={spec.slug}
          close={() => display(null)}
        />
      )}
    </>
  );
}
