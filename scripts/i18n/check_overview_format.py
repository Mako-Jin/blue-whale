#!/usr/bin/env python3
"""概览排版口径跨端一致性门禁。

后端 Overviews.formatValue(format, value, locale) 与前端 overview.ts#formatValue(format, value, locale)
各有一套英文排版：K/M/B 折算与 d/h/min/s 时长。口径一旦单边漂移，同一份数据在城里
（前端排版）与数枢殿总控表（服务端排版）会显示成两个数，且不会报错。

校验两端英文分支都包含同一组阈值、单位后缀与符号；任一分支缺失或口径漂移即失败。
扫描对象为 0 时也判失败，防止路径写错导致门禁静默全绿。

用法：python scripts/i18n/check_overview_format.py
"""
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
JAVA = (ROOT / "whale-backend/whale-sdk/whale-overview-sdk/src/main/java/"
        "com/bluewhale/overview/support/Overviews.java")
TS = ROOT / "whale-frontend/platform-apps/whale-world/src/world/overview.ts"

# 后端英文分支的标志与必需 token
JAVA_BRANCHES = {
    "scale": ("private static String scale(double value, Locale locale)", [
        "BILLION", "MILLION", "THOUSAND", "%.1fB", "%.1fM", "%.1fK", "%,d", "Locale.US"]),
    "duration": ("private static String duration(double seconds, Locale locale)", [
        "SECONDS_PER_DAY", "SECONDS_PER_HOUR", "SECONDS_PER_MINUTE",
        "%.1fd", "%.1fh", '"min"', '+ "s"']),
}
# 前端英文分支按函数名定位；模板字符串的单位后缀写成 }B / }min 形式
TS_BRANCHES = {
    "formatCount": ("const formatCount =", [
        "1e9", "1e6", "1e3", ".toFixed(1)", "}B", "}M", "}K", "toLocaleString('en-US')"]),
    "formatDuration": ("const formatDuration =", [
        "86400", "3600", "60", ".toFixed(1)", "}d", "}h", "}min", "}s"]),
}


def branch_after(src, anchor, marker, closing):
    """从函数锚点之后找到英文 if 分支，截到同缩进的右花括号。"""
    start = src.index(marker, src.index(anchor))
    end = src.index(closing, start)
    return src[start:end]


def java_constants(src):
    """解析 Java 里的折算阈值常量，供比较表达式换算成数值。"""
    out = {}
    for match in re.finditer(r"private static final (?:double|int) (\w+) = ([\d_eE.+-]+);", src):
        try:
            out[match.group(1)] = float(match.group(2).replace("_", ""))
        except ValueError:
            pass
    return out


def thresholds(branch, constants):
    """提取分支里「变量 >= 阈值」的阈值数值，降序排列。"""
    values = []
    for match in re.finditer(r"(?:abs|Math\.abs\(n\)|safe|s)\s*>=\s*([A-Za-z_]\w*|[\d.eE+-]+)", branch):
        token = match.group(1)
        if token in constants:
            values.append(constants[token])
        else:
            try:
                values.append(float(token))
            except ValueError:
                pass
    return sorted(values, reverse=True)


def main():
    errors = []
    if not JAVA.exists() or not TS.exists():
        print("[FAIL] 排版源码不存在：JAVA=%s TS=%s" % (JAVA.exists(), TS.exists()))
        return 1

    java_src = JAVA.read_text(encoding="utf-8")
    ts_src = TS.read_text(encoding="utf-8")
    scanned = 0
    branches = {}

    for name, (anchor, tokens) in JAVA_BRANCHES.items():
        try:
            branch = branch_after(java_src, anchor, "if (isEnglish(locale))", "\n        }")
        except ValueError:
            errors.append(f"[java] 找不到 {name} 的英文分支")
            continue
        if not branch.strip():
            errors.append(f"[java] {name} 英文分支为空，门禁失效")
            continue
        scanned += 1
        branches["java." + name] = branch
        for token in tokens:
            if token not in branch:
                errors.append(f"[java] {name} 英文分支缺少口径 token: {token}")

    for name, (anchor, tokens) in TS_BRANCHES.items():
        try:
            branch = branch_after(ts_src, anchor, "if (isEnglishLocale(locale))", "\n  }")
        except ValueError:
            errors.append(f"[ts] 找不到 {name} 的英文分支")
            continue
        if not branch.strip():
            errors.append(f"[ts] {name} 英文分支为空，门禁失效")
            continue
        scanned += 1
        branches["ts." + name] = branch
        for token in tokens:
            if token not in branch:
                errors.append(f"[ts] {name} 英文分支缺少口径 token: {token}")

    # 阈值必须逐值相等：只查 token 存在抓不到「1e3 改成 1e4」这类单边漂移
    constants = java_constants(java_src)
    for java_name, ts_name, label in (("java.scale", "ts.formatCount", "K/M/B"),
                                      ("java.duration", "ts.formatDuration", "d/h/min/s")):
        if java_name not in branches or ts_name not in branches:
            continue
        java_values = thresholds(branches[java_name], constants)
        ts_values = thresholds(branches[ts_name], {})
        if not java_values or not ts_values:
            errors.append(f"[{label}] 阈值提取为空，门禁失效")
        elif java_values != ts_values:
            errors.append(f"[{label}] 阈值漂移：java={java_values} ts={ts_values}")

    # 两种语言都必须保留 ¥ 与 %，避免单边换成 $ 或改百分比口径
    if '"¥"' not in java_src:
        errors.append("[java] 金额前缀 ¥ 缺失")
    if "¥${" not in ts_src and "¥`" not in ts_src:
        errors.append("[ts] 金额前缀 ¥ 缺失")
    if '"%.1f%%"' not in java_src:
        errors.append("[java] 百分比乘 100 口径缺失")
    if "(Number(ratio) * 100).toFixed(1)" not in ts_src:
        errors.append("[ts] 百分比乘 100 口径缺失")

    if scanned == 0:
        errors.append("四个英文分支一个都没扫到，门禁失效")

    if errors:
        print(f"[FAIL] 概览排版跨端口径不一致，问题 {len(errors)} 处：")
        for item in errors[:20]:
            print("  " + item)
        return 1
    print("[PASS] 概览排版跨端口径一致：K/M/B 与 d/h/min/s、¥ 前缀、百分比乘 100，"
          f"扫描 {scanned} 个英文分支")
    return 0


if __name__ == "__main__":
    sys.exit(main())
