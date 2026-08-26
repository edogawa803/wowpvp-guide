# -*- coding: utf-8 -*-
"""ch27 奶骑新词条最终映射：逐条核对 wago zhCN 名后合并进 data/spell-ids.json。
只校验不盲写：名字不符的打印 WARN，需 --apply 才落盘。"""
import json, os, sys, time, threading
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
_l = threading.local()

FINAL = {
    "不惧妖邪": 432834, "信仰之盾": 239296, "信仰道标": 156910, "光环掌握": 31821,
    "公正嘉奖": 469411, "回响祝福": 387801, "圣光术": 82326, "圣光灌注": 53576,
    "圣光道标": 53563, "圣光闪现": 19750, "圣洁武器": 432502, "复仇十字军": 216331,
    "广布圣言": 199456, "愤怒之锤": 24275, "愤怒复仇": 406835, "戮力同心": 432802,
    "提里奥的虔诚": 414720, "无拘自由": 199325, "烈焰震击": 188389, "石像形态": 20594,
    "神圣仪式": 199422, "神圣军备": 1289892, "神圣壁垒": 432496, "神圣灌注": 53576,
    "神圣视野": 199324, "神圣震击": 20473, "神圣顿悟": 387805, "神圣鼓舞": 432964,
    "福佑召唤": 469770, "自律": 25771, "自由之驹": 469304, "荣耀圣令": 85673,
    "虔诚光环": 465, "铸剑为光": 432866, "锻炉的祝福": 433011, "骁勇": 432919,
}
# 官方名与词条名不一致的别名（已人工确认）
ALIASES_OK = {"戮力同心", "神圣灌注"}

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
    for w in warns: print("  WARN:", w)
    if apply and not warns:
        ids.update(todo)
        json.dump(ids, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
        print(f"-> 已合并，spell-ids.json 现有 {len(ids)} 条")
    elif apply:
        print("!! 有告警，未落盘")
    else:
        print("（dry-run，加 --apply 落盘）")

if __name__ == "__main__":
    main()
