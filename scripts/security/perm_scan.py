#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""BlueWhale 后端注解扫描共享库（权限码 / 接口端点）。

为什么要单独成库
----------------
`gen-perm-seeds.py`（权限种子门禁）与 `gen-resource-manifest.py` / `check-resource-coverage.py`
（接口资源清单与门禁）都要回答同一个问题：「源码里哪些接口受什么权限保护、路径是什么」。
以前只有正则 `@RequirePermission("...")`，扫不到常量引用（`CrmPermissions.CUSTOMER_LIST`、
`PERM_LIST`），也拿不到 API 接口上的 `@GetMapping`（映射注解在接口、权限注解在实现类）。
本库做轻量语法级解析（去注释/字符串感知、注解参数配对、常量表解析、实现类→API 接口方法合并）。

口径
----
- 只扫 `src/main`，排除 `target` 与测试目录；
- 权限注解 `@RequirePermission` 以「实现类方法」为主，接口方法上的同注解也兼容；
- 映射注解（`@GetMapping` 等）实现类方法优先，缺失时按「方法名 + 参数个数」到其实现的 API 接口合并；
- 空 `@RequirePermission`（只有登录要求）→ `perm_codes=[]`、`require_login=True`。
"""
from __future__ import annotations

import glob
import io
import os
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_BACKEND = os.path.join(ROOT, "whale-backend")

VERBS = {"GetMapping": "GET", "PostMapping": "POST", "PutMapping": "PUT",
         "DeleteMapping": "DELETE", "PatchMapping": "PATCH"}
MAPPING_ANNOTATIONS = set(VERBS) | {"RequestMapping"}
PERMISSION_ANNOTATION = "RequirePermission"

CLASS_DECL_RE = re.compile(
    r"(?:^|[\s;}])(?:(?:public|protected|private|abstract|final|sealed|non-sealed|static)\s+)*"
    r"(class|interface|enum|record)\s+([A-Za-z_$][\w$]*)"
)
ANNOTATION_RE = re.compile(r"@([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*)")
STATIC_CONST_RE = re.compile(
    r"(?:public|protected|private)?\s*(?:static\s+)?(?:final\s+)?String\s+([A-Za-z_$][\w$]*)\s*=\s*\"((?:[^\"\\]|\\.)*)\""
)
STRING_LITERAL_RE = re.compile(r'^"((?:[^"\\]|\\.)*)"$')
IDENTIFIER_RE = re.compile(r"^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$")
SIG_RE = re.compile(
    r"(?:(?:public|protected|private|static|final|abstract|synchronized|default|native)\s+)*"
    r"(?:<[^{;()]*?>\s*)?[\w$.\[\]<>?, ]+?\s+([A-Za-z_$][\w$]*)\s*\("
)
FIELD_SIG_RE = re.compile(
    r"\s*(?:(?:private|protected|public|static|final|transient|volatile)\s+)*"
    r"[\w$.\[\]<>?, ]+?\s+([A-Za-z_$][\w$]*)\s*(?:=[^;]*)?;"
)
JAVADOC_CLEAN_RE = re.compile(r"^\s*/?\*+\s?|^\s*\*/\s*$")
PACKAGE_RE = re.compile(r"^\s*package\s+([\w.]+)\s*;", re.M)
IMPORT_RE = re.compile(r"^\s*import\s+(static\s+)?([\w.*]+)\s*;", re.M)


def backend_dir() -> str:
    """后端根目录（可用 WHALE_BACKEND_DIR 覆盖，仅供门禁负向验证）。"""
    return os.environ.get("WHALE_BACKEND_DIR") or DEFAULT_BACKEND


def iter_java_files(backend: Optional[str] = None) -> List[str]:
    """列出参与扫描的 Java 源文件（排除 target 与测试目录）。"""
    root = backend or backend_dir()
    files: List[str] = []
    for path in glob.glob(os.path.join(root, "**", "*.java"), recursive=True):
        norm = path.replace("\\", "/")
        if "/target/" in norm or "/src/test/" in norm:
            continue
        files.append(path)
    return files


def strip_comments(text: str) -> str:
    """字符串感知地去掉 Java 注释，保留换行与字符串字面量。

    旧实现用正则删 `//...` 会误伤字符串里的 `http://`；这里逐字符走状态机，
    块注释替换为等长空白（保留换行），保证行号与原始文件一致（javadoc 回溯要用）。
    """
    out: List[str] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            if text.startswith('"""', i):
                j = text.find('"""', i + 3)
                j = n if j < 0 else j + 3
                out.append(text[i:j])
                i = j
                continue
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    j += 1
                    break
                j += 1
            out.append(text[i:j])
            i = j
            continue
        if ch == "'":
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == "'":
                    j += 1
                    break
                j += 1
            out.append(text[i:j])
            i = j
            continue
        if ch == "/" and i + 1 < n and text[i + 1] == "/":
            j = text.find("\n", i)
            if j < 0:
                j = n
            out.append(" " * (j - i))
            i = j
            continue
        if ch == "/" and i + 1 < n and text[i + 1] == "*":
            j = text.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append("".join("\n" if c == "\n" else " " for c in text[i:j]))
            i = j
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def find_matching(text: str, open_idx: int, open_ch: str = "(", close_ch: str = ")") -> int:
    """从 open_idx 处的左括号找到配对的右括号之后的位置（字符串感知）。"""
    depth = 0
    i = open_idx
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    j += 1
                    break
                j += 1
            i = j
            continue
        if ch == "'":
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == "'":
                    j += 1
                    break
                j += 1
            i = j
            continue
        if ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    return n


@dataclass
class Annotation:
    """一个注解出现（名称不含 @，参数为括号内原文）。"""

    name: str
    args: str
    start: int
    end: int


def iter_annotations(text: str) -> List[Annotation]:
    """按出现顺序解析注解（跳过字符串字面量与嵌套括号）。"""
    result: List[Annotation] = []
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            if text.startswith('"""', i):
                j = text.find('"""', i + 3)
                i = n if j < 0 else j + 3
                continue
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    j += 1
                    break
                j += 1
            i = j
            continue
        if ch == "'":
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == "'":
                    j += 1
                    break
                j += 1
            i = j
            continue
        if ch == "@":
            m = ANNOTATION_RE.match(text, i)
            if m:
                j = m.end()
                k = j
                while k < n and text[k].isspace():
                    k += 1
                if k < n and text[k] == "(":
                    end = find_matching(text, k)
                    result.append(Annotation(m.group(1), text[k + 1:end - 1], i, end))
                    i = end
                    continue
                result.append(Annotation(m.group(1), "", i, j))
                i = j
                continue
        i += 1
    return result


def split_top_level(text: str, delimiter: str = ",") -> List[str]:
    """按顶层分隔符切分（忽略字符串/圆括号/花括号/方括号内部）。"""
    parts: List[str] = []
    depth = 0
    start = 0
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == '"':
            j = i + 1
            while j < n:
                if text[j] == "\\":
                    j += 2
                    continue
                if text[j] == '"':
                    j += 1
                    break
                j += 1
            i = j
            continue
        if ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == delimiter and depth == 0:
            parts.append(text[start:i])
            start = i + 1
        i += 1
    parts.append(text[start:])
    return [p.strip() for p in parts if p.strip()]


def split_named_args(args: str) -> Tuple[List[str], Dict[str, str]]:
    """把注解参数拆成位置参数列表与命名参数表。"""
    positional: List[str] = []
    named: Dict[str, str] = {}
    for part in split_top_level(args, ","):
        m = re.match(r"^([A-Za-z_$][\w$]*)\s*=\s*(.*)$", part, re.S)
        if m and not part.startswith('"'):
            named[m.group(1)] = m.group(2).strip()
        else:
            positional.append(part.strip())
    return positional, named


def unescape_java(value: str) -> str:
    """反转义 Java 字符串中的常见转义。"""
    return value.replace('\\"', '"').replace("\\\\", "\\")


def parse_string_values(expr: str) -> List[str]:
    """解析 `"a"` / `{"a","b"}` 形式的字符串表达式；非字面量返回空列表。"""
    expr = expr.strip()
    if expr.startswith("{") and expr.endswith("}"):
        items = split_top_level(expr[1:-1], ",")
    else:
        items = [expr]
    values: List[str] = []
    for item in items:
        m = STRING_LITERAL_RE.match(item.strip())
        if not m:
            return []
        values.append(unescape_java(m.group(1)))
    return values


@dataclass
class ConstantTable:
    """Java 字符串常量索引（`类名.常量名` 与 `常量名` 两种引用口径）。"""

    by_class: Dict[Tuple[str, str], List[str]] = field(default_factory=dict)
    by_name: Dict[str, List[str]] = field(default_factory=dict)

    def add(self, class_name: str, name: str, value: str) -> None:
        self.by_class.setdefault((class_name, name), []).append(value)
        self.by_name.setdefault(name, []).append(value)

    def resolve_qualified(self, class_name: str, name: str) -> Optional[str]:
        values = set(self.by_class.get((class_name, name), []))
        return next(iter(values)) if len(values) == 1 else None

    def resolve_bare(self, name: str) -> Optional[str]:
        values = set(self.by_name.get(name, []))
        return next(iter(values)) if len(values) == 1 else None


@dataclass
class MethodInfo:
    name: str
    param_count: int
    annotations: List[Annotation]
    javadoc: str
    line: int


@dataclass
class FieldInfo:
    name: str
    annotations: List[Annotation]
    javadoc: str
    line: int


@dataclass
class TypeInfo:
    path: str
    package: str
    name: str
    kind: str
    annotations: List[Annotation]
    interfaces: List[str]
    imports: Dict[str, str]
    static_imports: List[str]
    methods: List[MethodInfo]
    raw_lines: List[str]
    local_constants: Dict[str, str]
    fields: List[FieldInfo] = field(default_factory=list)


def javadoc_before(lines: List[str], line_idx: int) -> str:
    """取指定行之前最近一段 `/** */` 的首句。"""
    end = line_idx - 1
    while end >= 0 and (not lines[end].strip() or lines[end].strip().startswith("@")):
        end -= 1
    if end < 0 or not lines[end].strip().endswith("*/"):
        return ""
    begin = end
    while begin >= 0 and "/**" not in lines[begin]:
        begin -= 1
    if begin < 0:
        return ""
    body: List[str] = []
    for line in lines[begin:end + 1]:
        text = JAVADOC_CLEAN_RE.sub("", line).strip()
        if not text or text.startswith("@") or text.startswith("/**"):
            continue
        body.append(text)
    if not body:
        return ""
    summary = body[0]
    for sep in ("。", "；", "."):
        if sep in summary:
            summary = summary.split(sep)[0]
            break
    return summary.strip()


def parse_type(path: str, raw: str, constants: ConstantTable) -> Optional[TypeInfo]:
    """解析一个 Java 文件中的主类型（注解、父接口、方法、本地常量）。"""
    text = strip_comments(raw)
    raw_lines = raw.splitlines()
    decl = CLASS_DECL_RE.search(text)
    if not decl:
        return None
    kind, type_name = decl.group(1), decl.group(2)
    type_start = decl.start()
    brace = text.find("{", decl.end())
    if brace < 0:
        return None
    pkg_m = PACKAGE_RE.search(text)
    package = pkg_m.group(1) if pkg_m else ""
    imports: Dict[str, str] = {}
    static_imports: List[str] = []
    for m in IMPORT_RE.finditer(text):
        is_static = bool(m.group(1))
        fq = m.group(2)
        if is_static:
            static_imports.append(fq)
        else:
            imports[fq.rsplit(".", 1)[-1]] = fq
    header = text[decl.start():brace]
    interfaces: List[str] = []
    impl_m = re.search(r"\bimplements\s+([\w.,\s<>]+?)(?:\{|$)", header)
    if impl_m:
        interfaces = [x.strip().split("<")[0].replace(" ", "") for x in impl_m.group(1).split(",") if x.strip()]
    ext_m = re.search(r"\bextends\s+([\w.,\s<>]+?)(?:\bimplements\b|\{|$)", header)
    if ext_m and kind == "interface":
        interfaces = [x.strip().split("<")[0].replace(" ", "") for x in ext_m.group(1).split(",") if x.strip()]

    # 类级注解：类型声明之前、上一个顶层成员边界之后的注解
    all_anns = iter_annotations(text)
    class_anns = [a for a in all_anns if a.end <= type_start]
    body_anns = [a for a in all_anns if a.start > brace]

    # 本地常量（同文件 static final String，含 private）
    local_constants: Dict[str, str] = {}
    for c in STATIC_CONST_RE.finditer(text):
        local_constants[c.group(1)] = unescape_java(c.group(2))
        constants.add(type_name, c.group(1), unescape_java(c.group(2)))

    # 方法 / 字段：把连续注解分块，块后紧跟方法签名或字段声明
    methods: List[MethodInfo] = []
    fields: List[FieldInfo] = []
    i = 0
    while i < len(body_anns):
        block = [body_anns[i]]
        j = i + 1
        while j < len(body_anns) and not text[block[-1].end:body_anns[j].start].strip():
            block.append(body_anns[j])
            j += 1
        pos = block[-1].end
        while pos < len(text) and text[pos].isspace():
            pos += 1
        sig = SIG_RE.match(text, pos)
        if sig:
            name = sig.group(1)
            paren = text.find("(", sig.end() - 1)
            close = find_matching(text, paren)
            params = text[paren + 1:close - 1].strip()
            if params:
                depth = 0
                count = 1
                k = 0
                while k < len(params):
                    ch = params[k]
                    if ch == '"':
                        m2 = k + 1
                        while m2 < len(params) and params[m2] != '"':
                            m2 += 2 if params[m2] == "\\" else 1
                        k = m2 + 1
                        continue
                    if ch in "(<[{":
                        depth += 1
                    elif ch in ")>]}":
                        depth -= 1
                    elif ch == "," and depth == 0:
                        count += 1
                    k += 1
            else:
                count = 0
            line = text.count("\n", 0, block[0].start)
            methods.append(MethodInfo(name, count, block, javadoc_before(raw_lines, line), line))
        else:
            field_sig = FIELD_SIG_RE.match(text, pos)
            if field_sig:
                line = text.count("\n", 0, block[0].start)
                fields.append(FieldInfo(field_sig.group(1), block, javadoc_before(raw_lines, line), line))
        i = j
    return TypeInfo(path, package, type_name, kind, class_anns, interfaces, imports, static_imports,
                    methods, raw_lines, local_constants, fields)


def parse_int(expr: str, default: int = 0) -> int:
    """从注解参数里解析整型属性值。"""
    m = re.search(r"-?\d+", expr or "")
    return int(m.group(0)) if m else default


def resolve_expr(expr: str, type_info: TypeInfo, constants: ConstantTable) -> Optional[str]:
    """解析注解参数表达式：字符串字面量 / 类限定常量 / 本地或静态导入常量。"""
    expr = expr.strip()
    m = STRING_LITERAL_RE.match(expr)
    if m:
        return unescape_java(m.group(1))
    if not IDENTIFIER_RE.match(expr):
        return None
    if "." in expr:
        cls, name = expr.rsplit(".", 1)
        cls = cls.rsplit(".", 1)[-1]
        return constants.resolve_qualified(cls, name)
    if expr in type_info.local_constants:
        return type_info.local_constants[expr]
    for imp in type_info.static_imports:
        if imp.endswith("." + expr):
            cls = imp.rsplit(".", 2)[-2]
            value = constants.resolve_qualified(cls, expr)
            if value is not None:
                return value
        elif imp.endswith(".*"):
            cls = imp.rsplit(".", 2)[-2]
            value = constants.resolve_qualified(cls, expr)
            if value is not None:
                return value
    return constants.resolve_bare(expr)


def permission_value(ann: Annotation, type_info: TypeInfo,
                     constants: ConstantTable) -> Tuple[Optional[str], bool]:
    """解析 `@RequirePermission` 的 (value, requireLogin)。

    `value` 为 `None` 表示注解参数无法解析（调用方应判失败，不能静默放行）。
    """
    positional, named = split_named_args(ann.args)
    require_login = True
    if "requireLogin" in named:
        require_login = named["requireLogin"].strip() != "false"
    value_expr = named.get("value")
    if value_expr is None and positional:
        value_expr = positional[0]
    if value_expr is None:
        return "", require_login
    return resolve_expr(value_expr, type_info, constants), require_login


def mapping_info(ann: Annotation, type_info: TypeInfo,
                 constants: ConstantTable) -> Tuple[List[str], List[str], Optional[str]]:
    """解析映射注解 → (http methods, paths, version)。

    `paths` 为空列表表示方法映射未写路径（沿用类级路径）。
    """
    name = ann.name.rsplit(".", 1)[-1]
    if name in VERBS:
        verbs = [VERBS[name]]
        version = None
    elif name == "RequestMapping":
        verbs = []
        positional, named = split_named_args(ann.args)
        version_expr = named.get("version")
        version = resolve_expr(version_expr, type_info, constants) if version_expr else None
        method_expr = named.get("method", "")
        if method_expr:
            verbs = re.findall(r"RequestMethod\.([A-Z]+)", method_expr)
        path_expr = named.get("path") or named.get("value") or (positional[0] if positional else None)
        paths = _parse_path_expr(path_expr, type_info, constants) if path_expr else []
        return verbs, paths, version
    else:
        return [], [], None
    positional, named = split_named_args(ann.args)
    version_expr = named.get("version")
    version = resolve_expr(version_expr, type_info, constants) if version_expr else None
    path_expr = named.get("path") or named.get("value") or (positional[0] if positional else None)
    paths = _parse_path_expr(path_expr, type_info, constants) if path_expr else []
    return verbs, paths, version


def _parse_path_expr(expr: str, type_info: TypeInfo, constants: ConstantTable) -> List[str]:
    values = parse_string_values(expr)
    if values:
        return values
    single = resolve_expr(expr, type_info, constants)
    return [single] if single is not None else []


def render_path(base: str, version: str, method_path: str) -> str:
    """拼接类级与方法级路径，并把 `{version}` 渲染为实际版本号。"""
    segments = [s for s in (base, method_path) if s]
    if not segments:
        return ""
    path = "/" + "/".join(s.strip("/") for s in segments)
    if "{version}" in path:
        path = path.replace("{version}", version or "1")
    return re.sub(r"/{2,}", "/", path)


def has_annotation(anns: List[Annotation], simple_name: str) -> bool:
    """判断注解列表是否包含指定简单名注解。"""
    return any(a.name.rsplit(".", 1)[-1] == simple_name for a in anns)


DATA_RESOURCE_ANNOTATION = "DataResource"
DATA_FIELD_ANNOTATION = "DataField"


def normalize_data_key(value: str) -> str:
    """归一化数据资源键：简写 `crm:customer` 自动补 `data:` 前缀。"""
    key = (value or "").strip()
    if not key:
        return ""
    return key if key.startswith("data:") else "data:" + key


def parse_data_actions(expr: str, type_info: TypeInfo, constants: ConstantTable) -> List[str]:
    """解析 `@DataResource(actions = {...})`：支持字符串字面量、`{READ, UPDATE}` 与常量引用。"""
    if not expr or not expr.strip():
        return []
    values = parse_string_values(expr)
    if values:
        return [v.strip().upper() for v in values if v.strip()]
    expr = expr.strip()
    items = split_top_level(expr[1:-1], ",") if expr.startswith("{") and expr.endswith("}") else [expr]
    actions: List[str] = []
    for item in items:
        item = item.strip()
        if not item:
            continue
        resolved = resolve_expr(item, type_info, constants)
        action = (resolved if resolved is not None else item.rsplit(".", 1)[-1]).strip().upper()
        if action and action not in actions:
            actions.append(action)
    return actions


def data_resource_info(ann: Annotation, type_info: TypeInfo, constants: ConstantTable,
                       default_name: str) -> Optional[Tuple[str, str, List[str], str, str]]:
    """解析 `@DataResource` → (key, name, actions, action, tableName)；key 无法解析返回 None。"""
    positional, named = split_named_args(ann.args)
    key_expr = named.get("key")
    if key_expr is None and positional:
        key_expr = positional[0]
    if key_expr is None:
        return None
    key_val = resolve_expr(key_expr, type_info, constants)
    if key_val is None:
        return None
    key = normalize_data_key(key_val)
    if not key:
        return None
    name_expr = named.get("name")
    name_val = resolve_expr(name_expr, type_info, constants) if name_expr else None
    actions_expr = named.get("actions")
    actions = parse_data_actions(actions_expr, type_info, constants) if actions_expr else []
    if not actions:
        actions = ["READ"]
    action_expr = named.get("action")
    action_val = resolve_expr(action_expr, type_info, constants) if action_expr else None
    action = (action_val if action_val is not None else action_expr) if action_expr else "READ"
    action = action.strip().rsplit(".", 1)[-1].upper()
    table_expr = named.get("tableName")
    table_val = resolve_expr(table_expr, type_info, constants) if table_expr else None
    return key, (name_val or default_name), actions, action, (table_val or "")


def data_field_info(ann: Annotation, type_info: TypeInfo,
                    constants: ConstantTable) -> Optional[Tuple[str, str, bool, str]]:
    """解析 `@DataField` → (fieldKey, name, sensitive, mask)；key 非常量返回 None。"""
    positional, named = split_named_args(ann.args)
    key_expr = named.get("key")
    if key_expr is None and positional:
        key_expr = positional[0]
    key_val = resolve_expr(key_expr, type_info, constants) if key_expr else None
    if key_expr and key_val is None:
        return None
    name_expr = named.get("name")
    name_val = resolve_expr(name_expr, type_info, constants) if name_expr else None
    sensitive = named.get("sensitive", "false").strip().lower() == "true"
    mask_expr = named.get("mask")
    mask_val = resolve_expr(mask_expr, type_info, constants) if mask_expr else None
    return (key_val or ""), (name_val or ""), sensitive, (mask_val if mask_val is not None else "***")


@dataclass
class DataResourceDecl:
    """一个 `@DataResource` 类级声明（数据对象）。"""

    service_name: str
    key: str
    name: str
    actions: List[str]
    table_name: str
    class_name: str
    member: str
    file: str


@dataclass
class DataPointDecl:
    """一个 `@DataResource` 方法级标注（对象级判权执行点 PEP）。"""

    service_name: str
    key: str
    action: str
    class_name: str
    method_name: str
    file: str


@dataclass
class DataFieldDecl:
    """一个 `@DataField` 声明（字段，父资源为数据对象）。"""

    service_name: str
    parent_key: str
    key: str
    name: str
    sensitive: bool
    mask: str
    class_name: str
    field_name: str
    file: str

    @property
    def resource_key(self) -> str:
        return self.parent_key + ":" + self.key


def service_name_for(path: str, cache: Dict[str, str]) -> str:
    """按就近 `application*.yml/properties` 解析 spring.application.name。"""
    directory = os.path.dirname(path)
    if directory in cache:
        return cache[directory]
    cur = directory
    found = ""
    # 向上找模块的 src/main/resources 配置
    while cur and cur != os.path.dirname(cur):
        res_dir = os.path.join(cur, "src", "main", "resources")
        if os.path.isdir(res_dir):
            for name in ("application.yml", "application.yaml", "application.properties"):
                candidate = os.path.join(res_dir, name)
                if not os.path.isfile(candidate):
                    continue
                value = _read_service_name(candidate)
                if value:
                    found = value
                    break
            if found:
                break
        cur = os.path.dirname(cur)
    if not found:
        # 回退：取模块目录名（whale-xxx）
        marker = os.sep + "src" + os.sep
        if marker in path:
            module_dir = path.split(marker)[0]
            found = os.path.basename(module_dir)
    cache[directory] = found
    return found


def _read_service_name(config_path: str) -> str:
    try:
        text = io.open(config_path, encoding="utf-8", errors="replace").read()
    except OSError:
        return ""
    if config_path.endswith(".properties"):
        m = re.search(r"^\s*spring\.application\.name\s*=\s*(\S+)", text, re.M)
        return m.group(1).strip() if m else ""
    # YAML：找 spring: 块下的 application: 块下的 name:
    lines = text.splitlines()
    in_spring = False
    spring_indent = -1
    in_app = False
    app_indent = -1
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip())
        if stripped == "spring:":
            in_spring, spring_indent = True, indent
            in_app = False
            continue
        if in_spring and indent <= spring_indent and not stripped.startswith("application:"):
            in_spring, in_app = False, False
        if in_spring and stripped == "application:":
            in_app, app_indent = True, indent
            continue
        if in_app and indent <= app_indent:
            in_app = False
        if in_app:
            m = re.match(r"name:\s*['\"]?([^'\"#\s]+)", stripped)
            if m:
                return m.group(1).strip()
    return ""


# 公共 SDK 模块（非独立部署服务）：控制器装配在宿主服务里，路径常带 ${...} 占位符。
# 宿主配置满足 SDK_HOST_FEATURES 的装配条件时，SDK 控制器接口按宿主服务归属登记资源
# （见 sdk_host_bindings）；未归属的 SDK 模块接口不计入已接入服务覆盖率。
SDK_MODULES = ("whale-i18n-sdk", "whale-overview-sdk", "whale-spring-boot-starter")

# SDK 模块可选装配功能 → (宿主开关属性, 路径属性, 缺省路径, 未配置开关时是否视为开启)
# whale-i18n-sdk 的本地文案管理接口只在宿主 whale.i18n.admin.enabled=true 时装配，
# 路径由 whale.i18n.admin.path 配置（默认 /i18n/local/message，auth 配为 /auth/i18n/message）。
# whale-overview-sdk 的概览接口（OverviewController）在宿主 whale.overview.enabled 缺省（true，
# 仅显式 false 关闭）时装配，路径取 whale.overview.base-path（宿主必须显式配置，缺省 /overview
# 仅作占位符兜底；未配置 base-path 的服务不算宿主，避免把传递依赖误归属）。
SDK_HOST_FEATURES = {
    "whale-i18n-sdk": ("whale.i18n.admin.enabled", "whale.i18n.admin.path", "/i18n/local/message", False),
    "whale-overview-sdk": ("whale.overview.enabled", "whale.overview.base-path", "/overview", True),
}
PLACEHOLDER_RE = re.compile(r"\$\{([^}:]+)(?::([^}]*))?\}")


def iter_main_configs(backend: Optional[str] = None) -> List[str]:
    """列出各模块 `src/main/resources` 下的 application 配置文件（跳过 target/测试目录）。"""
    root_dir = backend or backend_dir()
    configs: List[str] = []
    for root, dirs, files in os.walk(root_dir):
        dirs[:] = [d for d in dirs if d not in ("target", ".git", "node_modules")]
        norm = root.replace("\\", "/")
        if not norm.endswith("/src/main/resources"):
            continue
        for name in ("application.yml", "application.yaml", "application.properties"):
            if name in files:
                configs.append(os.path.join(root, name))
    return sorted(configs)


def flatten_yaml_properties(text: str) -> Dict[str, str]:
    """把 YAML 配置拍平为 `a.b.c` → 字符串（只读标量键，足够宿主开关/路径与占位符解析）。"""
    props: Dict[str, str] = {}
    stack: List[Tuple[int, str]] = []
    for raw in text.splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip())
        stripped = raw.strip()
        if stripped.startswith("-"):
            continue
        m = re.match(r"^([A-Za-z0-9_.\-]+)\s*:\s*(.*)$", stripped)
        if not m:
            continue
        key, value = m.group(1), m.group(2).strip()
        while stack and stack[-1][0] >= indent:
            stack.pop()
        full = ".".join([k for _, k in stack] + [key])
        if value and value[0] not in ("'", '"') and " #" in value:
            value = value.split(" #", 1)[0].strip()
        if not value or value.startswith("|") or value.startswith(">"):
            stack.append((indent, key))
            continue
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ("'", '"'):
            value = value[1:-1]
        props[full] = value
    return props


def read_config_properties(path: str) -> Tuple[str, Dict[str, str]]:
    """读取配置文件 → (spring.application.name, 拍平属性表)。"""
    text = io.open(path, encoding="utf-8", errors="replace").read()
    if path.endswith(".properties"):
        props: Dict[str, str] = {}
        for line in text.splitlines():
            s = line.strip()
            if not s or s.startswith("#") or "=" not in s:
                continue
            k, v = s.split("=", 1)
            props[k.strip()] = v.strip()
        return props.get("spring.application.name", ""), props
    return _read_service_name(path), flatten_yaml_properties(text)


def sdk_host_bindings(backend: Optional[str] = None) -> Dict[str, List[Tuple[str, Dict[str, str]]]]:
    """解析「SDK 模块 → 宿主服务」装配绑定：只认显式开启宿主开关的服务配置。"""
    bindings: Dict[str, List[Tuple[str, Dict[str, str]]]] = {}
    seen: Dict[str, set] = {}
    for cfg in iter_main_configs(backend):
        service, props = read_config_properties(cfg)
        if not service or service in SDK_MODULES:
            continue
        for module, (enabled_key, path_key, default_path, enabled_when_missing) in SDK_HOST_FEATURES.items():
            enabled_value = props.get(enabled_key, "").strip().lower()
            if enabled_when_missing:
                # `@ConditionalOnProperty(matchIfMissing = true)` 语义：仅显式 false 关闭
                if enabled_value == "false":
                    continue
                # 此类 SDK 的挂载点由宿主显式配置决定（未配置不算宿主）
                if not (props.get(path_key, "") or "").strip():
                    continue
            elif enabled_value != "true":
                continue
            if service in seen.setdefault(module, set()):
                continue
            seen[module].add(service)
            path_value = (props.get(path_key, "") or "").strip() or default_path
            bindings.setdefault(module, []).append((service, {path_key: path_value}))
    return bindings


def resolve_placeholders(path: str, props: Dict[str, str]) -> Optional[str]:
    """按宿主配置展开 `${key:default}` 路径占位符；仍有未解析占位符返回 None。"""
    def repl(match: "re.Match[str]") -> str:
        key, default = match.group(1), match.group(2)
        return props.get(key, default if default is not None else "")

    resolved = PLACEHOLDER_RE.sub(repl, path)
    if "${" in resolved:
        return None
    return re.sub(r"/{2,}", "/", resolved)


@dataclass
class Endpoint:
    """一个可调用的接口端点（HTTP 方法 + 路径）。"""

    service_name: str
    class_name: str
    method_name: str
    http_method: str
    path: str
    perm_codes: List[str]
    require_login: bool
    annotated: bool
    name: str
    file: str

    @property
    def resource_key(self) -> str:
        return "{0}:{1}:{2}".format(self.service_name, self.http_method, self.path)


@dataclass
class ScanResult:
    """全仓扫描结果。"""

    endpoints: List[Endpoint]
    unresolved: List[Tuple[str, str, str]]  # (文件, 注解参数, 原因)
    types: Dict[Tuple[str, str], TypeInfo]
    data_resources: List[DataResourceDecl] = field(default_factory=list)
    data_fields: List[DataFieldDecl] = field(default_factory=list)
    data_points: List[DataPointDecl] = field(default_factory=list)


def find_type(type_info: TypeInfo, simple_name: str,
              by_simple: Dict[str, List[TypeInfo]]) -> Optional[TypeInfo]:
    """按 implements 关系解析被实现的接口类型。"""
    candidates = by_simple.get(simple_name, [])
    if len(candidates) == 1:
        return candidates[0]
    for cand in candidates:
        if cand.package == type_info.package:
            return cand
    imported = type_info.imports.get(simple_name)
    if imported:
        for cand in candidates:
            if cand.package + "." + cand.name == imported:
                return cand
    return candidates[0] if candidates else None


def scan_repository(backend: Optional[str] = None) -> ScanResult:
    """扫描全仓控制器端点与 `@RequirePermission` 绑定。"""
    files = iter_java_files(backend)
    constants = ConstantTable()
    types: List[TypeInfo] = []
    # 第一遍：解析全部类型并建立常量表
    file_raw: Dict[str, str] = {}
    for path in files:
        raw = io.open(path, encoding="utf-8", errors="replace").read()
        file_raw[path] = raw
        info = parse_type(path, raw, constants)
        if info is not None:
            types.append(info)
    by_name: Dict[Tuple[str, str], TypeInfo] = {(t.package, t.name): t for t in types}
    by_simple: Dict[str, List[TypeInfo]] = {}
    for t in types:
        by_simple.setdefault(t.name, []).append(t)

    endpoints: List[Endpoint] = []
    unresolved: List[Tuple[str, str, str]] = []
    service_cache: Dict[str, str] = {}
    host_bindings = sdk_host_bindings(backend)

    for t in types:
        if t.kind != "class":
            continue
        # 合并被实现接口（最多一层，够用：Controller implements XxxApi）
        resolved_interfaces: List[TypeInfo] = []
        for iface_name in t.interfaces:
            iface = find_type(t, iface_name, by_simple)
            if iface is not None:
                resolved_interfaces.append(iface)
        # 类级映射：实现类优先，否则取接口
        class_verbs, class_paths, class_version = [], [], ""
        class_map_ann = None
        for a in t.annotations:
            if a.name.rsplit(".", 1)[-1] == "RequestMapping":
                class_map_ann = a
                break
        if class_map_ann is None:
            for iface in resolved_interfaces:
                for a in iface.annotations:
                    if a.name.rsplit(".", 1)[-1] == "RequestMapping":
                        class_map_ann = a
                        break
                if class_map_ann is not None:
                    break
        if class_map_ann is not None:
            _, class_paths, version = mapping_info(class_map_ann, t, constants)
            class_version = version or ""
            class_base_paths = class_paths or [""]
        else:
            class_base_paths = [""]

        # 类级权限注解（运行期 RequirePermissionInterceptor 在方法级缺失时回落类级）
        class_perm_anns = [a for a in t.annotations
                           if a.name.rsplit(".", 1)[-1] == PERMISSION_ANNOTATION]
        for method in t.methods:
            own_map_ann = None
            perm_anns: List[Annotation] = []
            for a in method.annotations:
                simple = a.name.rsplit(".", 1)[-1]
                if simple in MAPPING_ANNOTATIONS and own_map_ann is None:
                    own_map_ann = a
                if simple == PERMISSION_ANNOTATION:
                    perm_anns.append(a)
            iface_method: Optional[MethodInfo] = None
            if own_map_ann is None:
                for iface in resolved_interfaces:
                    matches = [m for m in iface.methods if m.name == method.name]
                    exact = [m for m in matches if m.param_count == method.param_count]
                    if exact:
                        iface_method = exact[0]
                    elif len(matches) == 1:
                        iface_method = matches[0]
                    if iface_method is not None:
                        break
            map_ann = own_map_ann
            if map_ann is None and iface_method is not None:
                for a in iface_method.annotations:
                    if a.name.rsplit(".", 1)[-1] in MAPPING_ANNOTATIONS:
                        map_ann = a
                        break
            if map_ann is None:
                continue
            # 权限注解缺失时兼容接口方法上的注解
            if not perm_anns and iface_method is not None:
                perm_anns = [a for a in iface_method.annotations
                             if a.name.rsplit(".", 1)[-1] == PERMISSION_ANNOTATION]
            # 仍缺失时回落实现类上的类级注解（与运行期拦截器口径一致）
            if not perm_anns:
                perm_anns = class_perm_anns
            verbs, method_paths, m_version = mapping_info(map_ann, t, constants)
            if not verbs:
                verbs = [""]
            perm_codes: List[str] = []
            require_login = True
            for pa in perm_anns:
                value, rl = permission_value(pa, t, constants)
                require_login = require_login and rl
                if value is None:
                    unresolved.append((os.path.relpath(t.path, ROOT).replace("\\", "/"), pa.args,
                                       "无法解析 @RequirePermission 参数（非常量/未知常量）"))
                    continue
                if value:
                    if value not in perm_codes:
                        perm_codes.append(value)
            annotated = bool(perm_anns)
            summary = method.javadoc or (iface_method.javadoc if iface_method else "")
            if not summary:
                summary = "{0}#{1}".format(t.name, method.name)
            service = service_name_for(t.path, service_cache)
            base_paths = class_paths if class_paths else [""]
            if not base_paths:
                base_paths = [""]
            final_method_paths = method_paths if method_paths else [""]
            for verb in verbs:
                for base in base_paths:
                    for mp in final_method_paths:
                        rendered = render_path(base, class_version or m_version or "", mp)
                        if not rendered:
                            continue
                        targets: List[Tuple[str, str]] = [(service, rendered)]
                        if service in SDK_MODULES:
                            # SDK 控制器由显式开启功能开关的宿主装配：路径按宿主配置展开、资源按宿主归属
                            expanded: List[Tuple[str, str]] = []
                            for host_service, host_props in host_bindings.get(service, []):
                                host_path = resolve_placeholders(rendered, host_props)
                                if host_path:
                                    expanded.append((host_service, host_path))
                            if expanded:
                                targets = expanded
                        for target_service, target_path in targets:
                            endpoints.append(Endpoint(
                                service_name=target_service,
                                class_name=t.name,
                                method_name=method.name,
                                http_method=verb,
                                path=target_path,
                                perm_codes=list(perm_codes),
                                require_login=require_login,
                                annotated=annotated,
                                name=summary,
                                file=os.path.relpath(t.path, ROOT).replace("\\", "/"),
                            ))

    # 数据资源声明（@DataResource 类级 + @DataField 字段 + @DataResource 方法级执行点）
    data_resources: List[DataResourceDecl] = []
    data_fields: List[DataFieldDecl] = []
    data_points: List[DataPointDecl] = []
    seen_resources = set()
    seen_fields = set()
    for t in types:
        service = service_name_for(t.path, service_cache)
        rel = os.path.relpath(t.path, ROOT).replace("\\", "/")
        class_key = ""
        for a in t.annotations:
            if a.name.rsplit(".", 1)[-1] != DATA_RESOURCE_ANNOTATION:
                continue
            info = data_resource_info(a, t, constants, t.name)
            if info is None:
                unresolved.append((rel, a.args, "无法解析 @DataResource 参数（key 缺失或非常量）"))
                continue
            key, name, actions, _, table = info
            class_key = key
            if key not in seen_resources:
                seen_resources.add(key)
                data_resources.append(DataResourceDecl(service, key, name, actions, table, t.name, "class", rel))
        for f in t.fields:
            for a in f.annotations:
                if a.name.rsplit(".", 1)[-1] != DATA_FIELD_ANNOTATION:
                    continue
                if not class_key:
                    unresolved.append((rel, a.args, "@DataField 所在类缺少 @DataResource 声明"))
                    continue
                info = data_field_info(a, t, constants)
                if info is None:
                    unresolved.append((rel, a.args, "无法解析 @DataField 参数（key 非常量）"))
                    continue
                field_key, name, sensitive, mask = info
                field_key = (field_key or f.name).strip()
                full_key = class_key + ":" + field_key
                if full_key in seen_fields:
                    continue
                seen_fields.add(full_key)
                data_fields.append(DataFieldDecl(service, class_key, field_key, (name or field_key),
                                                 sensitive, mask, t.name, f.name, rel))
        for m in t.methods:
            for a in m.annotations:
                if a.name.rsplit(".", 1)[-1] != DATA_RESOURCE_ANNOTATION:
                    continue
                info = data_resource_info(a, t, constants, t.name + "#" + m.name)
                if info is None:
                    unresolved.append((rel, a.args, "无法解析 @DataResource 参数（key 缺失或非常量）"))
                    continue
                key, name, actions, action, table = info
                if action and action not in actions:
                    actions = actions + [action]
                data_points.append(DataPointDecl(service, key, action, t.name, m.name, rel))
    return ScanResult(endpoints=endpoints, unresolved=unresolved, types=by_name,
                      data_resources=data_resources, data_fields=data_fields, data_points=data_points)


def permission_handlers(scan: ScanResult) -> Dict[str, Dict[str, str]]:
    """由端点汇总「权限码 → 名称/路径/方法/来源」，兼容 gen-perm-seeds.py 的数据结构。"""
    found: Dict[str, Dict[str, str]] = {}
    for ep in scan.endpoints:
        for code in ep.perm_codes:
            entry = found.get(code)
            if entry is None:
                found[code] = {
                    "name": ep.name,
                    "path": ep.path,
                    "method": ep.http_method,
                    "source": ep.file,
                }
            else:
                paths = sorted({p for p in entry["path"].split(",") if p} | {ep.path})
                methods = sorted({m for m in entry["method"].split(",") if m} | {ep.http_method})
                entry["path"] = ",".join(paths)
                entry["method"] = ",".join(methods)
                if not entry.get("name"):
                    entry["name"] = ep.name
    return found


# ---------------------------------------------------------------------------
# Flyway 资源种子解析（sys_resource / sys_resource_permission）
#
# 资源清单生成器（种子继承）与覆盖门禁共用同一份解析口径，避免「生成器认的格式」
# 与「门禁认的格式」漂移（例如 v1 无 parent_key 行 / v2 带 parent_key 且 method/path 可空）。
# ---------------------------------------------------------------------------

RESOURCE_ROW_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_type,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+service_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+http_method,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+path_pattern,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+access_mode,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+visibility",
    re.I | re.S,
)
# v2 资源行（带 parent_key；数据资源 http_method/path_pattern 为 NULL）
RESOURCE_ROW_V2_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_type,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+parent_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+service_name,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+http_method,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+path_pattern,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+access_mode,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+visibility",
    re.I | re.S,
)
PERM_ROW_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+perm_code",
    re.I | re.S,
)


def unescape_sql(value: str) -> str:
    """按 MySQL 字符串字面量口径还原生成器转义（反斜杠 → \\\\、单引号 → ''）。"""
    return value.replace("''", "'").replace("\\\\", "\\")


def sql_optional(raw: str, inner: str) -> str:
    """解析 `NULL` 或字符串字面量形态的可空列。"""
    if raw.upper() == "NULL":
        return ""
    return unescape_sql(inner)


def split_sql_statements(text: str) -> List[str]:
    """按分号切分 SQL 语句（感知单引号字符串，避免把资源名里的 `;` 当语句分隔）。"""
    statements: List[str] = []
    buf: List[str] = []
    in_quote = False
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if in_quote:
            buf.append(ch)
            if ch == "'":
                if i + 1 < n and text[i + 1] == "'":
                    buf.append(text[i + 1])
                    i += 2
                    continue
                in_quote = False
            i += 1
            continue
        if ch == "'":
            in_quote = True
            buf.append(ch)
        elif ch == ";":
            statements.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
        i += 1
    if "".join(buf).strip():
        statements.append("".join(buf))
    return statements


def default_migration_dir() -> str:
    """默认迁移目录：whale-service-auth-starter 的 Flyway 脚本目录。"""
    return os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
        backend_dir(), "whale-services", "whale-service-auth", "whale-service-auth-starter",
        "src", "main", "resources", "db", "migration",
    )


def scan_resource_seeds(migration_dir: Optional[str] = None
                        ) -> Tuple[Dict[str, Dict[str, str]], Dict[str, set], List[str]]:
    """解析 Flyway V*.sql 中的资源种子（v2 优先，兼容 v1）与权限绑定。

    返回 ``(resources, bindings, files)``：
    - ``resources``：``resource_key -> 行字典``（含 service_name / http_method / path_pattern /
      resource_name / access_mode / visibility / parent_key / resource_type / file）；
    - ``bindings``：``resource_key -> 绑定权限码集合``；
    - ``files``：参与解析的迁移文件名列表。
    """
    resources: Dict[str, Dict[str, str]] = {}
    bindings: Dict[str, set] = {}
    files: List[str] = []
    directory = migration_dir or default_migration_dir()
    if not os.path.isdir(directory):
        return resources, bindings, files
    for path in sorted(glob.glob(os.path.join(directory, "V*.sql"))):
        text = io.open(path, encoding="utf-8", errors="replace").read()
        if "sys_resource" not in text:
            continue
        touched = False
        for stmt in split_sql_statements(text):
            if re.search(r"INSERT\s+INTO\s+sys_resource\s*\(", stmt, re.I):
                v2_matches = list(RESOURCE_ROW_V2_RE.finditer(stmt))
                if v2_matches:
                    for m in v2_matches:
                        key = unescape_sql(m.group(1))
                        resources[key] = {
                            "resource_key": key,
                            "resource_type": unescape_sql(m.group(2)),
                            "parent_key": sql_optional(m.group(3), m.group(4)),
                            "service_name": unescape_sql(m.group(5)),
                            "http_method": sql_optional(m.group(6), m.group(7)),
                            "path_pattern": sql_optional(m.group(8), m.group(9)),
                            "resource_name": unescape_sql(m.group(10)),
                            "access_mode": unescape_sql(m.group(11)),
                            "visibility": unescape_sql(m.group(12)),
                            "file": os.path.basename(path),
                        }
                        touched = True
                else:
                    for m in RESOURCE_ROW_RE.finditer(stmt):
                        key = unescape_sql(m.group(1))
                        resources[key] = {
                            "resource_key": key,
                            "resource_type": unescape_sql(m.group(2)),
                            "parent_key": "",
                            "service_name": unescape_sql(m.group(3)),
                            "http_method": unescape_sql(m.group(4)),
                            "path_pattern": unescape_sql(m.group(5)),
                            "resource_name": unescape_sql(m.group(6)),
                            "access_mode": unescape_sql(m.group(7)),
                            "visibility": unescape_sql(m.group(8)),
                            "file": os.path.basename(path),
                        }
                        touched = True
            elif re.search(r"INSERT\s+INTO\s+sys_resource_permission", stmt, re.I):
                for m in PERM_ROW_RE.finditer(stmt):
                    key = unescape_sql(m.group(1))
                    code = unescape_sql(m.group(2))
                    bindings.setdefault(key, set()).add(code)
                    touched = True
            elif re.search(r"UPDATE\s+sys_resource\s+SET\s+", stmt, re.I):
                # 治理状态补丁（如 V83 把类级注解端点从 AUTHENTICATED 改为 PERMISSION）：
                # 按 resource_key 精确/列表更新已有资源行，让门禁看到迁移后的真实状态。
                mode_m = re.search(r"access_mode\s*=\s*'((?:[^']|'')*)'", stmt, re.I)
                if mode_m:
                    mode = unescape_sql(mode_m.group(1))
                    keys: List[str] = []
                    in_m = re.search(r"resource_key\s+IN\s*\(([^)]*)\)", stmt, re.I)
                    if in_m:
                        keys = [unescape_sql(k) for k in re.findall(r"'((?:[^']|'')*)'", in_m.group(1))]
                    else:
                        eq_m = re.search(r"resource_key\s*=\s*'((?:[^']|'')*)'", stmt, re.I)
                        if eq_m:
                            keys = [unescape_sql(eq_m.group(1))]
                    for key in keys:
                        if key in resources:
                            resources[key]["access_mode"] = mode
                            touched = True
        if touched:
            files.append(os.path.basename(path))
    return resources, bindings, files
