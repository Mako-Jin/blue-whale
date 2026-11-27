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
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from overview_keys import BUNDLE, build, collect, load_properties, write_block  # noqa: E402

BUNDLES = ("messages.properties", "messages_zh_CN.properties", "messages_en_US.properties")

SLOT = re.compile(r"\{\d+\}")
CJK = re.compile(r"[\u4e00-\u9fff]")


# 数枢殿副标题的静态底本身含 " · "，且底与后缀在 en 包里都没有独立原文键
# （P2 阶段 subtitle 未键化，这两段被当片段跳过），无法按通用规则拼接，手工给出。
# 底 "八方宫署 · 总控" = Hub of the Pivot；后缀 "殿在册" = halls registered。
SUBTITLE_MANUAL = {
    "八方宫署 · 总控 · {0} 殿在册": "Hub of the Pivot - {0} halls registered",
}


def subtitle_english(chinese, en):
    """把 subtitle 完整中文模板拼成英文模板。

    subtitle 形如「静态底 · 后缀」，en 包里没有整句译文，但有两类碎片译文：
    - 静态底原文键：`合同印章` -> `Contract Seals`（数枢殿底 `八方宫署 · 总控` 需专用译文）；
    - 含底的整句模板：`{0} · 契约台账` -> `{0} - Contract Ledger`，
      `{0} · 近 {1} 个统计日` -> `{0} - Last {1} Reporting Days`。
    把静态底下沉成 `{0}` 查整句模板，再把底译文填回、占位符编号回退，得到整句英文。
    后缀是纯占位（日期等）时没有模板译文，直接用 `底译文 · 后缀`。
    """
    if chinese in SUBTITLE_MANUAL:
        return SUBTITLE_MANUAL[chinese]
    # 静态底优先取已知的最长匹配（数枢殿底本身带 " · "）
    bases = sorted((k for k in en if CJK.search(k) and not k.startswith("overview.")
                    and chinese.startswith(k)), key=len, reverse=True)
    base = next((b for b in bases if chinese[len(b):].startswith(" · ")), None)
    if not base:
        match = re.match(r"^([\u4e00-\u9fff]+)\s*·\s*(.+)$", chinese)
        base = match.group(1) if match else None
    if not base or base not in en:
        return None
    base_en = en[base]
    rest = chinese[len(base):].lstrip()
    if not rest.startswith("·"):
        return None
    rest = rest[1:].strip()
    # 有占位符时编号 +1，给静态底的 {0} 腾位（后缀模板键里 {0} 恒指静态底）
    shifted = SLOT.sub(lambda m: "{" + str(int(m.group(0)[1:-1]) + 1) + "}", rest) if SLOT.search(rest) else rest
    template = "{0} · " + shifted
    value = en.get(template)
    if value:
        out = value.replace("{0}", base_en)
        if SLOT.search(out):
            out = SLOT.sub(lambda m: "{" + str(int(m.group(0)[1:-1]) - 1) + "}", out)
        return out
    if not CJK.search(rest):
        return base_en + " · " + rest
    return None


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
        english = subtitle_english(chinese, en) if key.endswith(".subtitle") else en.get(chinese)
        if not english or english == chinese or any("\u4e00" <= ch <= "\u9fff" for ch in english):
            missing_en.append((key, chinese))
            continue
        resolved[key] = (chinese, english)

    print(f"扫描到中文条目 {len(items)} 条 → 语义键 {len(entries)} 个")
    print(f"  可落库 {len(resolved)}，缺英文译文 {len(missing_en)}，缺业务 key {len(no_key)}")
    if skipped:
        print(f"  [WARN] 未识别 service/nodeKey 的源文件：{len(skipped)}")
        for path, detail in skipped:
            print(f"    - {path}: {detail}")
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
