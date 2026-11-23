"""蓝鲸城（whale-world）前端语言设施门禁。

校验语言切换设施真正接到了数据链路上，避免"设施建了但界面仍是中文"静默通过：

1. 复用共享 @bluewhale/whale-auth 的偏好与广播，不自建 localStorage 键、不读浏览器语言；
2. **所有取展示数据的 GET 都走 worldApi**，语言头只在那一处注入（不再逐个函数抄）；
3. 所有 formatValue / formatKpiValue / toGlyphMetrics 调用都显式传 locale；
4. HUD 有切换按钮；切换后先就地重绘文案、再刷新概览与屏风页（不重建 3D/CSS3D）；
5. 屏风页自注册：city 不再手写页面清单，新增一坊不需要改两处；
6. 屏风页数据区的每条中文文案都在 screen-terms.ts 有英文词条，且译文不含中文。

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
WORLD_API = SRC / "worldApi.ts"
OVERVIEW = SRC / "overview.ts"
SCREENPAGE = SRC / "screenpage.ts"
SCREENPAGES = SRC / "screenpages.ts"
SCREEN_TERMS = SRC / "screen-terms.ts"
CITY = SRC / "city.ts"
APP = WORLD / "src/App.tsx"
PKG = WORLD / "package.json"

# 取展示数据的模块：必须走 worldGet，不许各自 fetch（漏语言头不会报错）
DISPLAY_DATA_FILES = (
    (OVERVIEW, "overview"),
    (SCREENPAGE, "screenpage"),
    (SRC / "orrery.ts", "orrery"),
    (SRC / "mapground.ts", "mapground"),
    (SRC / "metrics.ts", "metrics"),
)

CJK = re.compile(r"[\u4e00-\u9fff]")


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


def split_args(text: str) -> list:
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


def call_args(src: str, name: str) -> list:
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


def data_literals() -> list:
    """屏风页数据区（SCREEN_PAGES 之前的页常量）里的中文单引号字面量。"""
    src = strip_comments(read(SCREENPAGES))
    cut = src.find("export const SCREEN_PAGES")
    data = src[:cut] if cut > 0 else ""
    values = [m.group(1) for m in re.finditer(r"'([^']*)'", data)]
    return sorted({v for v in values if CJK.search(v)})


def term_entries() -> dict:
    """解析 screen-terms.ts 的 SCREEN_TERMS 键值对。"""
    src = read(SCREEN_TERMS)
    start = src.find("SCREEN_TERMS")
    end = src.find("};", start)
    if start < 0 or end < 0:
        return {}
    body = src[start:end]
    entries = {}
    for match in re.finditer(r"^\s*'([^']+)':\s*'([^']*)',\s*$", body, flags=re.M):
        entries[match.group(1)] = match.group(2)
    return entries


def main() -> int:
    errors = []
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

    # 统一请求出口：语言头只注入一次，其余模块不得自行 fetch
    api = strip_comments(read(WORLD_API))
    scanned += 1
    if "export async function worldGet" not in api:
        errors.append("[worldApi] 缺少统一 GET 出口 worldGet()")
    elif "...languageHeaders()" not in api:
        errors.append("[worldApi] worldGet 未注入 languageHeaders()")

    raw_fetchers = 0
    for path, label in DISPLAY_DATA_FILES:
        clean = strip_comments(read(path))
        scanned += 1
        if not clean:
            errors.append(f"[{label}] 文件缺失，门禁失效")
            continue
        if "worldGet(" not in clean:
            errors.append(f"[{label}] 未使用 worldGet()，绕过统一请求出口")
        if re.search(r"\bfetch\s*\(", clean):
            raw_fetchers += 1
            errors.append(f"[{label}] 仍存在裸 fetch()，会漏掉语言头")
    if raw_fetchers == 0:
        pass  # 期望值；下方零扫描校验保证确实扫到了文件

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
                  "relabelScreenPages()", "refreshScreenPages()"):
        if token not in city:
            errors.append(f"[city] 语言切换刷新链路缺少 {token}")
    # 页清单必须由 screenpage 自注册维护：city 里再出现逐页变量数组就是回退
    if re.search(r"const screenPages\s*=\s*\(\)", city):
        errors.append("[city] 仍在手写屏风页清单，应使用自注册的 relabel/refreshScreenPages")

    # 屏风页自注册
    sp = strip_comments(read(SCREENPAGE))
    scanned += 1
    for token in ("const LIVE_PAGES", "LIVE_PAGES.add(handle)", "LIVE_PAGES.delete(handle)",
                  "export function relabelScreenPages",
                  "export async function refreshScreenPages"):
        if token not in sp:
            errors.append(f"[screenpage] 自注册机制缺少 {token}")

    # 渲染层文案出口必须过 t()/tf()
    scanned += 1
    render_tokens = (
        "t(spec.title)",
        "t(column.label)",
        "t(field.label)",
        "t(item.label)",
        "t(spec.searchPlaceholder)",
        "tf('共 {total} 条 · 第 {page}/{pages} 页'",
    )
    for token in render_tokens:
        if token not in sp:
            errors.append(f"[screenpage] 渲染层文案未过 t()/tf(): {token}")

    # 词条覆盖：数据区中文必须都有英文，且译文不含中文
    literals = data_literals()
    entries = term_entries()
    scanned += 1
    if not literals or not entries:
        errors.append(f"[terms] 词条扫描为空（data={len(literals)}, terms={len(entries)}），门禁失效")
    else:
        missing = [item for item in literals if item not in entries]
        for item in missing[:20]:
            errors.append(f"[terms] 数据文案缺英文词条: {item}")
        chinese_en = [
            key for key in literals
            if key in entries and CJK.search(entries[key])
        ]
        for key in chinese_en[:10]:
            errors.append(f"[terms] 英文译文仍含中文: {key} -> {entries[key]}")

    if errors:
        print(f"[FAIL] 蓝鲸城语言设施扫描 {scanned} 项，问题 {len(errors)} 处：")
        for item in errors[:30]:
            print("  " + item)
        return 1
    print(f"[PASS] 蓝鲸城语言设施扫描 {scanned} 项：统一请求出口、排版 locale、"
          f"自注册页表、切换刷新链路、{len(literals)} 条数据文案词条齐备")
    return 0


if __name__ == "__main__":
    sys.exit(main())
