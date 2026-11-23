#!/usr/bin/env python3
"""概览静态展示文案 i18n 门禁。

校验 31 个 OverviewProvider 中的静态文案都在 i18n/common 三份词条包里：
- label：title/subtitle/kpi.label/unit/chart.title/categories/series.name/link.label；
- note/hint/alert：note(...) 口径长句、count/money/percent/kpi/decorate 的 hint、
  OverviewAlert 文本等纯静态拼接值（含动态数字的拼接另行模板化，不在此门禁范围）。

逐条规则：

1. 中文原文即键，默认包与 zh_CN 的值必须逐字等于键；
2. en_US 的值必须存在、无中文、且与中文不同；
3. 扫描对象为 0 时判失败（防止路径写错导致门禁静默全绿）。

用法：python scripts/i18n/check_overview_messages.py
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
    out = []
    i = 0
    n = len(src)
    while i < n:
        if src.startswith("/*", i):
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        if src.startswith("//", i):
            j = src.find("\n", i)
            i = n if j < 0 else j + 1
            out.append("\n")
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
NOTE_ARG = {
    "note": {0}, "alert": {1},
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


def main():
    labels, file_count = extract_labels()
    notes = extract_notes()
    # 两类都要求非空：任一扫描路径写错导致 0 对象，都不能静默全绿
    if not labels or not notes or file_count == 0:
        print(f"[FAIL] 概览文案扫描为空（label={len(labels)}, note={len(notes)}, "
              f"provider={file_count}），门禁失效")
        return 1

    default = load_properties(BUNDLE / "messages.properties")
    zh = load_properties(BUNDLE / "messages_zh_CN.properties")
    en = load_properties(BUNDLE / "messages_en_US.properties")

    errors = []
    all_messages = labels | notes
    for label in sorted(all_messages):
        for name, bundle in (("default", default), ("zh_CN", zh)):
            if label not in bundle:
                errors.append(f"[{name}] 缺键: {label}")
            elif bundle[label] != label:
                errors.append(f"[{name}] 中文值与键不一致: {label} -> {bundle[label]}")
        if label not in en:
            errors.append(f"[en_US] 缺键: {label}")
        else:
            value = en[label]
            if not value.strip():
                errors.append(f"[en_US] 空值: {label}")
            elif CJK.search(value):
                errors.append(f"[en_US] 仍有中文: {label} -> {value}")
            elif value == label:
                errors.append(f"[en_US] 未翻译: {label}")

    if errors:
        print(f"[FAIL] 概览静态文案 {len(all_messages)} 条"
              f"（label {len(labels)} + note/hint/alert {len(notes)}），问题 {len(errors)} 处：")
        for item in errors[:30]:
            print("  " + item)
        return 1
    print(f"[PASS] 概览静态文案 {len(all_messages)} 条"
          f"（label {len(labels)} + note/hint/alert {len(notes)}），"
          f"{file_count} 个 provider，三份词条齐备且英文无中文")
    return 0


if __name__ == "__main__":
    sys.exit(main())
