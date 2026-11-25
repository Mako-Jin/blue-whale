"""按「中文文案 → 词条键」映射批量改写 TSX。

为什么要有这个脚本：crm 一个页面几十到两百处文案，手写整段替换串
（`label="客户名称"` → `label={t('ar.customerName')}`）既慢又容易吃掉缩进。
这里只维护一张映射表，上下文形态（JSX 属性 / JSX 文本 / 普通字符串 / 模板串）
由脚本按出现位置决定，替换完再扫一遍残留中文，漏的当场列出来。

映射值三种写法：
- `"key"`：自动按上下文生成 `{t('key')}` / `t('key')`
- `{"key": "key", "expr": "t('key', { count })"}`：显式表达式（模板串、带参）
- `{"expr": "tt('key')"}`：完全指定表达式（模块级、useCallback 内）

用法：
    python scripts/i18n/i18n_apply.py <file.tsx> <map.json> [--dry]
"""

import json
import re
import sys
from pathlib import Path

CJK = re.compile(r"[\u4e00-\u9fff]")


def normalize(spec) -> tuple[str, str | None]:
    """返回 (key, 显式表达式)。"""
    if isinstance(spec, str):
        return spec, None
    if "expr" in spec:
        return spec.get("key", ""), spec["expr"]
    return spec["key"], None


def apply(path: Path, mapping: dict, dry: bool) -> int:
    src = path.read_text(encoding="utf-8")
    hits: dict[str, int] = {}

    # 先处理显式表达式：它们往往含插值，自动规则识别不了
    for zh, spec in mapping.items():
        key, expr = normalize(spec)
        if not expr:
            continue
        quoted = re.escape(zh)
        for pattern in (rf'"{quoted}"', rf"'{quoted}'", rf"`{quoted}`"):
            if re.search(pattern, src):
                src, n = re.subn(pattern, lambda _m, e=expr: e, src)
                hits[zh] = hits.get(zh, 0) + n

    for zh, spec in mapping.items():
        key, expr = normalize(spec)
        if expr:
            continue
        quoted = re.escape(zh)
        call = f"t('{key}')"
        total = 0
        # 1) JSX 属性：attr="文案"
        src, n = re.subn(rf'="({quoted})"', lambda _m, c=call: "={" + c + "}", src)
        total += n
        # 2) JSX 文本节点：>文案<（容忍换行与缩进）
        src, n = re.subn(
            rf'>(\s*)({quoted})(\s*)<',
            lambda m, c=call: ">" + m.group(1) + "{" + c + "}" + m.group(3) + "<",
            src,
        )
        total += n
        # 3) 普通字符串 / 模板串（对象属性值也可能用到，必须无条件跑）
        src, n = re.subn(rf"'({quoted})'", lambda _m, c=call: c, src)
        total += n
        src, n = re.subn(rf'`({quoted})`', lambda _m, c=call: c, src)
        total += n
        hits[zh] = hits.get(zh, 0) + total

    missing = [zh for zh in mapping if not hits.get(zh)]
    if not dry:
        path.write_text(src, encoding="utf-8")

    residual = []
    for number, line in enumerate(src.splitlines(), 1):
        if CJK.search(line) and not line.lstrip().startswith(("//", "*", "/*")):
            residual.append(f"{number}: {line.strip()}")

    print(f"{path.name}: 命中 {sum(hits.values())} 处，未命中 {len(missing)} 条")
    for zh in missing:
        print(f"  未命中: {zh}")
    if residual:
        print(f"  残留中文 {len(residual)} 行：")
        for item in residual:
            print(f"    {item}")
    return 0


def main() -> int:
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    path = Path(sys.argv[1])
    mapping = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))
    return apply(path, mapping, "--dry" in sys.argv)


if __name__ == "__main__":
    sys.exit(main())
