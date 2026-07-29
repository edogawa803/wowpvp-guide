# -*- coding: utf-8 -*-
"""解析邪迪凯攻略【技能名】-> 大金井技能ID v2
改进：搜索翻页收集全部同名精确匹配；以"版本"新旧为主评分依据（取最新版本）。
输出: data/spell-resolution.json（含候选，供复核）；支持断点续跑。
"""
import io
import json
import re
import sys
import time
import urllib.parse
import urllib.request

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0"}
SEARCH = "https://db.damijing.com/spell?name={}&pagesize=15&&pageindex={}"
TOOLTIP = "https://open.damijing.com/api/tooltip/spell/{}"

SKIP = {
    "冰法", "火法", "鸟德", "射击", "奥法", "痛苦术", "暗牧",
    "角斗士的勋章", "角斗士勋章", "斜坡",
}
ALIAS = {
    "赤经之歌": "赤精之歌",
    "痛苦无偿": "痛苦无常",
}
CLASS_RESOURCES = ["法力", "能量", "怒气", "符文", "集中", "连击", "神圣能量",
                   "灵魂碎片", "星界", "真气", "恶魔之怒", "疯狂", "痛苦", " gale"]
VER_RE = re.compile(r"版本：\|*\s*(\d+)\.(\d+)\.(\d+)\.(\d+)")


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=15) as r:
        return r.read().decode("utf-8", errors="replace")


def search_all(name: str, max_pages: int = 3):
    """翻页收集 [(id, name, cast, cost, rng, cd)]，去重。"""
    seen, rows = set(), []
    for page in range(1, max_pages + 1):
        html = fetch(SEARCH.format(urllib.parse.quote(name), page))
        found = re.findall(
            r'<a href="https://db\.damijing\.com/spell/(\d+)">([^<]+)</a>'
            r"\s*</td>\s*<td>\s*([^<]*)\s*</td>\s*<td>\s*([^<]*)\s*</td>"
            r"\s*<td>([^<]*)</td>\s*<td>([^<]*)</td>",
            html,
        )
        new = [r for r in found if r[0] not in seen]
        for r in new:
            seen.add(r[0])
            rows.append(r)
        if len(found) < 15:
            break
        time.sleep(0.12)
    return rows


def tooltip_text(spell_id: str) -> str:
    try:
        data = json.loads(fetch(TOOLTIP.format(spell_id)))
        html = data.get("data", "")
        text = re.sub(r"<[^>]+>", "|", html)
        return re.sub(r"\s+", " ", text)
    except Exception:
        return ""


def version_of(tip: str):
    m = VER_RE.search(tip)
    if not m:
        return (0, 0, 0, 0)
    return tuple(int(x) for x in m.groups())


def score(cand_name: str, query: str, cost: str, tip: str, ver) -> tuple:
    s = 0
    if any(r in cost for r in CLASS_RESOURCES):
        s += 2
    if "$" in tip:  # 玩家技能描述通常带 $s1 等占位符
        s += 1
    if "null" in tip[:60]:
        s -= 2
    return (ver, s)


def resolve_one(query: str):
    from concurrent.futures import ThreadPoolExecutor
    rows = search_all(query)
    exact = [r for r in rows if r[1] == query]
    if not exact:
        return {"status": "notfound", "candidates": [
            {"id": r[0], "name": r[1]} for r in rows[:5]]}
    # 并发拉取候选 tooltip（最多8个）
    with ThreadPoolExecutor(max_workers=6) as pool:
        tips = list(pool.map(tooltip_text, [r[0] for r in exact[:8]]))
    scored = []
    for r, tip in zip(exact[:8], tips):
        sid, cname, cast, cost, rng, cd = r
        ver = version_of(tip)
        sc = score(cname, query, cost, tip, ver)
        scored.append({
            "id": sid, "name": cname, "cost": cost.strip(), "cd": cd.strip(),
            "version": ".".join(map(str, ver)) if ver != (0, 0, 0, 0) else "",
            "tip": tip[:160], "_key": sc,
        })
    scored.sort(key=lambda x: (x["_key"][0], x["_key"][1]), reverse=True)
    for c in scored:
        c.pop("_key", None)
    top = scored[0]
    ambiguous = len(scored) > 1 and scored[1].get("version") == top.get("version")
    return {"status": "ambiguous" if ambiguous else "ok",
            "pick": top["id"], "candidates": scored}


def main():
    text = open("content/specs/death-knight-unholy.md", encoding="utf-8").read()
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    names = []
    for n in re.findall(r"【([^】]{1,20})】", text):
        if n not in names:
            names.append(n)

    out_path = "data/spell-resolution-v2.json"
    result = {}
    try:
        result = json.load(open(out_path, encoding="utf-8"))
    except Exception:
        pass

    for i, name in enumerate(names):
        if name in result:
            continue
        if name in SKIP:
            result[name] = {"status": "skip", "reason": "非技能"}
        else:
            query = ALIAS.get(name, name)
            try:
                result[name] = resolve_one(query)
            except Exception as e:
                result[name] = {"status": "error", "reason": str(e)}
            time.sleep(0.12)
        print(f"[{i+1}/{len(names)}] {name} -> {result[name]['status']}")
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(result, f, ensure_ascii=False, indent=2)

    from collections import Counter
    print(Counter(v.get("status") for v in result.values()))


if __name__ == "__main__":
    main()
