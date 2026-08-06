# -*- coding: utf-8 -*-
"""把飞书文档第1-5章（.tmp/feishu/ch1..5.md）转换为网站专精攻略 md。
- 章节按关键词映射到网站八章标准结构（含顺序调整：飞书"七致胜/八对位" → 网站"七对位/八致胜"）
- 天赋图下载压缩到 public/uploads/talents/<slug>-talents.jpg
- frontmatter 沿用现有文件，updated 改为 2026-08-06
"""
import io
import re
import sys
import urllib.request
from pathlib import Path

from PIL import Image

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent
TMP = ROOT / ".tmp" / "feishu"

CHAPTERS = [
    ("ch1", "death-knight-unholy", "邪恶死亡骑士"),
    ("ch2", "death-knight-frost", "冰霜死亡骑士"),
    ("ch3", "warrior-fury", "狂暴战士"),
    ("ch4", "warrior-arms", "武器战士"),
    ("ch5", "paladin-retribution", "惩戒圣骑士"),
]

# 网站标准八章（标题 → 匹配飞书小节关键词）
SITE_SECTIONS = [
    ("一、种族天赋", ["种族"]),
    ("二、装备属性", ["套装", "装备"]),
    ("三、核心机制", ["核心"]),
    ("四、输出循环", ["输出", "循环"]),
    ("五、CD技能解析", ["技能解析", "CD"]),
    ("六、位置追击与风筝", ["位置"]),
    ("七、专精对位技巧", ["对位"]),
    ("八、致胜策略", ["致胜"]),
]


def clean_text(t: str) -> str:
    # 去 callout 标签保留内容
    t = re.sub(r"</?callout[^>]*>", "", t)
    # 去其他 html 标签（保守：只去 callout/grid 容器类）
    t = re.sub(r"</?grid[^>]*>", "", t)
    # 转义符修正
    t = t.replace("\\*", "*").replace("\\_", "_")
    # 折叠 3 个以上空行
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def download_talent_img(md: str, slug: str, name: str) -> str:
    """下载第一张图（天赋树），压缩存 public/uploads/talents/<slug>-talents.jpg，返回替换后的 md"""
    m = re.search(r"!\[[^\]]*\]\((https://[^)]+)\)", md)
    if not m:
        print("  ⚠️ 无图片")
        return md
    url = m.group(1)
    data = urllib.request.urlopen(
        urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=60
    ).read()
    im = Image.open(io.BytesIO(data))
    if im.mode != "RGB":
        im = im.convert("RGB")
    if max(im.size) > 1600:
        r = 1600 / max(im.size)
        im = im.resize((round(im.size[0] * r), round(im.size[1] * r)), Image.LANCZOS)
    out = ROOT / "public" / "uploads" / "talents" / f"{slug}-talents.jpg"
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, "JPEG", quality=86, optimize=True)
    print(f"  图片 {len(data)//1024}KB → {out.name} {out.stat().st_size//1024}KB")
    return md[: m.start()] + f"![{name}天赋树](/uploads/talents/{slug}-talents.jpg)" + md[m.end():]


def parse_sections(md: str) -> dict[str, str]:
    """按 ## （x）标题 切片，返回 {关键词匹配到的网站章节标题: 内容}"""
    # 去掉 fragment 包裹
    md = re.sub(r"</?fragment[^>]*>", "", md)
    # 去掉章标题（# 一、邪迪凯）
    md = re.sub(r"^#\s+.*$", "", md, count=1, flags=re.M)
    parts = re.split(r"^##\s+", md, flags=re.M)
    result: dict[str, str] = {}
    for part in parts[1:]:
        first_nl = part.find("\n")
        heading = part[:first_nl].strip()
        body = part[first_nl + 1 :]
        # 去掉（一）类编号
        plain = re.sub(r"^（[^）]*）", "", heading).strip()
        if not plain:
            continue
        for site_title, keys in SITE_SECTIONS:
            if any(k in plain for k in keys):
                result[site_title] = clean_text(body)
                break
        else:
            print(f"  ⚠️ 未匹配的小节: {heading}")
    return result


def keep_frontmatter(path: Path) -> str:
    text = path.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    fm = m.group(1) if m else ""
    fm = re.sub(r"^updated:.*$", "updated: 2026-08-06", fm, flags=re.M)
    return f"---\n{fm}\n---\n"


def main():
    for ch, slug, name in CHAPTERS:
        print(f"== {ch} {name} ({slug})")
        md = (TMP / f"{ch}.md").read_text(encoding="utf-8")
        md = download_talent_img(md, slug, name)
        sections = parse_sections(md)
        lines = [keep_frontmatter(ROOT / "content" / "specs" / f"{slug}.md")]
        lines.append(f"\n# {name}\n")
        for site_title, _ in SITE_SECTIONS:
            lines.append(f"\n## {site_title}\n")
            body = sections.get(site_title, "")
            lines.append(f"\n{body}\n" if body else "\n*（待补充）*\n")
        out = ROOT / "content" / "specs" / f"{slug}.md"
        out.write_text("".join(lines), encoding="utf-8")
        filled = sum(1 for t, _ in SITE_SECTIONS if sections.get(t))
        print(f"  章节填充 {filled}/8 → {out}")


if __name__ == "__main__":
    main()
