# -*- coding: utf-8 -*-
"""根据 git 历史生成每个专精攻略"章节级"最后更新日期。

输出 data/spec-section-updates.json：
{
  "death-knight-unholy": { "一、种族天赋": "2026-08-16", ... },
  ...
}

判定规则：某章节（h2，与前端 extractH2 的标题规范化一致）内容最后一次
发生变化（新增/修改/重命名视为新章节）所在提交（或工作区）的日期。
攻略更新流程变更 content/specs/*.md 后需重新运行本脚本并提交 JSON。
"""
import json
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SPECS_DIR = ROOT / "content" / "specs"
OUT = ROOT / "data" / "spec-section-updates.json"


def norm_title(raw: str) -> str:
    """与 app/specs/[slug]/page.tsx extractH2 的标题清洗保持一致"""
    t = re.sub(r"[*_`#]", "", raw)
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)
    return t.strip()


def parse_sections(markdown: str) -> dict:
    """提取 h2 章节：{规范化标题: 章节正文}。跳过代码围栏。"""
    sections = {}
    current = None
    buf = []
    in_fence = False
    for line in markdown.split("\n"):
        s = line.strip()
        if s.startswith("```"):
            in_fence = not in_fence
        if not in_fence:
            m = re.match(r"^##\s+(.+)$", s)
            if m:
                if current is not None:
                    sections[current] = "\n".join(buf).strip()
                current = norm_title(m.group(1))
                buf = []
                continue
        if current is not None:
            buf.append(line)
    if current is not None:
        sections[current] = "\n".join(buf).strip()
    return sections


def git(args):
    return subprocess.run(
        ["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8"
    ).stdout


def file_at(commit: str, rel: str) -> str | None:
    r = subprocess.run(
        ["git", "show", f"{commit}:{rel}"],
        cwd=ROOT, capture_output=True, text=True, encoding="utf-8",
    )
    return r.stdout if r.returncode == 0 else None


def section_dates(path: Path) -> dict:
    rel = path.relative_to(ROOT).as_posix()
    work = path.read_text(encoding="utf-8")
    head = file_at("HEAD", rel)

    # 快照链：最新在前。工作区有改动时以今天日期作为最新快照
    snaps = []  # (date, sections)
    if head is not None and work != head:
        snaps.append((date.today().isoformat(), parse_sections(work)))
    elif head is None:
        snaps.append((date.today().isoformat(), parse_sections(work)))

    log = git(["log", "--follow", "--date=short", "--format=%H|%ad", "--", rel])
    for line in log.strip().split("\n"):
        if "|" not in line:
            continue
        commit, d = line.split("|", 1)
        content = file_at(commit, rel)
        if content is not None:
            snaps.append((d, parse_sections(content)))

    if not snaps:
        return {}
    current = snaps[0][1]
    result = {}
    for title, body in current.items():
        # 找最新的 i，使得 snaps[i] 中该章节等于当前内容，而 snaps[i+1] 中不同（或不存在）
        for i in range(len(snaps)):
            nxt = snaps[i + 1][1].get(title) if i + 1 < len(snaps) else None
            if snaps[i][1].get(title) == body and nxt != body:
                last = snaps[i][0]
                break
        else:
            last = snaps[-1][0]  # 自首次提交起从未变化
        result[title] = last
    return result


def main():
    out = {}
    for f in sorted(SPECS_DIR.glob("*.md")):
        out[f.stem] = section_dates(f)
        print(f.stem, len(out[f.stem]), "sections")
    OUT.write_text(
        json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print("written", OUT)


if __name__ == "__main__":
    sys.exit(main())
