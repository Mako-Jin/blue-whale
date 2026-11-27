#!/usr/bin/env python3
"""概览语义键门禁（I18N-01 P3b）。

P3b 删掉中文原文键之后，本门禁是概览文案的唯一判定口径：

1. 每个 provider / 聚合器的展示文案，按 `OverviewKeys` 推导语义键；
2. 已键化的（含 KPI、图表、入口、带业务 key 的说明与告警）三包必须齐备：
   default / zh_CN 的值逐字等于中文原文，en_US 非空、无中文、与中文不同；
3. 尚未键化的（note/alert 没有业务 key、同一键多份文案、hint 表达式求不出）
   必须登记在 `overview-key-exceptions.txt`，且清单只减不增；
4. 解析不出 service/nodeKey 的源文件判失败，避免新 provider 静默漏扫；
5. 交叉校验：`overview_scan` 的旧口径扫描（label / note / dynamic）扫得到的每条中文，
   本门禁也必须扫得到——两类扫描对象任一为 0 时直接判失败，防静默全绿；
6. KPI 副标必须收敛成单一模板：hint 表达式求不出文案（三元两支都有中文、StringBuilder
   拼接、辅助方法里有无法求值的中文 return）会被 `overview_keys.collect()` 报成 [scan]，
   这是「静默漏译」的唯一入口，不能放过。

用法：
    python scripts/i18n/check_overview_keys.py            # 校验
    python scripts/i18n/check_overview_keys.py --record   # 重录白名单（迁移后用）
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import overview_scan as scan  # noqa: E402
from overview_keys import BUNDLE, build, collect, load_properties  # noqa: E402

EXCEPTIONS = Path(__file__).resolve().parent / "overview-key-exceptions.txt"

CJK = ("\u4e00", "\u9fff")


def has_chinese(text):
    """是否含中文。"""
    return any(CJK[0] <= ch <= CJK[1] for ch in text)


def exception_id(item):
    """未键化条目的稳定标识：服务 + 域 + 中文原文。"""
    return f"{item.service} | {item.domain} | {item.text}"


def classify(items):
    """拆成（已键化, 未键化）两组。"""
    entries, conflicts, no_key = build(items)
    unkeyed = list(no_key)
    keyed = {}
    for item in items:
        key = item.semantic_key()
        if key is None:
            continue
        if key in conflicts:
            unkeyed.append(item)
            continue
        keyed[key] = item
    return keyed, unkeyed, conflicts


def load_exceptions():
    """读白名单（忽略注释与空行）。"""
    if not EXCEPTIONS.exists():
        return set()
    return {line.strip() for line in EXCEPTIONS.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.lstrip().startswith("#")}


def main(argv):
    items, skipped = collect()
    keyed, unkeyed, conflicts = classify(items)
    default = load_properties(BUNDLE / "messages.properties")
    zh = load_properties(BUNDLE / "messages_zh_CN.properties")
    en = load_properties(BUNDLE / "messages_en_US.properties")

    errors = []
    for key, item in sorted(keyed.items()):
        for name, bundle in (("default", default), ("zh_CN", zh)):
            value = bundle.get(key)
            if value is None:
                errors.append(f"[{name}] 缺语义键: {key}（原文 {item.text[:24]}）")
            elif value != item.text:
                errors.append(f"[{name}] 与原文不一致: {key} -> {value[:24]} != {item.text[:24]}")
        value = en.get(key)
        if value is None:
            errors.append(f"[en_US] 缺语义键: {key}")
        elif not value.strip():
            errors.append(f"[en_US] 空值: {key}")
        elif has_chinese(value):
            errors.append(f"[en_US] 仍有中文: {key} -> {value[:24]}")
        elif value == item.text:
            errors.append(f"[en_US] 未翻译: {key}")

    current = {exception_id(item) for item in unkeyed}
    recorded = load_exceptions()

    # 交叉校验：旧口径扫得到的每条中文，语义键门禁也必须扫得到。
    # 这是防"静默漏扫"的唯一手段——语义键门禁只判定它自己扫到的条目，
    # 一旦 provider 换了写法（String.format、三元、把横轴放进变量、多序列各写一个实参），
    # 解析器会返回 None 并静默跳过：既不出词条，也不进白名单，删中文键后就是漏译。
    labels = scan.extract_labels()[0]
    notes = scan.extract_notes()
    dynamic = scan.extract_dynamic()[0]
    if not labels or not notes or not dynamic:
        errors.append(f"[guard] 扫描对象为空（label={len(labels)}, note={len(notes)}, "
                      f"dynamic={len(dynamic)}），门禁失效")
        covered = set()
    else:
        covered = labels | notes | dynamic
    # subtitle 在 P3 已改为「完整模板」口径（"合同印章 · 契约台账"），旧扫描仍按
    # 旧口径产生片段（"合同印章" / "{0} · 契约台账"）。两者文本必然不同，不能拿来做
    # 交叉校验；subtitle 的覆盖率由下方 keyed 侧校验独立保证（30 条完整模板三包齐备）。
    subtitle_texts = {item.text for item in items if item.domain == "subtitle"}
    keyed_texts = {item.text for item in items if item.domain != "subtitle"}
    for text in sorted(covered - keyed_texts - subtitle_texts - scan.subtitle_fragments()):
        errors.append(f"[unparsed] 文案扫描到但语义键扫不到（解析器缺支持）: {text[:50]}")

    if "--record" in argv:
        lines = ["# 概览语义键迁移白名单：尚未键化的文案（只减不增）",
                 "# 格式：service | domain | 中文原文；键化一条就删一行，由 check_overview_keys.py 守护",
                 ""]
        lines.extend(sorted(current))
        EXCEPTIONS.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"[RECORD] 白名单已重录 {len(current)} 条")
        return 0

    for path, detail in skipped:
        errors.append(f"[scan] {path}: {detail}")
    for item in sorted(current - recorded):
        errors.append(f"[new] 未键化文案未登记（新增行为或改了文案）: {item}")
    for item in sorted(recorded - current):
        errors.append(f"[stale] 白名单条目已失效（文案已改或已键化，请删除）: {item}")

    total = len(keyed) + len(unkeyed)
    if errors:
        print(f"[FAIL] 概览语义键：已键化 {len(keyed)} / 未键化 {len(unkeyed)}（共 {total} 条），"
              f"问题 {len(errors)} 处：")
        for line in errors[:40]:
            print(f"  - {line}")
        if len(errors) > 40:
            print(f"  ... 另有 {len(errors) - 40} 处")
        return 1
    print(f"[PASS] 概览语义键：已键化 {len(keyed)} 条全部三包齐备，"
          f"未键化 {len(unkeyed)} 条与白名单一致（共 {total} 条，{len(conflicts)} 个键存在多份文案）")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
