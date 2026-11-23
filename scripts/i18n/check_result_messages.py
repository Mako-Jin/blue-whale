#!/usr/bin/env python3
"""校验 ResultMessages.text 的结果文案词条完整性。

检查项：
1. 必须扫描到引用（防止门禁因扫描对象为 0 而形同虚设）；
2. 每个键在 messages / messages_zh_CN / messages_en_US 三份资源中齐备；
3. 中文词条与代码里的中文兜底逐字一致（改动中文文案必须同步改词条）；
4. 英文词条不含中文，且与中文不同（防止只复制一份）。

用法：python scripts/i18n/check_result_messages.py
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "whale-backend"
BUNDLE_DIR = BACKEND / "whale-common" / "whale-common-core" / "src" / "main" / "resources" / "i18n" / "common"
BUNDLES = ("messages.properties", "messages_zh_CN.properties", "messages_en_US.properties")

CALL = re.compile(r'ResultMessages\.text\(\s*"([^"]+)"\s*,\s*"((?:[^"\\]|\\.)*)"', re.S)
HAN = re.compile(r"[\u4e00-\u9fff]")
ESCAPES = {"n": "\n", "t": "\t", "r": "\r", '"': '"', "\\": "\\"}


def unescape(value: str) -> str:
    """还原 Java 字符串字面量里使用的转义。"""
    out: list[str] = []
    i = 0
    while i < len(value):
        if value[i] == "\\" and i + 1 < len(value):
            out.append(ESCAPES.get(value[i + 1], value[i + 1]))
            i += 2
        else:
            out.append(value[i])
            i += 1
    return "".join(out)


def load_bundle(path: Path) -> dict[str, str]:
    items: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        text = line.strip()
        if not text or text.startswith("#") or "=" not in text:
            continue
        key, value = text.split("=", 1)
        items[key.strip()] = value
    return items


def main() -> int:
    refs: dict[str, list[tuple[Path, str]]] = {}
    for path in sorted(BACKEND.rglob("*.java")):
        if "target" in path.parts or "test" in path.parts:
            continue
        text = path.read_text(encoding="utf-8")
        for match in CALL.finditer(text):
            refs.setdefault(match.group(1), []).append((path, unescape(match.group(2))))

    problems: list[str] = []
    if not refs:
        problems.append("未扫描到任何 ResultMessages.text 引用，门禁无校验对象")

    bundles = {name: load_bundle(BUNDLE_DIR / name) for name in BUNDLES}
    for key, sites in sorted(refs.items()):
        for name in BUNDLES:
            if key not in bundles[name]:
                problems.append(f"{key}: {name} 缺少词条")
        zh = bundles["messages_zh_CN.properties"].get(key)
        en = bundles["messages_en_US.properties"].get(key)
        for path, fallback in sites:
            if zh is not None and fallback != zh:
                problems.append(f"{key}: 代码中文兜底与中文词条不一致（{path}）")
        if en is not None and HAN.search(en):
            problems.append(f"{key}: 英文词条含中文")
        if en is not None and zh is not None and en == zh:
            problems.append(f"{key}: 英文词条与中文相同，疑似未翻译")

    if problems:
        print(f"结果文案 i18n 校验失败：{len(problems)} 项")
        for problem in problems[:40]:
            print("  FAIL:", problem)
        return 1
    print(f"结果文案 i18n 校验通过：{len(refs)} 个 key / {sum(len(v) for v in refs.values())} 处引用。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
