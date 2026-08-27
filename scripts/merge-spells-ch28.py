# -*- coding: utf-8 -*-
"""ch28 奶萨新词条合并进 data/spell-ids.json。dry-run 校验，--apply 落盘。
跳过：虚空变形、能量洪流（wago 官方名对应的是 DH/武器附魔技能，与文中暗牧语境不符，宁缺毋滥）。"""
import json, os, sys, time
import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"

FINAL = {
    "治疗波": 77472, "激流": 61295, "潮汐奔涌": 53390, "灵魂链接图腾": 98008,
    "生命释放": 73685, "大地生命武器": 382021, "幽灵狼": 260878, "幽魂步": 58875,
    "灵魂行者之势": 443425, "例行交流": 443445, "先祖狼魂亲和": 382197,
    "风暴涌流图腾": 1267068, "静电力场图腾": 355580,
    # 别名（官方名不同，已人工确认）
    "根基": 397326,            # 根基图腾 的文中简写
    "闪电磁锁": 305483,        # 闪电磁索 的异写
    "静电立场图腾": 355580,    # 静电力场图腾 的异写
    "雷霆之抓": 378075,        # 官方名 雷霆之爪
}
ALIASES_OK = {"根基", "闪电磁锁", "静电立场图腾", "雷霆之抓"}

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
