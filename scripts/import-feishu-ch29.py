# -*- coding: utf-8 -*-
"""飞书专题文档同步：奶龙全章覆盖 content/specs/evoker-preservation.md。
要点：
- (二)套装属性末尾混入"（3）控制与伤害"+"1. 对局思路"段 → 切出并入 四、加血手法 末尾（参考奶萨错位归位）
- S2 套装文本以 data/tier-set-s2.json rows['evoker-preservation'] 为准
- 3 张 internal-api-drive-stream 图片全部下载本地化（旧文件 19 个失效外链随全章覆盖清除）
- (七)对位技巧飞书为空壳、网站也是占位 → 保留网站现有内容
"""
import json
import re
import urllib.request
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD = ROOT / "content" / "specs" / "evoker-preservation.md"
FEISHU_MD = ROOT / ".tmp" / "feishu" / "ch29-new.md"
TIER = json.loads((ROOT / "data" / "tier-set-s2.json").read_text(encoding="utf-8"))["rows"]["evoker-preservation"]
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

CALLOUT_RE = re.compile(r"</?callout[^>]*>")
IMG_RE = re.compile(r"!\[[^\]]*\]\((https://internal-api-drive-stream[^)]+)\)")

# 图片出现顺序 → 本地路径（按飞书章节顺序）
IMG_MAP = [
    ("（一）", "public/uploads/talents/evoker-preservation-talents.jpg", "天赋"),
    ("（二）", "public/uploads/talents/evoker-preservation-pvp-talent.jpg", "黑曜之勇"),
    ("（四）", "public/uploads/position/evoker-preservation-01.jpg", "蓄力设置"),
]


def download_image(url, out_path):
    from PIL import Image
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read()
    img = Image.open(BytesIO(raw)).convert("RGB")
    img.thumbnail((1600, 1600))
    out = ROOT / out_path
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out, "JPEG", quality=86)
    print(f"  图片 {out_path}: {img.size[0]}x{img.size[1]}, {out.stat().st_size//1024}KB")


def polish(lines):
    out = [CALLOUT_RE.sub("", l).rstrip() for l in lines]
    txt = "\n".join(out)
    return re.sub(r"\n{3,}", "\n\n", txt).strip("\n")


def apply_tier(txt):
    txt = re.sub(r"(?:（2件套）：|2件套：)[^\n]*", f"2件套：{TIER['two']}", txt)
    txt = re.sub(r"(?:（4件套）：|4件套：)[^\n]*", f"4件套：{TIER['four']}", txt)
    return txt


def main():
    src_lines = FEISHU_MD.read_text(encoding="utf-8").splitlines()
    sec_idx = [i for i, l in enumerate(src_lines) if re.match(r"^## （[一二三四五六七]）", l)]
    assert len(sec_idx) == 7, f"飞书小节数异常: {len(sec_idx)}"
    sec_idx.append(len(src_lines))
    secs = {}
    for k in range(7):
        secs[src_lines[sec_idx[k]][:6]] = src_lines[sec_idx[k] + 1:sec_idx[k + 1]]
    s1, s2, s3, s4, s5, s6, s7 = (secs["## （一）"], secs["## （二）"], secs["## （三）"],
                                   secs["## （四）"], secs["## （五）"], secs["## （六）"],
                                   secs["## （七）"])

    # ---- (二) 切出混入的 "（3）控制与伤害" 段（含 1. 对局思路）----
    cut = next(i for i, l in enumerate(s2) if l.startswith("（3）控制与伤害"))
    misplaced, s2 = s2[cut:], s2[:cut]

    # ---- 图片本地化（按各节内出现顺序对应 IMG_MAP）----
    from collections import defaultdict
    counters = defaultdict(int)
    map_by_sec = defaultdict(list)
    for sec_key, path, alt in IMG_MAP:
        map_by_sec[sec_key].append((path, alt))

    def localize(seg, sec_key):
        out = []
        for l in seg:
            m = IMG_RE.search(l)
            if m:
                idx = counters[sec_key]
                counters[sec_key] += 1
                path, alt = map_by_sec[sec_key][idx]
                download_image(m.group(1), path)
                l = IMG_RE.sub(f"![{alt}](/{path})", l)
            out.append(l)
        return out

    s1 = localize(s1, "（一）")
    misplaced = localize(misplaced, "（二）")
    s4 = localize(s4, "（四）")
    for name, seg in [("(二)", s2), ("(三)", s3), ("(五)", s5), ("(六)", s6)]:
        for l in seg:
            assert not IMG_RE.search(l), f"{name} 出现未预期图片: {l[:80]}"

    # ---- 组装新章 ----
    new_ch = {
        "## 一、种族天赋": polish(s1),
        "## 二、套装属性": polish(s2),
        "## 三、核心机制": apply_tier(polish(s3)),
        "## 四、加血手法": polish(s4) + "\n\n" + polish(misplaced),
        "## 五、位置": polish(s5),
        "## 六、致胜策略": polish(s6),
        # 七、对位技巧：双方均无实质内容，保留网站现有
    }

    text = MD.read_text(encoding="utf-8")
    lines = text.split("\n")
    ch_idx = [i for i, l in enumerate(lines) if re.match(r"^## [一二三四五六七]、", l)]
    assert len(ch_idx) == 7, f"网站章节数异常: {[lines[i] for i in ch_idx]}"
    ch_idx.append(len(lines))
    for k in range(6, -1, -1):
        title = lines[ch_idx[k]]
        if title not in new_ch:
            continue
        lines = lines[:ch_idx[k] + 1] + ["", new_ch[title], ""] + lines[ch_idx[k + 1]:]

    out = "\n".join(lines)
    out = re.sub(r"\n{3,}", "\n\n", out)
    out = re.sub(r"^updated: .*$", "updated: 2026-08-28", out, count=1, flags=re.M)

    assert "internal-api-drive-stream" not in out, "internal-api 链接残留！"
    assert TIER["two"] in out and TIER["four"] in out, "套装文本未对齐 json"
    assert out.count("（3）控制与伤害") == 1, "错位段重复或丢失"

    MD.write_text(out, encoding="utf-8")
    print("写入完成，", len(out), "字符")


if __name__ == "__main__":
    main()
