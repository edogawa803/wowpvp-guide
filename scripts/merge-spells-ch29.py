# -*- coding: utf-8 -*-
"""ch29 奶龙新词条合并进 data/spell-ids.json。dry-run 校验，--apply 落盘。"""
import json, os, sys, time
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"

FINAL = {
    "上古之火": 369990, "吞噬烈焰": 444088, "回响": 364343, "回溯": 363534,
    "新生光焰": 374348, "时光之主": 372527, "本源奥秘": 376164, "泰坦之赐": 443264,
    "生命烬火": 444322, "痛苦压制": 33206, "神圣赞美诗": 64843, "空间悖论": 406732,
    "精华之泉": 1265993, "缚誓生命": 373270, "翡翠交融": 370960, "逆转": 366155,
    "震魂摄魄": 374346, "青铜龙的祝福": 364342, "静滞": 370537,
    "麦琳瑟拉的祝福": 1256581, "黄金时刻": 378196,
}
ALIASES_OK = set()

def name_of(sid):
    for a in range(4):
        try:
            r = requests.get("https://wago.tools/api/db2-find/spellname",
                             params={"filter[ID]": f"exact:{sid}", "locale": "zhCN"},
                             headers={"User-Agent": UA}, timeout=60)
            r.raise_for_status(); d = r.json(); break
        except Exception:
            if a == 3: raise
            time.sleep(1.5 * (a + 1))
    rows = d.get("data", d) if isinstance(d, dict) else d
    rows = [r for r in rows if str(r.get("ID")) == str(sid)]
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
        print(f"{'OK ' if not tag else '?? '}{k} -> {sid}（官方名={wn}）{tag}", flush=True)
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
