# -*- coding: utf-8 -*-
"""把飞书专题文档第23-26章（.tmp/feishu/ch23..26.md）转换为网站专精攻略 md。
- 章节按关键词映射到网站八章标准结构（飞书"七致胜/八对位" → 网站"七对位/八致胜"）
- 全部图片按章顺序下载压缩（1600/Q86）到 public/uploads/position/<slug>-NN.jpg，不留飞书外链
- frontmatter 沿用现有文件，updated 改为 2026-08-26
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
    ("ch23", "warlock-affliction", "痛苦术士"),
    ("ch24", "warlock-destruction", "毁灭术士"),
    ("ch25", "warlock-demonology", "恶魔术士"),
    ("ch26", "priest-shadow", "暗影牧师"),
]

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

UPDATED = "2026-08-26"


def clean_text(t: str) -> str:
    t = re.sub(r"</?callout[^>]*>", "", t)
    t = re.sub(r"</?grid[^>]*>", "", t)
    t = t.replace("\\*", "*").replace("\\_", "_")
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


def download_images(md: str, slug: str) -> tuple[str, int]:
    """下载全部飞书图片 → /uploads/position/<slug>-NN.jpg，返回替换后的 md 与图片数"""
    count = 0

    def repl(m: re.Match) -> str:
        nonlocal count
        count += 1
        url = m.group(2)
        data = urllib.request.urlopen(
            urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}),
            timeout=120,
        ).read()
        im = Image.open(io.BytesIO(data))
        if im.mode != "RGB":
            im = im.convert("RGB")
        if max(im.size) > 1600:
            r = 1600 / max(im.size)
            im = im.resize(
                (round(im.size[0] * r), round(im.size[1] * r)), Image.LANCZOS
            )
        out = (
            ROOT
            / "public"
            / "uploads"
            / "position"
            / f"{slug}-{count:02d}.jpg"
        )
        out.parent.mkdir(parents=True, exist_ok=True)
        im.save(out, "JPEG", quality=86, optimize=True)
        alt = "示意图" if count == 1 else "站位示意图"
        print(
            f"  图{count:02d} {len(data)//1024}KB → {out.name} {out.stat().st_size//1024}KB"
        )
        return f"![{alt}](/uploads/position/{slug}-{count:02d}.jpg)"

    md = re.sub(r"!\[([^\]]*)\]\((https://[^)]+)\)", repl, md)
    return md, count


def parse_sections(md: str) -> dict[str, str]:
    md = re.sub(r"</?fragment[^>]*>", "", md)
    md = re.sub(r"^#\s+.*$", "", md, count=1, flags=re.M)
    parts = re.split(r"^##\s+", md, flags=re.M)
    result: dict[str, str] = {}
    for part in parts[1:]:
        first_nl = part.find("\n")
        heading = part[:first_nl].strip()
        body = part[first_nl + 1 :]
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
    fm = re.sub(r"^updated:.*$", f"updated: {UPDATED}", fm, flags=re.M)
    return f"---\n{fm}\n---\n"


def main():
    only = sys.argv[1:] if len(sys.argv) > 1 else None
    for ch, slug, name in CHAPTERS:
        if only and slug not in only and ch not in only:
            continue
        print(f"== {ch} {name} ({slug})")
        md = (TMP / f"{ch}.md").read_text(encoding="utf-8")
        md, n_img = download_images(md, slug)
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
        print(f"  章节填充 {filled}/8，图片 {n_img} 张 → {out}")


if __name__ == "__main__":
    main()
