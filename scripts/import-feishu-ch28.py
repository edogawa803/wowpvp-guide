# -*- coding: utf-8 -*-
"""第28次飞书同步：奶萨全章按 7 章体例覆盖 content/specs/shaman-restoration.md。
要点：
- (二)套装属性末尾混入"（3）急救与免控"段 → 切出并入 四、加血手法 末尾（替换旧并入段）
- S2 套装文本（在(三)核心机制内）以 data/tier-set-s2.json rows['shaman-restoration'] 为准
- 天赋图 internal-api-drive-stream 链接 → 下载本地化到 public/uploads/talents/
- (七)对位技巧飞书为空壳 → 保留网站现有内容
"""
import json
import re
import urllib.request
from io import BytesIO
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD = ROOT / "content" / "specs" / "shaman-restoration.md"
FEISHU_MD = ROOT / ".tmp" / "feishu" / "ch28.md"
TIER = json.loads((ROOT / "data" / "tier-set-s2.json").read_text(encoding="utf-8"))["rows"]["shaman-restoration"]
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

CALLOUT_RE = re.compile(r"</?callout[^>]*>")
IMG_RE = re.compile(r"!\[[^\]]*\]\((https://internal-api-drive-stream[^)]+)\)")


def download_image(url, out_path):
    from PIL import Image
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as resp:
        raw = resp.read()
    img = Image.open(BytesIO(raw)).convert("RGB")
    img.thumbnail((1600, 1600))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path, "JPEG", quality=86)
    print(f"  图片 {out_path.name}: {img.size[0]}x{img.size[1]}, {out_path.stat().st_size//1024}KB")


def polish(lines):
    """剥 callout 标签、压缩空行。"""
    out = []
    for l in lines:
        out.append(CALLOUT_RE.sub("", l).rstrip())
    txt = "\n".join(out)
    txt = re.sub(r"\n{3,}", "\n\n", txt).strip("\n")
    return txt


def apply_tier(txt):
    """S2 套装两行以 json 为准（兼容 '2件套：' 与 '（2件套）：' 两种写法）。"""
    txt = re.sub(r"(?:（2件套）：|2件套：)[^\n]*", f"2件套：{TIER['two']}", txt)
    txt = re.sub(r"(?:（4件套）：|4件套：)[^\n]*", f"4件套：{TIER['four']}", txt)
    return txt


def main():
    src_lines = FEISHU_MD.read_text(encoding="utf-8").splitlines()

    # ---- 切分飞书 7 小节 ----
    sec_idx = [i for i, l in enumerate(src_lines) if re.match(r"^## （[一二三四五六七]）", l)]
    assert len(sec_idx) == 7, f"飞书小节数异常: {len(sec_idx)}"
    sec_idx.append(len(src_lines))
    secs = {}
    for k in range(7):
        secs[src_lines[sec_idx[k]][:6]] = src_lines[sec_idx[k] + 1:sec_idx[k + 1]]
    s1, s2, s3, s4, s5, s6, s7 = (secs["## （一）"], secs["## （二）"], secs["## （三）"],
                                   secs["## （四）"], secs["## （五）"], secs["## （六）"],
                                   secs["## （七）"])

    # ---- 天赋图本地化（仅 (一) 应有图）----
    talent_url = None
    for seg_name, seg in [("(一)", s1), ("(二)", s2), ("(三)", s3), ("(四)", s4), ("(五)", s5), ("(六)", s6)]:
        for l in seg:
            m = IMG_RE.search(l)
            if m:
                if seg_name == "(一)":
                    talent_url = m.group(1)
                else:
                    print(f"警告：{seg_name} 出现图片链接，将剥除: {l[:80]}")
    assert talent_url, "未找到天赋图链接"
    download_image(talent_url, ROOT / "public" / "uploads" / "talents" / "shaman-restoration-talents.jpg")
    s1 = [IMG_RE.sub("![天赋](/uploads/talents/shaman-restoration-talents.jpg)", l) for l in s1]
    s2, s3, s4, s5, s6 = ([IMG_RE.sub("", l) for l in seg] for seg in (s2, s3, s4, s5, s6))

    # ---- (二) 切出混入的 "（3）急救与免控" 段 ----
    cut = next(i for i, l in enumerate(s2) if l.startswith("（3）急救与免控"))
    firstaid, s2 = s2[cut:], s2[:cut]

    # ---- 组装新章内容 ----
    new_ch = {
        "## 一、种族天赋": polish(s1),
        "## 二、套装属性": polish(s2),
        "## 三、核心机制": apply_tier(polish(s3)),
        "## 四、加血手法": polish(s4) + "\n\n" + polish(firstaid),
        "## 五、位置": polish(s5),
        "## 六、致胜策略": polish(s6),
        # 七、对位技巧：飞书为空壳，保留现有
    }

    # ---- 覆盖 md ----
    text = MD.read_text(encoding="utf-8")
    lines = text.split("\n")
    ch_idx = [i for i, l in enumerate(lines) if re.match(r"^## [一二三四五六七]、", l)]
    assert len(ch_idx) == 7, f"网站章节数异常: {[lines[i] for i in ch_idx]}"
    ch_idx.append(len(lines))
    # 倒序替换避免行号漂移
    for k in range(6, -1, -1):
        title = lines[ch_idx[k]]
        if title not in new_ch:
            continue
        lines = lines[:ch_idx[k] + 1] + ["", new_ch[title], ""] + lines[ch_idx[k + 1]:]

    out = "\n".join(lines)
    out = re.sub(r"\n{3,}", "\n\n", out)
    out = re.sub(r"^updated: .*$", "updated: 2026-08-28", out, count=1, flags=re.M)

    # ---- 残留检查 ----
    assert "internal-api-drive-stream" not in out, "internal-api 链接残留！"
    assert out.count("（3）急救与免控") == 1, "急救与免控段重复或丢失"
    assert TIER["two"] in out and TIER["four"] in out, "套装文本未对齐 json"

    MD.write_text(out, encoding="utf-8")
    print("写入完成，", len(out), "字符")


if __name__ == "__main__":
    main()
