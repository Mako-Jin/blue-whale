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
CITY_TERMS_FILE = SRC / "city-terms.ts"
QUEST_TERMS_FILE = SRC / "quest-terms.ts"
QUESTS_FILE = SRC / "quests.ts"
NPC_FILE = SRC / "npc.ts"
NPCCHAT_FILE = SRC / "npcchat.ts"
CHARPANEL_FILE = SRC / "charpanel.ts"
SAYPANEL_FILE = SRC / "saypanel.ts"
DATAHALL_FILE = SRC / "datahall.ts"
GLYPHS_FILE = SRC / "glyphs.ts"
STAGESCREEN_FILE = SRC / "stagescreen.ts"
MAPGROUND_FILE = SRC / "mapground.ts"
SPEECH_FILE = SRC / "speech.ts"
NET_FILE = SRC / "net.ts"
SCREEN_FILE = SRC / "screen.ts"
LANDMARKS_FILE = SRC / "landmarks.ts"

# 屋内四件 + 实体牌面：文字大多烤在 canvas 纹理或 HTML 模板里，
# 切语言只能整块重画（relabel），所以既要查词条齐全，也要查重绘入口存在。
PANEL_FILES = (
    (CHARPANEL_FILE, "charpanel"),
    (SAYPANEL_FILE, "saypanel"),
    (DATAHALL_FILE, "datahall"),
    (GLYPHS_FILE, "glyphs"),
    (STAGESCREEN_FILE, "stagescreen"),
)
CITY = SRC / "city.ts"
# 屏风接线（31 块屏风的题头、正文、就地重绘入口）已抽到 city-screens.ts：
# 门禁必须跟着真源走，只扫 city.ts 会「扫不到屏风题头」而失效。
CITY_SCREENS = SRC / "city-screens.ts"
# 联机路人与城民名牌/台词已抽到 city-actors.ts（peer.name / item.peer.name /
# 台词过 ct(line) 都在这里），语言切换按钮在 city-topbar.ts（setUiLanguage 的
# 唯一调用点）。这两个文件也是切换链路的一部分，漏扫就是「扫不到接线」的假红。
CITY_ACTORS = SRC / "city-actors.ts"
CITY_TOP_BAR = SRC / "city-topbar.ts"
# 委托卡与追踪行已抽到 quest-view.ts：文案换语言后的就地重绘入口与
# 「动作标识不能用显示文案」这两条口径的真源在那里，门禁跟着真源走。
QUEST_VIEW = SRC / "quest-view.ts"
# 委托的头顶标记与追踪面板已抽到 quest-ui.ts：回执文案与就地重绘入口在后者，
# 与 city-screens.ts 同理，只扫 city.ts 会「扫不到委托文案」而静默失效。
QUEST_UI = SRC / "quest-ui.ts"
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


def parse_str_entries(body: str) -> dict:
    """解析 `KEY: '值'` / `KEY: "值"` 形式的字符串词表。

    <p>三种写法都必须认，否则「词条明明在、门禁说没有」：
    - 单引号值（手写常态）；
    - 双引号值——prettier 遇到撇号（`hall's`）会把整个串改成双引号；
    - 折行值——长译文被 prettier 折到下一行，按行锚定 `$` 会整条漏读。
    键同样两种：`'带点·或标点'` 与裸标识符（含中文）。</p>
    """
    pattern = re.compile(
        r"(?:'([^'\n]+)'|([A-Za-z_\u4e00-\u9fff][\w\u4e00-\u9fff]*))"
        r"\s*:\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")\s*,?"
    )
    entries = {}
    for match in pattern.finditer(body):
        key = match.group(1) or match.group(2)
        entries[key] = match.group(3) if match.group(3) is not None else match.group(4)
    return entries


def term_entries() -> dict:
    """解析 screen-terms.ts 的 SCREEN_TERMS 键值对。"""
    src = read(SCREEN_TERMS)
    start = src.find("SCREEN_TERMS")
    end = src.find("};", start)
    if start < 0 or end < 0:
        return {}
    return parse_str_entries(src[start:end])


def layout_data() -> dict:
    """读 city-layout.json（节点表是城名的唯一数据源）。"""
    path = SRC / "city-layout.json"
    if not path.is_file():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return {}


def layout_node_keys() -> list:
    """布局里全部 nodeKey。"""
    return [node.get("nodeKey", "") for node in layout_data().get("buildings") or []]


def layout_name_index(labels: dict) -> dict:
    """中文殿名 → 英文殿名（布局名 + 题头历史变体）。"""
    index = {}
    names = {
        node.get("nodeKey", ""): node.get("name", "")
        for node in layout_data().get("buildings") or []
    }
    for key, label in labels.items():
        zh = names.get(key)
        if zh:
            index[zh] = label["name"]
        for alias in label["alias"]:
            index[alias] = label["name"]
    return index


def city_terms() -> tuple:
    """解析 city-terms.ts：节点英文名、固定词表、导览讲解词。"""
    src = read(CITY_TERMS_FILE)
    labels = {}
    start = src.find("CITY_NODE_LABELS")
    end = src.find("};", start)
    if start >= 0 and end > start:
        for match in re.finditer(r"'([\w-]+)':\s*\{([^}]*)\}", src[start:end]):
            body = match.group(2)
            name = re.search(r"name:\s*'([^']*)'", body)
            sub = re.search(r"sub:\s*'([^']*)'", body)
            alias = re.search(r"alias:\s*\[([^\]]*)\]", body)
            labels[match.group(1)] = {
                "name": name.group(1) if name else "",
                "sub": sub.group(1) if sub else "",
                "alias": re.findall(r"'([^']*)'", alias.group(1)) if alias else [],
            }

    def entries_of(const_name: str) -> dict:
        block_start = src.find(const_name)
        if block_start < 0:
            return {}
        block_end = src.find("};", block_start)
        body = src[block_start:block_end if block_end > 0 else len(src)]
        return parse_str_entries(body)

    terms = entries_of("CITY_TERMS")
    templates = entries_of("CITY_TEMPLATES")
    terms.update(templates)
    guide = entries_of("GUIDE_LINES_EN")
    return labels, terms, guide


def const_entries(path: Path, const_name: str) -> dict:
    """解析一个 `const XXX: Record<string, string> = {...}` 词表（键可为带引号或裸标识符）。"""
    src = read(path)
    start = src.find(const_name)
    if start < 0:
        return {}
    end = src.find("\n};", start)
    body = src[start:end if end > 0 else len(src)]
    return parse_str_entries(body)


def quest_entries() -> tuple:
    """委托词表：固定词 + 模板（模板单独返回，供占位符校验用）。"""
    terms = const_entries(QUEST_TERMS_FILE, "QUEST_TERMS")
    templates = const_entries(QUEST_TERMS_FILE, "QUEST_TEMPLATES")
    return terms, templates


def chinese_literals(path: Path) -> set:
    """文件里的中文单引号字面量（已剥注释）。"""
    src = strip_comments(read(path))
    return {v for v in re.findall(r"'((?:[^'\\]|\\.)*)'", src) if CJK.search(v)}


def unguarded_literals(path: Path) -> set:
    """中文单引号字面量，且**没有**紧跟在 ct( / ctf( 之后。

    <p>「中文原文即键」有个副作用：渲染点上的裸中文往往也是词表的键
    （「收起」既是 key 又是它自己的译文），光比对"在不在词表里"抓不到
    "忘了包 ct()"——所以这里查的是**位置**：中文必须作为 ct/ctf 的第一个实参出现。</p>
    """
    src = strip_comments(read(path))
    bad = set()
    for match in re.finditer(r"'((?:[^'\\]|\\.)*)'", src):
        text = match.group(1)
        if not CJK.search(text):
            continue
        head = src[max(0, match.start() - 12):match.start()].rstrip()
        if head.endswith("ct(") or head.endswith("ctf("):
            continue
        bad.add(text)
    return bad


def npc_display_texts() -> set:
    """城民对外文案：姓名 / 身份 / 驻守地 / 开场白 / 台词池。

    <p>刻意只取这几个字段：`brief` 是喂给模型的职责说明，属于提示词，
    不随界面语言变——把它算进"必须翻译"会逼着把提示词也译掉。</p>
    """
    src = strip_comments(read(NPC_FILE))
    texts = set(re.findall(r"\b(?:name|role|place|greeting):\s*'((?:[^'\\]|\\.)*)'", src))
    # lines 池：`lines: [...]` 里每句都是走近时的嘟囔，必须逐句有英文。
    # 早先这里写成 `lines://s*//[...]`（转义丢了反斜杠），条件永远不成立：
    # 门禁只查了姓名/身份/驻地，57 条台词在英文界面一直是中文。
    for match in re.finditer(r"\blines:\s*\[(.*?)\]", src, flags=re.S):
        texts.update(re.findall(r"'((?:[^'\\]|\\.)*)'", match.group(1)))
    return {text for text in texts if CJK.search(text)}


def city_source() -> str:
    """城市源码真源：city.ts + 抽出的 city-screens.ts / quest-ui.ts / city-actors.ts /
    city-topbar.ts（联机名牌、切换按钮都在后两者）。"""
    return (
        strip_comments(read(CITY))
        + "\n" + strip_comments(read(CITY_SCREENS))
        + "\n" + strip_comments(read(QUEST_UI))
        + "\n" + strip_comments(read(CITY_ACTORS))
        + "\n" + strip_comments(read(CITY_TOP_BAR))
    )


def screen_titles() -> list:
    """屏风规格的 title / subtitle 字面量（含中文的才算）。"""
    src = city_source()
    values = re.findall(r"\b(?:title|subtitle):\s*'([^']*)'", src)
    return sorted({value for value in values if CJK.search(value)})


def guide_stop_keys() -> list:
    """guide.ts 的 GUIDE_LINES 登记的 nodeKey。"""
    src = strip_comments(read(SRC / "guide.ts"))
    start = src.find("GUIDE_LINES")
    end = src.find("};", start)
    if start < 0 or end < 0:
        return []
    return re.findall(r"^\s*'([\w-]+)':", src[start:end], flags=re.M)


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
    # 按钮文案必须由"当前语言"驱动：直接读一次 getUiLanguage 也行，
    # 但接了订阅后读的是订阅来的 language，两种写法都接受，缺按钮才判失败。
    if 'data-action="lang"' not in app:
        errors.append("[App] HUD 语言切换按钮缺少 data-action=\"lang\"")
    if "languageButtonText(" not in app:
        errors.append("[App] HUD 语言切换按钮没有 languageButtonText() 文案")

    # 浏览器标签页标题：静态 index.html 只能是语言中立的品牌串，真正的语言化在
    # 独立启动分支里做——嵌入基座时改 document.title 会把整个后台的标签名换掉
    scanned += 1
    entry = strip_comments(read(SRC.parent / "main.tsx"))
    if "document.title" not in entry or "ct('蓝鲸城')" not in entry:
        errors.append("[main] 独立页标题未接入词表（英文界面标签页仍是中文）")
    if "__POWERED_BY_QIANKUN__" not in entry:
        errors.append("[main] 标题同步缺少独立/嵌入判定，嵌入基座时会覆盖后台标题")
    scanned += 1
    html = read(SRC.parent.parent / "index.html")
    title = re.search(r"<title>([^<]*)</title>", html)
    if not title:
        errors.append("[index.html] 缺少 <title>，门禁失效")
    elif CJK.search(title.group(1)):
        errors.append(f"[index.html] 静态标题含中文（首屏会闪中文）: {title.group(1)}")

    city = city_source()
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
        # 概览区的动态字段：后端正常已本地化，但调试注入的演示快照与新服务会送中文上来。
        # t() 对英文是恒等映射，所以这里统一过一遍既兜底又不会二次翻译。
        "t(kpi.label)",
        "t(kpi.hint)",
        "t(chart.title)",
        "t(category)",
        "t(item.name)",
        "t(link.label)",
        "t('陈旧')",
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

    # ---- 城本体文案（city-terms）：殿名按 nodeKey 覆盖、题头逐段可解析、导览词齐全 ----
    labels, city_entries, guide_en = city_terms()
    scanned += 1
    if not labels or not city_entries or not guide_en:
        errors.append(
            f"[city] 城名词表解析为空（labels={len(labels)}, terms={len(city_entries)}, "
            f"guide={len(guide_en)}），门禁失效"
        )
    else:
        node_keys = layout_node_keys()
        scanned += 1
        if not node_keys:
            errors.append("[city] city-layout.json 没读到节点，门禁失效")
        missing_nodes = [key for key in node_keys if key not in labels]
        for key in missing_nodes[:10]:
            errors.append(f"[city] 节点缺英文名: {key}")
        extra_nodes = [key for key in labels if key not in node_keys]
        for key in extra_nodes[:10]:
            errors.append(f"[city] 词表里有布局数据没有的节点: {key}")
        for key, label in labels.items():
            if not label["name"].strip() or not label["sub"].strip():
                errors.append(f"[city] 节点英文名/副题为空: {key}")
            if CJK.search(label["name"]) or CJK.search(label["sub"]):
                errors.append(f"[city] 节点英文里仍含中文: {key}")

        # 屏风题头：`殿名 · 页名` 逐段必须能解析到英文
        titles = screen_titles()
        scanned += 1
        if not titles:
            errors.append("[city] 没扫到屏风题头，门禁失效")
        name_index = layout_name_index(labels)
        unresolved = []
        for text in titles:
            for part in text.split(" · "):
                part = part.strip()
                if not part or not CJK.search(part):
                    continue
                if part in city_entries or part in name_index or part in entries:
                    continue
                unresolved.append(f"{text} -> {part}")
        for item in unresolved[:15]:
            errors.append(f"[city] 题头片段缺英文词条: {item}")

        # 导览讲解词：guide.ts 里登记的每一站都必须有英文
        scanned += 1
        guide_keys = guide_stop_keys()
        if not guide_keys:
            errors.append("[guide] 没扫到导览站点，门禁失效")
        for key in guide_keys:
            if key not in guide_en:
                errors.append(f"[city] 导览讲解词缺英文: {key}")

    # ---- 城民往来：委托 / 城民身份与台词 / 问话面板，所有中文都必须有译文 ----
    # 这三处是"最短路径上的长句"：进屋第一句话、托付的整段、面板的按钮，
    # 漏一句就是整屏中文里夹一段英文，比全中文更显眼。
    q_terms, q_templates = quest_entries()
    scanned += 1
    if not q_terms or not q_templates:
        errors.append(
            f"[quest] 委托词表解析为空（terms={len(q_terms)}, templates={len(q_templates)}），门禁失效"
        )
    else:
        quest_texts = chinese_literals(QUESTS_FILE)
        scanned += 1
        if not quest_texts:
            errors.append("[quest] quests.ts 没扫到中文文案，门禁失效")
        for text in sorted(quest_texts):
            if text not in q_terms:
                errors.append(f"[quest] 委托文案缺英文: {text}")
        for key, value in {**q_terms, **q_templates}.items():
            if not value.strip():
                errors.append(f"[quest] 委托译文为空: {key}")
            if CJK.search(value):
                errors.append(f"[quest] 委托英文仍含中文: {key}")
        holes = lambda text: sorted(re.findall(r"\{(\w+)\}", text))
        for key, value in q_templates.items():
            if holes(key) != holes(value):
                errors.append(f"[quest] 模板占位符两侧不一致: {key} -> {value}")

        npc_texts = npc_display_texts()
        scanned += 1
        if not npc_texts:
            errors.append("[npc] npc.ts 没扫到城民文案，门禁失效")
        for text in sorted(npc_texts):
            if text not in city_entries:
                errors.append(f"[npc] 城民文案缺英文: {text}")

        chat_texts = chinese_literals(NPCCHAT_FILE)
        scanned += 1
        if not chat_texts:
            errors.append("[npcchat] 没扫到中文文案，门禁失效")
        known = set(city_entries) | set(q_terms) | set(q_templates)
        for text in sorted(chat_texts):
            if text not in known:
                errors.append(f"[npcchat] 面板文案缺英文: {text}")
        # 词表里有还不够：渲染点上没包 ct() 的中文照样印出中文
        for text in sorted(unguarded_literals(NPCCHAT_FILE)):
            errors.append(f"[npcchat] 中文未过 ct()/ctf(): {text}")

    # 委托/城民的接线点：文案换语言后必须就地重绘，动作标识不能是显示文案
    scanned += 1
    for token in ("paintNpcLabels()", "npcChat?.relabel()"):
        if token not in city:
            errors.append(f"[city] 城民往来未接词表: {token}")
    quest_ui = strip_comments(read(QUEST_UI))
    scanned += 1
    for token in ("ctf('委托可回禀 · {title}'", "paintMarks()", "renderHud()"):
        if token not in quest_ui:
            errors.append(f"[quest-ui] 委托接线未接词表: {token}")
    quest_view = strip_comments(read(QUEST_VIEW))
    scanned += 1
    for token in ("ct(item.quest.title)", "ctf('还差 {dist} 米'", "actionId: 'accept'",
                  "ct('回去向委托人复命')"):
        if token not in quest_view:
            errors.append(f"[quest-view] 委托卡片未接词表: {token}")
    chat_src = strip_comments(read(NPCCHAT_FILE))
    scanned += 1
    for token in ("ct(next.name)", "ctf('问{name}一句…'", "card.actionId",
                  "reasonText(brain.reason)", "relabel,"):
        if token not in chat_src:
            errors.append(f"[npcchat] 面板未接词表: {token}")

    # ---- 屋内四件与实体牌面：录名入城 / 同城喊话 / 数据厅 / 殿前牌坊 / 影戏院 ----
    # 这一层的文字比屏风页更"沉"：要么烤进 CanvasTexture（数据厅、牌坊、幕布），
    # 要么写在建面板时的 innerHTML 里。漏一处就是面板里夹着一行中文，且不会报错。
    panel_known = (
        set(city_entries) | set(q_terms) | set(q_templates) | set(entries)
        | set(const_entries(SCREEN_TERMS, "SCREEN_TEMPLATES"))
    )
    # '万'/'亿' 是 parseValue 的数字后缀，不是界面文案——译了反而解析不出数值
    parse_only = {"万", "亿"}
    for path, label in PANEL_FILES:
        texts = chinese_literals(path)
        scanned += 1
        if not texts:
            errors.append(f"[{label}] 没扫到中文文案，门禁失效")
        for text in sorted(texts - parse_only):
            if text not in panel_known:
                errors.append(f"[{label}] 文案缺英文: {text}")

    # 每件都要有重绘入口，并在 city 的切换链路里被调到
    for path, label, anchor in (
        (CHARPANEL_FILE, "charpanel", "relabel: applyLabels"),
        (SAYPANEL_FILE, "saypanel", "relabel: applyLabels"),
        (DATAHALL_FILE, "datahall", "relabel() {"),
        (GLYPHS_FILE, "glyphs", "relabel() {"),
    ):
        src = strip_comments(read(path))
        scanned += 1
        if anchor not in src:
            errors.append(f"[{label}] 缺少语言重绘入口 {anchor}")
    scanned += 1
    for token in ("charPanel?.relabel()", "sayPanel?.relabel()",
                  "dataHall?.relabel()", "glyphs.relabel()"):
        if token not in city:
            errors.append(f"[city] 切换链路缺少 {token}")

    # 渲染点必须真的过 ct/ctf：光有词条不够（裸中文在词表里也是它自己的 key）
    char_src = strip_comments(read(CHARPANEL_FILE))
    scanned += 1
    for token in ("ct(el.dataset.cpText", "ctf('已取色：肤 {skin} · 衣 {robe}'",
                  "ct(params.name)"):
        if token not in char_src:
            errors.append(f"[charpanel] 文案未过 ct()/ctf(): {token}")
    say_src = strip_comments(read(SAYPANEL_FILE))
    scanned += 1
    for token in ("ct(PRESETS[i])", "btn.textContent = ct(PRESETS[i])"):
        if token not in say_src:
            errors.append(f"[saypanel] 预设短语未过 ct(): {token}")
    hall_src = strip_comments(read(DATAHALL_FILE))
    scanned += 1
    for token in ("ct(STATE_LABEL[hall.state])", "ct('上一厅')", "ctf('{count} 次采样'"):
        if token not in hall_src:
            errors.append(f"[datahall] 牌面文案未过 ct()/ctf(): {token}")
    glyph_src = strip_comments(read(GLYPHS_FILE))
    scanned += 1
    for token in ("ct(palace.name)", "ct(STATE_LABEL[state])"):
        if token not in glyph_src:
            errors.append(f"[glyphs] 牌面文案未过 ct(): {token}")
    stage_src = strip_comments(read(STAGESCREEN_FILE))
    scanned += 1
    if "ct(SHOWS[" not in stage_src:
        errors.append("[stagescreen] 片名未过 ct()")

    # ---- 环境与联机层：地面舆图 / 喊话气泡 / 假路人 / 屏风脚注 / 语言按钮 / 默认名 ----
    # 这一层最容易被漏：舆图是画布烤字、气泡是瞬时 DOM，扫不到就是一行中文贴在
    # 英文界面上；假路人的名字是系统起的，不翻就像英文界面里站着四个中文名。
    layer_files = (
        (MAPGROUND_FILE, "mapground", set()),
        (SPEECH_FILE, "speech", set()),
        (NET_FILE, "net", {"[world] 服务端拒绝帧"}),
        (LANDMARKS_FILE, "landmarks", set()),
        # KPI 标签与口径说明不画在面板上，而是烤进牌坊与数据厅的画布纹理：
        # 漏一条就是英文界面的牌坊上写着「营收」「待我审批」
        (SRC / "metrics.ts", "metrics", set()),
        (OVERVIEW, "overview", set()),
    )
    # 屏风模板表也要算进来：'刷新于 {time}' 这类说明由 tf() 渲染，走的是 SCREEN_TEMPLATES
    screen_templates = const_entries(SCREEN_TERMS, "SCREEN_TEMPLATES")
    layer_known = (
        set(city_entries) | set(q_terms) | set(q_templates) | set(entries) | set(screen_templates)
    )
    for path, label, allow in layer_files:
        texts = chinese_literals(path)
        scanned += 1
        if not texts:
            errors.append(f"[{label}] 没扫到中文文案，门禁失效")
        for text in sorted(texts - allow - parse_only):
            if text not in layer_known:
                errors.append(f"[{label}] 文案缺英文: {text}")

    scanned += 1
    for path, label, tokens in (
        (MAPGROUND_FILE, "mapground",
         ("ct('舆图司 · 疆界图')", "ctf('共 {count} 围 · 按真实经纬度缩绘'", "ct('北')",
          "relabel(): void {")),
        (SPEECH_FILE, "speech", ("ct('我')", "ct(message.name)")),
        (NET_FILE, "net", ("ct(LOCAL_SAY_LINES[",)),
        (SCREEN_FILE, "screen",
         ("t('退出屏风 · 内容可滚动')", "t('或点击进入')", "t('尚未接入')")),
    ):
        src = strip_comments(read(path))
        for token in tokens:
            if token not in src:
                errors.append(f"[{label}] 渲染点未接词表: {token}")

    # 牌面数字的进位口径：中文万/亿、英文 K/M/B——`13.6万` 在英文界面上是纯中文残留
    scanned += 1
    metrics_src = strip_comments(read(SRC / "metrics.ts"))
    if "getUiLanguage() === 'en-US'" not in metrics_src:
        errors.append("[metrics] 牌面数字未按语言进位，英文界面会出现「13.6万」")

    scanned += 1
    hall_paint = strip_comments(read(DATAHALL_FILE))
    if "function fillFit(" not in hall_paint or "fillFit(ctx, ct(name)" not in hall_paint:
        errors.append("[datahall] 匾额未按可用宽度自适应字号，英文殿名会被截成「Minist」")

    # 词表兜底：城界面也要能查到屏风页的状态词（'无此殿凭据' 在舆图与屏风页共用）
    scanned += 1
    if "SCREEN_TERMS[text]" not in strip_comments(read(CITY_TERMS_FILE)):
        errors.append("[city] ct() 未兜底到屏风词表，舆图状态词会漏翻")

    scanned += 1
    for token in ("ct(peer.name)", "ct(item.peer.name)", "yutuGround?.relabel()",
                  "ct(line)", "ct(n.def.name)"):
        if token not in city:
            errors.append(f"[city] 名牌/台词/舆图未接词表或重绘: {token}")

    # 模板占位符两侧必须一致：写错一个 {name} 就是整句露一个生占位符
    scanned += 1
    city_templates = const_entries(CITY_TERMS_FILE, "CITY_TEMPLATES")
    if not city_templates:
        errors.append("[city] CITY_TEMPLATES 解析为空，门禁失效")
    for key, value in city_templates.items():
        if sorted(re.findall(r"\{(\w+)\}", key)) != sorted(re.findall(r"\{(\w+)\}", value)):
            errors.append(f"[city] 模板占位符两侧不一致: {key} -> {value}")

    # 切换链路：题头 / 城名 / 导览 / 工具栏 / 城图必须就地重绘，且不重建场景
    scanned += 1
    for token in ("relabelTitles(ct)", "portalLabels.relabel(", "relabelGuideStops()",
                  "refreshToolbarLabels()", "minimap.redraw()",
                  "relabelBody: renderNoticeBody", "paintNpcLabels()", "peerActors.paint()",
                  "questUi.renderHud()", "yutuGround?.relabel()"):
        if token not in city:
            errors.append(f"[city] 语言切换缺少就地重绘: {token}")

    app = read(APP)
    scanned += 1
    for token in ("ct('录名入城 · C')", "subscribeUiLanguage", "languageButtonText(language)",
                  "ct('鲸')", "ct(language === 'en-US' ? '切换到中文' : '切换到英文')"):
        if token not in app:
            errors.append(f"[App] 静态 HUD 文案未接词表: {token}")
    # 四块状态牌子必须留空交给 city.ts：React 持有文案会在切语言时刷回旧值
    for action in ("weather", "season", "speed", "sound"):
        if f'<button data-action="{action}" type="button" />' not in app:
            errors.append(f"[App] 动态牌子 data-action={action} 必须留空（由 city.ts 填）")

    if errors:
        print(f"[FAIL] 蓝鲸城语言设施扫描 {scanned} 项，问题 {len(errors)} 处：")
        for item in errors[:30]:
            print("  " + item)
        return 1
    print(f"[PASS] 蓝鲸城语言设施扫描 {scanned} 项：统一请求出口、排版 locale、"
          f"自注册页表、切换刷新链路、{len(literals)} 条数据文案词条、"
          f"{len(labels)} 座殿坊 + {len(titles)} 条题头 + {len(guide_en)} 段导览词、"
          f"{len(q_terms)} 条委托词 + {len(q_templates)} 条委托模板、"
          f"{len(npc_texts)} 条城民文案、{len(PANEL_FILES)} 处屋内面板（含重绘入口）齐备")
    return 0


if __name__ == "__main__":
    sys.exit(main())
