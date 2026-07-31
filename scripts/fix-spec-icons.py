# -*- coding: utf-8 -*-
"""按官方客户端数据（wago.tools DBC ChrSpecialization.SpellIconFileID）
修正 public/icons/spec_<slug>.jpg 专精图标，并覆盖同名文件。
来源权威，替代 download-icons.mjs 的“标志性技能猜测”方案。
用法：python scripts/fix-spec-icons.py
"""
import html
import json
import re
import time
import urllib.request
from pathlib import Path

import requests

UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0"
ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
CDN = "https://render.worldofwarcraft.com/us/icons/56"

# slug → 官方专精 ID（wowhead 通用 SpecID）
SPEC_IDS = {
    "death-knight-unholy": 252, "death-knight-frost": 251,
    "warrior-arms": 71, "warrior-fury": 72, "warrior-protection": 73,
    "paladin-holy": 65, "paladin-protection": 66, "paladin-retribution": 70,
    "hunter-beast-mastery": 253, "hunter-marksmanship": 254, "hunter-survival": 255,
    "shaman-elemental": 262, "shaman-enhancement": 263, "shaman-restoration": 264,
    "evoker-devastation": 1467, "evoker-preservation": 1468, "evoker-augmentation": 1473,
    "druid-balance": 102, "druid-feral": 103, "druid-guardian": 104, "druid-restoration": 105,
    "rogue-assassination": 259, "rogue-outlaw": 260, "rogue-subtlety": 261,
    "demon-hunter-havoc": 577,
    # demon-hunter-devourer 为 Midnight 新专精，ID 由脚本按中文名反查
    "monk-windwalker": 269, "monk-mistweaver": 270, "monk-fistweaver": 270,
    "mage-arcane": 62, "mage-fire": 63, "mage-frost": 64,
    "warlock-affliction": 265, "warlock-demonology": 266, "warlock-destruction": 267,
    "priest-discipline-oracle": 256, "priest-discipline-voidweaver": 256,
    "priest-holy": 257, "priest-shadow": 258,
}


def get_version():
    raw = urllib.request.urlopen(
        urllib.request.Request("https://wago.tools/db2/spell", headers={"User-Agent": UA}),
        timeout=45).read().decode("utf-8", "replace")
    return json.loads(html.unescape(re.search(r'data-page="(.*?)"', raw, re.S).group(1)))["version"]


class Wago:
    def __init__(self, ver):
        self.s = requests.Session()
        self.s.headers.update({"X-Inertia": "true", "X-Inertia-Version": ver,
                               "X-Requested-With": "XMLHttpRequest", "User-Agent": UA})

    def query(self, table, field, value, exact=True):
        v = f"exact:{value}" if exact and not str(value).startswith("exact:") else value
        for attempt in range(4):
            try:
                r = self.s.get(f"https://wago.tools/db2/{table}",
                               params={f"filter[{field}]": v, "locale": "zhCN"}, timeout=30)
                r.raise_for_status()
                d = r.json()["props"]["data"]
                return d if isinstance(d, list) else d["data"]
            except Exception:
                if attempt == 3:
                    raise
                time.sleep(1.5 * (attempt + 1))


def icon_name(wago, file_id):
    rows = [r for r in wago.query("manifestinterfacedata", "ID", file_id)
            if str(r.get("ID")) == str(file_id)]
    if not rows:
        return None
    fn = rows[0].get("FileName") or rows[0].get("Icon") or ""
    return fn.rsplit(".", 1)[0].lower() if fn else None


def main():
    wago = Wago(get_version())

    # 反查 Midnight 新专精“噬灭”的 ID
    if "demon-hunter-devourer" not in SPEC_IDS:
        pass  # 已在 dict 则跳过；此处固定走反查，确保拿到最新 ID
    rows = wago.query("chrspecialization", "Name_lang", "噬灭")
    devourer = [r for r in rows if r.get("Name_lang") == "噬灭"]
    if devourer:
        SPEC_IDS["demon-hunter-devourer"] = devourer[0]["ID"]
        print(f"噬灭专精 ID = {devourer[0]['ID']}")
    else:
        print("⚠️ 未找到噬灭专精，跳过")

    report = {}
    for slug, sid in SPEC_IDS.items():
        try:
            rows = [r for r in wago.query("chrspecialization", "ID", sid)
                    if str(r.get("ID")) == str(sid)]
            if not rows:
                print(f"⚠️ {slug}: 专精 {sid} 不存在")
                continue
            fid = rows[0].get("SpellIconFileID")
            name = icon_name(wago, fid)
            if not name:
                print(f"⚠️ {slug}: FileID {fid} 无图标名")
                continue
            data = urllib.request.urlopen(f"{CDN}/{name}.jpg", timeout=30).read()
            (OUT / f"spec_{slug}.jpg").write_bytes(data)
            report[slug] = {"specId": sid, "specName": rows[0].get("Name_lang"),
                            "fileId": fid, "icon": name}
            print(f"✅ {slug}: {rows[0].get('Name_lang')} → {name}")
            time.sleep(0.3)
        except Exception as e:
            print(f"❌ {slug}: {e}")
    (ROOT / "data" / "spec-icon-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n完成 {len(report)}/{len(SPEC_IDS)}，报告 → data/spec-icon-report.json")


if __name__ == "__main__":
    main()
