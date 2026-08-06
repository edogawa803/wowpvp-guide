# -*- coding: utf-8 -*-
"""专精结构调整：
- 删除坦克专精（防战/防骑/守护德）与增辉唤魔师
- 织雾武僧（龙僧+鹤僧）合并为 monk-mistweaver「织雾武僧」
- 白戒律+黑戒律合并为 priest-discipline「戒律牧师」
处理：content md 合并、classes.json、skills-table.json、ptr-changes.json、旧文件删除。
"""
import io
import json
import re
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
ROOT = Path(__file__).resolve().parent.parent

TODAY = "2026-08-06"

# 旧章节名 → 网站标准八章（含七/八对调）
SECTION_MAP = {
    "一、种族天赋": "一、种族天赋",
    "二、套装属性": "二、装备属性",
    "二、装备属性": "二、装备属性",
    "三、核心机制": "三、核心机制",
    "四、输出循环": "四、输出循环",
    "五、技能解析": "五、CD技能解析",
    "五、CD技能解析": "五、CD技能解析",
    "六、位置": "六、位置追击与风筝",
    "六、位置追击与风筝": "六、位置追击与风筝",
    "七、致胜策略": "八、致胜策略",
    "八、致胜策略": "八、致胜策略",
    "七、专精对位技巧": "七、专精对位技巧",
    "八、对位技巧": "七、专精对位技巧",
}
STD_ORDER = [
    "一、种族天赋", "二、装备属性", "三、核心机制", "四、输出循环",
    "五、CD技能解析", "六、位置追击与风筝", "七、专精对位技巧", "八、致胜策略",
]


def parse_md(path: Path):
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    fm = m.group(1) if m else ""
    body = text[m.end():] if m else text
    body = re.sub(r"^#\s+.*$", "", body, count=1, flags=re.M).strip()
    parts = re.split(r"^##\s+", body, flags=re.M)
    sections: dict[str, str] = {}
    for part in parts[1:]:
        nl = part.find("\n")
        title = part[:nl].strip()
        content = part[nl + 1 :].strip()
        std = SECTION_MAP.get(title)
        if std:
            # 空章节/待补充视为无内容
            if content and not re.fullmatch(r"\*?（待补充）\*?", content):
                sections[std] = content
        else:
            print(f"  ⚠️ 未识别章节: {path.name} {title}")
    return fm, sections


def merge_specs(out_slug, out_title, spec_id, order, parts):
    """parts: [(标签, 源文件slug)]，合并为一个八章标准 md"""
    merged: dict[str, list[tuple[str, str]]] = {}
    for label, slug in parts:
        _, sections = parse_md(ROOT / "content" / "specs" / f"{slug}.md")
        for title, content in sections.items():
            merged.setdefault(title, []).append((label, content))

    lines = [
        "---\n",
        f'title: "{out_title}"\n',
        f'classId: "{out_slug.split("-")[0]}"\n',
        f'specId: "{spec_id}"\n',
        'role: "healer"\n',
        f"updated: {TODAY}\n",
        f"order: {order}\n",
        "---\n\n",
        f"# {out_title}\n",
    ]
    for title in STD_ORDER:
        lines.append(f"\n## {title}\n\n")
        blocks = merged.get(title, [])
        if not blocks:
            lines.append("*（待补充）*\n")
        elif len(blocks) == 1:
            lines.append(blocks[0][1] + "\n")
        else:
            for i, (label, content) in enumerate(blocks):
                lines.append(f"### {label}\n\n{content}\n")
                if i < len(blocks) - 1:
                    lines.append("\n")
    out = ROOT / "content" / "specs" / f"{out_slug}.md"
    out.write_text("".join(lines), encoding="utf-8")
    print(f"✅ 合并 {len(parts)} → {out.name}（章节 {len(merged)}/8）")


def main():
    # ---- 1. 合并攻略内容 ----
    merge_specs(
        "monk-mistweaver", "织雾武僧", "mistweaver", 32,
        [("龙僧（青龙之道）", "monk-mistweaver"), ("鹤僧（仙鹤之道）", "monk-fistweaver")],
    )
    merge_specs(
        "priest-discipline", "戒律牧师", "discipline", 35,
        [("白戒律（神谕者）", "priest-discipline-oracle"), ("黑戒律（虚空编织者）", "priest-discipline-voidweaver")],
    )

    # ---- 2. 删除废弃攻略文件 ----
    removed_slugs = [
        "warrior-protection", "paladin-protection", "druid-guardian",
        "evoker-augmentation", "monk-fistweaver",
        "priest-discipline-oracle", "priest-discipline-voidweaver",
    ]
    for slug in removed_slugs:
        f = ROOT / "content" / "specs" / f"{slug}.md"
        if f.exists():
            f.unlink()
            print(f"🗑 删除 {f.name}")

    # ---- 3. classes.json ----
    cpath = ROOT / "content" / "meta" / "classes.json"
    classes = json.loads(cpath.read_text(encoding="utf-8"))
    drop = {"warrior-protection", "paladin-protection", "druid-guardian", "evoker-augmentation"}
    for cls in classes:
        if cls["id"] == "monk":
            cls["specs"] = [
                s for s in cls["specs"] if s["slug"] == "monk-windwalker"
            ] + [{"specId": "mistweaver", "slug": "monk-mistweaver",
                  "name": "织雾武僧", "role": "healer"}]
        elif cls["id"] == "priest":
            cls["specs"] = [
                s for s in cls["specs"]
                if not s["slug"].startswith("priest-discipline")
            ] + [{"specId": "discipline", "slug": "priest-discipline",
                  "name": "戒律牧师", "role": "healer"}]
        else:
            cls["specs"] = [s for s in cls["specs"] if s["slug"] not in drop]
    cpath.write_text(json.dumps(classes, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(len(c["specs"]) for c in classes)
    print(f"✅ classes.json：{len(classes)} 职业 {total} 专精")

    # ---- 4. skills-table.json ----
    spath = ROOT / "data" / "skills-table.json"
    table = json.loads(spath.read_text(encoding="utf-8"))

    def merge_rows(slugs, new_slug, new_name, class_id):
        rows = [r for r in table if r["specSlug"] in slugs]
        if not rows:
            return None
        cats: dict[str, dict] = {}
        for r in rows:
            for cat in r["categories"]:
                slot = cats.setdefault(cat["name"], {"name": cat["name"], "skills": []})
                seen = {s.get("name") for s in slot["skills"]}
                for sk in cat.get("skills", []):
                    if sk.get("name") not in seen:
                        slot["skills"].append(sk)
                        seen.add(sk.get("name"))
        order = [c["name"] for c in rows[0]["categories"]]
        return {"specSlug": new_slug, "classId": class_id, "specName": new_name,
                "categories": [cats[n] for n in order if n in cats]}

    new_table = [
        r for r in table
        if r["specSlug"] not in {
            "warrior-protection", "paladin-protection", "druid-guardian",
            "evoker-augmentation", "monk-mistweaver", "monk-fistweaver",
            "priest-discipline-oracle", "priest-discipline-voidweaver",
        }
    ]
    monk_row = merge_rows(["monk-mistweaver", "monk-fistweaver"], "monk-mistweaver", "织雾武僧", "monk")
    priest_row = merge_rows(["priest-discipline-oracle", "priest-discipline-voidweaver"], "priest-discipline", "戒律牧师", "priest")
    new_table.extend(r for r in (monk_row, priest_row) if r)
    spath.write_text(json.dumps(new_table, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✅ skills-table.json：{len(new_table)} 行")

    # ---- 5. ptr-changes.json：删除增辉行 ----
    ppath = ROOT / "data" / "ptr-changes.json"
    ptr = json.loads(ppath.read_text(encoding="utf-8"))
    before = len(ptr["rows"])
    ptr["rows"] = [r for r in ptr["rows"] if r.get("specSlug") != "evoker-augmentation"]
    ppath.write_text(json.dumps(ptr, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✅ ptr-changes.json：{before} → {len(ptr['rows'])} 行")


if __name__ == "__main__":
    main()
