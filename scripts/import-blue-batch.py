# -*- coding: utf-8 -*-
"""exwind 蓝帖职业调整 → data/class-changes-12.1.json 批次同步工具

两步流程：
  1. draft：抓取蓝帖，解析成结构化草稿（自动剔除规则预标记 exclude，专精自动映射）
     python scripts/import-blue-batch.py draft --url https://exwind.net/post/blue/30111968 \
         --batch 2026-09-22 --label "9月22日职业调整" --out .tmp/batch-draft.json
  2. apply：人工复核草稿后写入正式数据（批次标记自动补到每个子节，防重）
     python scripts/import-blue-batch.py apply --draft .tmp/batch-draft.json [--dry-run] [--force]

剔除规则：蓝帖中注明「不影响PvP战斗/不适用于PvP战斗」的条目不收录（本站近期改动特指PvP环境）。

人工复核要点（draft 之后、apply 之前）：
  - exclude 标记：自动识别「不影响PvP」，但仍需抽查；被剔除条目若整节仅剩开发者备注，该节不会写入。
  - 已下架专精（鲜血DK/复仇DH/防护战/守护德/增辉/酒仙/防骑）：SPEC_MAP 中映射为 None，
    其节会按职业级节写入。若某批次不想展示（如 0922 手工版删掉了复仇/防护节），
    直接在草稿 JSON 里删除对应节即可。
  - specSlug 映射：新增/合并专精时同步改 SPEC_MAP 与 content/meta/classes.json。
  - 技能名【】包裹：词表 = data/spell-ids.json 全部键 + data/spell-tooltips.json 的 name。
    新技能名先在 spell-ids.json 登记并跑 fetch-spell-tooltips.py，否则 apply 时不会包裹。
    脚本比人工版包裹更积极（如 灵魂残片/持续治疗/碎冰 也会包），属安全差异；
    「X术/X系」结尾不会误包裹（毁灭术士、冰霜系）；职业级开发者备注挂在职业通用节，
    与手工版挂在首个英雄子节的差别属编辑判断。

已回放验证：0922 批次（exwind 30111968）apply 产物与线上手工版逐节比对，
条目数与文本一致（差异仅限上述编辑判断与包裹积极性）。
"""
import argparse
import collections
import json
import re
import sys

DATA_PATH = "data/class-changes-12.1.json"

# ============ 职业/专精映射（短名 → slug；None = 已下架专精，按职业级处理） ============
SPEC_MAP = {
    "death-knight": {"鲜血": None, "冰霜": "death-knight-frost", "邪恶": "death-knight-unholy"},
    "demon-hunter": {"浩劫": "demon-hunter-havoc", "复仇": None, "噬灭": "demon-hunter-devourer"},
    "druid": {"平衡": "druid-balance", "野性": "druid-feral", "守护": None, "恢复": "druid-restoration"},
    "evoker": {"增辉": None, "湮灭": "evoker-devastation", "恩护": "evoker-preservation"},
    "hunter": {"野兽控制": "hunter-beast-mastery", "兽王": "hunter-beast-mastery", "射击": "hunter-marksmanship", "生存": "hunter-survival"},
    "mage": {"奥术": "mage-arcane", "火焰": "mage-fire", "冰霜": "mage-frost"},
    "monk": {"酒仙": None, "织雾": "monk-mistweaver", "踏风": "monk-windwalker"},
    "paladin": {"防护": None, "神圣": "paladin-holy", "惩戒": "paladin-retribution"},
    "priest": {"戒律": "priest-discipline", "神圣": "priest-holy", "暗影": "priest-shadow"},
    "rogue": {"奇袭": "rogue-assassination", "狂徒": "rogue-outlaw", "敏锐": "rogue-subtlety"},
    "shaman": {"元素": "shaman-elemental", "增强": "shaman-enhancement", "恢复": "shaman-restoration"},
    "warlock": {"痛苦": "warlock-affliction", "恶魔学识": "warlock-demonology", "毁灭": "warlock-destruction"},
    "warrior": {"武器": "warrior-arms", "狂怒": "warrior-fury", "防护": None},
}
CLASS_NAMES = set(SPEC_MAP.keys()) | {"死亡骑士", "恶魔猎手", "德鲁伊", "唤魔师", "猎人", "法师", "武僧", "圣骑士", "牧师", "潜行者", "萨满祭司", "术士", "战士"}
CLASS_NAME_TO_ID = {
    "死亡骑士": "death-knight", "恶魔猎手": "demon-hunter", "德鲁伊": "druid", "唤魔师": "evoker",
    "猎人": "hunter", "法师": "mage", "武僧": "monk", "圣骑士": "paladin", "牧师": "priest",
    "潜行者": "rogue", "萨满祭司": "shaman", "术士": "warlock", "战士": "warrior",
}
# 玩家对战节里的非职业小节（战场/轮斗等），按 PVP 通用节处理
PVP_GENERAL_HEADERS = {"战场", "竞技场", "单排轮斗和战场闪电战", "单排轮斗", "PvP装备", "PVP装备", "装备"}

EXCLUDE_RE = re.compile(r"(?:（|\()?(不影响PvP战斗|不适用于PvP战斗)(?:）|\))?。?\s*$")


# ============ 抓取与文本提取 ============
def fetch_lines(url):
    import requests
    from bs4 import BeautifulSoup
    html = requests.get(url, timeout=30, headers={"User-Agent": "Mozilla/5.0"}).text
    soup = BeautifulSoup(html, "lxml")
    node = soup.find("article") or soup.find("main") or soup.body
    lines = []
    for t in node.get_text("\n").split("\n"):
        t = t.strip()
        if t:
            lines.append(t)
    return lines


def split_sections(lines):
    """切成 (标题, 导语, 职业改动行, 玩家对战行)"""
    try:
        i_pve = lines.index("职业改动")
    except ValueError:
        raise SystemExit("未找到「职业改动」节，蓝帖结构可能变化，请人工检查")
    i_pvp = lines.index("玩家对战") if "玩家对战" in lines else len(lines)
    title = ""
    for l in lines[:i_pve]:
        if (not title and not re.match(r"^(蓝帖|热度|\d{4}-\d{2}-\d{2}|·)", l)
                and not re.match(r"^[\d,]+$", l) and l != "--") :
            title = l
            break
    return title, lines[i_pve + 1:i_pvp], lines[i_pvp + 1:]


def is_header_line(l):
    """英雄天赋/小节标题行启发式：短、无句号、无书名号、不是备注/编号"""
    if len(l) > 14 or "。" in l or "【" in l or "】" in l:
        return False
    if re.match(r"^(开发者备注|方式|刷|[①②③④⑤⑥⑦⑧⑨⑩]|[a-e]\.|（|\()", l):
        return False
    return True


def parse_items(lines, i, spec_names):
    """从 i 开始解析条目，遇到下一个标题/类名返回。返回 (items, note, i)"""
    items = []
    note = None
    while i < len(lines):
        l = lines[i]
        if l in CLASS_NAMES or l in spec_names or l == "英雄天赋" or l in PVP_GENERAL_HEADERS:
            break
        if l.startswith("开发者备注"):
            note = l
            i += 1
            continue
        if is_header_line(l):
            break
        m = EXCLUDE_RE.search(l)
        exclude = bool(m)
        text = EXCLUDE_RE.sub("", l) if m else l
        items.append({"text": text, "exclude": exclude,
                      "excludeReason": "不影响PvP" if exclude else None})
        i += 1
    return items, note, i


def parse_class_block(lines, i, class_id):
    """解析一个职业节（PVE）。返回 (sections, i)"""
    spec_names = set(SPEC_MAP[class_id].keys())
    sections = []
    cur = None          # 当前专精节
    cur_sub = None      # 当前英雄天赋子节
    while i < len(lines):
        l = lines[i]
        if l in CLASS_NAMES:
            break
        if l == "英雄天赋":
            i += 1
            continue
        if l in spec_names:
            cur = {"name": l, "specSlug": SPEC_MAP[class_id][l], "items": [], "subsections": []}
            sections.append(cur)
            cur_sub = None
            i += 1
            continue
        if l in PVP_GENERAL_HEADERS:
            break
        # 英雄天赋子节（挂在当前专精下；无专精上下文时挂最后一个节）
        if is_header_line(l) and cur is not None:
            items, note, i2 = parse_items(lines, i + 1, spec_names)
            if not items and not note:
                break  # 不是真正的子节标题，交还给上层
            cur_sub = {"name": l, "hero": True, "note": note, "items": items}
            cur["subsections"].append(cur_sub)
            i = i2
            continue
        # 普通条目/备注
        items, note, i = parse_items(lines, i, spec_names)
        if cur is None:
            # 专精名之前的职业级内容 → 职业通用节（每个专精都会展示）
            if not sections or not sections[-1].get("_class_general"):
                sections.append({"name": "职业通用", "specSlug": None, "items": [],
                                 "subsections": [], "_class_general": True})
            cur = sections[-1]
            cur_sub = None
        if note and not items and not cur["items"] and not cur.get("note"):
            cur["note"] = note
            continue
        target = cur_sub if (cur_sub is not None and cur["subsections"] and cur["subsections"][-1] is cur_sub) else cur
        target["items"].extend(items)
        if note:
            target["note"] = note
    for s in sections:
        s.pop("_class_general", None)
    return sections, i


def parse_pvp_block(lines, i, class_id):
    """解析玩家对战节的一个职业块。返回 (subsections, class_items, i)"""
    spec_names = set(SPEC_MAP[class_id].keys())
    subs = []
    class_items = []
    cur = None
    cur_sub = None
    while i < len(lines):
        l = lines[i]
        if l in CLASS_NAMES or l in PVP_GENERAL_HEADERS:
            break
        if l == "英雄天赋":
            i += 1
            continue
        if l in spec_names:
            cur = {"name": l, "specSlug": SPEC_MAP[class_id][l], "items": [], "subsections": []}
            subs.append(cur)
            cur_sub = None
            i += 1
            continue
        if is_header_line(l) and cur is not None:
            items, note, i2 = parse_items(lines, i + 1, spec_names)
            if not items and not note:
                break
            cur_sub = {"name": l, "hero": True, "note": note, "items": items}
            cur["subsections"].append(cur_sub)
            i = i2
            continue
        items, note, i = parse_items(lines, i, spec_names)
        if cur is None:
            class_items.extend(items)
            if note:
                class_items.append({"text": "", "note": note, "exclude": False, "excludeReason": None})
            continue
        target = cur_sub if (cur_sub is not None and cur["subsections"] and cur["subsections"][-1] is cur_sub) else cur
        target["items"].extend(items)
        if note:
            target["note"] = note
    return subs, class_items, i


def cmd_draft(args):
    lines = fetch_lines(args.url)
    title, pve_lines, pvp_lines = split_sections(lines)

    pve = collections.OrderedDict()
    i = 0
    while i < len(pve_lines):
        l = pve_lines[i]
        if l in CLASS_NAMES:
            cid = CLASS_NAME_TO_ID[l]
            secs, i = parse_class_block(pve_lines, i + 1, cid)
            pve[cid] = secs
        else:
            i += 1

    pvp_classes = collections.OrderedDict()
    pvp_sections = []
    i = 0
    while i < len(pvp_lines):
        l = pvp_lines[i]
        if l in CLASS_NAMES:
            cid = CLASS_NAME_TO_ID[l]
            subs, cls_items, i = parse_pvp_block(pvp_lines, i + 1, cid)
            entry = collections.OrderedDict()
            if cls_items:
                entry["items"] = cls_items
            if subs:
                entry["subsections"] = subs
            pvp_classes[cid] = entry
        elif l in PVP_GENERAL_HEADERS:
            items, note, i = parse_items(pvp_lines, i + 1, set())
            sec = collections.OrderedDict([("name", l)])
            if note:
                sec["note"] = note
            sec["items"] = items
            pvp_sections.append(sec)
        else:
            i += 1

    draft = collections.OrderedDict([
        ("batch", args.batch), ("label", args.label), ("source", args.url), ("title", title),
        ("pve", pve),
        ("pvp", collections.OrderedDict([("classes", pvp_classes), ("sections", pvp_sections)])),
    ])
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(draft, f, ensure_ascii=False, indent=2)

    n_pve = sum(len(v) for v in pve.values())
    n_pve_sub = sum(len(s["subsections"]) for v in pve.values() for s in v)
    n_pvp = sum(len(v.get("subsections", [])) for v in pvp_classes.values())
    n_excl = (sum(1 for v in pve.values() for s in v for it in s["items"] if it["exclude"])
              + sum(1 for v in pve.values() for s in v for sub in s["subsections"] for it in sub["items"] if it["exclude"])
              + sum(1 for v in pvp_classes.values() for s in v.get("subsections", []) for it in s["items"] if it["exclude"]))
    print(f"draft -> {args.out}")
    print(f"  标题: {title}")
    print(f"  PVE 节: {n_pve}（子节 {n_pve_sub}）  PVP 专精节: {n_pvp}  PVP 通用节: {len(pvp_sections)}")
    print(f"  自动标记剔除: {n_excl} 条（exclude=true，apply 时跳过；请人工复核！）")
    print("  请检查 specSlug 映射与 exclude 标记，确认后执行 apply")



# ============ 技能名 【】 包裹（启用技能 tooltip） ============
_VOCAB_RE = None

def load_spell_vocab():
    names = set()
    try:
        with open("data/spell-ids.json", encoding="utf-8") as f:
            names.update(json.load(f).keys())
    except FileNotFoundError:
        pass
    try:
        with open("data/spell-tooltips.json", encoding="utf-8") as f:
            for v in json.load(f).values():
                if isinstance(v, dict) and v.get("name"):
                    names.add(v["name"])
    except FileNotFoundError:
        pass
    return sorted((n for n in names if len(n) >= 2), key=len, reverse=True)


def wrap_spells(text):
    """把已收录技能名的首次出现逐处包裹为【技能名】（蓝帖原文无括号，本站约定加【】启用tooltip）"""
    global _VOCAB_RE
    if _VOCAB_RE is None:
        _VOCAB_RE = re.compile("|".join(re.escape(n) for n in load_spell_vocab()))
    buf = []
    def shield(m):
        buf.append(m.group(0))
        return "\x00%d\x00" % (len(buf) - 1)
    text = re.sub(r"【[^】]*】", shield, text)
    text = _VOCAB_RE.sub(lambda m: "【%s】" % m.group(0), text)
    text = re.sub(r"\x00(\d+)\x00", lambda m: buf[int(m.group(1))], text)
    # 专精/系别名不误包裹：毁灭术士、冰霜系 等（蓝帖里“毁灭术士”是职业名而非技能）
    return re.sub(r"【([^】]{1,10})】(?=[术系])", r"\1", text)

# ============ apply ============
def keep_items(items):
    out = []
    for it in items:
        if it.get("exclude"):
            continue
        if it.get("text"):
            out.append({"text": wrap_spells(it["text"])})
        else:
            out.append({"note": wrap_spells(it["note"])})
    return out


def has_content(items, subs, note=None):
    # 仅有开发者备注而无保留条目时视为无内容（备注解释的是被剔除的改动）
    if keep_items(items):
        return True
    return any(has_content(s.get("items", []), s.get("subsections", []), s.get("note")) for s in subs)


def cmd_apply(args):
    with open(args.draft, encoding="utf-8") as f:
        draft = json.load(f, object_pairs_hook=collections.OrderedDict)
    B = draft["batch"]
    with open(DATA_PATH, encoding="utf-8") as f:
        data = json.load(f, object_pairs_hook=collections.OrderedDict)

    if data.get("latestBatch") == B and not args.force:
        raise SystemExit(f"latestBatch 已是 {B}，如需重跑请加 --force（建议先 git 恢复数据文件）")

    def mk_sec(d):
        s = collections.OrderedDict()
        s["name"] = d["name"]
        if d.get("specSlug"):
            s["specSlug"] = d["specSlug"]
        s["batch"] = B  # 关键：lib/changes.ts 批次标记不向下继承，节与子节都要带
        if d.get("note"):
            s["note"] = wrap_spells(d["note"])
        items = keep_items(d.get("items", []))
        if items:
            s["items"] = items
        subs = [mk_sub(x) for x in d.get("subsections", [])]
        subs = [x for x in subs if x]
        if subs:
            s["subsections"] = subs
        return s if has_content(d.get("items", []), d.get("subsections", []), d.get("note")) else None

    def mk_sub(d):
        s = collections.OrderedDict()
        name = d["name"]
        if d.get("hero") and not name.startswith("英雄天赋"):
            name = "英雄天赋：" + name  # 与线上手工版命名一致
        s["name"] = name
        if d.get("note"):
            s["note"] = wrap_spells(d["note"])
        s["batch"] = B  # 子节必须自带 batch，否则专精页过滤时丢失
        items = keep_items(d.get("items", []))
        if items:
            s["items"] = items
        return s if items or d.get("note") else None

    cls_map = {c["classId"]: c for c in data["classes"]}
    pvp_map = {c["classId"]: c for c in data["pvp"]["classes"]}

    n_pve = n_pvp = 0
    for cid, secs in draft["pve"].items():
        out = [mk_sec(s) for s in secs]
        out = [s for s in out if s]
        if out:
            cls_map[cid]["sections"].extend(out)
            n_pve += len(out)
    for cid, entry in draft["pvp"]["classes"].items():
        if entry.get("items"):
            kept = keep_items(entry["items"])
            if kept:
                pvp_map[cid].setdefault("items", []).extend({**it, "batch": B} for it in kept)
        subs = [mk_sec(s) for s in entry.get("subsections", [])]
        subs = [s for s in subs if s]
        if subs:
            pvp_map[cid].setdefault("subsections", []).extend(subs)
            n_pvp += len(subs)
    for sec in draft["pvp"].get("sections", []):
        s = mk_sec(sec)
        if s:
            data["pvp"].setdefault("sections", []).append(s)

    data["latestBatch"] = B
    data["batchLabel"] = draft["label"]
    data["batchSource"] = draft["source"]

    if args.dry_run:
        print(f"[dry-run] 将写入 PVE 节 {n_pve}、PVP 专精节 {n_pvp}，latestBatch={B}")
        return
    with open(DATA_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"written: PVE 节 {n_pve}、PVP 专精节 {n_pvp}、latestBatch={B}")
    print("下一步: npm run build → git 提交推送 → paramiko 部署 → 线上验证")


def main():
    ap = argparse.ArgumentParser(description="exwind 蓝帖批次同步")
    sub = ap.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("draft", help="抓取蓝帖生成草稿")
    d.add_argument("--url", required=True)
    d.add_argument("--batch", required=True, help="批次日期 YYYY-MM-DD")
    d.add_argument("--label", required=True, help="批次名称，如 9月22日职业调整")
    d.add_argument("--out", default=".tmp/batch-draft.json")
    a = sub.add_parser("apply", help="写入正式数据")
    a.add_argument("--draft", required=True)
    a.add_argument("--dry-run", action="store_true")
    a.add_argument("--force", action="store_true")
    args = ap.parse_args()
    {"draft": cmd_draft, "apply": cmd_apply}[args.cmd](args)


if __name__ == "__main__":
    main()
