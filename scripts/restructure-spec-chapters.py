# -*- coding: utf-8 -*-
"""批量调整专精攻略章节结构，对齐邪迪凯新模板：
- 二、装备属性 -> 二、套装属性
- 五、CD技能解析 -> 五、技能解析
- 六、位置追击与风筝 -> 六、位置
- 七、专精对位技巧 与 八、致胜策略 整章互换 ->
  七、致胜策略 / 八、对位技巧
跳过 death-knight-unholy.md（已按新模板全文重写）。
"""
import io
import sys
from pathlib import Path

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")

SPECS_DIR = Path(__file__).resolve().parent.parent / "content" / "specs"
SKIP = {"death-knight-unholy.md"}

H2_7_OLD = "## 七、专精对位技巧"
H2_8_OLD = "## 八、致胜策略"
H2_7_NEW = "## 七、致胜策略"
H2_8_NEW = "## 八、对位技巧"

renamed_only = []
swapped = []
skipped_no_78 = []

for path in sorted(SPECS_DIR.glob("*.md")):
    if path.name in SKIP:
        continue
    text = path.read_text(encoding="utf-8")
    original = text

    # 1) 章节重命名
    text = text.replace("## 二、装备属性", "## 二、套装属性")
    text = text.replace("## 五、CD技能解析", "## 五、技能解析")
    text = text.replace("## 六、位置追击与风筝", "## 六、位置")

    # 2) 七八章整章互换（八章均为最后一章）
    i7 = text.find(H2_7_OLD)
    i8 = text.find(H2_8_OLD)
    if i7 != -1 and i8 != -1 and i7 < i8:
        before = text[:i7]
        block7 = text[i7:i8]  # 对位技巧内容（含旧七标题行）
        block8 = text[i8:]    # 致胜策略内容（含旧八标题行）
        # 去掉各自标题行，保留正文
        body7 = block7.split("\n", 1)[1] if "\n" in block7 else ""
        body8 = block8.split("\n", 1)[1] if "\n" in block8 else ""
        # 保证标题与正文之间、两章之间有空行
        body7 = body7.lstrip("\n")
        body8 = body8.lstrip("\n")
        new_text = before + H2_7_NEW + "\n\n" + body8.rstrip("\n") + "\n\n" + H2_8_NEW + "\n\n" + body7.rstrip("\n") + "\n"
        text = new_text
        swapped.append(path.name)
    else:
        skipped_no_78.append(path.name)

    if text != original:
        path.write_text(text, encoding="utf-8")
        renamed_only.append(path.name)

print(f"完成：共修改 {len(renamed_only)} 个文件")
print(f"其中完成七八章互换 {len(swapped)} 个")
print(f"无七八章、仅重命名 {len(skipped_no_78)} 个: {skipped_no_78}")
