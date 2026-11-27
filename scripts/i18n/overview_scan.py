#!/usr/bin/env python3
"""概览文案扫描器（纯函数库，无 CLI）。

原 `check_overview_messages.py` 的判据是「中文原文必须有词条」——P3b 删掉中文键之后
这条判据失去对象，脚本降级为扫描库：只负责从 provider / 聚合器源码里把
label / note / hint / dynamic 求成中文文本，交给 `check_overview_keys.py`
做交叉校验（文案门禁扫得到的，语义键门禁必须也扫得到），防止解析器改坏后静默漏扫。

判定口径统一由 `check_overview_keys.py` 承担。
"""

from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "whale-backend"
BUNDLE = BACKEND / "whale-common/whale-common-core/src/main/resources/i18n/common"

CJK = re.compile(r"[\u4e00-\u9fff]")
STR = re.compile(r'^"((?:[^"\\]|\\.)*)"$')
LABEL_ARG = {
    "builder": {2}, "count": {1}, "money": {1}, "percent": {1}, "kpi": {1},
    "series": {0}, "chart": {1, 4}, "link": {1}, "decorate": {2}, "subtitle": {0},
}

# 少数 provider 绕过 Overviews 工厂直接 new 模型，label 位要单独扫，否则门禁会漏报
CTOR_LABEL_ARG = {
    "OverviewSeries": {0},
    "OverviewKpi": {1, 4},
    "OverviewChart": {1, 4},
    "OverviewLink": {1},
    "OverviewSnapshot": {2, 3},
}


def strip_comments(src):
    """把注释替换成等长空白（保留换行）。

    不用「直接删除」：删除会让后续的行号与字符偏移和源文件错位，
    而迁移脚本要按偏移回写源码。保持长度一致，扫描结果就能直接用于原地改代码。
    """
    out = []
    i = 0
    n = len(src)
    while i < n:
        if src.startswith("/*", i):
            j = src.find("*/", i + 2)
            end = n if j < 0 else j + 2
            out.append("".join(ch if ch == "\n" else " " for ch in src[i:end]))
            i = end
            continue
        if src.startswith("//", i):
            j = src.find("\n", i)
            end = n if j < 0 else j
            out.append(" " * (end - i))
            i = end
            continue
        out.append(src[i])
        i += 1
    return "".join(out)


def match_paren(src, opened):
    depth = 0
    in_str = False
    escaped = False
    for i in range(opened, len(src)):
        ch = src[i]
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return i
    return -1


def split_args(src):
    args = []
    depth = 0
    in_str = False
    escaped = False
    start = 0
    for i, ch in enumerate(src):
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == "," and depth == 0:
            args.append(src[start:i].strip())
            start = i + 1
    args.append(src[start:].strip())
    return args


def literal(arg):
    match = STR.match(arg.strip())
    if not match:
        return None
    return match.group(1).replace('\\"', '"').replace("\\\\", "\\")


# note/hint/alert 字段：方法 -> 文案实参下标（0 基）
# note / alert 同时兼容「带语义 key」的重载：note(key, text) / alert(level, key, text, count)，
# 两个下标都扫，非中文字面量自然会被忽略。
NOTE_ARG = {
    "note": {0, 1}, "alert": {1, 2},
    "count": {4}, "money": {4}, "percent": {4}, "kpi": {5}, "decorate": {3},
}


def static_concat(arg):
    """把「纯字符串字面量用 + 拼接」的实参求值为整值；含任何非字面量则返回 None。

    note 口径长句常写成多行 `"甲" + "乙"`，出口读到的是拼好的整值，
    因此键必须取拼接结果，不能取单行片段。只在**顶层**切 + ：字面量内部也可能含
    `+`（如「成功 + 失败」），用正则裸扫会把这种纯静态句误判成动态而漏掉。
    """
    text = arg.strip()
    if not text:
        return None
    parts = []
    pos = 0
    in_str = False
    escaped = False
    for i, ch in enumerate(text):
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "+":
            piece = literal(text[pos:i])
            if piece is None:
                return None
            parts.append(piece)
            pos = i + 1
    tail = literal(text[pos:])
    if tail is None:
        return None
    parts.append(tail)
    return "".join(parts)


# String.format 占位符：%s / %d / %.1f / %08d / %1$s 等
FMT_SLOT = re.compile(r"%(?:\d+\$)?[-+ 0#,]*\d*(?:\.\d+)?[a-zA-Z]")


def format_template(arg):
    """把 `String.format(Locale.X, "模板 %.1f", …)` 求成中文模板（占位换 {n}）。

    provider 里用格式化串排版的文案（回收站容量、失败占比）此前完全扫不到：
    实参数是方法调用而非字面量/拼接，旧解析一律返回 None 并**静默跳过**，
    于是这些句子在英文请求下原样输出中文。这里按「取格式串、占位按出现顺序编号」
    统一成与 `+` 拼接同一个模板口径，出口的反向匹配与词条生成都能复用。

    `%%` 是字面百分号，先保护再还原；无占位符时返回 None（交给静态路径处理）。
    """
    text = arg.strip()
    if not text.startswith("String.format"):
        return None
    opened = text.find("(")
    if opened < 0:
        return None
    closed = match_paren(text, opened)
    if closed < 0:
        return None
    pattern = None
    for piece in split_args(text[opened + 1:closed]):
        value = literal(piece)
        if value is not None:
            pattern = value
            break
    if pattern is None or not FMT_SLOT.search(pattern.replace("%%", "")):
        return None
    guard = "\x00"
    pattern = pattern.replace("%%", guard)
    out = []
    pos = 0
    slot = 0
    for match in FMT_SLOT.finditer(pattern):
        out.append(pattern[pos:match.start()])
        out.append("{" + str(slot) + "}")
        slot += 1
        pos = match.end()
    out.append(pattern[pos:])
    return "".join(out).replace(guard, "%")


def split_ternary(text):
    """按顶层 `?` / `:` 切三元表达式，返回 (真分支, 假分支)；不是三元时返回 (None, None)。"""
    depth = 0
    in_str = False
    escaped = False
    question = -1
    for i, ch in enumerate(text):
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == "?" and depth == 0 and question < 0:
            # `?.` / `??` 不是三元
            if i + 1 < len(text) and text[i + 1] in ".?":
                continue
            question = i
        elif ch == ":" and depth == 0 and question >= 0:
            return text[question + 1:i], text[i + 1:]
    return None, None


def _branch_text(arg):
    """三元单个分支求值：字面量 / 静态拼接 / 格式化串 / 动态拼接，不再递归三元。"""
    text = literal(arg)
    if text is not None:
        return text
    text = static_concat(arg)
    if text is not None:
        return text
    formatted = format_template(arg)
    if formatted is not None:
        return formatted
    return concat_dynamic(arg)


def dynamic_concat(arg):
    """把混合「字符串字面量 + 运行时表达式」的 + 拼接求成中文模板。

    字面量保留原文，表达式位按出现顺序换成 {0}/{1}。只在顶层切 + ，避免字面量内部的
    +（如「成功 + 失败」）被误当成拼接符。返回 None 表示这段没有动态位或解析失败。

    三元先于拼接判定：`cond ? null : "甲 " + x + " 人"` 若按拼接切，会得到 `{0}{1} 人`
    这种既不是原文也无法反解的模板，反而把「漏扫」伪装成「已键化」。
    """
    formatted = format_template(arg)
    if formatted is not None:
        return formatted
    left, right = split_ternary(arg.strip())
    if left is not None:
        left_text = _branch_text(left)
        right_text = _branch_text(right)
        if left_text and not right_text:
            return left_text if CJK.search(left_text) else None
        if right_text and not left_text:
            return right_text if CJK.search(right_text) else None
        return None
    return concat_dynamic(arg)


def concat_dynamic(arg):
    """纯拼接求值（不含格式化串与三元），供 `dynamic_concat` 与三元分支复用。"""
    text = arg.strip()
    if not text:
        return None
    segs = []
    pos = 0
    in_str = False
    escaped = False
    for i, ch in enumerate(text):
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_str = False
            continue
        if ch == '"':
            in_str = True
        elif ch == "+":
            segs.append(text[pos:i].strip())
            pos = i + 1
    segs.append(text[pos:].strip())
    if len(segs) < 2:
        return None
    parts = []
    slot = 0
    for seg in segs:
        piece = literal(seg)
        if piece is None:
            parts.append("{" + str(slot) + "}")
            slot += 1
        else:
            parts.append(piece)
    return "".join(parts) if slot else None


def extract_dynamic():
    """提取 note/hint/alert/subtitle 里的动态中文模板。"""
    dynamic = set()
    files = [p for p in BACKEND.rglob("*OverviewProvider.java") if "src/test" not in str(p)]
    for path in files:
        src = strip_comments(path.read_text(encoding="utf-8"))
        patterns = (
            (r"(?:\.note|\.alert|Overviews\.(?:count|money|percent|kpi|decorate))\s*\(", NOTE_ARG),
            (r"\.subtitle\s*\(", {0}),
        )
        for regex, arg_index in patterns:
            for match in re.finditer(regex, src):
                opened = src.index("(", match.start())
                closed = match_paren(src, opened)
                if closed < 0:
                    continue
                args = split_args(src[opened + 1:closed])
                # 两套索引口径：note/alert/工厂用方法名，subtitle 固定第 0 位
                indices = arg_index if regex.startswith(r"\.subtitle") else arg_index.get(
                    match.group(0).rstrip(" (").split(".")[-1], set())
                for idx in indices:
                    if idx >= len(args):
                        continue
                    value = dynamic_concat(args[idx])
                    if value is not None and CJK.search(value):
                        dynamic.add(value)
    return dynamic, len(files)


def subtitle_fragments():
    """老门禁按旧口径从 subtitle 扫出的片段（静态底 + "{0} · 后缀"）。

    P3 起 subtitle 改由 check_overview_keys 按「完整模板」口径校验
    （如 "合同印章 · 契约台账"），与这里的片段文本必然不同。
    交叉校验须排除这些片段，否则会把口径差异误报成"解析器缺支持"。
    """
    fragments = set()
    files = [p for p in BACKEND.rglob("*OverviewProvider.java") if "src/test" not in str(p)]
    for path in files:
        src = strip_comments(path.read_text(encoding="utf-8"))
        for match in re.finditer(r"\.subtitle\s*\(", src):
            opened = src.index("(", match.start())
            closed = match_paren(src, opened)
            if closed < 0:
                continue
            args = split_args(src[opened + 1:closed])
            if not args:
                continue
            literal_text = literal(args[0])
            if literal_text and CJK.search(literal_text):
                fragments.add(literal_text)
            dynamic = dynamic_concat(args[0])
            if dynamic and CJK.search(dynamic):
                fragments.add(dynamic)
        # subtitle() 方法的静态底字面量
        for match in re.finditer(
                r'\bString\s+subtitle\s*\(\s*\)\s*\{\s*return\s+"((?:[^"\\]|\\.)*)"\s*;', src):
            value = match.group(1).replace('\\"', '"')
            if CJK.search(value):
                fragments.add(value)
    return fragments


def extract_labels():
    labels = set()
    files = [p for p in BACKEND.rglob("*OverviewProvider.java") if "src/test" not in str(p)]

    def accept(text):
        if CJK.search(text):
            labels.add(text)

    for path in files:
        src = strip_comments(path.read_text(encoding="utf-8"))
        for match in re.finditer(
                r"(?:Overviews\.|\.)(builder|count|money|percent|kpi|series|chart|link|decorate|subtitle)\s*\(",
                src):
            method = match.group(1)
            opened = src.index("(", match.start())
            closed = match_paren(src, opened)
            if closed < 0:
                continue
            args = split_args(src[opened + 1:closed])
            for idx in LABEL_ARG.get(method, set()):
                if idx >= len(args):
                    continue
                value = literal(args[idx])
                if value is not None:
                    accept(value)
                elif method == "chart" and idx == 4 and "List.of" in args[idx]:
                    for item in re.finditer(r'"((?:[^"\\]|\\.)*)"', args[idx]):
                        accept(item.group(1).replace('\\"', '"'))
        for match in re.finditer(
                r"new\s+(OverviewSeries|OverviewKpi|OverviewChart|OverviewLink|OverviewSnapshot)\s*\(", src):
            ctor = match.group(1)
            opened = src.index("(", match.start())
            closed = match_paren(src, opened)
            if closed < 0:
                continue
            args = split_args(src[opened + 1:closed])
            for idx in CTOR_LABEL_ARG.get(ctor, set()):
                if idx >= len(args):
                    continue
                value = literal(args[idx])
                if value is not None:
                    accept(value)
                elif ctor == "OverviewChart" and idx == 4 and "List.of" in args[idx]:
                    for item in re.finditer(r'"((?:[^"\\]|\\.)*)"', args[idx]):
                        accept(item.group(1).replace('\\"', '"'))
        # 图表横轴常先定义 List<String> categories = List.of(...)，再传给 chart(...)
        for match in re.finditer(r"List\s*<\s*String\s*>\s+\w+\s*=\s*List\.of\s*\(", src):
            opened = src.index("(", match.start())
            closed = match_paren(src, opened)
            if closed < 0:
                continue
            for item in re.finditer(r'"((?:[^"\\]|\\.)*)"', src[opened + 1:closed]):
                accept(item.group(1).replace('\\"', '"'))
        for match in re.finditer(
                r'\b(?:public\s+)?String\s+(?:title|subtitle)\s*\(\s*\)\s*\{\s*return\s+"((?:[^"\\]|\\.)*)"\s*;',
                src):
            accept(match.group(1).replace('\\"', '"'))
    return labels, len(files)


def extract_notes():
    """提取 note/hint/alert 的纯静态文案值（多行字面量拼接求整值）。"""
    notes = set()
    files = [p for p in BACKEND.rglob("*OverviewProvider.java") if "src/test" not in str(p)]
    for path in files:
        src = strip_comments(path.read_text(encoding="utf-8"))
        for match in re.finditer(
                r"(?:\.note|\.alert|Overviews\.(?:count|money|percent|kpi|decorate))\s*\(", src):
            method = match.group(0).rstrip(" (").split(".")[-1]
            opened = src.index("(", match.start())
            closed = match_paren(src, opened)
            if closed < 0:
                continue
            args = split_args(src[opened + 1:closed])
            for idx in NOTE_ARG.get(method, set()):
                if idx >= len(args):
                    continue
                value = static_concat(args[idx])
                if value is not None and CJK.search(value):
                    notes.add(value)
    return notes


def unescape_key(key):
    r"""反转义 properties 键里的 \ （空格/等号/冒号等分隔符都需转义写入）。"""
    return re.sub(r"\\(.)", lambda m: m.group(1), key)


def load_properties(path):
    props = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.rstrip("\r")
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        index = -1
        i = 0
        while i < len(line):
            if line[i] == "\\":
                i += 2
                continue
            if line[i] == "=":
                index = i
                break
            i += 1
        if index < 0:
            continue
        key = unescape_key(line[:index])
        props[key] = line[index + 1:]
    return props
