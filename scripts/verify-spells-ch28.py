# -*- coding: utf-8 -*-
"""ch28 词条消歧：查候选 ID 的描述 + 模糊搜 3 个零候选词。"""
import json, time, threading
import requests

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
_l = threading.local()

IDS = [77472, 61295, 53390, 98008, 98007, 382021, 382022, 382023, 382024,
       260878, 58875, 428829, 443957, 74241, 471306, 1267016, 1267068, 355580, 73685, 443445, 382197, 443425]
FUZZY = ["雷霆之抓", "闪电磁锁", "静电立场图腾"]

def sess():
    s = getattr(_l, "s", None)
    if s is None:
        s = requests.Session(); s.headers.update({"User-Agent": UA}); _l.s = s
    return s

def get(table, params):
    for a in range(4):
        try:
            r = sess().get(f"https://wago.tools/api/db2-find/{table}",
                           params={**params, "locale": "zhCN"}, timeout=60)
            r.raise_for_status(); return r.json()
        except Exception:
            if a == 3: raise
            time.sleep(1.5 * (a + 1))

def desc(sid):
    d = get("spell", {f"filter[ID]": f"exact:{sid}"})
    rows = d.get("data", d) if isinstance(d, dict) else d
    rows = [r for r in rows if str(r.get("ID")) == str(sid)]
    return rows[0].get("Description_lang") if rows else None

print("== 描述 ==")
for sid in IDS:
    try:
        d = desc(sid)
        print(sid, ":", (d or "（无）")[:120].replace("\n", " "), flush=True)
    except Exception as e:
        print(sid, "ERR", e)

print("\n== 模糊搜 ==")
for n in FUZZY:
    d = get("spellname", {"filter[Name_lang]": n})
    rows = d.get("data", d) if isinstance(d, dict) else d
    exact = [r for r in rows if r.get("Name_lang") == n]
    print(n, "->", [(r.get("ID"), r.get("Name_lang")) for r in (exact or rows)[:10]], flush=True)
