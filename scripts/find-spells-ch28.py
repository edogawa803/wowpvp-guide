# -*- coding: utf-8 -*-
"""ch28 奶萨缺失词条 wago 反查：按 zhCN 名查 spellname 候选。"""
import json, time, threading
import requests

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
_l = threading.local()

NAMES = ["例行交流", "先祖狼魂亲和", "大地生命武器", "幽灵狼", "幽魂步", "根基",
         "治疗波", "潮汐奔涌", "激流", "灵魂行者之势", "灵魂链接图腾", "生命释放",
         "能量洪流", "虚空变形", "闪电磁锁", "雷霆之抓", "静电力场图腾",
         "静电立场图腾", "风暴涌流图腾"]

def sess():
    s = getattr(_l, "s", None)
    if s is None:
        s = requests.Session(); s.headers.update({"User-Agent": UA}); _l.s = s
    return s

def find(table, field, value):
    rows, page = [], 1
    while True:
        for a in range(4):
            try:
                r = sess().get(f"https://wago.tools/api/db2-find/{table}",
                               params={f"filter[{field}]": f"exact:{value}", "locale": "zhCN", "page": page},
                               timeout=60)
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

out = {}
for n in NAMES:
    rows = find("spellname", "Name_lang", n)
    cands = [(r.get("ID"), r.get("Name_lang")) for r in rows]
    out[n] = cands
    print(n, "->", cands[:8], f"({len(cands)}个候选)", flush=True)

json.dump(out, open(".tmp/ch28-spell-candidates.json", "w", encoding="utf-8"),
          ensure_ascii=False, indent=2)
