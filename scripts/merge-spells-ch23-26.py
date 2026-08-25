# -*- coding: utf-8 -*-
"""ch23-26 新词条最终映射：逐条核对 wago zhCN 名后合并进 data/spell-ids.json。
只校验不盲写：名字不符的打印 WARN，需 --apply 才落盘。"""
import json, os, sys, time, threading
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
_l = threading.local()

# 最终映射（人工核验敲定）
FINAL = {
    # resolver 首选（已核验描述可信）
    "传送门大师": 248855, "军团打击": 30213, "净化疾病": 213634, "召唤地狱火": 1122,
    "召唤黑眼": 205180, "夺魂": 288388, "小鬼本能": 409835, "暗言术：癫": 335467,
    "暗影灼烧": 17877, "死亡缠绕": 6789, "混乱狱火": 278748, "绝望祷言": 19236,
    "腐化枯萎": 212371, "虚空洪流": 263165, "血魔贪欲": 1270701, "恶魔之箭": 264178,
    "恶魔治疗石": 452930, "狱火箭": 434506, "虚空抽取": 250767, "堕入疯狂": 199260,
    "恶魔果实": 1266805, "阿古斯支配": 1276318, "邪毒收割": 449826, "防护圣光": 193065,
    "魔性凶残": 1245664, "夜幕": 213786, "触须猛击": 267385, "枯萎": 236138,
    "碎片动荡": 216457, "怨毒": 226447, "陨灭": 434636, "恶魔之核": 267102,
    # 候选中直接换用的经典 ID
    "信仰飞跃": 73325, "天堂之羽": 121536, "心灵尖啸": 8122, "恶魔法阵": 48018,
    "暗影幻灵": 341491, "暗言术：灭": 32379, "腐蚀之种": 27243, "消散": 47585,
    "虚空形态": 194249,
    # 本次直查验证的经典 ID
    "内爆": 196277, "吸血鬼之触": 34914, "巨斧投掷": 89766, "快速治疗": 2061,
    "恐惧嚎叫": 5484, "暗影之怒": 30283, "暗影箭": 686, "暗言术：痛": 589,
    "暴乱": 387506, "渐隐术": 586, "腐蚀术": 172, "法术封锁": 19647,
    "精神鞭笞": 15407, "驱散魔法": 528, "灵魂燃烧": 385899,
    # 本次按名+描述定夺
    "邪能裂痕": 200586, "反冲": 387384, "梦魇": 386648, "死亡之影": 449638,
    "黑化灵魂": 440043, "虚空冲击": 450983, "虚空尖啸": 375767, "虚空齐射": 1242173,
    "野生小鬼": 104317, "怀抱暗影": 451569, "烧灼驱魔": 89808, "祸不单行": 426352,
    # 别名
    "地狱火": 1122, "灵魂吸取": 198590,
}
# 明确跳过：灵魂碎片、狂乱值、大恶魔、反冲沉默（资源/泛称/无候选）

def sess():
    s = getattr(_l, "s", None)
    if s is None:
        s = requests.Session(); s.headers.update({"User-Agent": UA}); _l.s = s
    return s

def find(table, field, value, exact=True):
    val = f"exact:{value}" if exact else str(value)
    rows, page = [], 1
    while True:
        for a in range(4):
            try:
                r = sess().get(f"https://wago.tools/api/db2-find/{table}",
                               params={f"filter[{field}]": val, "locale": "zhCN", "page": page}, timeout=60)
                r.raise_for_status(); d = r.json(); break
            except Exception:
                if a == 3: raise
                time.sleep(1.5 * (a + 1))
        if isinstance(d, dict):
            rows.extend(d.get("data", []))
            if not d.get("next_page_url"): break
        else:
            rows.extend(d); break
        page += 1
    return rows

def name_of(sid):
    rows = [r for r in find("spellname", "ID", sid) if str(r.get("ID")) == str(sid)]
    return rows[0].get("Name_lang") if rows else None

ALIASES_OK = {"地狱火", "灵魂吸取"}  # 有意映射到别名的词条

def main():
    apply = "--apply" in sys.argv
    path = os.path.join(ROOT, "data", "spell-ids.json")
    ids = json.load(open(path, encoding="utf-8"))
    warns, todo = [], {}
    for k, sid in FINAL.items():
        if k in ids:
            print(f"SKIP 已存在 {k} -> {ids[k]}"); continue
        wn = name_of(sid)
        tag = ""
        if wn is None:
            warns.append((k, sid, "ID不存在")); tag = " !!!ID不存在"
        elif wn != k and k not in ALIASES_OK:
            warns.append((k, sid, f"官方名={wn}")); tag = f" WARN官方名={wn}"
        print(f"{'OK ' if not tag else '?? '}{k} -> {sid}{tag}", flush=True)
        todo[k] = sid
    print(f"\n待入库 {len(todo)} 条，告警 {len(warns)} 条")
    if warns:
        for w in warns: print("  WARN:", w)
    if apply:
        ids.update(todo)
        json.dump(ids, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(f"-> 已合并，spell-ids.json 现有 {len(ids)} 条")
    else:
        print("（ dry-run，加 --apply 落盘）")

if __name__ == "__main__":
    main()
