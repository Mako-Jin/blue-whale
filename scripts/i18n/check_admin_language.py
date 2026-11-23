"""后台管理（admin）前端语言门禁。

用户页与角色页长期把中文写死在列头、表单标签、toast 与校验提示里——词典早就建好了，
但这两页从没接进去，英文界面下满屏中文。这一层最难靠人眼查：页面多、弹窗多、
错误分支多，翻一遍要点几十个按钮。

校验五项：

1. **界面文案必须走词典**：`src` 下（除 `i18n/` 与测试）不得出现中文字面量，
   字符串、模板串、JSX 文本三类都要扫；一处不落才算过；
2. **共享组件库的骨架文案**：`whale-ui` 里写死的「查询 / 共 N 条 / 操作」不归页面管，
   页面全接进词典，组件库照样在英文界面露中文；
3. **非组件模块也有出口**：API 层拿不到 hook，必须用 `i18n/t.ts` 的 `tt()`
   现读语言，防止"API 抛中文 Error 直接在界面上弹出来"；
4. **中英键集合必须一致**：`defineMessages` 的类型只在 tsc 下拦得住，
   这里再按文本核一遍；英文值不得含中文；
5. **词典聚合不漏模块**：新增 `messages/xxx.ts` 却忘了在 `index.ts` 注册，
   运行期会静默回落中文——扫描对象为 0 同样判失败。

业务子应用那一侧的同构检查在 `check_app_language.py`，两边的扫描规则都来自
`langscan.py`（一份规则，避免两处正则漂移后各漏一半）。

用法：python scripts/i18n/check_admin_language.py
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from langscan import (  # noqa: E402
    chinese_lines,
    check_aggregation,
    check_document_title,
    check_message_modules,
    check_provider,
    check_tt_entry,
    read,
    report,
)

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


def ui_files():
    """需要被检查的界面文件：排除词典本身、测试与测试工具。"""
    for path in sorted(SRC.rglob("*")):
        if path.suffix not in (".ts", ".tsx"):
            continue
        rel = path.relative_to(SRC).as_posix()
        if rel.startswith("i18n/") or rel.startswith("test/") or ".test." in rel:
            continue
        yield path, rel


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
    scanned += 1
    if not UI_LIB.is_dir():
        errors.append(f"[whale-ui] 找不到组件库目录：{UI_LIB}")
    for rel, line, text in chinese_lines(UI_LIB, skip_dirs=("locale/",)):
        errors.append(f"[whale-ui/{rel}:{line}] 组件文案写死中文，应走 chromeText(): {text[:60]}")

    # ---- 2. 非组件模块必须有 tt() 出口 ----
    scanned += 1
    check_tt_entry(I18N, errors, SHARED_I18N_PKG)

    # ---- 2b. 机制只在共享包里 ----
    scanned += 1
    if not (SHARED_I18N / "src/createI18n.tsx").exists():
        errors.append(f"[shared-i18n] 找不到共享 i18n 包实现：{SHARED_I18N}")
    else:
        check_provider(I18N, errors)

    scanned += 1
    chrome = UI_LIB_LOCALE / "chrome.ts"
    if not chrome.exists():
        errors.append("[whale-ui] 缺少 locale/chrome.ts，组件骨架文案没有语言出口")
    else:
        body = read(chrome)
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
    scanned += 1
    module_count = check_message_modules(MESSAGES, errors)

    # ---- 4. 词典聚合不漏模块 ----
    scanned += 1
    check_aggregation(MESSAGES, errors)

    # ---- 5. 标签页标题：静态中立 + 独立运行时跟随语言 ----
    scanned += 1
    check_document_title(ADMIN, errors, SHARED_I18N_PKG)

    return report(
        errors,
        f"后台管理语言门禁扫描 {scanned} 项",
        f"{file_count} 个界面文件与组件库 0 处写死中文、"
        f"{module_count} 个文案模块中英键一一对应、{tt_users} 处非组件模块走 tt()",
    )


if __name__ == "__main__":
    sys.exit(main())
