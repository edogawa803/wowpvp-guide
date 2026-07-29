# -*- coding: utf-8 -*-
"""
从 wago.tools（游戏客户端 DBC 数据，12.1 zhCN）抓取 spell-ids.json 中全部技能的
tooltip 数据：名称 / 描述 / 消耗 / 施法时间 / 距离 / 冷却 / 图标，
输出 data/spell-tooltips.json。支持断点续跑（scripts/spell-cache/*.json）。
"""
import json, os, re, sys, time, html, urllib.request, urllib.parse, threading
from concurrent.futures import ThreadPoolExecutor, as_completed
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IDS_PATH = os.path.join(ROOT, "data", "spell-ids.json")
OUT_PATH = os.path.join(ROOT, "data", "spell-tooltips.json")
CACHE_DIR = os.path.join(ROOT, "scripts", "spell-cache")
os.makedirs(CACHE_DIR, exist_ok=True)

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
POWER_NAMES = {0:"法力",1:"怒气",2:"集中值",3:"能量",4:"连击点",5:"符文",6:"符文能量",
               7:"灵魂碎片",8:"星界能量",9:"神圣能量",11:"漩涡值",12:"真气",13:"疯狂",
               16:"奥术充能",17:"恶魔之怒",18:"痛苦值",19:"精华"}


def get_version():
    for attempt in range(5):
        try:
            req = urllib.request.Request("https://wago.tools/db2/spell", headers={"User-Agent": UA})
            raw = urllib.request.urlopen(req, timeout=45).read().decode("utf-8", "replace")
            m = re.search(r'data-page="(.*?)"', raw, re.S)
            return json.loads(html.unescape(m.group(1)))["version"]
        except Exception:
            if attempt == 4:
                raise
            time.sleep(2 * (attempt + 1))


class Wago:
    def __init__(self, version):
        self.ver = version
        self._local = threading.local()

    @property
    def session(self):
        s = getattr(self._local, "s", None)
        if s is None:
            s = requests.Session()
            s.headers.update({"X-Inertia": "true", "X-Inertia-Version": self.ver,
                              "X-Requested-With": "XMLHttpRequest", "User-Agent": UA})
            self._local.s = s
        return s

    def query(self, table, field, value, locale="zhCN", exact_match=True):
        """查询一张表，自动翻页，返回全部行。默认 exact: 精确匹配。"""
        if exact_match and not str(value).startswith("exact:"):
            value = f"exact:{value}"
        rows, page = [], 1
        while True:
            for attempt in range(4):
                try:
                    r = self.session.get(f"https://wago.tools/db2/{table}",
                                         params={f"filter[{field}]": value,
                                                 "locale": locale, "page": page},
                                         timeout=30)
                    r.raise_for_status()
                    d = r.json()
                    break
                except Exception:
                    if attempt == 3:
                        raise
                    time.sleep(1.5 * (attempt + 1))
            data = d["props"]["data"]
            if isinstance(data, list):
                rows.extend(data)
                break
            rows.extend(data["data"])
            if not data.get("next_page_url"):
                break
            page += 1
        return rows


def exact(rows, field, value):
    return [r for r in rows if str(r.get(field)) == str(value)]


def fmt_num(v):
    try:
        f = float(v)
    except (TypeError, ValueError):
        return str(v)
    return str(int(f)) if f == int(f) else (f"{f:.1f}".rstrip("0").rstrip("."))


def fetch_spell(wago, sid):
    """抓取单个技能的 6 张表，返回原始数据 dict。"""
    out = {"id": sid}
    out["name"] = (exact(wago.query("spellname", "ID", sid), "ID", sid) or [{}])[0].get("Name_lang", "")
    sp = exact(wago.query("spell", "ID", sid), "ID", sid)
    out["desc"] = sp[0].get("Description_lang", "") if sp else ""
    out["aura_desc"] = sp[0].get("AuraDescription_lang", "") if sp else ""
    misc = exact(wago.query("spellmisc", "SpellID", sid), "SpellID", sid)
    out["misc"] = misc[0] if misc else {}
    cd = exact(wago.query("spellcooldowns", "SpellID", sid), "SpellID", sid)
    out["cooldown_ms"] = cd[0].get("RecoveryTime", 0) if cd else 0
    out["powers"] = exact(wago.query("spellpower", "SpellID", sid), "SpellID", sid)
    eff = exact(wago.query("spelleffect", "SpellID", sid), "SpellID", sid)
    eff.sort(key=lambda r: r.get("EffectIndex", 0))
    out["effects"] = eff
    time.sleep(0.1)
    return out


def main():
    budget = 0  # 秒；0 = 不限
    if "--max-seconds" in sys.argv:
        budget = int(sys.argv[sys.argv.index("--max-seconds") + 1])
    started = time.time()

    ids = json.load(open(IDS_PATH, encoding="utf-8"))  # {中文名: id}
    sid_list = sorted(set(ids.values()))
    limit = int(os.environ.get("FETCH_LIMIT", "0"))
    if limit:
        sid_list = sid_list[:limit]
    print(f"共 {len(sid_list)} 个技能 ID", flush=True)

    ver = get_version()
    print("Inertia version:", ver, flush=True)
    wago = Wago(ver)

    # ---- 第一遍：主技能（带断点缓存）----
    raw = {}
    todo = []
    for sid in sid_list:
        cf = os.path.join(CACHE_DIR, f"{sid}.json")
        if os.path.exists(cf):
            raw[sid] = json.load(open(cf, encoding="utf-8"))
        else:
            todo.append(sid)
    print(f"缓存命中 {len(raw)}，待抓 {len(todo)}", flush=True)

    done = 0
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {}
        it = iter(todo)
        pending = list(todo)
        # 逐个提交，预算耗尽即停止提交新任务
        active = {ex.submit(fetch_spell, wago, sid): sid for sid in pending[:3]}
        rest = pending[3:]
        while active:
            for fut in as_completed(list(active)):
                sid = active.pop(fut)
                try:
                    data = fut.result()
                    json.dump(data, open(os.path.join(CACHE_DIR, f"{sid}.json"), "w", encoding="utf-8"),
                              ensure_ascii=False)
                    raw[sid] = data
                except Exception as e:
                    print(f"[失败] {sid}: {e}", file=sys.stderr, flush=True)
                done += 1
                if done % 10 == 0:
                    print(f"进度 {done}/{len(todo)}", flush=True)
                if rest and (not budget or time.time() - started < budget):
                    nxt = rest.pop(0)
                    active[ex.submit(fetch_spell, wago, nxt)] = nxt
                break
    if rest or len(raw) < len(sid_list):
        remaining = len(sid_list) - len(raw)
        print(f"本轮结束，剩余 {remaining} 个待抓（缓存已保存，重跑继续）", flush=True)
        return

    # ---- 收集跨技能引用 $<id>s<n> / $<id>d，补抓引用技能的效果与misc ----
    ref_ids = set()
    for d in raw.values():
        for m in re.finditer(r"\$(\d{3,})[sm]\d|\$(\d{3,})d(?![a-zA-Z0-9])", d.get("desc", "") or ""):
            rid = int(m.group(1) or m.group(2))
            if rid not in raw:
                ref_ids.add(rid)
    ref_ids = sorted(ref_ids)
    print(f"跨技能引用 {len(ref_ids)} 个，补抓效果数据…")
    ref_eff = {}
    ref_misc = {}
    REF_CACHE = os.path.join(CACHE_DIR, "_refs.json")
    if os.path.exists(REF_CACHE):
        saved = json.load(open(REF_CACHE, encoding="utf-8"))
        ref_eff = {int(k): v for k, v in saved.get("eff", {}).items()}
        ref_misc = {int(k): v for k, v in saved.get("misc", {}).items()}
    todo_ref = [r for r in ref_ids if r not in ref_eff]
    print(f"引用缓存命中 {len(ref_eff)}，待抓 {len(todo_ref)}", flush=True)
    def fetch_ref(rid):
        eff = exact(wago.query("spelleffect", "SpellID", rid), "SpellID", rid)
        eff.sort(key=lambda r: r.get("EffectIndex", 0))
        misc = exact(wago.query("spellmisc", "SpellID", rid), "SpellID", rid)
        return rid, eff, (misc[0] if misc else {})
    with ThreadPoolExecutor(max_workers=3) as ex:
        for rid, eff, misc in ex.map(fetch_ref, todo_ref):
            ref_eff[rid] = eff
            ref_misc[rid] = misc
    json.dump({"eff": ref_eff, "misc": ref_misc},
              open(REF_CACHE, "w", encoding="utf-8"), ensure_ascii=False)

    # ---- 收集 $@spelldesc<id> / $@spellname<id> 引用，完整抓取被引技能 ----
    at_ids = set()
    for d in raw.values():
        for m in re.finditer(r"\$@spell(?:desc|name|icon)(\d+)", d.get("desc", "") or ""):
            aid = int(m.group(1))
            if aid not in raw:
                at_ids.add(aid)
    at_ids = sorted(at_ids)
    print(f"$@引用 {len(at_ids)} 个，完整抓取…", flush=True)
    at_ref = {}
    todo_at = [a for a in at_ids if not os.path.exists(os.path.join(CACHE_DIR, f"{a}.json"))]
    for a in at_ids:
        cf = os.path.join(CACHE_DIR, f"{a}.json")
        if os.path.exists(cf):
            at_ref[a] = json.load(open(cf, encoding="utf-8"))
    with ThreadPoolExecutor(max_workers=3) as ex:
        futs = {ex.submit(fetch_spell, wago, a): a for a in todo_at}
        for fut in as_completed(futs):
            a = futs[fut]
            try:
                data = fut.result()
                json.dump(data, open(os.path.join(CACHE_DIR, f"{a}.json"), "w", encoding="utf-8"),
                          ensure_ascii=False)
                at_ref[a] = data
            except Exception as e:
                print(f"[$@抓取失败] {a}: {e}", file=sys.stderr, flush=True)

    # ---- 索引表去重补查：施法时间 / 持续时间 / 距离 / 图标名 ----
    cast_idx = {d["misc"].get("CastingTimeIndex", 0) for d in raw.values()}
    dur_idx = {d["misc"].get("DurationIndex", 0) for d in raw.values()}
    dur_idx |= {m.get("DurationIndex", 0) for m in ref_misc.values()}
    dur_idx |= {d.get("misc", {}).get("DurationIndex", 0) for d in at_ref.values()}
    rng_idx = {d["misc"].get("RangeIndex", 0) for d in raw.values()}
    icon_ids = {d["misc"].get("SpellIconFileDataID", 0) for d in raw.values()}
    cast_idx.discard(0); dur_idx.discard(0); rng_idx.discard(0); icon_ids.discard(0)

    BULK_CACHE = os.path.join(CACHE_DIR, "_bulk.json")
    bulk_saved = {}
    if os.path.exists(BULK_CACHE):
        bulk_saved = json.load(open(BULK_CACHE, encoding="utf-8"))

    def bulk(table, idx_set, field="ID"):
        res = {int(k): v for k, v in bulk_saved.get(table, {}).items()}
        todo = [v for v in idx_set if v not in res]
        if todo:
            def one(v):
                rows = exact(wago.query(table, field, v), field, v)
                return v, (rows[0] if rows else None)
            with ThreadPoolExecutor(max_workers=3) as ex:
                for v, row in ex.map(one, sorted(todo)):
                    if row:
                        res[v] = row
            bulk_saved[table] = res
            json.dump(bulk_saved, open(BULK_CACHE, "w", encoding="utf-8"), ensure_ascii=False)
        return res

    cast_t = bulk("spellcasttimes", cast_idx)
    dur_t = bulk("spellduration", dur_idx)
    rng_t = bulk("spellrange", rng_idx)
    icon_t = bulk("ManifestInterfaceData", icon_ids)
    print(f"索引表: 施法{len(cast_t)} 持续{len(dur_t)} 距离{len(rng_t)} 图标{len(icon_t)}")

    # ---- 组装 tooltip 数据 ----
    def effects_of(d):
        return d.get("effects", [])

    def render_desc(desc, d, depth=0):
        if not desc:
            return ""
        text = desc
        effects = effects_of(d)
        dur_row = dur_t.get(d["misc"].get("DurationIndex", 0), {})
        dur_ms = dur_row.get("Duration", 0)
        per_res = dur_row.get("DurationPerResource", 0) or 0

        def effect_str(e):
            """效果数值：基础点数优先；为 0 时回退到 AP/SP 系数（现代伤害技能）。"""
            bp = float(e.get("EffectBasePointsF", 0) or 0)
            if bp != 0:
                return fmt_num(abs(bp))
            sp = float(e.get("EffectBonusCoefficient", 0) or 0)
            ap = float(e.get("BonusCoefficientFromAP", 0) or 0)
            if sp:
                return f"{fmt_num(sp * 100)}%法术强度"
            if ap:
                return f"{fmt_num(ap * 100)}%攻击强度"
            return ""

        def eff_val(idx, spell_effects):
            # idx 是 1 基（$s1 -> EffectIndex 0）
            for e in spell_effects:
                if e.get("EffectIndex") == idx - 1:
                    return effect_str(e)
            # 连击点类技能：$s2 缺省时回退为 5 点最大持续秒数
            if idx == 2 and per_res and dur_ms:
                return fmt_num((dur_ms + 4 * per_res) / 1000)
            return ""

        def eff_period(idx):
            for e in effects:
                if e.get("EffectIndex") == idx - 1:
                    p = e.get("EffectAuraPeriod", 0) or 0
                    return fmt_num(p / 1000) if p else ""
            return ""

        # 1) 条件文本 $?cond[真值][假值]
        prev = None
        while prev != text:
            prev = text
            text = re.sub(r"\$\?[^$]*?\[([^]]*)\]\[([^]]*)\]", lambda m: m.group(1) or m.group(2), text)

        # 1.5) $@spelldesc/$@spellname/$@spellicon 引用（递归渲染，限深2层）
        def at_name(m):
            aid = int(m.group(1))
            return (at_ref.get(aid) or raw.get(aid, {})).get("name", "")
        def at_desc(m):
            if depth >= 2:
                return ""
            aid = int(m.group(1))
            rd = at_ref.get(aid) or raw.get(aid)
            if not rd:
                return ""
            return render_desc(rd.get("desc", "") or "", rd, depth + 1)
        text = re.sub(r"\$@spelldesc(\d+)", at_desc, text)
        text = re.sub(r"\$@spellname(\d+)", at_name, text)
        text = re.sub(r"\$@spellicon(\d+)", "", text)

        # 2) 跨技能引用 $<id>s<n> / $<id>m<n> / $<id>d
        def ref_sub(m):
            rid, idx = int(m.group(1)), int(m.group(3))
            pool = ref_eff.get(rid) or effects_of(raw.get(rid, {}))
            for e in pool:
                if e.get("EffectIndex") == idx - 1:
                    return effect_str(e)
            return ""
        def ref_dur(m):
            rid = int(m.group(1))
            rm = ref_misc.get(rid) or raw.get(rid, {}).get("misc", {})
            dm = dur_t.get(rm.get("DurationIndex", 0), {}).get("Duration", 0)
            return fmt_num(dm / 1000) if dm else ""

        # 3) ${算式} —— 先替换变量再安全求值（必须先于全局 ref_sub，缺失值按 0 处理）
        def expr_sub(m):
            expr = m.group(1)
            expr = re.sub(r"\$(\d{3,})([sm])(\d)", lambda mm: ref_sub(mm) or "0", expr)
            expr = re.sub(r"\$[sm](\d)", lambda mm: eff_val(int(mm.group(1)), effects) or "0", expr)
            expr = re.sub(r"\$t(\d)", lambda mm: eff_period(int(mm.group(1))) or "0", expr)
            expr = re.sub(r"\$d", str(dur_ms / 1000), expr)
            if re.fullmatch(r"[\d\s+\-*/().]+", expr):
                try:
                    return fmt_num(eval(expr, {"__builtins__": {}}, {}))
                except Exception:
                    return ""
            return ""
        text = re.sub(r"\$\{([^{}]+)\}", expr_sub, text)

        # 4) $/N;sX 除法格式（值为 sX/N）
        def div_sub(m):
            n, idx = float(m.group(1)), int(m.group(3))
            v = eff_val(idx, effects)
            try:
                return fmt_num(float(v) / n) if v != "" else ""
            except (ValueError, ZeroDivisionError):
                return ""
        text = re.sub(r"\$/(\d+(?:\.\d+)?);([sm])(\d)", div_sub, text)

        # 4b) 全局跨技能引用
        text = re.sub(r"\$(\d{3,})([sm])(\d)", ref_sub, text)
        text = re.sub(r"\$(\d{3,})d(?![a-zA-Z0-9])", ref_dur, text)

        # 5) 常规变量
        text = re.sub(r"\$[sm](\d)", lambda m: eff_val(int(m.group(1)), effects), text)
        text = re.sub(r"\$t(\d)", lambda m: eff_period(int(m.group(1))), text)
        text = re.sub(r"\$d", fmt_num(dur_ms / 1000) if dur_ms else "", text)
        # 6) 清理颜色码、$<...> 占位符、其余残留 $ 变量与多余空格
        text = re.sub(r"\|c[0-9A-Fa-f]{8}", "", text)
        text = re.sub(r"\|[rR]", "", text)
        text = re.sub(r"\$<[^>]*>", "", text)
        text = re.sub(r"\$@[a-zA-Z]+\d*", "", text)
        text = re.sub(r"\$[a-zA-Z]+\d*", "", text)
        text = re.sub(r"\$(?=\d)", "", text)
        text = re.sub(r"[ \t]+", " ", text)
        return text.strip()

    tooltips = {}
    for sid, d in raw.items():
        misc = d.get("misc", {})
        name = d.get("name", "")
        if not name:
            continue
        entry = {"name": name, "desc": render_desc(d.get("desc", ""), d)}

        # 消耗（只取主消耗行 OrderIndex 0；符文能量/恶魔之怒/痛苦值 ÷10）
        costs = []
        for p in d.get("powers", []):
            if p.get("OrderIndex", 0) != 0:
                continue
            pt = p.get("PowerType", 0)
            mc = p.get("ManaCost", 0) or 0
            if mc:
                val = mc / 10 if pt in (6, 17, 18) else mc
                costs.append(f"{fmt_num(val)} {POWER_NAMES.get(pt, '能量')}")
        if costs:
            entry["cost"] = " / ".join(costs)

        ci = misc.get("CastingTimeIndex", 0)
        cast_ms = cast_t.get(ci, {}).get("Base", 0) if ci else 0
        entry["castTime"] = "瞬发" if not cast_ms else f"{fmt_num(cast_ms/1000)} 秒施法"

        ri = misc.get("RangeIndex", 0)
        rng = rng_t.get(ri, {})
        rmax = rng.get("RangeMax_0", "0")
        if rmax and rmax != "0":
            entry["range"] = f"{rmax} 码"

        cd_ms = d.get("cooldown_ms", 0) or 0
        if cd_ms:
            sec = cd_ms / 1000
            entry["cooldown"] = f"{fmt_num(sec/60)} 分钟冷却" if sec >= 60 else f"{fmt_num(sec)} 秒冷却"

        di = misc.get("DurationIndex", 0)
        dur_ms = dur_t.get(di, {}).get("Duration", 0) if di else 0
        if dur_ms:
            sec = dur_ms / 1000
            entry["duration"] = f"{fmt_num(sec/60)} 分钟" if sec >= 60 else f"{fmt_num(sec)} 秒"

        fid = misc.get("SpellIconFileDataID", 0)
        icon_row = icon_t.get(fid)
        if icon_row and icon_row.get("FileName"):
            iname = icon_row["FileName"].rsplit(".", 1)[0].lower()
            entry["icon"] = f"https://render.worldofwarcraft.com/us/icons/56/{iname}.jpg"
        # 图标名表缺收录时的手工兜底
        ICON_OVERRIDES = {19434: "inv_spear_07"}  # 瞄准射击
        if "icon" not in entry and sid in ICON_OVERRIDES:
            entry["icon"] = f"https://render.worldofwarcraft.com/us/icons/56/{ICON_OVERRIDES[sid]}.jpg"

        tooltips[str(sid)] = entry

    json.dump(tooltips, open(OUT_PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"完成：{len(tooltips)} 个技能 -> {OUT_PATH}")
    # 覆盖率报告
    no_desc = [k for k, v in tooltips.items() if not v["desc"]]
    no_icon = [k for k, v in tooltips.items() if "icon" not in v]
    print(f"无描述 {len(no_desc)}: {no_desc[:10]}")
    print(f"无图标 {len(no_icon)}: {no_icon[:10]}")


if __name__ == "__main__":
    main()
