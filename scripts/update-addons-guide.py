# -*- coding: utf-8 -*-
"""从 lark-cli 拉取的飞书 markdown 章节生成插件指南。

输入：.tmp/addons-update/ch1..6.md（lark-cli docs +fetch --doc-format markdown）
输出：content/guides/addons-guide.md + public/uploads/addons/（图片压缩、附件下载）
"""
import os
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CH_DIR = ROOT / ".tmp" / "addons-update"
OUT_MD = ROOT / "content" / "guides" / "addons-guide.md"
OUT_MEDIA = ROOT / "public" / "uploads" / "addons"
TMP_DL = Path(os.environ.get("TEMP", "/tmp")) / "addons-media"
MAX_SIDE = 1600

# 附件文件名映射（按 source 的 name 属性匹配，输出为站点上的安全文件名）
ATTACHMENT_NAMES = [
    (re.compile(r"CCAlert.*\.rar", re.I), "CCAlert-0905.rar"),
    (re.compile(r"Shackled.*\.rar", re.I), "ShackledCN.rar"),
    (re.compile(r"ICONS.*\.zip", re.I), "ICONS.zip"),
    (re.compile(r"Notification18.*\.ogg", re.I), "Notification18.ogg"),
]

FRONTMATTER = "---\ntitle: 插件指南\nupdated: 2026-09-09\norder: 5\n---\n\n"


def download(token: str, dest: Path) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  已存在，跳过: {dest.name}")
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    TMP_DL.mkdir(parents=True, exist_ok=True)
    # lark-cli 只允许相对路径输出，先下到临时目录再移动
    r = subprocess.run(
        f'lark-cli docs +media-download --token {token} --output "{dest.name}" --overwrite',
        shell=True, capture_output=True, text=True, timeout=300, cwd=str(TMP_DL),
        encoding="utf-8", errors="replace")
    src = TMP_DL / dest.name
    if not src.exists() or src.stat().st_size == 0:
        print(f"!! 下载失败 {token}: {(r.stdout or '')[:200]} {(r.stderr or '')[:200]}")
        sys.exit(1)
    import shutil
    shutil.move(str(src), str(dest))
    print(f"  下载: {dest.name} {dest.stat().st_size}B")


def compress_image(src: Path, dest_noext: Path) -> str:
    im = Image.open(src)
    has_alpha = im.mode in ("RGBA", "LA", "PA") and (
        im.mode != "P" or "transparency" in im.info)
    if im.mode == "P":
        im = im.convert("RGBA" if "transparency" in im.info else "RGB")
        has_alpha = im.mode == "RGBA"
    w, h = im.size
    if max(w, h) > MAX_SIDE:
        r = MAX_SIDE / max(w, h)
        im = im.resize((round(w * r), round(h * r)), Image.LANCZOS)
    ext = ".png" if has_alpha else ".jpg"
    dest = dest_noext.with_suffix(ext)
    if has_alpha:
        im.save(dest, "PNG", optimize=True)
    else:
        if im.mode != "RGB":
            im = im.convert("RGB")
        im.save(dest, "JPEG", quality=85, optimize=True)
    return ext


def main() -> None:
    TMP_DL.mkdir(parents=True, exist_ok=True)
    OUT_MEDIA.mkdir(parents=True, exist_ok=True)

    parts = []
    for i in range(1, 7):
        f = CH_DIR / f"ch{i}.md"
        if not f.exists():
            sys.exit(f"缺少 {f}，请先用 lark-cli 拉取章节")
        parts.append(f.read_text(encoding="utf-8").strip())
    text = "\n\n".join(parts)

    # ---- 1. XML 包装标签清理 ----
    text = re.sub(r"</?fragment[^>]*>", "", text)
    text = re.sub(r"</?grid[^>]*>", "", text)
    text = re.sub(r"</?column[^>]*>", "", text)

    # ---- 2. 附件 <figure>+<source> → 下载 + markdown 链接 ----
    used_attach = {}

    def fig_sub(m: re.Match) -> str:
        name = re.search(r'name="([^"]+)"', m.group(0)).group(1)
        token = re.search(r'token="([^"]+)"', m.group(0)).group(1)
        out_name = None
        for pat, mapped in ATTACHMENT_NAMES:
            if pat.search(name):
                out_name = mapped
                break
        if out_name is None:
            out_name = re.sub(r"[^\w.-]+", "-", name)
        if out_name in used_attach and used_attach[out_name] != token:
            stem, ext = os.path.splitext(out_name)
            n = 2
            while f"{stem}-{n}{ext}" in used_attach:
                n += 1
            out_name = f"{stem}-{n}{ext}"
        used_attach[out_name] = token
        download(token, OUT_MEDIA / out_name)
        return f"[{name}](/uploads/addons/{out_name})"

    text = re.sub(r"<figure[^>]*>\s*<source[^>]*/>\s*</figure>", fig_sub, text)
    text = re.sub(r"<source[^>]*/>", "", text)  # 兜底
    text = re.sub(r"</?figure[^>]*>", "", text)

    # ---- 3. 图片下载压缩 + 改写 ----
    seen_img = {}

    def img_sub(m: re.Match) -> str:
        token = m.group(1)
        if token not in seen_img:
            raw = TMP_DL / f"{token}.bin"
            download(token, raw)
            ext = compress_image(raw, OUT_MEDIA / f"img-{token}")
            seen_img[token] = f"/uploads/addons/img-{token}{ext}"
            print(f"  图片: img-{token}{ext}")
        return f"![]({seen_img[token]})"

    text = re.sub(r"!\[[^\]]*\]\(https://feishu\.cn/file/([A-Za-z0-9]+)\)", img_sub, text)

    # ---- 4. 收尾清理 ----
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    OUT_MD.write_text(FRONTMATTER + text + "\n", encoding="utf-8")
    refs = re.findall(r"!\[\]\(/uploads/addons/[^)]+\)", text)
    print(f"生成: {OUT_MD}")
    print(f"图片引用: {len(refs)} (去重文件 {len(seen_img)}), 附件: {len(used_attach)}")


if __name__ == "__main__":
    main()
