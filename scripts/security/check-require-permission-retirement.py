#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""``@RequirePermission`` 退场门禁：存量只减不增，禁止新增注解。

为什么需要它
------------
接口权限的唯一真源已迁至 ``sys_resource`` / ``sys_resource_permission`` 资源清单，
运行期由资源驱动快照判权；``@RequirePermission`` 已标记 ``@Deprecated``，按服务分批退场。
退场期它仍是兜底与一致性哨兵，但一旦有人在新接口上继续加注解：

- 资源覆盖门禁会按注解自动对齐资源行，编译、单测、资源门禁全绿，反而掩盖退场进度；
- 注解与资源行形成双真源，漂移只在运行期指标 ``mismatch`` 里才可见。

因此用基线文件锁定每个 ``src/main`` 源文件的注解处数：只允许减少或持平，任何新增即阻断。

门禁口径
--------
1. 只扫 ``src/main``（排除 ``target`` 与 ``src/test``；测试可用注解验证兜底逻辑）；
2. 按「后端根目录相对路径 → 注解处数」与 ``require-permission-baseline.json`` 比对：
   - 基线中没有的文件出现 ``@RequirePermission`` → 失败（新文件或已退场文件回潮）；
   - 文件注解处数 > 基线 → 失败（新增注解）；
   - 处数减少或清零 → 通过（退场进度），退场一批后用 ``--update`` 收缩基线；
3. 基线文件缺失或格式非法 → 失败（防止删基线绕过门禁）；
4. 注解声明文件存在时必须带 ``@Deprecated``（防止退场完成前摘掉废弃标记）；
5. 扫描不到任何 Java 源文件 → 失败（防止扫描对象为 0 假绿）。

用法::

    python3 scripts/security/check-require-permission-retirement.py
    python3 scripts/security/check-require-permission-retirement.py --update
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import date
from typing import Dict, List

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402

ROOT = perm_scan.ROOT
BACKEND = perm_scan.backend_dir()
BASELINE_PATH = os.path.join(ROOT, "scripts", "security", "require-permission-baseline.json")
ANNOTATION = "RequirePermission"
ANNOTATION_DECL = os.path.join(
    "whale-sdk", "whale-auth-sdk", "src", "main", "java", "com", "bluewhale",
    "auth", "sdk", "annotation", "RequirePermission.java",
)


def scan_annotation_counts(backend: str) -> Dict[str, int]:
    """统计各 main 源文件中 @RequirePermission 的出现次数（键为后端根相对路径）。"""
    counts: Dict[str, int] = {}
    for path in perm_scan.iter_java_files(backend):
        text = open(path, encoding="utf-8").read()
        clean = perm_scan.strip_comments(text)
        n = sum(1 for a in perm_scan.iter_annotations(clean)
                if a.name.rsplit(".", 1)[-1] == ANNOTATION)
        if n:
            rel = os.path.relpath(path, backend).replace("\\", "/")
            counts[rel] = n
    return counts


def load_baseline(path: str) -> Dict[str, int]:
    """读取基线文件；缺失或格式非法抛 ValueError。"""
    if not os.path.exists(path):
        raise ValueError("基线文件缺失：{0}（请用 --update 生成）".format(
            os.path.relpath(path, ROOT).replace("\\", "/")))
    try:
        data = json.load(open(path, encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ValueError("基线文件无法解析：{0}".format(exc))
    files = data.get("files") if isinstance(data, dict) else None
    if not isinstance(files, dict):
        raise ValueError("基线文件格式非法：缺少 files 对象")
    baseline: Dict[str, int] = {}
    for key, value in files.items():
        if not isinstance(key, str) or not isinstance(value, int) or value <= 0:
            raise ValueError("基线条目非法：{0!r} = {1!r}（应为正整数）".format(key, value))
        baseline[key.replace("\\", "/")] = value
    return baseline


def write_baseline(path: str, counts: Dict[str, int]) -> None:
    """按当前扫描结果重写基线（仅保留非零条目，用于退场一批后收缩）。"""
    payload = {
        "version": 1,
        "generatedAt": date.today().isoformat(),
        "note": "@RequirePermission 退场基线：存量只减不增，禁止新增；退场一批后运行 --update 收缩",
        "total": sum(counts.values()),
        "files": {k: counts[k] for k in sorted(counts)},
    }
    with open(path, "w", encoding="utf-8", newline="\n") as fh:
        json.dump(payload, fh, ensure_ascii=False, indent=2)
        fh.write("\n")


def check_deprecated(backend: str, total: int) -> List[str]:
    """注解声明文件存在时必须带 @Deprecated；仍有使用时声明文件不得缺失。"""
    decl = os.path.join(backend, ANNOTATION_DECL)
    decl_rel = ANNOTATION_DECL.replace("\\", "/")
    if not os.path.exists(decl):
        if total > 0:
            return ["注解声明文件缺失但仍有 {0} 处使用：{1}".format(total, decl_rel)]
        return []
    clean = perm_scan.strip_comments(open(decl, encoding="utf-8").read())
    names = {a.name.rsplit(".", 1)[-1] for a in perm_scan.iter_annotations(clean)}
    if "Deprecated" not in names:
        return ["{0} 缺少 @Deprecated 标注（退场期注解必须声明废弃）".format(decl_rel)]
    return []


def main() -> int:
    parser = argparse.ArgumentParser(description="@RequirePermission 退场门禁")
    parser.add_argument("--update", action="store_true", help="按当前扫描结果收缩基线")
    args = parser.parse_args()

    if not os.path.isdir(BACKEND):
        print("[FAIL] 后端目录不存在：{0}".format(BACKEND), file=sys.stderr)
        return 1
    java_files = perm_scan.iter_java_files(BACKEND)
    if not java_files:
        print("[FAIL] 未扫描到任何 Java 源文件（{0}）—— 扫描对象为 0，判失败".format(BACKEND),
              file=sys.stderr)
        return 1

    counts = scan_annotation_counts(BACKEND)
    total = sum(counts.values())

    if args.update:
        write_baseline(BASELINE_PATH, counts)
        print("[OK] 基线已更新：{0} 个文件 / {1} 处 @RequirePermission".format(len(counts), total))
        return 0

    try:
        baseline = load_baseline(BASELINE_PATH)
    except ValueError as exc:
        print("[FAIL] {0}".format(exc), file=sys.stderr)
        return 1
    baseline_total = sum(baseline.values())

    violations: List[str] = []
    for rel, current in sorted(counts.items()):
        allowed = baseline.get(rel, 0)
        if allowed == 0:
            violations.append("新增 @RequirePermission：{0}（基线无此文件，当前 {1} 处）".format(rel, current))
        elif current > allowed:
            violations.append("新增 @RequirePermission：{0}（基线 {1} 处 → 当前 {2} 处）".format(
                rel, allowed, current))
    violations.extend(check_deprecated(BACKEND, total))

    if violations:
        for v in violations:
            print("[FAIL] " + v)
        print("[FAIL] @RequirePermission 退场门禁失败：共 {0} 项；存量基线 {1} 处，当前 {2} 处".format(
            len(violations), baseline_total, total))
        print("       注解已废弃：请改用资源清单登记接口权限（sys_resource / sys_resource_permission），"
              "确需调整基线须走评审")
        return 1

    retired = baseline_total - total
    print("[OK] @RequirePermission 退场门禁通过：main 源码 {0} 个文件 / {1} 处（基线 {2}，已退场 {3}）".format(
        len(counts), total, baseline_total, retired))
    return 0


if __name__ == "__main__":
    sys.exit(main())
