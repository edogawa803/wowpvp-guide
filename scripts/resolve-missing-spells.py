# -*- coding: utf-8 -*-
"""按技能名从 wago.tools db2-find API 反查 12.1 真实 spell ID。
输出 data/spell-ids-resolved.json 供人工复核后合并进 spell-ids.json。"""
import json, os, sys, time, threading
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
_local = threading.local()

TARGETS = {
    "痛苦无常": None,        # 大金井ID 316099 在 12.1 已不存在
    "死灵缠绕": None, "腐化": None, "恐惧瘟疫": None, "禁断知识": None,
    "魂割索命": None, "生死驰骋": None, "恐惧之治": None, "棱光冲击": None,
    "暗影愈合": None, "乾元之巅": None, "天火踢": None,
    "魅惑": None, "角斗士的勋章": None, "赤经之歌": "赤精之歌",
}


def session():
    s = getattr(_local, "s", None)
    if s is None:
        s = requests.Session()
        s.headers.update({"User-Agent": UA})
        _local.s = s
    return s


def find(table, field, value, exact=True):
    """db2-find API 查询，自动翻页。"""
    val = f"exact:{value}" if exact else str(value)
    rows, page = [], 1
    while True:
        for attempt in range(4):
            try:
                r = session().get(f"https://wago.tools/api/db2-find/{table}",
                                  params={f"filter[{field}]": val, "locale": "zhCN", "page": page},
                                  timeout=60)
                r.raise_for_status()
                d = r.json()
                break
            except Exception:
                if attempt == 3:
                    raise
                time.sleep(1.5 * (attempt + 1))
        rows.extend(d["data"])
        if not d.get("next_page_url"):
            break
        page += 1
    return rows


def score_candidate(sid):
    """玩家技能特征打分。返回 (score, info)。"""
    s, info = 0, {}
    misc = [r for r in find("spellmisc", "SpellID", sid) if str(r.get("SpellID")) == str(sid)]
    if misc:
        s += 2
        info["misc"] = True
    eff = [r for r in find("spelleffect", "SpellID", sid) if str(r.get("SpellID")) == str(sid)]
    info["n_eff"] = len(eff)
    if eff:
        s += 1
        if any(e.get("ScalingClass", 0) not in (0, -1, None) for e in eff):
            s += 3
            info["class_scaling"] = True
    sp = [r for r in find("spell", "ID", sid) if str(r.get("ID")) == str(sid)]
    if sp and sp[0].get("Description_lang"):
        s += 1
        info["desc"] = sp[0]["Description_lang"][:60]
    pw = [r for r in find("spellpower", "SpellID", sid) if str(r.get("SpellID")) == str(sid)]
    if pw:
        s += 1
        info["cost"] = True
    return s, info


def phase1(sid):
    """廉价初筛：只看 spelleffect（职业缩放是玩家技能最强信号）。"""
    eff = [r for r in find("spelleffect", "SpellID", sid) if str(r.get("SpellID")) == str(sid)]
    cs = any(e.get("ScalingClass", 0) not in (0, -1, None) for e in eff)
    return {"id": sid, "n_eff": len(eff), "class_scaling": cs}


def main():
    out_path = os.path.join(ROOT, "data", "spell-ids-resolved.json")
    result = {}
    if os.path.exists(out_path):
        result = json.load(open(out_path, encoding="utf-8"))
    for name, alt in TARGETS.items():
        if name in result and result[name].get("id"):
            print(f"{name}: 已解析 {result[name]['id']}，跳过", flush=True)
            continue
        q = alt or name
        try:
            rows = find("spellname", "Name_lang", q)
        except Exception as e:
            print(f"{name}: 名称查询失败 {e}", flush=True)
            result[name] = {"id": None, "candidates": []}
            continue
        cands = [r["ID"] for r in rows if r.get("Name_lang") == q]
        print(f"{name}: {len(cands)} 个同名候选", flush=True)
        # 阶段1：全候选初筛（1次查询/个）
        p1 = []
        with ThreadPoolExecutor(max_workers=3) as ex:
            for r in ex.map(phase1, cands[:60]):
                p1.append(r)
        # 阶段2：对有职业缩放的候选（或效果最多的前5）完整打分
        finalists = [c for c in p1 if c["class_scaling"]]
        if not finalists:
            finalists = sorted(p1, key=lambda c: (-c["n_eff"], -c["id"]))[:5]
        scored = []
        with ThreadPoolExecutor(max_workers=3) as ex:
            futs = {ex.submit(score_candidate, c["id"]): c["id"] for c in finalists[:8]}
            for fut in as_completed(futs):
                sid = futs[fut]
                try:
                    s, info = fut.result()
                    scored.append({"id": sid, "score": s, **info})
                except Exception as e:
                    print(f"  [打分失败] {sid}: {e}", flush=True)
        scored.sort(key=lambda c: (-c["score"], -c["id"]))
        if scored:
            best = scored[0]
            print(f"  首选 {best['id']} score={best['score']} {best.get('desc','')}", flush=True)
            result[name] = {"id": best["id"], "candidates": scored[:5]}
        else:
            print(f"  无有效候选", flush=True)
            result[name] = {"id": None, "candidates": []}
        json.dump(result, open(out_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"-> {out_path}", flush=True)


if __name__ == "__main__":
    main()
