#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""雪花 ID 数值化门禁（前端禁止 Number()/parseInt() 作用于实体 ID）

背景
----
后端 Long（雪花 ID）一律以字符串序列化（JacksonConfig 把 Long/long 全部 ToStringSerializer）。
超 2^53 的 ID 一旦经过 `Number(id)` / `parseInt(id)` 会**静默丢精度**：
`Number("2134253179261898754") === 2134253179261898800` → 请求打到不存在的 ID → 详情 404 /
点赞收藏计数变 NaN / 下拉选错对象。
2026-12-20 whale-video 逐页点检实测就是这个形态（详情页全部 404、点赞计数卡 0）。

本门禁补上 `check-long-id-typing.py`（只管类型声明）之外的「运行期数值化」口子：
  1) 路由参数：文件里 useParams 得到的参数（`const { id } = useParams()` / `params.id`）
     被 `Number(...)` / `parseInt(...)` 包裹；
  2) 实体字段：`Number(xxx.id)` / `Number(values.someId)` / `Number(item.userId)` 等
     任何以 `id` / `*Id` / `*Ids` 结尾的标识符或成员被数值化。
修法：路由参数用 `parseEntityId`（@bluewhale/whale-common-tools），其余原样透传字符串。

豁免：只有 whale-world 的 `src/world/` 模拟数据（屏幕 mock 行 id 是 7000+ 的小整数）
属于合法数值；测试文件不扫。
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

APPS_GLOB = "whale-frontend/platform-apps/*/src"
SUFFIXES = (".ts", ".tsx")

# 豁免目录（相对仓库根，前缀匹配）：合法数值 ID（mock 数据），不是后端雪花 ID
EXEMPT_PREFIXES = (
    "whale-frontend/platform-apps/whale-world/src/world/",
)


def find_files(root: Path) -> list[Path]:
    base = root / "whale-frontend/platform-apps"
    if not base.exists():
        return []
    out: list[Path] = []
    for app_dir in sorted(base.iterdir()):
        src = app_dir / "src"
        if not src.is_dir():
            continue
        for path in sorted(src.rglob("*")):
            if path.suffix not in SUFFIXES:
                continue
            if not path.is_file():
                continue
            if ".test." in path.name or ".spec." in path.name:
                continue
            if "node_modules" in path.parts or "generated" in path.parts:
                continue
            rel = path.relative_to(root).as_posix()
            if any(rel.startswith(prefix) for prefix in EXEMPT_PREFIXES):
                continue
            out.append(path)
    return out


def blank_strings_and_comments(text: str) -> str:
    """把注释与字符串字面量替换成等长空白（保留换行），避免误报与偏移错位。"""
    out = list(text)
    i, n = 0, len(text)
    state = "code"
    quote = ""
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""
        if state == "code":
            if ch == "/" and nxt == "/":
                out[i] = out[i + 1] = " "
                i += 2
                state = "line_comment"
                continue
            if ch == "/" and nxt == "*":
                out[i] = out[i + 1] = " "
                i += 2
                state = "block_comment"
                continue
            if ch in ("'", '"', "`"):
                quote = ch
                state = "string"
                i += 1
                continue
            i += 1
        elif state == "line_comment":
            if ch == "\n":
                state = "code"
            else:
                out[i] = " "
            i += 1
        elif state == "block_comment":
            if ch == "*" and nxt == "/":
                out[i] = out[i + 1] = " "
                i += 2
                state = "code"
                continue
            if ch != "\n":
                out[i] = " "
            i += 1
        else:  # string
            if ch == "\\" and i + 1 < n:
                if text[i + 1] != "\n":
                    out[i] = " "
                out[i + 1] = " "
                i += 2
                continue
            if ch == quote:
                out[i] = " "
                state = "code"
                i += 1
                continue
            if ch != "\n":
                out[i] = " "
            i += 1
    return "".join(out)


def find_call_args(code: str, call: str) -> list[tuple[int, str]]:
    """返回 [(offset, 参数原文)]；code 已去注释/字符串。只匹配标识符边界的调用。"""
    results: list[tuple[int, str]] = []
    pattern = re.compile(r"(?<![\w$.])" + call + r"\s*\(")
    for m in pattern.finditer(code):
        # 排除成员调用 obj.Number( 已被前看否定；继续找配对右括号
        start = m.end()
        depth = 1
        j = start
        while j < len(code) and depth > 0:
            if code[j] == "(":
                depth += 1
            elif code[j] == ")":
                depth -= 1
            j += 1
        if depth == 0:
            results.append((m.start(), code[start : j - 1].strip()))
    return results


DESTRUCTURE_PARAMS = re.compile(
    r"(?:const|let|var)\s*\{([^}]*)\}\s*=\s*(?:useParams|useSearchParams)\s*(?:<[^>]*>)?\s*\("
)
PARAMS_ALIAS = re.compile(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:useParams|useSearchParams)\s*(?:<[^>]*>)?\s*\(")
ROUTE_NAME_INTERNAL = re.compile(r"(?:get|getAll)\s*\(")


def route_param_names(code: str) -> tuple[set[str], set[str], bool]:
    """返回 (路由参数字面量名集合, 别名集合, 是否使用 useParams)。"""
    names: set[str] = set()
    has_params = "useParams" in code or "useSearchParams" in code
    for m in DESTRUCTURE_PARAMS.finditer(code):
        body = m.group(1)
        for part in body.split(","):
            part = part.strip()
            if not part:
                continue
            if "=" in part:  # 默认值，去掉默认值
                part = part.split("=", 1)[0].strip()
            if ":" in part:  # { id: idParam } → 本地变量名 idParam
                local = part.split(":", 1)[1].strip()
            else:
                local = part
            if ROUTE_NAME_INTERNAL.match(local):
                continue
            if re.fullmatch(r"[A-Za-z_$][\w$]*", local):
                names.add(local)
    aliases: set[str] = set()
    for m in PARAMS_ALIAS.finditer(code):
        aliases.add(m.group(1))
    return names, aliases, has_params


# 参数表达式里出现「实体 ID 形态的标识符/成员」：
#   id / ids / *Id / *Ids（大小写敏感的驼峰后缀，valid/grid 这类小写尾不匹配）
ENT_ID_WORD = re.compile(r"(?<![\w$])(?:id|ids|[A-Za-z_$][\w$]*?(?:Id|Ids))(?![\w$])")


def arg_is_entity_id(arg: str, route_names: set[str], aliases: set[str]) -> bool:
    if not arg:
        return False
    # 路由参数别名成员：params.id / searchParams.get(...) 不在 Number 里（一般不会）
    for alias in aliases:
        if re.search(r"(?<![\w$.])" + re.escape(alias) + r"\s*\.\s*[A-Za-z_$][\w$]*", arg):
            return True
    # 去掉类型断言/可选链噪声后按标识符判断
    tokens = re.findall(r"[A-Za-z_$][\w$]*", arg)
    for tok in tokens:
        if tok in ("Number", "parseInt", "undefined", "null", "true", "false"):
            continue
        if tok in route_names:
            return True
        if tok == "id" or tok == "ids" or re.fullmatch(r"[A-Za-z_$][\w$]*?(?:Id|Ids)", tok):
            return True
    return False


def line_of(text: str, offset: int) -> int:
    return text.count("\n", 0, offset) + 1


def scan(root: Path) -> tuple[list[tuple[str, int, str, str]], int, int, int, int]:
    files = find_files(root)
    violations: list[tuple[str, int, str, str]] = []
    inspected = 0
    params_files = 0
    for path in files:
        rel = path.relative_to(root)
        try:
            raw = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        raw_norm = raw.replace("\r\n", "\n")
        code = blank_strings_and_comments(raw_norm)
        route_names, aliases, has_params = route_param_names(code)
        if has_params:
            params_files += 1
        for call in ("Number", "parseInt"):
            for offset, arg in find_call_args(code, call):
                inspected += 1
                if arg_is_entity_id(arg, route_names, aliases):
                    # 用原始文本取该行，便于阅读
                    plain = raw_norm
                    lno = line_of(plain, offset)
                    src_line = plain.splitlines()[lno - 1].strip() if lno - 1 < len(plain.splitlines()) else ""
                    violations.append((rel.as_posix(), lno, f"{call}({arg})", src_line[:180]))
    violations.sort(key=lambda item: (item[0], item[1]))
    return violations, len(files), inspected, params_files, 0


def main() -> int:
    parser = argparse.ArgumentParser(description="雪花 ID 数值化（Number/parseInt）门禁")
    parser.add_argument("--root", default=str(ROOT), help="仓库根目录（测试用）")
    parser.add_argument("--list", action="store_true", help="列出所有违规项")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    violations, scanned, inspected, params_files, _ = scan(root)

    # 零对象保护：目录改名 / 路径写错时「0 违规」不能算通过
    if scanned == 0:
        print(f"[FAIL] 未扫描到任何前端源码（{root}/whale-frontend/platform-apps/*/src）")
        return 1
    if params_files == 0:
        print("[FAIL] 未发现任何使用 useParams 的文件，路由参数规则失效（路径或解析器损坏）")
        return 1
    if inspected == 0:
        print(f"[FAIL] 共扫描 {scanned} 个文件但未解析到任何 Number()/parseInt() 调用，解析器失效")
        return 1

    if violations:
        print(f"[FAIL] 雪花 ID 被数值化：{len(violations)} 处（Number()/parseInt() 作用于实体 ID，会静默丢精度）")
        for rel, lno, expr, text in violations[:80]:
            print(f"  {rel}:{lno}  {expr}  ->  {text}")
        if len(violations) > 80:
            print(f"  ... 另有 {len(violations) - 80} 处")
        print("\n修法：路由参数用 parseEntityId(param)（@bluewhale/whale-common-tools），")
        print("其余实体 ID 原样按字符串透传；禁止 Number(id) / Number(x.id) / parseInt(id)。")
        return 1

    print(
        f"[PASS] 雪花 ID 数值化门禁：扫描 {scanned} 个文件（useParams {params_files} 个、"
        f"Number/parseInt 调用 {inspected} 处），0 处作用于实体 ID"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
