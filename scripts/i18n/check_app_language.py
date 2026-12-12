"""2D 业务子应用的前端语言门禁（按应用登记）。

27 个业务子应用原先一个都没有 `i18n` 目录。逐个接进来的过程里，最容易出事的不是
"还有多少行没翻"，而是**翻了却没人守**：某次改需求顺手加一句中文，界面第二天
又出现半句中文，而所有单测、构建、e2e 都还是绿的。

所以这里按"已迁移应用清单"跑同构检查，规则与 `check_admin_language.py` 共用
`langscan.py`：中英键一致、聚合不漏模块、机制只在共享包、界面零写死中文、
以及**每个应用必须有英文态零中文的回归测试**（没有测试的迁移等于没迁）。

清单是白名单而不是"扫全目录"：未迁移的应用现在就满是中文，把它们一起扫进来
只会让门禁永远红着，红久了就没人看了。迁一个登记一个。

用法：
    python scripts/i18n/check_app_language.py            # 检查清单内全部
    python scripts/i18n/check_app_language.py whale-service-mail # 只查一个
"""

import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from langscan import (  # noqa: E402
    CJK,
    chinese_lines,
    check_aggregation,
    check_document_title,
    check_message_modules,
    check_provider,
    check_tt_entry,
    has_shared_dependency,
    read,
    report,
    strip_comments,
    uses_tt,
)

ROOT = Path(__file__).resolve().parents[2]
APPS_DIR = ROOT / "whale-frontend/platform-apps"
SHARED_I18N_PKG = "@bluewhale/whale-common-i18n"

# 已完成 i18n 收口、纳入门禁的应用目录名。新迁一个就在这里加一行。
MIGRATED = (
    "whale-service-mail",
    "whale-platform",
    "whale-assistant",
    "whale-portal",
    "whale-agent",
    "whale-service-im",
    "whale-iot",
    "whale-scene",
    "whale-contract",
    "whale-twin",
    "whale-pm",
    "whale-form-designer",
    "whale-music",
    "whale-forum",
    "whale-video",
    "whale-workflow-designer",
    "whale-doc",
    "whale-mall",
    "whale-party",
    "whale-lms",
    "whale-mes",
    "whale-pdm",
    "whale-crm",
    "whale-oa",
    "whale-erp",
    "whale-showcase",
    "whale-bi",
)

# 无后端应用：纯前端展示场景，不连后端、不接鉴权，没有 src/api/client.ts。
# 「HTTP 客户端注入 getLocale」对它们无从谈起，显式豁免并在此登记，新增应用不要默认加入。
NO_BACKEND_APPS = frozenset({"whale-showcase"})

# 未纳入本门禁的应用目录 → 由谁守。清单是白名单，所以「新加的应用忘了登记」会静默漏扫：
# 页面里照旧写死中文、门禁全绿。登记在这里的必须有另一道门禁兜着，不能只是「先放着」。
PENDING = {
    # 3D 城：语言设施（屏风页词条、worldApi 注入语言头、切换后就地重绘）由专用门禁守
    "whale-world": "check_world_language.py",
}

# 艺术资产文件：文案烤进 canvas 纹理 / 字体栈的展示资产（如牌匾艺术字「暮雲渡」「朝陽門」
# 与字体名「楷体」），不随界面语言变，翻它反而破坏场景。按应用登记相对 src 的 posix
# 路径，逐字豁免、宁缺毋滥——界面文案绝不允许借这条白名单逃逸。
ART_ASSET_FILES: dict[str, tuple[str, ...]] = {
    "whale-showcase": ("scene/plaque.ts",),
}


def check_app(app: str, errors) -> tuple:
    """检查单个应用，返回 (界面文件数, 文案模块数, tt() 使用点数)。"""
    base = APPS_DIR / app
    src = base / "src"
    i18n = src / "i18n"
    messages = i18n / "messages"

    if not src.is_dir():
        errors.append(f"[{app}] 找不到应用源码目录：{src}")
        return 0, 0, 0
    if not messages.is_dir():
        errors.append(f"[{app}] 没有 i18n/messages 词典目录，语言门禁无从校验")
        return 0, 0, 0

    # ---- 1. 界面文案不得写死中文（艺术资产文件除外，见 ART_ASSET_FILES） ----
    art_files = ART_ASSET_FILES.get(app, ())
    files = [
        p
        for p in src.rglob("*")
        if p.suffix in (".ts", ".tsx")
        and ".test." not in p.name
        and not p.relative_to(src).as_posix().startswith(("i18n/", "test/"))
    ]
    if not files:
        errors.append(f"[{app}] 没有扫到任何界面文件，门禁失效（路径写错了？）")
    for rel, line, text in chinese_lines(src, skip_dirs=("i18n/", "test/")):
        if rel in art_files:
            continue
        errors.append(f"[{app}/{rel}:{line}] 界面文案写死中文，应走 t(): {text[:60]}")

    # ---- 2. 依赖必须来自共享包 ----
    if not has_shared_dependency(base / "package.json", SHARED_I18N_PKG):
        errors.append(f"[{app}] package.json 未依赖 {SHARED_I18N_PKG}")

    # ---- 2.1 HTTP 客户端必须把界面语言传给后端（无后端应用豁免，见 NO_BACKEND_APPS） ----
    # 只迁词典不传语言头，界面是英文、后端异常仍是中文；这类漏配所有单测/构建都发现不了。
    if app in NO_BACKEND_APPS:
        pass
    else:
        client = src / "api" / "client.ts"
        if not client.is_file():
            errors.append(f"[{app}] 找不到 src/api/client.ts，无法确认语言头注入")
        elif "getLocale" not in read(client):
            errors.append(
                f"[{app}/src/api/client.ts] createHttpClient 未注入 getLocale，"
                "切换语言后后端文案不会跟随"
            )

    # ---- 3. 非组件模块出口 + 机制只在共享包 ----
    check_tt_entry(i18n, errors, SHARED_I18N_PKG, label=app)
    check_provider(i18n, errors, label=app)

    # ---- 4. 中英键一致 + 聚合不漏模块 ----
    module_count = check_message_modules(messages, errors, label=app)
    check_aggregation(messages, errors, label=app)

    # ---- 5. 必须有英文态零中文的回归测试 ----
    # 只查"存在 .test.tsx"会被随便一个渲染测试骗过，所以要求测试里同时出现
    # en-US 与 CJK 正则——这两样齐了，才算真的在断言"零中文"
    regression = []
    for path in src.rglob("*.test.ts*"):
        body = read(path)
        if "en-US" in body and ("u4e00" in body or CJK.pattern in body):
            regression.append(path)
    if not regression:
        errors.append(
            f"[{app}] 缺少英文态零中文的回归测试（测试里需同时出现 en-US 与 CJK 正则）"
        )
    # 被 skip 的测试等于没迁，而且比没有更坏：门禁与本地跑单测都是绿的，
    # 英文界面里冒出的中文没人认领。所以只看"存在"还不够，还得看它真的在跑。
    # 用正则而不是字面量：`it.skip.each([...])`（参数化用例）里没有 `it.skip(`
    # 这个子串，按字面量查会漏——而参数化用例正是逐页断言最常用的写法。
    # 参数化写法 `it.each([...]).skip(...)` 是逐路由断言最常用的形式，也要拦。
    skipped = re.compile(
        r"\b(?:it|test|describe)\.skip\b"
        r"|\bx(?:it|describe|test)\b"
        r"|\b(?:it|test|describe)\.each\([\s\S]{0,200}?\)\.skip\("
    )
    for path in regression:
        rel = path.relative_to(src).as_posix()
        found = skipped.search(strip_comments(read(path)))
        if found:
            errors.append(f"[{app}/{rel}] 回归测试被 {found.group(0)} 跳过，等于没迁")

    # ---- 6. tt() 真的用起来了 ----
    tt_users = sum(1 for path in files if uses_tt(path))
    if tt_users == 0:
        errors.append(f"[{app}] 没有任何非组件模块使用 tt()，API 错误仍会抛中文")

    # ---- 7. 浏览器标签标题：静态中立 + 独立运行时跟随语言 ----
    check_document_title(base, errors, SHARED_I18N_PKG, label=app)

    return len(files), module_count, tt_users


def main() -> int:
    if not APPS_DIR.is_dir():
        print(f"[FAIL] 找不到业务子应用目录：{APPS_DIR}")
        return 1

    apps = sys.argv[1:] or list(MIGRATED)
    unknown = [a for a in apps if a not in MIGRATED]
    if unknown:
        # 传了清单外的应用就直接拒：要么忘了登记，要么目录名写错，两种都该当场发现
        print(f"[FAIL] 以下应用未在 MIGRATED 清单登记：{', '.join(unknown)}")
        return 1
    if not apps:
        print("[FAIL] MIGRATED 清单为空，门禁失效")
        return 1

    if not sys.argv[1:]:
        # 清单完整性：platform-apps 下每个应用要么已迁移，要么在 PENDING 里写明谁在守。
        # 少了这一步，新起一个子应用（目录名不在 MIGRATED 里）就完全不在门禁范围内，
        # 页面写死中文也永远是绿的——白名单机制的固有盲区，只能靠反向枚举堵住。
        unlisted = sorted(
            child.name
            for child in APPS_DIR.iterdir()
            if child.is_dir()
            and (child / "src").is_dir()
            and child.name not in MIGRATED
            and child.name not in PENDING
        )
        if unlisted:
            print("[FAIL] 以下应用既不在 MIGRATED 也不在 PENDING 清单："
                  f"{', '.join(unlisted)}\n"
                  "       接入语言设施后加进 MIGRATED；确实不归本门禁管的，在 PENDING 里写明守卫方式")
            return 1

    errors = []
    rows = []
    for app in apps:
        files, modules, tt_users = check_app(app, errors)
        rows.append(f"{app}({files} 文件/{modules} 模块/{tt_users} 处 tt())")

    return report(
        errors,
        f"业务子应用语言门禁扫描 {len(apps)} 个应用",
        "、".join(rows),
    )


if __name__ == "__main__":
    sys.exit(main())
