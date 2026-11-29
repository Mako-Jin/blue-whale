#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""内网 JSON 长 ID 解析门禁：`id` 只按 Number 收，字符串形态会被静默丢弃。

背景
----
平台口径是「Long 一律字符串」：`SpringdocConfig` 把 OpenAPI 的 int64 改写成 string，
服务间 `Map<String,Object>` 手工解析时，`id` / `xxxId` 字段拿到的是 **JSON 字符串**。
客户端若写

    Object id = map.get("id");
    if (id instanceof Number number) { ... }

字符串形态会整条被跳过，且通常不抛异常——典型表现为「接口 200、功能永不生效」。
2026-11-29 OA 待办通知正是如此：`UserDirectoryGatewayImpl` 只认 `Number`，
Auth 返回的 `id: "900000101"` 被丢掉 → 日志一句 `审批人账号未匹配到用户` → 通知永远不发。

判据（两条都为「必须同时支持 Number 与 String」）
------------------------------------------------
A. `map.get("id")` / `get("xxxId")` / `get(FIELD_ID)` 后跟 `instanceof Number`
   —— 同一语句上下 3 行内必须出现 `instanceof String`，否则 FAIL。
B. `.filter(Number.class::isInstance)`
   —— id 解析里出现即 FAIL（该方法内必须显式做字符串回退）。

用法
----
    python scripts/check-json-id-parsing.py
    WHALE_GATE_BACKEND=<空目录> python scripts/check-json-id-parsing.py   # 验证零对象守卫

退出码：0 通过；1 有违规；2 扫描对象为 0（视为失败，防「没扫到当成过」）。
"""

from __future__ import annotations

import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = Path(os.environ.get("WHALE_GATE_BACKEND", ROOT / "whale-backend"))

#: `get("id")` / `get("userId")` / `get(FIELD_ID)` 后跟 instanceof Number
ID_GET = re.compile(r'\.get\(\s*(?:"(?:id|[a-zA-Z]*Id|ID)"|FIELD_ID)\s*\)\s*instanceof\s+Number')
#: 无类型过滤器的 id 集合解析
NUMBER_FILTER = re.compile(r"\.filter\(\s*Number\.class::isInstance\s*\)")
#: 同一语句里的字符串回退
STRING_BRANCH = re.compile(r"instanceof\s+String|String\.valueOf|Long\.valueOf|Long\.parseLong")

WINDOW = 3


def java_files(base: Path) -> list[Path]:
    """扫描范围为服务主代码（排除测试与构建产物）。"""
    files: list[Path] = []
    for path in base.rglob("*.java"):
        text = path.as_posix()
        if "/target/" in text or "/src/test/" in text:
            continue
        files.append(path)
    return files


def scan(path: Path) -> list[tuple[int, str]]:
    """返回 [(行号, 命中说明)]。"""
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    hits: list[tuple[int, str]] = []
    for index, line in enumerate(lines):
        if line.lstrip().startswith(("*", "//", "/*")):
            continue
        if NUMBER_FILTER.search(line):
            hits.append((index + 1, "id 解析用 Number.class::isInstance 过滤，字符串形态被丢弃"))
            continue
        if not ID_GET.search(line):
            continue
        window = lines[max(0, index - WINDOW): index + WINDOW + 1]
        if any(STRING_BRANCH.search(item) for item in window):
            continue
        hits.append((index + 1, "id 只按 Number 解析，缺少字符串分支"))
    return hits


def main() -> int:
    files = java_files(BACKEND)
    if not files:
        print(f"[FAIL] 扫描对象为 0：{BACKEND} 下没有可检查的 Java 源文件")
        return 2
    violations: list[str] = []
    for path in files:
        for line_no, reason in scan(path):
            violations.append(f"{path.relative_to(ROOT) if path.is_relative_to(ROOT) else path}:{line_no} {reason}")
    if violations:
        print(f"[FAIL] JSON 长 ID 解析违规 {len(violations)} 处：")
        for item in violations:
            print("  -", item)
        print("\n修法：Number 与 String 都要接（参考 contract `parseId` / mail `parseId`）。")
        return 1
    print(f"[OK] JSON 长 ID 解析 {len(files)} 个文件，无违规")
    return 0


if __name__ == "__main__":
    sys.exit(main())
