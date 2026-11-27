#!/usr/bin/env python3
"""生成概览语义键词条（I18N-01 P2）。

从 provider 源码还原每条展示文案，按 `OverviewKeys` 的规则推导语义键，
再用「中文原文键」在 en_US 包里查已有译文，落成三份词条包里的
`overview.<service>.<nodeKey>.*`。

英文译文不重新翻译：中文原文键的译文已经过门禁校验（非空、无中文、与原文不同），
直接搬过来可以保证同一句话在语义键与中文键两条路径下译文一致，不会出现
"概览说 Deliveries、详情页说 Sent" 这种同词两译。

用法：
    python scripts/i18n/gen_overview_keys.py            # 只报告，不写文件
    python scripts/i18n/gen_overview_keys.py --write    # 写入三份词条包
"""
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from overview_keys import BUNDLE, build, collect, load_properties, write_block  # noqa: E402

BUNDLES = ("messages.properties", "messages_zh_CN.properties", "messages_en_US.properties")


def main(argv):
    write = "--write" in argv
    items, skipped = collect()
    entries, conflicts, no_key = build(items)

    en = load_properties(BUNDLE / "messages_en_US.properties")
    missing_en = []
    resolved = {}
    for key, chinese in entries.items():
        if key in conflicts:
            # 同一语义键对应多条文案（如空态与有数据态各一句 hint），
            # 键不足以区分，退回中文原文键，行为与迁移前一致
            continue
        english = en.get(chinese)
        if not english or english == chinese or any("\u4e00" <= ch <= "\u9fff" for ch in english):
            missing_en.append((key, chinese))
            continue
        resolved[key] = (chinese, english)

    print(f"扫描到中文条目 {len(items)} 条 → 语义键 {len(entries)} 个")
    print(f"  可落库 {len(resolved)}，缺英文译文 {len(missing_en)}，缺业务 key {len(no_key)}")
    if skipped:
        print(f"  [WARN] 未识别 service/nodeKey 的源文件：{len(skipped)}")
        for path, service, node in skipped:
            print(f"    - {path.name}: service={service} node={node}")
    if conflicts:
        print(f"  [WARN] 同键不同文案（跳过，保留中文键路径）：{len(conflicts)} 处")
        for key, values in conflicts.items():
            print(f"    - {key}: {sorted(values)}")
    if missing_en:
        print(f"  [WARN] 缺英文（保留中文回退）：{len(missing_en)} 处")
        for key, chinese in missing_en:
            print(f"    - {key}: {chinese[:40]}")

    print("\n缺业务 key（note/alert 未命名，英文请求仍走中文原文键）：")
    by_service = defaultdict(int)
    for item in no_key:
        by_service[item.service] += 1
    for service, count in sorted(by_service.items()):
        print(f"  {service:10} {count:3}")

    if not write:
        print("\n（未写文件；加 --write 落库）")
        return 0

    ordered = sorted(resolved.items(), key=lambda kv: kv[0])
    # 生成器只负责「能从源码推导出来」的键；已经存在但推不出来的键（如 P1 手写的
    # 动态 subtitle）必须原样保留，否则重建词条块会把它们清掉、英文请求立刻退化
    existing_cn = {k: v for k, v in load_properties(BUNDLE / "messages.properties").items()
                   if k.startswith("overview.")}
    existing_en = {k: v for k, v in load_properties(BUNDLE / "messages_en_US.properties").items()
                   if k.startswith("overview.")}
    kept = sorted(set(existing_cn) - set(resolved))
    cn_block = dict(existing_cn)
    en_block = dict(existing_en)
    for key, (chinese, english) in ordered:
        cn_block[key] = chinese
        en_block[key] = english
    if kept:
        print(f"\n保留手工/未推导键 {len(kept)} 条（不由生成器维护）：")
        for key in kept:
            print(f"  - {key}")

    for name in BUNDLES:
        block = sorted((en_block if name == "messages_en_US.properties" else cn_block).items())
        write_block(BUNDLE / name, block)
        print(f"  写入 {name}: {len(block)} 条")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
