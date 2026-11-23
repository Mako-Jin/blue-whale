"""蓝鲸城（whale-world）前端语言设施门禁。

校验语言切换设施真正接到了数据链路上，避免"设施建了但界面仍是中文"静默通过：

1. 复用共享 @bluewhale/whale-auth 的偏好与广播，不自建 localStorage 键、不读浏览器语言；
2. 概览与屏风页的 GET 请求带 X-Lang / Accept-Language；
3. 所有 formatValue / formatKpiValue / toGlyphMetrics 调用都显式传 locale；
4. HUD 有切换按钮，切换后刷新契约概览与已挂载屏风页（不重建 3D/CSS3D 场景）。

任一扫描对象为 0 都判失败，防止路径写错导致门禁静默全绿。

用法：python scripts/i18n/check_world_language.py
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORLD = ROOT / "whale-frontend/platform-apps/whale-world"
SRC = WORLD / "src/world"

UI_LANG = SRC / "uiLang.ts"
OVERVIEW = SRC / "overview.ts"
SCREENPAGE = SRC / "screenpage.ts"
CITY = SRC / "city.ts"
APP = WORLD / "src/App.tsx"
PKG = WORLD / "package.json"


def strip_comments(src: str) -> str:
    """去掉行注释与块注释，字符串内的注释符保留。"""
    out = []
    i, n = 0, len(src)
    in_str = None
    while i < n:
        ch = src[i]
        if in_str:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(src[i + 1])
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch in ('"', "'", "`"):
            in_str = ch
            out.append(ch)
            i += 1
            continue
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            while i < n and src[i] != "\n":
                i += 1
            continue
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            i += 2
            while i + 1 < n and not (src[i] == "*" and src[i + 1] == "/"):
                i += 1
            i += 2
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def match_paren(src: str, opening: int) -> int:
    """返回与 opening 处左括号配对的右括号下标。"""
    depth = 0
    in_str = None
    for i in range(opening, len(src)):
        ch = src[i]
        if in_str:
            if ch == "\\":
                continue
            if ch == in_str:
                in_str = None
            continue
        if ch in ('"', "'", "`"):
            in_str = ch
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return i
    return -1


def split_args(text: str) -> list[str]:
    """按顶层逗号切参数（跳过字符串与嵌套括号里的逗号）。"""
    parts, buf = [], []
    depth = 0
    in_str = None
    i = 0
    while i < len(text):
        ch = text[i]
        if in_str:
            buf.append(ch)
            if ch == "\\" and i + 1 < len(text):
                buf.append(text[i + 1])
                i += 2
                continue
            if ch == in_str:
                in_str = None
            i += 1
            continue
        if ch in ('"', "'", "`"):
            in_str = ch
            buf.append(ch)
        elif ch in "([":
            depth += 1
            buf.append(ch)
        elif ch in ")]":
            depth -= 1
            buf.append(ch)
        elif ch == "," and depth == 0:
            parts.append("".join(buf).strip())
            buf = []
        else:
            buf.append(ch)
        i += 1
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts


def call_args(src: str, name: str) -> list[list[str]]:
    """提取函数调用的参数列表（跳过 function 定义与注释）。"""
    clean = strip_comments(src)
    found = []
    for match in re.finditer(r"\b" + re.escape(name) + r"\s*\(", clean):
        prefix = clean[max(0, match.start() - 12):match.start()]
        if "function" in prefix:
            continue
        opening = clean.index("(", match.start())
        closing = match_paren(clean, opening)
        if closing < 0:
            continue
        found.append(split_args(clean[opening + 1:closing]))
    return found


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8") if path.is_file() else ""


def main() -> int:
    errors: list[str] = []
    scanned = 0

    pkg_text = read(PKG)
    try:
        pkg = json.loads(pkg_text) if pkg_text else {}
    except json.JSONDecodeError:
        pkg = {}
        errors.append("[pkg] package.json 不是合法 JSON")
    deps = dict(pkg.get("dependencies") or {})
    dev = dict(pkg.get("devDependencies") or {})
    scanned += 1
    if deps.get("@bluewhale/whale-auth") != "workspace:*":
        errors.append("[pkg] 必须依赖共享 @bluewhale/whale-auth (workspace:*)")
    if "vitest" not in dev:
        errors.append("[pkg] 缺少 vitest，语言设施无法单测")

    ui = strip_comments(read(UI_LANG))
    scanned += 1
    for token in ("detectUiLang", "saveUiLang", "subscribeUiLang"):
        if token not in ui:
            errors.append(f"[uiLang] 未复用共享语言能力 {token}")
    if "navigator" in ui:
        errors.append("[uiLang] 禁止读取 navigator.language（浏览器语言不等于业务语言）")
    for header in ("X-Lang", "Accept-Language"):
        if header not in ui:
            errors.append(f"[uiLang] languageHeaders 缺少 {header}")

    # 请求头：两处 GET 都必须带语言头
    for path, func, label in ((OVERVIEW, "fetchOverview", "overview"),
                              (SCREENPAGE, "getJson", "screenpage")):
        src = read(path)
        start = src.find(f"function {func}")
        if start < 0:
            start = src.find(f"{func}(")
        body = src[start:] if start >= 0 else ""
        scanned += 1
        if not body:
            errors.append(f"[{label}] 找不到 {func}，门禁失效")
        elif "...languageHeaders()" not in body:
            errors.append(f"[{label}] {func} 请求未注入 languageHeaders()")

    # 排版：所有调用点必须显式传 locale
    expectations = (
        (OVERVIEW, "formatValue", 3, "overview"),
        (OVERVIEW, "formatKpiValue", 2, "overview"),
        (OVERVIEW, "toGlyphMetrics", 2, "overview"),
        (SCREENPAGE, "formatValue", 3, "screenpage"),
        (SCREENPAGE, "formatKpiValue", 2, "screenpage"),
    )
    for path, name, min_args, label in expectations:
        calls = call_args(read(path), name)
        scanned += 1
        if not calls:
            errors.append(f"[{label}] 未扫描到 {name}() 调用，门禁失效")
        for args in calls:
            if len(args) < min_args:
                errors.append(f"[{label}] {name}({', '.join(args)}) 未传 locale")
                continue
            last = args[-1]
            if "currentLocale()" not in last and "locale" not in last:
                errors.append(f"[{label}] {name}({', '.join(args)}) 末参不是 locale")

    app = read(APP)
    scanned += 1
    for token in ('data-action="lang"', "languageButtonText(getUiLanguage())"):
        if token not in app:
            errors.append(f"[App] HUD 语言切换按钮缺少 {token}")

    city = strip_comments(read(CITY))
    scanned += 1
    for token in ("setUiLanguage(", "subscribeUiLanguage(", "hallOverview?.refresh()",
                  "screenPages()", "page.refresh()"):
        if token not in city:
            errors.append(f"[city] 语言切换刷新链路缺少 {token}")

    if errors:
        print(f"[FAIL] 蓝鲸城语言设施扫描 {scanned} 项，问题 {len(errors)} 处：")
        for item in errors[:30]:
            print("  " + item)
        return 1
    print(f"[PASS] 蓝鲸城语言设施扫描 {scanned} 项：共享偏好、请求语言头、"
          f"排版 locale、切换刷新链路齐备")
    return 0


if __name__ == "__main__":
    sys.exit(main())
