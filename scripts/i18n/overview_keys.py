#!/usr/bin/env python3
"""概览语义键：从 provider 源码还原条目，推导语义键，读写词条包。

I18N-01 P2 的公共底座：`gen_overview_keys.py` 用它生成词条，
`check_overview_keys.py` 用它做门禁。纯扫描口径（字面量 / 静态拼接 / 动态模板 /
辅助方法体内 return）已抽到 `overview_scan.py`，本模块只做「条目 → 语义键」的推导，
两处共用同一套解析，避免对"原文"的理解出现分歧。

语义键口径由 `OverviewKeys` 推导，与 Java 侧逐字对齐：
`overview.<service>.<nodeKey>.<域>.<条目 key>.<字段>`。
"""
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from overview_scan import (  # noqa: E402
    BACKEND,
    BUNDLE,
    CJK,
    dynamic_concat,
    literal,
    match_paren,
    split_args,
    static_concat,
    strip_comments,
    unescape_key,
)

# 域排序：与快照字段的阅读顺序一致，生成出来的词条块稳定可 diff
DOMAIN_ORDER = {"title": 0, "subtitle": 1, "kpi": 2, "chart": 3, "link": 4, "alert": 5, "note": 6}

# 语义键块的头注释：重建词条块时靠它定位插入点
BLOCK_HEADER = "# --- overview 语义键（由 scripts/i18n/gen_overview_keys.py 生成，勿手改中文键）---"


@dataclass(frozen=True)
class Item:
    """provider 里的一条展示文案。"""

    service: str
    node: str
    domain: str
    item_key: str | None
    field: str
    position: int | None
    text: str
    kind: str
    source: str
    line: int
    insert_at: int | None = None

    def semantic_key(self):
        """推导语义键；结构性 key 缺失时返回 None（视为尚未键化）。"""
        if not self.service or not self.node:
            return None
        base = f"overview.{self.service}.{self.node}"
        if self.domain in ("title", "subtitle"):
            return f"{base}.{self.domain}"
        if not self.item_key:
            return None
        if self.domain == "kpi":
            return f"{base}.kpi.{self.item_key}.{self.field}"
        if self.domain == "chart":
            if self.field == "title":
                return f"{base}.chart.{self.item_key}.title"
            if self.field == "category":
                return f"{base}.chart.{self.item_key}.category.{self.position}"
            return f"{base}.chart.{self.item_key}.series.{self.position}.name"
        if self.domain == "link":
            return f"{base}.link.{self.item_key}.label"
        if self.domain == "alert":
            return f"{base}.alert.{self.item_key}"
        if self.domain == "note":
            return f"{base}.note.{self.item_key}"
        return None

    def sort_key(self):
        """文件内排序键。"""
        return (self.service, self.node, DOMAIN_ORDER.get(self.domain, 9),
                self.item_key or "", self.field, self.position if self.position is not None else -1)


def provider_files():
    """所有需要扫描的源文件：*OverviewProvider.java 与 *OverviewAggregator.java。

    聚合器（数枢殿总控）的文案写在 aggregator 里，不扫会留下"看得见但翻不出去"的洞。
    排除测试与 SDK 接口。
    """
    files = []
    for pattern in ("*OverviewProvider.java", "*OverviewAggregator.java"):
        for path in sorted(BACKEND.rglob(pattern)):
            text = str(path)
            if "src/test" in text or "whale-overview-sdk" in text:
                continue
            files.append(path)
    return files


def _resolve_ref(value, src_path):
    """把 `SomeClass.FIELD` 形式的常量引用解析成字面量。"""
    if not value or "." not in value:
        return value
    holder, _, field = value.rpartition(".")
    holder = holder.split(".")[-1]
    if not holder or not field:
        return value
    for candidate in BACKEND.rglob(holder + ".java"):
        if "src/test" in str(candidate):
            continue
        found = _const(strip_comments(candidate.read_text(encoding="utf-8")), field)
        if found is not None:
            return found
    return value


def _const(src, name):
    """取 `private static final String NAME = "..."` 的字面量。"""
    match = re.search(r'String\s+' + name + r'\s*=\s*"([^"]*)"', src)
    return match.group(1) if match else None


def _returned_literal(src, method):
    """取 `public String method() { return "..." }` 的字面量。"""
    match = re.search(r'public\s+String\s+' + method + r'\s*\(\s*\)\s*\{\s*return\s+([^;]+);', src)
    if not match:
        return None, None
    return _value_of(match.group(1))


def _returned_raw(src, method):
    """取 `public String method() { return X; }` 的原始表达式（用于解析常量引用）。"""
    match = re.search(r'public\s+String\s+' + method + r'\s*\(\s*\)\s*\{\s*return\s+([^;]+);', src)
    return match.group(1).strip() if match else None


def _text_or_ref(arg, path):
    """把实参求成文案；纯常量引用（如 `HubOverviewAggregator.TITLE`）再解析一层。"""
    text, kind = _value_of(arg)
    if text is not None:
        return text, kind
    resolved = _resolve_ref(arg.strip(), path)
    if resolved and resolved != arg.strip() and CJK.search(resolved):
        return resolved, "static"
    return None, kind


def _match_brace(src, opened):
    """花括号配对，返回闭合下标；不配对时返回 -1。"""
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
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return i
    return -1


def _method_returns(src, name):
    """取 `String name(...) { ... }` 方法体里每个 return 表达式的求值结果。

    KPI 的副标常交给辅助方法生成（`hint(stats) -> String`），方法体内按空态 /
    有数据态各写一个 return。旧实现拿到的是方法调用表达式，`_value_of` 一律返回
    None 并**静默跳过**：这些副标既没有语义键、也没有中文键、动态模板表里也没有，
    英文请求下 100% 露中文（全仓 62 处 hint、110 条文案）。这里跟随方法体，
    把每个分支都求出来交给上层——多于一支时 `build()` 会判「同键多文案」，
    逼迫 provider 把状态类文案移出 hint。

    @return (可求值文案列表, 求不出的中文 return 表达式列表)
    """
    values = []
    unresolved = []
    pattern = re.compile(r"\bString\s+" + re.escape(name) + r"\s*\([^)]*\)\s*\{")
    for match in pattern.finditer(src):
        opened = src.index("{", match.end() - 1)
        closed = _match_brace(src, opened)
        if closed < 0:
            continue
        body = src[opened:closed + 1]
        for rm in re.finditer(r"\breturn\s+([^;]+);", body):
            expr = rm.group(1).strip()
            text, kind = _value_of(expr)
            if text is not None:
                values.append((text, kind))
            elif CJK.search(expr):
                unresolved.append(expr[:60])
    return values, unresolved


def _is_method_call(arg):
    """实参是否形如 `name(...)` 的方法调用（含 `this.name(...)` / `Cls.name(...)`）。"""
    return re.fullmatch(r"(?:this\.)?\w+(?:\.\w+)*\s*\(.*\)", arg.strip(), re.S) is not None


def _values_of(src, arg):
    """把 label/hint 实参求成若干候选文案（辅助方法会展开成多支）。

    @return (候选文案列表, 求不出的中文表达式列表)
    """
    text, kind = _value_of(arg)
    if text is not None:
        return [(text, kind)], []
    if _is_method_call(arg):
        return _method_returns(src, arg.strip().split("(")[0].split(".")[-1].strip())
    return [], []


def _hint_values(src, arg):
    """求 hint 的候选文案，并返回「是否有求不出的中文」。

    显式写 `null`（空态不展示副标）与显式空串属于有意为之，不算解析失败；
    其余求不出的表达式（三元两支都有中文、StringBuilder 拼接、变量中转）
    一律置 opaque，由门禁报错——静默跳过等于英文请求漏译。
    """
    raw = arg.strip()
    values, unresolved = _values_of(src, arg)
    if unresolved:
        return values, True
    if values:
        return values, False
    if raw in ("null", '""'):
        return [], False
    return [], True


def _value_of(arg):
    """把实参求成（文案, 种类）。种类：static / dynamic / expr。

    三元由 `dynamic_concat` 处理：只在一支可求值时采用该支（另一支常写 `null`）；
    两支都是中文时无法用一个键承载，落到 expr 让上层按"未键化"暴露，
    而不是随便挑一支把另一支悄悄漏掉。
    """
    text = literal(arg)
    if text is not None:
        return text, "static"
    text = static_concat(arg)
    if text is not None:
        return text, "static"
    text = dynamic_concat(arg)
    if text is not None:
        return text, "dynamic"
    return None, "expr"


def split_args_pos(text):
    """切顶层实参并返回每段的 (start, end) 偏移（相对 text）。"""
    spans = []
    depth = 0
    in_str = False
    escaped = False
    start = 0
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
        elif ch == "," and depth == 0:
            spans.append((start, i))
            start = i + 1
    spans.append((start, len(text)))
    return spans


def _calls(src, pattern):
    """遍历方法调用，产出 (方法名, 实参列表, 实参区绝对起点, 各实参偏移, 行号)。"""
    for match in re.finditer(pattern, src):
        opened = src.index("(", match.start())
        closed = match_paren(src, opened)
        if closed < 0:
            continue
        raw = src[opened + 1:closed]
        spans = split_args_pos(raw)
        yield match.group(0).rstrip("( ").split(".")[-1], [raw[a:b] for a, b in spans], \
            opened + 1, spans, src.count("\n", 0, match.start()) + 1


def _list_of_literals(src, opened):
    """取 `List.of("甲", "乙")` 左括号处的字面量列表。"""
    closed = match_paren(src, opened)
    if closed < 0:
        return []
    values = []
    for piece in split_args(src[opened + 1:closed]):
        text = literal(piece)
        if text is not None:
            values.append(text)
    return values


def _chart_categories(src, base, arg):
    """还原图表横轴标签：直接写 `List.of(...)` 或先声明 `List<String> categories = List.of(...)`。

    后者是主流写法（文档/党务/物联网都这么写），旧实现只看实参里的字面量，
    变量一律返回空——这些横轴标签于是既没有语义键也没有词条，英文请求下原样显示中文。
    回溯取「调用点之前最近一次同名声明」，天然按方法作用域生效。
    """
    text = arg.strip()
    if "List.of" in text:
        opened = text.index("List.of") + len("List.of")
        return _list_of_literals(text, text.index("(", opened))
    if not re.fullmatch(r"[A-Za-z_]\w*", text):
        return []
    pattern = re.compile(r"List\s*<\s*String\s*>\s+" + re.escape(text) + r"\s*=\s*List\.of\s*\(")
    last = None
    for match in pattern.finditer(src, 0, base):
        last = match
    if last is None:
        return []
    return _list_of_literals(src, src.index("(", last.end() - 1))


def _chart_series(arg):
    """还原序列名：`new OverviewSeries("党员数", …)` 与 `Overviews.series("失败", …)` 两种写法都认。"""
    return [match.group(1)
            for match in re.finditer(r'(?:new\s+OverviewSeries|Overviews\.series)\s*\(\s*"((?:[^"\\]|\\.)*)"', arg)]


def collect():
    """扫描所有 provider，返回 (条目列表, 未解析文件清单)。"""
    items = []
    skipped = []
    unparsed = []
    for path in provider_files():
        src = strip_comments(path.read_text(encoding="utf-8"))
        service = _const(src, "SERVICE") or literal(_returned_raw(src, "service") or "") \
            or _resolve_ref(_returned_raw(src, "service") or "", path)
        node = _const(src, "NODE_KEY") or literal(_returned_raw(src, "nodeKey") or "") \
            or _resolve_ref(_returned_raw(src, "nodeKey") or "", path)
        if not service or not node:
            skipped.append((path.name, f"service={service} node={node}"))
            continue
        rel = str(path.relative_to(BACKEND)).replace("\\", "/")
        seen_subtitle = {}

        def add(domain, item_key, field, text, kind, position=None, line=0, insert_at=None, raw=None):
            if not text:
                # 求不出文案但实参里有中文：这是解析器的盲区，不能静默跳过。
                # 静默的后果是"既没有语义键也没进白名单"，删掉中文键后就是漏译。
                if raw and CJK.search(raw):
                    unparsed.append((rel, f"第 {line} 行 {domain}: {raw.strip()[:90]}"))
                return
            if not CJK.search(text):
                return
            items.append(Item(service, node, domain, item_key, field, position, text, kind, rel, line,
                              insert_at))

        # title 由 title() 方法给出；subtitle 改由下方 .subtitle(...) 调用扫描产出完整模板
        # （含静态底），不再单独扫 subtitle() 方法返回值——否则同一语义键会得到
        # "合同印章" 与 "合同印章 · 契约台账" 两条，被判成同键多文案冲突。
        text, kind = _returned_literal(src, "title")
        if text is None:
            text, kind = _text_or_ref(_returned_raw(src, "title") or "", path)
        add("title", None, "", text, kind, raw=_returned_raw(src, "title"))

        # 聚合器把标题写在 builder(...) / subtitle(...) 里，没有 title() 方法
        for name, args, base, spans, line in _calls(src, r"Overviews\.builder\s*\("):
            if len(args) > 2:
                text, kind = _text_or_ref(args[2], path)
                add("title", None, "", text, kind, line=line, raw=args[2])
        # subtitle 的典型写法是 subtitle() + " · " + 后缀。subtitle() 方法返回静态底
        # （"合同印章"），直接求值会把方法调用当动态位丢成 "{0} · 契约台账"，
        # 语义键只装得下静态底、翻不出整句。这里把方法调用替换成它的返回字面量，
        # 还原成完整模板（"合同印章 · 契约台账" / "审计留痕 · {0}"），与 message 的
        # P1 样板 `消息投递 · {0}` 同形，出口 resolveKeyed 可直接反解参数。
        sub_base = None
        sub_const = None
        sub_ret, _ = _returned_literal(src, "subtitle")
        if sub_ret:
            sub_base = sub_ret
        else:
            sub_raw = (_returned_raw(src, "subtitle") or "").strip()
            resolved, kind = _text_or_ref(sub_raw, path)
            if resolved and kind != "expr":
                sub_base = resolved
            # 数枢殿把静态底写成同文件常量：public static final String SUBTITLE = "八方宫署 · 总控"
            const_name = sub_raw.split(".")[-1]
            if const_name:
                from_const = _const(src, const_name)
                if from_const and not sub_base:
                    sub_base = from_const
                    sub_const = const_name
        # 本文件内的中文常量（如数枢殿 SUBTITLE = "八方宫署 · 总控"）：subtitle 实参里
        # 直接引用裸常量名时展开成字面量，否则会被当成动态位丢掉静态底。
        zh_consts = {}
        for cm in re.finditer(
                r"static\s+final\s+String\s+(\w+)\s*=\s*\"((?:[^\"\\]|\\.)*)\"\s*;", src):
            value = cm.group(2).replace('\\"', '"')
            if CJK.search(value):
                zh_consts[cm.group(1)] = value
        for name, args, base, spans, line in _calls(src, r"\.subtitle\s*\("):
            if not args:
                continue
            raw_arg = args[0].strip()
            expanded = raw_arg
            if sub_base:
                expanded = expanded.replace("subtitle()", '"' + sub_base + '"')
                if sub_const:
                    expanded = re.sub(r"\b" + re.escape(sub_const) + r"\b", '"' + sub_base + '"', expanded)
            for const_name, const_value in zh_consts.items():
                expanded = re.sub(r"\b" + re.escape(const_name) + r"\b", '"' + const_value + '"', expanded)
            text, kind = _text_or_ref(expanded, path)
            # 数枢殿有两条 subtitle：空配置分支只有静态底 "八方宫署 · 总控"，
            # 有数据分支是 "八方宫署 · 总控 · {0} 殿在册"。同一语义键承载不了两句，
            # 取更长的完整句建键；静态底句是它的前缀，出口回退中文原文键翻译（该键三包齐备）。
            # 先收集、循环结束后只 add 最长的一条，避免短句先入为主。
            key = f"overview.{service}.{node}.subtitle"
            prev = seen_subtitle.get(key)
            if prev is None or (text and len(text) > len(prev[0])):
                seen_subtitle[key] = (text, kind, line, raw_arg)
        for text, kind, line, raw in seen_subtitle.values():
            add("subtitle", None, "", text, kind, line=line, raw=raw)

        for name, args, base, spans, line in _calls(src, r"Overviews\.(?:count|money|percent|kpi)\s*\("):
            key = literal(args[0]) if args else None
            if not key:
                continue
            label, kind = _text_or_ref(args[1], path) if len(args) > 1 else (None, None)
            add("kpi", key, "label", label, kind, line=line, raw=args[1] if len(args) > 1 else None)
            hint_index = 5 if name == "kpi" else 4
            if len(args) > hint_index:
                values, opaque = _hint_values(src, args[hint_index])
                if opaque:
                    unparsed.append((rel, f"第 {line} 行 kpi[{key}].hint 求不出文案: "
                                          f"{args[hint_index].strip()[:80]}"))
                for text, kind in values:
                    add("kpi", key, "hint", text, kind, line=line, raw=args[hint_index])

        for name, args, base, spans, line in _calls(src, r"Overviews\.decorate\s*\("):
            inner = re.search(r'\(\s*"((?:[^"\\]|\\.)*)"', args[0]) if args else None
            if not inner:
                continue
            key = inner.group(1)
            if len(args) > 2:
                unit, unit_kind = _value_of(args[2])
                add("kpi", key, "unit", unit, unit_kind, line=line, raw=args[2])
            if len(args) > 3:
                values, opaque = _hint_values(src, args[3])
                if opaque:
                    unparsed.append((rel, f"第 {line} 行 decorate[{key}].hint 求不出文案: "
                                          f"{args[3].strip()[:80]}"))
                for text, kind in values:
                    add("kpi", key, "hint", text, kind, line=line, raw=args[3])

        for name, args, base, spans, line in _calls(src, r"Overviews\.chart\s*\("):
            key = literal(args[0]) if args else None
            if not key:
                continue
            title, kind = _value_of(args[1]) if len(args) > 1 else (None, None)
            add("chart", key, "title", title, kind, line=line, raw=args[1] if len(args) > 1 else None)
            if len(args) > 4:
                for i, text in enumerate(_chart_categories(src, base, args[4])):
                    add("chart", key, "category", text, "static", i, line)
            if len(args) > 5:
                # 多序列图把每条 series 各写一个实参（chart(key, title, type, fmt, categories, s1, s2)），
                # 只看第 6 个实参会漏掉后面几条
                series = []
                for extra in args[5:]:
                    series.extend(_chart_series(extra))
                for i, text in enumerate(series):
                    add("chart", key, "series", text, "static", i, line)

        for name, args, base, spans, line in _calls(src, r"Overviews\.link\s*\("):
            key = literal(args[0]) if args else None
            if not key:
                continue
            label, kind = _value_of(args[1]) if len(args) > 1 else (None, None)
            add("link", key, "label", label, kind, line=line, raw=args[1] if len(args) > 1 else None)

        for name, args, base, spans, line in _calls(src, r"\.note\s*\("):
            if len(args) == 1:
                text, kind = _value_of(args[0])
                add("note", None, "", text, kind, line=line, insert_at=base + spans[0][0], raw=args[0])
            elif len(args) >= 2:
                text, kind = _value_of(args[1])
                add("note", literal(args[0]), "", text, kind, line=line, raw=args[1])

        for name, args, base, spans, line in _calls(src, r"\.alert\s*\("):
            if len(args) == 3:
                text, kind = _value_of(args[1])
                add("alert", None, "", text, kind, line=line, insert_at=base + spans[1][0], raw=args[1])
            elif len(args) >= 4:
                text, kind = _value_of(args[2])
                add("alert", literal(args[1]), "", text, kind, line=line, raw=args[2])
            elif len(args) == 1:
                # alert(new OverviewAlert(...))：文案在构造器里，交给门禁按"未键化"提示
                add("alert", None, "", None, "ctor", line=line)

    return items, skipped + unparsed


def build(items):
    """把条目收敛成 `语义键 -> 中文`，并给出冲突与未键化清单。

    subtitle 自 P3 起参与键化：collect() 已把 `subtitle() + " · " + 后缀`
    还原成完整模板（静态整句或带 `{n}` 的动态句），语义键可整体承载，
    出口 resolveKeyed 用同一模板反解参数即可，无需再走中文原文键回退。
    """
    entries = {}
    conflicts = defaultdict(set)
    no_key = []
    for item in sorted(items, key=lambda x: x.sort_key()):
        key = item.semantic_key()
        if key is None:
            no_key.append(item)
            continue
        if key in entries and entries[key] != item.text:
            conflicts[key].add(entries[key])
            conflicts[key].add(item.text)
            continue
        entries.setdefault(key, item.text)
    return entries, conflicts, no_key


def load_properties(path):
    """读 properties 为字典（键反转义）。"""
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
        props[unescape_key(line[:index])] = line[index + 1:]
    return props


def write_block(path, entries):
    """重建语义键块：删掉旧块，把新块置于文件末尾（保持其余词条原样）。"""
    lines = path.read_text(encoding="utf-8").splitlines()
    kept = [line for line in lines if not line.startswith("overview.") and line != BLOCK_HEADER]
    while kept and not kept[-1].strip():
        kept.pop()
    body = [BLOCK_HEADER]
    body.extend(f"{key}={value}" for key, value in entries)
    path.write_text("\n".join(kept + [""] + body) + "\n", encoding="utf-8")


__all__ = ["Item", "build", "collect", "load_properties", "write_block", "BUNDLE", "provider_files"]
