# -*- coding: utf-8 -*-
"""七章 -> 八章 重构脚本：为 39 个专精攻略新增「三、核心机制」章。
机制块整体移动，正文零丢失零改写；行级多重集校验。
"""
import io, sys, glob, os
from collections import Counter

SPECS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "content", "specs")

# 每文件配置: (机制块起始行前缀, 出现次序, 机制块结束标记=循环起始行前缀)
# end_prefix 为该文件中保留在输出循环章的第一个小节的行前缀
CFG = {
    "death-knight-frost.md":        [("（0）机制理解", 1, "（1）平伤期")],
    "death-knight-unholy.md":       [("（0）机制理解", 1, "（1）平伤期")],
    "demon-hunter-devourer.md":     [("（0）机制理解", 1, "（1）平伤期-歼灭")],
    "demon-hunter-havoc.md":        [("（0）机制理解", 1, "（1）平伤期-邪痕")],
    "druid-balance.md":             [("（0）机制理解", 1, "（1）平伤期")],
    "druid-feral.md":               [("（0）机制理解", 1, "（1）平伤期")],
    "druid-restoration.md":         [("（0）机制理解", 1, "（1）稳血")],
    "evoker-augmentation.md":       [("A.精华迸发", 1, "（1）平伤期")],
    "evoker-devastation.md":        [("（0）机制理解", 1, "（1）平伤期")],
    "evoker-preservation.md":       [("（0）机制理解", 1, "（1）稳血")],
    "hunter-beast-mastery.md":      [("（0）机制理解", 1, "（1）平伤期")],
    "hunter-marksmanship.md":       [("（0）机制理解", 1, "（1）平伤期-黑箭")],
    "hunter-survival.md":           [("（0）机制理解", 1, "（1）平伤期")],
    "mage-arcane.md":               [("（0）机制理解", 1, "（1）平伤期-日怒奥"),
                                     ("（0）机制理解-极昼奥", 1, "（1）平伤期")],
    "mage-fire.md":                 [("（0）机制理解", 1, "（1）平伤期")],
    "mage-frost.md":                [("（0）机制理解-极咒冰", 1, "（1）平伤期")],
    "monk-fistweaver.md":           [("（0）机制理解", 1, "（1）稳血")],
    "monk-mistweaver.md":           [("（0）机制理解", 1, "（1）稳血")],
    "monk-windwalker.md":           [("（0）机制理解", 1, "（1）平伤期")],
    "paladin-holy.md":              [("（0）机制理解", 1, "（1）稳血-军备")],
    "paladin-protection.md":        [("（0）机制理解", 1, "（1）平伤期")],
    "paladin-retribution.md":       [("（0）机制理解", 1, "（1）平伤期")],
    "priest-discipline-oracle.md":  [("（0）机制理解", 1, "（1）稳血")],
    "priest-discipline-voidweaver.md": [("（0）机制理解", 1, "（1）稳血")],
    "priest-holy.md":               [("（0）机制理解", 1, "（1）稳血")],
    "priest-shadow.md":             [("（0）机制理解", 1, "（1）平伤期-黑洞")],
    "rogue-assassination.md":       [("（0）机制理解", 1, "（1）平伤期")],
    "rogue-outlaw.md":              [("（0）机制理解", 1, "（1）平伤期")],
    "rogue-subtlety.md":            [("（0）机制理解", 1, "（1）平伤期")],
    "shaman-elemental.md":          [("（0）机制理解", 1, "（1）平伤期")],
    "shaman-enhancement.md":        [("（0）机制理解", 1, "（1）平伤期-火打")],
    "shaman-restoration.md":        [("（0）机制理解", 1, "（1）稳血-图腾")],
    "warlock-affliction.md":        [("（0）机制理解", 1, "（1）平伤期")],
    "warlock-demonology.md":        [("（0）机制理解", 1, "（1）平伤期")],
    "warlock-destruction.md":       [("（0）机制理解", 1, "（1）平伤期")],
    "warrior-arms.md":              [("（0）机制理解", 1, "（1）平伤期-崩摧")],
    "warrior-fury.md":              [("（0）机制理解", 1, "（1）平伤期-山丘")],
    "warrior-protection.md":        [("（0）机制理解", 1, "（1）平伤期")],
    # 熊德特殊：无四~七章，仅拆分机制块并顺延输出循环
    "druid-guardian.md":            [("（0）机制理解", 1, "（1）平伤期")],
}

RENAMES = {
    "## 四、CD技能解析": "## 五、CD技能解析",
    "## 五、位置追击与风筝": "## 六、位置追击与风筝",
    "## 六、专精对位技巧": "## 七、专精对位技巧",
    "## 七、致胜策略": "## 八、致胜策略",
}

def find_nth(body, prefix, n):
    c = 0
    for i, l in enumerate(body):
        if l.startswith(prefix):
            c += 1
            if c == n:
                return i
    return None

def process(fname):
    path = os.path.join(SPECS, fname)
    raw = io.open(path, encoding="utf-8", newline="").read()
    assert "\r" not in raw, fname + ": unexpected CR"
    trailing_nl = raw.endswith("\n")
    lines = raw.split("\n")
    if trailing_nl:
        lines = lines[:-1]

    h3 = lines.index("## 三、输出循环")
    guardian = fname == "druid-guardian.md"
    if guardian:
        h4 = len(lines)
    else:
        h4 = lines.index("## 四、CD技能解析")
    body = lines[h3 + 1:h4]

    # 定位机制块
    ranges = []
    for start_p, nth, end_p in CFG[fname]:
        s = find_nth(body, start_p, nth)
        assert s is not None, f"{fname}: start not found {start_p}"
        e = None
        for i in range(s + 1, len(body)):
            if body[i].startswith(end_p):
                e = i
                break
        assert e is not None, f"{fname}: end not found {end_p}"
        # 不与已有区间重叠
        for (a, b) in ranges:
            assert e <= a or s >= b, f"{fname}: overlapping ranges"
        ranges.append((s, e))
    ranges.sort()

    moved, remainder = [], []
    cursor = 0
    for (s, e) in ranges:
        remainder.extend(body[cursor:s])
        moved.extend(body[s:e])
        cursor = e
    remainder.extend(body[cursor:])

    new_lines = (lines[:h3]
                 + ["## 三、核心机制", ""]
                 + moved
                 + ["## 四、输出循环"]
                 + remainder
                 + [RENAMES.get(l, l) for l in lines[h4:]])

    # ---- 校验 1: 行级多重集 ----
    removed_headings = ["## 三、输出循环"] + ([] if guardian else list(RENAMES.keys()))
    added_headings = ["## 三、核心机制", "## 四、输出循环"] + ([] if guardian else list(RENAMES.values()))
    # 新标题行自带一个分隔空行（与原文件排版风格一致），属于结构性新增
    expect = Counter(lines) - Counter(removed_headings) + Counter(added_headings) + Counter({"": 1})
    actual = Counter(new_lines)
    ok_counter = (expect == actual)
    diff_info = ""
    if not ok_counter:
        diff_info = f" MISSING={list((expect-actual).items())[:5]} EXTRA={list((actual-expect).items())[:5]}"

    # ---- 校验 2: 章节标题顺序 ----
    heads = [l for l in new_lines if l.startswith("## ")]
    if guardian:
        want = ["## 3月14日大砍，退出PVP", "## 一、种族天赋", "## 二、装备属性",
                "## 三、核心机制", "## 四、输出循环"]
    else:
        want = ["## 一、种族天赋", "## 二、装备属性", "## 三、核心机制", "## 四、输出循环",
                "## 五、CD技能解析", "## 六、位置追击与风筝", "## 七、专精对位技巧", "## 八、致胜策略"]
    ok_heads = (heads == want)

    # ---- 校验 3: frontmatter 不动 ----
    fm_end = lines.index("---", 1)
    ok_fm = (new_lines[:fm_end + 1] == lines[:fm_end + 1])

    # ---- 校验 4: 宏小节仍在输出循环章 ----
    ok_macro = True
    if "### 宏" in lines:
        i4 = new_lines.index("## 四、输出循环")
        i5 = new_lines.index("## 五、CD技能解析") if not guardian else len(new_lines)
        ok_macro = "### 宏" in new_lines[i4:i5]

    # ---- 校验 5: 机制块首尾行抽样确实进入核心机制章 ----
    i_core = new_lines.index("## 三、核心机制")
    i_rot = new_lines.index("## 四、输出循环")
    core = new_lines[i_core:i_rot]
    moved_nonblank = [l for l in moved if l.strip()]
    ok_core = all(l in core for l in moved_nonblank[:2] + moved_nonblank[-2:])

    all_ok = ok_counter and ok_heads and ok_fm and ok_macro and ok_core
    return all_ok, {
        "file": fname, "counter": ok_counter, "heads": ok_heads, "fm": ok_fm,
        "macro": ok_macro, "core": ok_core, "diff": diff_info,
        "moved_lines": sum(e - s for s, e in ranges),
        "moved_first": moved_nonblank[0] if moved_nonblank else "",
        "new_lines": new_lines, "trailing_nl": trailing_nl,
    }

def main():
    write = "--write" in sys.argv
    files = sorted(os.path.basename(p) for p in glob.glob(os.path.join(SPECS, "*.md")))
    assert len(files) == 39, f"expect 39 files, got {len(files)}"
    missing = set(files) - set(CFG)
    assert not missing, f"no config: {missing}"
    results = []
    for f in files:
        ok, info = process(f)
        results.append((ok, info))
        status = "PASS" if ok else "FAIL"
        print(f"[{status}] {f}  moved={info['moved_lines']}行  首行={info['moved_first'][:40]}"
              f"  counter={info['counter']} heads={info['heads']} fm={info['fm']} macro={info['macro']} core={info['core']}{info['diff']}")
        if ok and write:
            path = os.path.join(SPECS, f)
            io.open(path, "w", encoding="utf-8", newline="").write(
                "\n".join(info["new_lines"]) + ("\n" if info["trailing_nl"] else ""))
    npass = sum(1 for ok, _ in results if ok)
    print(f"\n===== {npass}/39 PASS =====")
    if write and npass == 39:
        print("已写入全部 39 个文件")
    elif write:
        print("存在失败项，仅写入了通过校验的文件")

if __name__ == "__main__":
    main()
