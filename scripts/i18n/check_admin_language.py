"""后台管理（admin）前端语言门禁。

用户页与角色页长期把中文写死在列头、表单标签、toast 与校验提示里——词典早就建好了，
但这两页从没接进去，英文界面下满屏中文。这一层最难靠人眼查：页面多、弹窗多、
错误分支多，翻一遍要点几十个按钮。

校验四件事：

1. **界面文案必须走词典**：`src` 下（除 `i18n/` 与测试）不得出现中文字面量，
   字符串、模板串、JSX 文本三类都要扫；一处不落才算过；
2. **非组件模块也有出口**：API 层拿不到 hook，必须用 `i18n/t.ts` 的 `tt()`
   现读语言，防止"API 抛中文 Error 直接在界面上弹出来"；
3. **中英键集合必须一致**：`defineMessages` 的类型只在 tsc 下拦得住，
   这里再按文本核一遍；英文值不得含中文；
4. **词典聚合不漏模块**：新增 `messages/xxx.ts` 却忘了在 `index.ts` 注册，
   运行期会静默回落中文——扫描对象为 0 同样判失败。

用法：python scripts/i18n/check_admin_language.py
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ADMIN = ROOT / "whale-frontend/admin"
SRC = ADMIN / "src"
I18N = SRC / "i18n"
MESSAGES = I18N / "messages"
UI_LIB = ROOT / "whale-frontend/elemental/whale-ui/src"
UI_LIB_LOCALE = UI_LIB / "locale"

# 共享 i18n 包：Provider / hook / 语言读写的唯一实现。27 个 2D 子应用都从这里取，
# 各写一份就会出现语言键、持久化键、广播事件三处漂移
SHARED_I18N = ROOT / "whale-frontend/shared-packages/whale-common-i18n"
SHARED_I18N_PKG = "@bluewhale/whale-common-i18n"

CJK = re.compile(r"[\u4e00-\u9fff]")

# 英文译文里允许保留中文的键：语言自称。切换器上「中文」在任何语言下都写「中文」——
# 译成 "Chinese" 反而让中文用户认不出自己的语言（与蓝鲸城语言按钮同口径）。
EN_ENDONYMS = {"language.zh-CN"}


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def strip_comments(text: str) -> str:
    """剥掉块注释与行注释，保留换行以便报行号。"""
    text = re.sub(r"/\*[\s\S]*?\*/", lambda m: "\n" * m.group(0).count("\n"), text)
    # `https://` 里的 `//` 不是注释
    return re.sub(r"(?<!:)//[^\n]*", "", text)


def ui_files():
    """需要被检查的界面文件：排除词典本身、测试与测试工具。"""
    for path in sorted(SRC.rglob("*")):
        if path.suffix not in (".ts", ".tsx"):
            continue
        rel = path.relative_to(SRC).as_posix()
        if rel.startswith("i18n/") or rel.startswith("test/") or ".test." in rel:
            continue
        yield path, rel


def chinese_lines(root: Path, skip_dirs=()):
    """逐行扫描：剥注释后仍有中文即为写死文案。

    <p>按行而不是按"引号配对"扫，是因为 JSX 文本会跨行：

    <pre>{@code
    <Button>
      查询
    </Button>
    }</pre>

    正则在单行内永远抓不到这种写法，而行级扫描天然覆盖——组件库最早漏掉的就是这类。</p>
    """
    hits = []
    for path in sorted(root.rglob("*")):
        if path.suffix not in (".ts", ".tsx") or ".test." in path.name:
            continue
        rel = path.relative_to(root).as_posix()
        if any(rel.startswith(d) for d in skip_dirs):
            continue
        src = strip_comments(read(path))
        for number, line in enumerate(src.splitlines(), 1):
            if CJK.search(line):
                hits.append((rel, number, line.strip()))
    return hits


def message_blocks(path: Path):
    """把 defineMessages(zh, en) 拆成两个对象文本。"""
    src = read(path)
    start = src.find("defineMessages(")
    if start < 0:
        return None, None
    split = src.find("\n  },\n  {", start)
    if split < 0:
        return None, None
    end = src.find("\n  },\n);", split)
    if end < 0:
        return None, None
    return src[start:split], src[split:end]


def keys_of(block: str):
    return set(re.findall(r"'([\w.\-]+)':", block))


def main() -> int:
    errors = []
    scanned = 0

    # 路径写错时别抛栈：直接判失败并说清缺哪个目录，否则 CI 里看起来像脚本崩了
    for label, path in (("界面源码", SRC), ("文案词典", MESSAGES)):
        if not path.is_dir():
            print(f"[FAIL] 找不到{label}目录：{path}")
            return 1

    # ---- 1. 界面文案不得写死中文（后台页面） ----
    file_count = len(list(ui_files()))
    scanned += 1
    if file_count == 0:
        errors.append("[scan] 没有扫到任何界面文件，门禁失效（路径写错了？）")
    for rel, line, text in chinese_lines(SRC, skip_dirs=("i18n/", "test/")):
        errors.append(f"[{rel}:{line}] 界面文案写死中文，应走 t(): {text[:60]}")

    # ---- 1b. 共享组件库的骨架文案（查询 / 共 N 条 / 操作 …） ----
    # 这层不归页面管：页面全接进词典，组件库写死中文照样在英文界面露出来
    scanned += 1
    lib_hits = chinese_lines(UI_LIB, skip_dirs=("locale/",))
    if not UI_LIB.is_dir():
        errors.append(f"[whale-ui] 找不到组件库目录：{UI_LIB}")
    for rel, line, text in lib_hits:
        errors.append(f"[whale-ui/{rel}:{line}] 组件文案写死中文，应走 chromeText(): {text[:60]}")

    # ---- 2. 非组件模块必须有 tt() 出口 ----
    entry = I18N / "t.ts"
    scanned += 1
    if not entry.exists():
        errors.append("[t.ts] 缺少非组件模块的翻译出口 i18n/t.ts")
    else:
        body = strip_comments(read(entry))
        # 现读语言有两条合法实现：共享包 createTranslator，或手写 detectLanguage() + translate()
        reads_now = "createTranslator(" in body or (
            "detectLanguage()" in body and "translate(" in body
        )
        if not reads_now:
            errors.append("[t.ts] tt() 未按当前语言现读，API 层弹窗会冻在初始语言")
        if not re.search(r"export (const|function) tt\b", body):
            errors.append("[t.ts] 缺少导出的 tt()")
        if "createTranslator(" in body and SHARED_I18N_PKG not in body:
            errors.append("[t.ts] createTranslator 必须来自共享包 @bluewhale/whale-common-i18n")

    # ---- 2b. 机制只在共享包里：应用层不许再写一份 Provider / 语言读写 ----
    # 这条挡的是"迁移完又把实现抄回来"——抄回来的代价是两个 localStorage 键、
    # 两套广播事件，基座切了语言本应用不跟，而且门禁其他项都还是绿的
    scanned += 1
    shared_pkg = SHARED_I18N / "src/createI18n.tsx"
    if not shared_pkg.exists():
        errors.append(f"[shared-i18n] 找不到共享 i18n 包实现：{shared_pkg}")
    else:
        provider = I18N / "index.tsx"
        if not provider.exists():
            errors.append("[i18n] 缺少 i18n/index.tsx")
        else:
            body = strip_comments(read(provider))
            if "createI18n(" not in body:
                errors.append("[i18n] index.tsx 未使用共享包 createI18n，又在自建 Provider")
            if "createContext(" in body or "localStorage" in body:
                errors.append("[i18n] index.tsx 出现 createContext / localStorage，语言机制应只在共享包")
        for name in ("createContext(", "localStorage.setItem"):
            for path in sorted(I18N.glob("*.ts*")):
                if path.name == "index.tsx" or ".test." in path.name:
                    continue
                if name in strip_comments(read(path)):
                    rel = path.relative_to(I18N).as_posix()
                    errors.append(f"[i18n/{rel}] 出现 {name}，语言机制应只在共享包")

    scanned += 1
    chrome = UI_LIB_LOCALE / "chrome.ts"
    if not chrome.exists():
        errors.append("[whale-ui] 缺少 locale/chrome.ts，组件骨架文案没有语言出口")
    else:
        body = strip_comments(read(chrome))
        if "detectUiLang()" not in body:
            errors.append("[whale-ui] chromeText 未复用共享语言偏好（禁止自读 navigator.language）")
        if "chromeText(" not in body:
            errors.append("[whale-ui] locale/chrome.ts 缺少 chromeText 导出")

    scanned += 1
    tt_users = 0
    for path, rel in ui_files():
        if "from '../i18n/t'" in read(path) or "from '../../i18n/t'" in read(path):
            tt_users += 1
    if tt_users == 0:
        errors.append("[api] 没有任何非组件模块使用 tt()，API 错误仍会抛中文")

    # ---- 3. 中英键集合一致、英文值不含中文 ----
    modules = [p for p in sorted(MESSAGES.glob("*.ts")) if p.name not in ("types.ts", "index.ts")]
    scanned += 1
    if not modules:
        errors.append("[messages] 没扫到任何文案模块，门禁失效")
    for path in modules:
        zh, en = message_blocks(path)
        rel = path.relative_to(I18N).as_posix()
        if zh is None or en is None:
            errors.append(f"[{rel}] 无法解析 defineMessages(zh, en) 两段，门禁失效")
            continue
        zh_keys, en_keys = keys_of(zh), keys_of(en)
        if not zh_keys:
            errors.append(f"[{rel}] 中文段没有解析到键，门禁失效")
        for key in sorted(zh_keys - en_keys):
            errors.append(f"[{rel}] 英文缺键: {key}")
        for key in sorted(en_keys - zh_keys):
            errors.append(f"[{rel}] 英文多出键（中文段没有）: {key}")
        for key, value in re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", en):
            if key in EN_ENDONYMS:
                continue
            if CJK.search(value):
                errors.append(f"[{rel}] 英文译文仍含中文: {key} -> {value[:40]}")
        # 占位符两侧必须一致，漏一个 {status} 就是界面上露出生占位符
        zh_map = dict(re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", zh))
        en_map = dict(re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", en))
        for key in sorted(set(zh_map) & set(en_map)):
            zh_slots = sorted(re.findall(r"\{(\w+)\}", zh_map[key]))
            en_slots = sorted(re.findall(r"\{(\w+)\}", en_map[key]))
            if zh_slots != en_slots:
                errors.append(f"[{rel}] 占位符两侧不一致: {key} {zh_slots} -> {en_slots}")

    # ---- 4. 词典聚合不漏模块 ----
    index = strip_comments(read(MESSAGES / "index.ts"))
    scanned += 1
    for path in modules:
        ident = re.sub(r"\.ts$", "", path.name) + "Messages"
        # 必须查"展开进字典"，只查 import 会被 import 行骗过：
        # 模块导入了却没 ...xxxMessages.zh / .en，运行期就静默回落中文
        if f"...{ident}.zh" not in index or f"...{ident}.en" not in index:
            errors.append(f"[index.ts] 文案模块未展开进字典: {path.name} -> {ident}")

    if errors:
        print(f"[FAIL] 后台管理语言门禁扫描 {scanned} 项，问题 {len(errors)} 处：")
        for item in errors[:40]:
            print(f"  {item}")
        if len(errors) > 40:
            print(f"  ... 另 {len(errors) - 40} 处")
        return 1

    print(
        f"[PASS] 后台管理语言门禁扫描 {scanned} 项："
        f"{file_count} 个界面文件与组件库 0 处写死中文、{len(modules)} 个文案模块中英键一一对应、"
        f"{tt_users} 处非组件模块走 tt()"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
