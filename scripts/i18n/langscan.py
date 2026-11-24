"""前端语言门禁的共用扫描器。

`admin` 与 27 个 2D 业务子应用（`whale-frontend/platform-apps/*`）用的是同一套结构：
`i18n/messages/xxx.ts` 里的 `defineMessages(zh, en)` → `messages/index.ts` 聚合 →
`i18n/t.ts` 现读语言出口 → 共享包 `createI18n()` 出的 Provider。

结构相同，规则就必须只有一份。三个门禁脚本各写一遍正则，规则迟早漂移，
而漂移的那一侧正好是漏网的那一侧——所以扫描逻辑全放这里，脚本只管
「扫哪个目录」和「额度是多少」。

一条口径说明：**只扫剥掉注释后的行**。注释里的中文是给人读的说明，
把它算成「写死文案」只会逼着大家把注释改成英文，反而降低可维护性。
"""

import re
from pathlib import Path

CJK = re.compile(r"[\u4e00-\u9fff]")

# 非组件模块的 tt 出口引用。src 根模块写 './i18n/t'，pages / components / api 写
# '../i18n/t' 或更深，三种写法是同一件事——只认其中一种会把根模块的 helper 判成
# 「没有任何非组件模块使用 tt()」，逼着大家把 tt 塞进一个不相关的页面里凑数。
TT_IMPORT = re.compile(r"from '(?:\.\.?/)+i18n/t'")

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
    if not root.is_dir():
        return hits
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


def message_modules(messages_dir: Path):
    """文案模块清单：排除类型声明与聚合入口本身。"""
    return sorted(
        p
        for p in messages_dir.glob("*.ts")
        if p.name not in ("types.ts", "index.ts") and ".test." not in p.name
    )


def check_message_modules(messages_dir: Path, errors, label: str = "") -> int:
    """中英键集合一致、英文值不含中文、占位符两侧一致。返回模块数。"""
    prefix = f"[{label}] " if label else ""
    modules = message_modules(messages_dir)
    if not modules:
        errors.append(f"{prefix}[messages] 没扫到任何文案模块，门禁失效")
        return 0
    for path in modules:
        zh, en = message_blocks(path)
        rel = path.relative_to(messages_dir.parent).as_posix()
        if zh is None or en is None:
            errors.append(f"{prefix}[{rel}] 无法解析 defineMessages(zh, en) 两段，门禁失效")
            continue
        zh_keys, en_keys = keys_of(zh), keys_of(en)
        if not zh_keys:
            errors.append(f"{prefix}[{rel}] 中文段没有解析到键，门禁失效")
        for key in sorted(zh_keys - en_keys):
            errors.append(f"{prefix}[{rel}] 英文缺键: {key}")
        for key in sorted(en_keys - zh_keys):
            errors.append(f"{prefix}[{rel}] 英文多出键（中文段没有）: {key}")
        for key, value in re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", en):
            if key in EN_ENDONYMS:
                continue
            if CJK.search(value):
                errors.append(f"{prefix}[{rel}] 英文译文仍含中文: {key} -> {value[:40]}")
        # 占位符两侧必须一致，漏一个 {status} 就是界面上露出生占位符
        zh_map = dict(re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", zh))
        en_map = dict(re.findall(r"'([\w.\-]+)':\s*'((?:[^'\\]|\\.)*)'", en))
        for key in sorted(set(zh_map) & set(en_map)):
            zh_slots = sorted(re.findall(r"\{(\w+)\}", zh_map[key]))
            en_slots = sorted(re.findall(r"\{(\w+)\}", en_map[key]))
            if zh_slots != en_slots:
                errors.append(f"{prefix}[{rel}] 占位符两侧不一致: {key} {zh_slots} -> {en_slots}")
    return len(modules)


def check_aggregation(messages_dir: Path, errors, label: str = "") -> None:
    """词典聚合不漏模块：新增 messages/xxx.ts 却忘了展开，运行期静默回落中文。"""
    prefix = f"[{label}] " if label else ""
    index_path = messages_dir / "index.ts"
    if not index_path.exists():
        errors.append(f"{prefix}[index.ts] 缺少词典聚合入口")
        return
    index = strip_comments(read(index_path))
    for path in message_modules(messages_dir):
        ident = re.sub(r"\.ts$", "", path.name) + "Messages"
        # 必须查"展开进字典"，只查 import 会被 import 行骗过：
        # 模块导入了却没 ...xxxMessages.zh / .en，运行期就静默回落中文
        if f"...{ident}.zh" not in index or f"...{ident}.en" not in index:
            errors.append(f"{prefix}[index.ts] 文案模块未展开进字典: {path.name} -> {ident}")


def check_tt_entry(i18n_dir: Path, errors, shared_pkg: str, label: str = "") -> int:
    """非组件模块的出口：tt() 必须现读语言，且复用共享包。

    返回找到的 tt() 使用点数量，调用方据此判断「有没有真的用起来」。
    这里只管出口本身；使用点数量由调用方在自己的界面目录里数。
    """
    prefix = f"[{label}] " if label else ""
    entry = i18n_dir / "t.ts"
    if not entry.exists():
        errors.append(f"{prefix}[t.ts] 缺少非组件模块的翻译出口 i18n/t.ts")
        return 0
    body = strip_comments(read(entry))
    # 现读语言有两条合法实现：共享包 createTranslator，或手写 detectLanguage() + translate()
    reads_now = "createTranslator(" in body or (
        "detectLanguage()" in body and "translate(" in body
    )
    if not reads_now:
        errors.append(f"{prefix}[t.ts] tt() 未按当前语言现读，API 层弹窗会冻在初始语言")
    if not re.search(r"export (const|function) tt\b", body):
        errors.append(f"{prefix}[t.ts] 缺少导出的 tt()")
    if "createTranslator(" in body and shared_pkg not in body:
        errors.append(f"{prefix}[t.ts] createTranslator 必须来自共享包 {shared_pkg}")
    return 1


def check_provider(i18n_dir: Path, errors, label: str = "") -> None:
    """机制只在共享包里：应用层不许再写一份 Provider / 语言读写。

    这条挡的是「迁移完又把实现抄回来」——抄回来的代价是两套 localStorage 键与
    两套广播事件，基座切了语言本应用不跟，而且门禁其他项都还是绿的。
    """
    prefix = f"[{label}] " if label else ""
    provider = i18n_dir / "index.tsx"
    if not provider.exists():
        errors.append(f"{prefix}[i18n] 缺少 i18n/index.tsx")
    else:
        body = strip_comments(read(provider))
        if "createI18n(" not in body:
            errors.append(f"{prefix}[i18n] index.tsx 未使用共享包 createI18n，又在自建 Provider")
        if "createContext(" in body or "localStorage" in body:
            errors.append(
                f"{prefix}[i18n] index.tsx 出现 createContext / localStorage，语言机制应只在共享包"
            )
    for name in ("createContext(", "localStorage.setItem"):
        for path in sorted(i18n_dir.glob("*.ts*")):
            if path.name == "index.tsx" or ".test." in path.name:
                continue
            if name in strip_comments(read(path)):
                rel = path.relative_to(i18n_dir).as_posix()
                errors.append(f"{prefix}[i18n/{rel}] 出现 {name}，语言机制应只在共享包")


def uses_tt(path: Path) -> bool:
    """该文件是否真的 import 了非组件的翻译出口（注释里的 import 不算）。"""
    return TT_IMPORT.search(strip_comments(read(path))) is not None


def has_shared_dependency(pkg_json: Path, shared_pkg: str) -> bool:
    if not pkg_json.exists():
        return False
    return f'"{shared_pkg}"' in read(pkg_json)


def check_document_title(app_dir: Path, errors, shared_pkg: str, label: str = "") -> None:
    """浏览器标签标题：静态标题语言中立，独立运行时随语言切换。

    静态标题写中文时英文用户首屏先闪一下中文（构建产物里就是死的中文）；独立运行
    不订阅语言，切完语言标签还是旧语言。而判定逻辑必须来自共享包——每个应用各写
    一份守卫，漏一次就是「进了本应用，后台标签名被改掉且回不来」。
    """
    prefix = f"[{label}] " if label else ""
    html = app_dir / "index.html"
    tagged = re.search(r"<title>([^<]*)</title>", read(html)) if html.exists() else None
    if tagged is None:
        errors.append(f"{prefix}[index.html] 缺少 <title>，无法校验标签标题语言中立")
    elif CJK.search(tagged.group(1)):
        errors.append(f"{prefix}[index.html] 静态标题含中文（首屏会闪中文）: {tagged.group(1)}")

    main_tsx = app_dir / "src/main.tsx"
    if not main_tsx.exists():
        errors.append(f"{prefix}[main.tsx] 缺少应用入口")
        return
    body = strip_comments(read(main_tsx))
    if "bindDocumentTitle(" not in body:
        errors.append(f"{prefix}[main.tsx] 未用共享包 bindDocumentTitle 同步标签标题")
    elif shared_pkg not in body:
        errors.append(f"{prefix}[main.tsx] bindDocumentTitle 必须来自共享包 {shared_pkg}")
    # 手写 document.title 一律不允：守卫很容易漏，漏了就是改掉基座标题
    if "document.title" in body:
        errors.append(f"{prefix}[main.tsx] 直接写 document.title，判定应交给 bindDocumentTitle")


def report(errors, headline: str, summary: str) -> int:
    """统一出口：有问题打印前 40 条，没问题打印摘要。"""
    if errors:
        print(f"[FAIL] {headline}，问题 {len(errors)} 处：")
        for item in errors[:40]:
            print(f"  {item}")
        if len(errors) > 40:
            print(f"  ... 另 {len(errors) - 40} 处")
        return 1
    print(f"[PASS] {headline}：{summary}")
    return 0
