"""门禁豁免清单的「只减不增」机械约束。

各门禁都靠白名单/豁免清单放行「已论证可以放过」的对象：容器内部地址 7 项、概览语义键
白名单、雪花 ID 的 ALLOWLIST、qiankun 的 SKIP_APPS、审计追加写的历史迁移豁免……
它们的共同契约写在注释里——**只减不增**，新增必须在评审里论证。

问题是这条契约只靠人守：往 txt 里加一行、往 dict 里加一个 key，门禁照样绿，
diff 混在几百行改动里也容易被放过。而豁免清单一旦长起来，门禁就从「发现问题」
退化成「记录问题」，红线名存实亡。

本脚本把每份清单的**当前条目快照**钉在 ``scripts/exception-baselines.json``：

1. 出现基线里没有的条目 → FAIL（新增豁免必须显式改基线文件，评审一眼看得见）；
2. 基线里有、清单里已没有的条目 → FAIL（要求收缩基线）。
   这一条不能放成 WARN：**基线残留会让「删掉又被加回来」静默通过**——
   旧条目还在基线里，重新加进去就判定为「本来就允许」，正好是只减不增要防的事。

收缩基线：``python scripts/check-exception-lists.py --update``
新增基线（仅用于已论证的新豁免）：``... --update --allow-growth``

新增一份清单时在 ``LISTS`` 里登记：文件型给 ``file``，代码型给 ``file`` + ``const``。
代码常量用 ``ast`` 取字面量，不用正则——正则解析 Python 字面量迟早会错。

用法：
    python scripts/check-exception-lists.py             # 校验
    python scripts/check-exception-lists.py --verbose   # 逐项列出
    python scripts/check-exception-lists.py --json      # CI 机器可读
    python scripts/check-exception-lists.py --update [--allow-growth]
"""

from __future__ import annotations

import argparse
import ast
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = ROOT / "scripts" / "exception-baselines.json"

#: 清单登记表。``file`` 为仓库相对路径；给了 ``const`` 就从该文件的模块级常量取，
#: 不给则按「非注释非空行」读文本清单。
LISTS: tuple[dict, ...] = (
    {
        "id": "compose-internal-urls",
        "file": "scripts/compose-internal-url-exceptions.txt",
        "desc": "容器内内部地址覆盖豁免（OAuth issuer / 三方回调 / CORS / OTLP / starter 默认值）",
    },
    {
        "id": "overview-keys",
        "file": "scripts/i18n/overview-key-exceptions.txt",
        "desc": "概览语义键未键化白名单",
    },
    {
        "id": "long-id-allowlist",
        "file": "scripts/check-long-id-typing.py",
        "const": "ALLOWLIST",
        "desc": "雪花 ID 契约覆盖不到的服务（已出契约后必须删条目）",
    },
    {
        "id": "art-asset-files",
        "file": "scripts/i18n/check_app_language.py",
        "const": "ART_ASSET_FILES",
        "desc": "文案烤进纹理/字体栈的艺术资产文件（界面文案不得借道逃逸）",
    },
    {
        "id": "no-backend-apps",
        "file": "scripts/i18n/check_app_language.py",
        "const": "NO_BACKEND_APPS",
        "desc": "无后端应用（没有 src/api/client.ts，无从注入语言头）",
    },
    {
        "id": "qiankun-skip-apps",
        "file": "scripts/check-qiankun-lifecycle.py",
        "const": "SKIP_APPS",
        "desc": "不是 qiankun 子应用的目录（基座 / 工具库 / 设计器）",
    },
    {
        "id": "intentional-missing-codes",
        "file": "scripts/check-frontend-perm-mapping.py",
        "const": "INTENTIONAL_MISSING_CODES",
        "desc": "刻意引用不存在权限码的演示样例",
    },
    {
        "id": "known-unrouted-menus",
        "file": "scripts/check-frontend-perm-mapping.py",
        "const": "KNOWN_UNROUTED_MENUS",
        "desc": "后端有菜单、前端没挂的菜单键（基线，页面补齐后必须删条目）",
    },
    {
        "id": "known-unrouted-paths",
        "file": "scripts/check-frontend-perm-mapping.py",
        "const": "KNOWN_UNROUTED_PATHS",
        "desc": "后端有菜单、admin 页面未实现的路径（基线）",
    },
    {
        "id": "audit-allowed-mutation-scripts",
        "file": "scripts/security/check-audit-append-only.py",
        "const": "ALLOWED_MUTATION_SCRIPTS",
        "desc": "已执行的、一次性改动审计表的历史迁移（新迁移一律不得再改）",
    },
)


class Report:
    """校验结果。"""

    def __init__(self) -> None:
        self.added: dict[str, list[str]] = {}
        self.stale: dict[str, list[str]] = {}
        self.counts: dict[str, int] = {}
        self.broken: list[str] = []

    @property
    def failed(self) -> bool:
        return bool(self.added or self.stale or self.broken)


def _join(path: str, leaf: str) -> str:
    """拼接 ``前缀::叶子``。"""
    return f"{path}::{leaf}" if path else leaf


def _leaf(value: object) -> str:
    """把单个条目转成字符串；元组视为复合键（如 ``(路径, 字段)``）。"""
    if isinstance(value, tuple):
        return "::".join(str(v) for v in value)
    return str(value)


def flatten(value: object, path: str = "") -> set[str]:
    """把任意嵌套的豁免结构拍平成 ``a::b`` 形式的字符串集合。

    约定：**集合位**（顶层或 dict 的值）表示「多个条目」，逐个展开；
    **元素位**的元组表示「一个复合键」，拼成 ``a::b`` 整体。

    :param value: ``ast.literal_eval`` 得到的字面量（str / tuple / set / dict / frozenset）
    :param path: 递归累积的前缀
    :return: 条目字符串集合
    """
    if isinstance(value, (set, frozenset, list, tuple)):
        out: set[str] = set()
        for item in value:
            if isinstance(item, (set, frozenset, list)):
                out |= flatten(item, path)  # 集合套集合：仍是并列条目
            else:
                out.add(_join(path, _leaf(item)))
        return out
    if isinstance(value, dict):
        out = set()
        for key, sub in value.items():
            # 键是条目（dict 值只是理由说明）；值仍是集合时继续往下展开成子条目
            joined = _join(path, _leaf(key))
            if isinstance(sub, (set, frozenset, list, tuple, dict)):
                out |= flatten(sub, joined)
            else:
                out.add(joined)
        return out
    return {_join(path, str(value))}


def module_constant(path: Path, name: str) -> object:
    """取模块级常量的字面量值（``ast`` 解析，不用正则）。

    :param path: Python 文件
    :param name: 常量名
    :return: 字面量
    :raises LookupError: 找不到该常量（清单登记错了，必须当场炸）
    :raises ValueError: 常量不是字面量表达式
    """
    tree = ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
    for node in tree.body:
        if isinstance(node, ast.Assign):
            targets, value = node.targets, node.value
        elif isinstance(node, ast.AnnAssign):
            targets, value = [node.target], node.value
        else:
            continue
        if not any(isinstance(t, ast.Name) and t.id == name for t in targets):
            continue
        if value is None:
            raise ValueError(f"{name} 只有类型注解、没有初值")
        # frozenset({...}) / set([...]) 取内层字面量
        if isinstance(value, ast.Call) and isinstance(value.func, ast.Name) and value.args:
            value = value.args[0]
        return ast.literal_eval(value)
    raise LookupError(f"{path} 里找不到模块级常量 {name}")


def current_entries(entry: dict) -> set[str]:
    """读一份清单的当前条目。

    :param entry: ``LISTS`` 中的一项
    :return: 条目集合
    """
    path = ROOT / entry["file"]
    if not path.exists():
        raise FileNotFoundError(entry["file"])
    if "const" in entry:
        return flatten(module_constant(path, entry["const"]))
    lines = []
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.split("#", 1)[0].strip()
        if line:
            lines.append(line)
    return set(lines)


def collect(report: Report) -> dict[str, set[str]]:
    """汇总全部清单的当前条目。

    :param report: 结果容器（登记错误记入 ``broken``）
    :return: ``{清单 id: 条目集合}``
    """
    found: dict[str, set[str]] = {}
    for entry in LISTS:
        try:
            found[entry["id"]] = current_entries(entry)
        except (FileNotFoundError, LookupError, ValueError, SyntaxError) as exc:
            report.broken.append(f"[{entry['id']}] 清单读取失败：{exc}（{entry['file']}）")
    return found


def load_baseline() -> dict[str, list[str]]:
    """读基线文件。

    :return: ``{清单 id: [条目…]}``
    """
    if not BASELINE.exists():
        return {}
    return json.loads(BASELINE.read_text(encoding="utf-8"))


def write_baseline(data: dict[str, set[str]]) -> None:
    """按清单登记顺序写基线，条目排序，保证 diff 稳定。

    :param data: ``{清单 id: 条目集合}``
    """
    payload = {entry["id"]: sorted(data.get(entry["id"], set())) for entry in LISTS}
    text = json.dumps(payload, ensure_ascii=False, indent=2, sort_keys=False) + "\n"
    BASELINE.write_text(text, encoding="utf-8")


def compare(report: Report, current: dict[str, set[str]]) -> None:
    """与基线比对，填充 ``added`` / ``stale``。

    :param report: 结果容器
    :param current: 当前条目
    """
    baseline = load_baseline()
    known_ids = {entry["id"] for entry in LISTS}
    for orphan in sorted(set(baseline) - known_ids):
        # 清单被删/改名但基线还留着：下次同 id 复用会把旧放行当成「本来就允许」
        report.broken.append(f"基线里有未登记的清单 id：{orphan}（运行 --update 收缩）")
    for entry in LISTS:
        key = entry["id"]
        if key not in current:
            continue
        allowed = set(baseline.get(key, []))
        now = current[key]
        report.counts[key] = len(now)
        added = sorted(now - allowed) if key in baseline else sorted(now)
        stale = sorted(allowed - now)
        if added:
            report.added[key] = added
        if stale:
            report.stale[key] = stale


def main() -> int:
    parser = argparse.ArgumentParser(description="门禁豁免清单「只减不增」校验")
    parser.add_argument("--update", action="store_true", help="按当前清单重写基线")
    parser.add_argument(
        "--allow-growth",
        action="store_true",
        help="配合 --update：允许基线增长（新增豁免需评审论证）",
    )
    parser.add_argument("--verbose", action="store_true", help="逐项列出条目")
    parser.add_argument("--json", action="store_true", help="输出 JSON")
    args = parser.parse_args()

    report = Report()
    current = collect(report)

    if args.update:
        baseline = load_baseline()
        grown = []
        for entry in LISTS:
            key = entry["id"]
            if key not in current:
                continue
            if key not in baseline:
                # 新登记一份清单同样是「基线增长」：首次把它钉进基线必须显式确认，
                # 否则新增一份豁免清单可以绕过评审直接建档。
                items = sorted(current[key])
                if items and not args.allow_growth:
                    grown.append(f"[{key}] 新建清单登记 {len(items)} 条：{', '.join(items)}")
                continue
            new_items = sorted(current[key] - set(baseline[key]))
            if new_items and not args.allow_growth:
                grown.append(f"[{key}] 新增 {len(new_items)} 条：{', '.join(new_items)}")
        if grown:
            print("[REFUSE] 基线会增长，需显式 --allow-growth（并在评审里论证每一条）：")
            for item in grown:
                print(f"  {item}")
            return 1
        write_baseline(current)
        print(f"[UPDATE] 基线已重写：{len(current)} 份清单、"
              f"{sum(len(v) for v in current.values())} 条")
        return 0

    compare(report, current)

    # 零对象守卫：全部清单都解析出 0 条，说明读取逻辑失效（路径写错、常量改名），
    # 此时「与基线一致」毫无意义，必须在零对象上判失败。
    total_entries = sum(report.counts.values())
    if total_entries == 0 and not report.broken:
        report.broken.append(
            f"{len(LISTS)} 份清单合计 0 条——清单读取逻辑失效，门禁不允许在零对象上通过")

    if args.json:
        payload = {
            "lists": len(LISTS),
            "entries": sum(report.counts.values()),
            "added": report.added,
            "stale": report.stale,
            "broken": report.broken,
            "gate_failed": report.failed,
        }
        if report.failed:
            reasons = []
            if report.added:
                reasons.append("出现新增豁免")
            if report.stale:
                reasons.append("基线残留")
            if report.broken:
                reasons.append("清单读取失败或零对象")
            payload["reason"] = "、".join(reasons)
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return 1 if report.failed else 0

    for entry in LISTS:
        key = entry["id"]
        mark = "FAIL" if key in report.added or key in report.stale else "OK  "
        print(f"{mark} [{key}] {report.counts.get(key, '?')} 条  {entry['desc']}")
        if args.verbose:
            for item in sorted(current.get(key, set())):
                print(f"       {item}")

    if report.broken:
        print()
        for item in report.broken:
            print(f"FAIL {item}")

    if report.added:
        print("\n新增豁免（基线里没有）——只减不增，请二选一：")
        for key, items in report.added.items():
            for item in items:
                print(f"  [{key}] {item}")
        print("  → 能改代码解决的，改代码；确属新豁免的，论证后 --update --allow-growth")

    if report.stale:
        print("\n基线残留（清单里已删、基线还留着）——放行会被「删了再加回来」钻空子：")
        for key, items in report.stale.items():
            for item in items:
                print(f"  [{key}] {item}")
        print("  → 运行 --update 收缩基线")

    if not report.failed:
        print(f"\n[PASS] {len(LISTS)} 份豁免清单共 {sum(report.counts.values())} 条，"
              f"与基线一致（无新增、无残留）")
    return 1 if report.failed else 0


if __name__ == "__main__":
    sys.exit(main())
