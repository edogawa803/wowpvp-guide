# -*- coding: utf-8 -*-
"""批量验证 spell-ids.json：tooltip API 返回的技能名与词条名是否一致。"""
import io
import json
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
UA = {"User-Agent": "Mozilla/5.0"}
TOOLTIP = "https://open.damijing.com/api/tooltip/spell/{}"

# 允许的名称差异（词条名 -> tooltip显示名）
OK_ALIAS = {
    "斗篷": "暗影斗篷",
    "冰盾": "寒冰护体",
    "冰封之刃": "冰封之韧",
    "符文协调": "符文腐蚀",
    "恶魔箭": "恶魔之箭",
    "痛苦无偿": "痛苦无常",
}


def check(item):
    name, sid = item
    try:
        req = urllib.request.Request(TOOLTIP.format(sid), headers=UA)
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode("utf-8", errors="replace"))
        html = data.get("data", "")
        m = re.search(r"<h3[^>]*>([^<]+)</h3>", html)
        shown = m.group(1).strip() if m else ""
        ok = shown == name or OK_ALIAS.get(name) == shown
        return (name, sid, shown, ok)
    except Exception as e:
        return (name, sid, f"ERROR:{e}", False)


def main():
    mapping = json.load(open("data/spell-ids.json", encoding="utf-8"))
    items = list(mapping.items())
    results = []
    with ThreadPoolExecutor(max_workers=6) as pool:
        for res in pool.map(check, items):
            results.append(res)
    bad = [r for r in results if not r[3]]
    print(f"总数 {len(results)}, 通过 {len(results)-len(bad)}, 异常 {len(bad)}")
    for name, sid, shown, _ in bad:
        print(f"  ✗ {name} -> {sid} 实际显示: {shown}")


if __name__ == "__main__":
    main()
