# -*- coding: utf-8 -*-
"""一次性导入脚本：插件指南图片压缩 + md 生成（飞书导出清洗）"""
import os, re, sys, urllib.parse
from pathlib import Path
from PIL import Image

TMP = Path(r"C:\Users\28293\AppData\Local\Temp\addon-import")
SRC_MD = TMP / "12.1至暗之夜S1赛季PVP布局插件建议.md"
IMG_DIR = TMP / "图片和附件"
OUT_IMG_DIR = Path(r"D:\wowpvp\wowpvp\public\uploads\addons")
OUT_MD = Path(r"D:\wowpvp\wowpvp\content\guides\addons-guide.md")
MAX_SIDE = 1600
PH = ""

OUT_IMG_DIR.mkdir(parents=True, exist_ok=True)

text = SRC_MD.read_text(encoding="utf-8")

# ---------- 1. 按出现顺序收集图片引用（去重保留顺序） ----------
img_pat = re.compile(r"!\[[^\]]*\]\(图片和附件/([^)]+)\)")
refs = []          # URL 编码的原始引用，按出现顺序（含重复）
for m in img_pat.finditer(text):
    refs.append(m.group(1))
unique = list(dict.fromkeys(refs))
print(f"图片引用总数: {len(refs)}, 去重后: {len(unique)}")

# ---------- 2. 处理图片 ----------
name_map = {}      # url编码引用 -> 输出文件名
used_names = set()
total_before = total_after = 0
for ref in unique:
    fname = urllib.parse.unquote(ref)
    src = IMG_DIR / fname
    if not src.exists():
        print(f"!! 缺失文件: {fname}"); sys.exit(1)
    base = fname.replace(" ", "-")
    stem, ext = os.path.splitext(base)
    im = Image.open(src)
    total_before += src.stat().st_size
    has_alpha = im.mode in ("RGBA", "LA", "PA") and (
        im.mode != "P" or "transparency" in im.info
    )
    if im.mode == "P":
        im = im.convert("RGBA" if "transparency" in im.info else "RGB")
        has_alpha = im.mode == "RGBA"
    w, h = im.size
    if max(w, h) > MAX_SIDE:
        r = MAX_SIDE / max(w, h)
        im = im.resize((round(w * r), round(h * r)), Image.LANCZOS)
    out_ext = ".png" if has_alpha else ".jpg"
    out_name = stem + out_ext
    n = 1
    while out_name in used_names:
        out_name = f"{stem}-{n}{out_ext}"; n += 1
    used_names.add(out_name)
    dst = OUT_IMG_DIR / out_name
    if has_alpha:
        im.save(dst, "PNG", optimize=True)
    else:
        if im.mode != "RGB":
            im = im.convert("RGB")
        im.save(dst, "JPEG", quality=85, optimize=True)
    total_after += dst.stat().st_size
    name_map[ref] = out_name

print(f"图片处理完成: {len(unique)} 张, 压缩前 {total_before/1e6:.1f}MB -> 压缩后 {total_after/1e6:.1f}MB")

# ---------- 3. 清洗 md 并改写引用 ----------
lines = text.split("\n")
in_code = False
out_lines = []

def unescape(s):
    s = s.replace("\\\\", PH)
    s = re.sub(r"\\([!\"#$%&'()*+,\-./:;<=>?@[\]^_`{|}~])", r"\1", s)
    return s.replace(PH, "\\")

for line in lines:
    if line.strip().startswith("```"):
        in_code = not in_code
        out_lines.append(line)
        continue
    if in_code:
        out_lines.append(line)
        continue
    # 图片引用 -> /uploads/addons/<新文件名>
    def img_sub(m):
        ref = m.group(1)
        if ref not in name_map:
            print(f"!! 未映射图片引用: {ref}"); sys.exit(1)
        alt = unescape(m.group(0)[2:m.group(0).index("]")])
        return "![" + alt + "](/uploads/addons/" + name_map[ref] + ")"
    line = img_pat.sub(img_sub, line)
    # 非图片附件链接 -> 纯文本文件名
    line = re.sub(r"\[([^\]]*)\]\(图片和附件/[^)]+\)", r"\1", line)
    out_lines.append(unescape(line))

body = "\n".join(out_lines)
body = re.sub(r"\n{4,}", "\n\n\n", body).strip()

frontmatter = "---\ntitle: 插件指南\nupdated: 2026-07-24\norder: 5\n---\n\n"
OUT_MD.write_text(frontmatter + body + "\n", encoding="utf-8")

# ---------- 4. 核对 ----------
final = OUT_MD.read_text(encoding="utf-8")
final_refs = re.findall(r"!\[[^\]]*\]\(/uploads/addons/[^)]+\)", final)
missing = [f for f in used_names if not (OUT_IMG_DIR / f).exists()]
print(f"生成 md: {OUT_MD}")
print(f"md 中图片引用数: {len(final_refs)} (期望 {len(refs)})")
assert len(final_refs) == len(refs), "图片引用数不一致!"
assert not missing, f"输出图片缺失: {missing}"
print("核对通过 ✔")
