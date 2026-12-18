#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""接口资源覆盖门禁：代码端点 ↔ Flyway 资源种子清单 ↔ 权限绑定一致性。

为什么需要它
------------
资源驱动判权（P4）下「缺资源 = fail-closed 403」，而资源种子是构建期清单入 Flyway。
只在某个服务开闸前才校验一次，就会出现「代码加了接口 / 改了权限码，清单没跟着改」的静默漂移。
本门禁用与清单生成器同一套扫描库（`perm_scan.py`），保证「代码 == 清单」可复现。

门禁口径
--------
1. 扫描对象为 0（无端点或无资源种子）→ rc=1（防「删掉修复对象反而变绿」）；
2. 已接入服务（清单里出现过的服务）的**全部 `@RequirePermission` 接口**必须有资源行：
   - 有权限码 → `access_mode=PERMISSION` 且绑定权限码集合与注解一致；
   - 空权限码（仅登录）→ `access_mode=AUTHENTICATED`；
3. 任何资源种子不允许 `UNGOVERNED`（未治理禁入 CI）；`PERMISSION` 至少 1 个权限绑定；
4. 绑定指向的资源键必须存在；清单里的服务必须在源码里存在端点（防服务名写错）；
5. 未接入服务只报告待接入数量，不判失败（B1 起分批接入）。

环境变量 `WHALE_BACKEND_DIR` / `WHALE_AUTH_MIGRATION_DIR` 仅用于门禁负向验证。
"""
from __future__ import annotations

import glob
import io
import os
import re
import sys
from collections import Counter
from typing import Dict, List, Set, Tuple

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402

ROOT = perm_scan.ROOT
BACKEND = perm_scan.backend_dir()
AUTH_MIGRATION = os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
    BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-starter",
    "src", "main", "resources", "db", "migration",
)

VALID_MODES = {"PERMISSION", "AUTHENTICATED", "WHITELIST", "INTERNAL", "ABAC", "UNGOVERNED"}

# 公共 SDK 模块（非独立部署服务，控制器装配在宿主服务中，路径常带占位符）：不计入待接入服务
SDK_MODULES = {"whale-i18n-sdk", "whale-overview-sdk", "whale-spring-boot-starter"}

RESOURCE_ROW_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_type,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+service_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+http_method,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+path_pattern,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+access_mode,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+visibility",
    re.I | re.S,
)
# v2 资源行（带 parent_key；数据资源 http_method/path_pattern 为 NULL）
RESOURCE_ROW_V2_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_type,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+parent_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+service_name,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+http_method,\s*"
    r"(NULL|'((?:[^']|'')*)')\s+AS\s+path_pattern,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+resource_name,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+access_mode,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+visibility",
    re.I | re.S,
)
PERM_ROW_RE = re.compile(
    r"SELECT\s+'((?:[^']|'')*)'\s+AS\s+resource_key,\s*"
    r"'((?:[^']|'')*)'\s+AS\s+perm_code",
    re.I | re.S,
)


def unescape_sql(value: str) -> str:
    # 生成器 sql_escape：反斜杠 → \\、单引号 → ''；解析时按 MySQL 字符串字面量口径还原
    return value.replace("''", "'").replace("\\\\", "\\")


def sql_optional(raw: str, inner: str) -> str:
    """解析 `NULL` 或字符串字面量形态的可空列。"""
    if raw.upper() == "NULL":
        return ""
    return unescape_sql(inner)


def split_sql_statements(text: str) -> List[str]:
    """按分号切分 SQL 语句（感知单引号字符串，避免把资源名里的 `;` 当语句分隔）。"""
    statements: List[str] = []
    buf: List[str] = []
    in_quote = False
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        if in_quote:
            buf.append(ch)
            if ch == "'":
                if i + 1 < n and text[i + 1] == "'":
                    buf.append(text[i + 1])
                    i += 2
                    continue
                in_quote = False
            i += 1
            continue
        if ch == "'":
            in_quote = True
            buf.append(ch)
        elif ch == ";":
            statements.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
        i += 1
    if "".join(buf).strip():
        statements.append("".join(buf))
    return statements


def scan_resource_seeds() -> Tuple[Dict[str, Dict[str, str]], Dict[str, Set[str]], List[str]]:
    """解析 Flyway V*.sql 中的资源种子与权限绑定。"""
    resources: Dict[str, Dict[str, str]] = {}
    bindings: Dict[str, Set[str]] = {}
    files: List[str] = []
    if not os.path.isdir(AUTH_MIGRATION):
        return resources, bindings, files
    for path in sorted(glob.glob(os.path.join(AUTH_MIGRATION, "V*.sql"))):
        text = io.open(path, encoding="utf-8", errors="replace").read()
        if "sys_resource" not in text:
            continue
        touched = False
        for stmt in split_sql_statements(text):
            if re.search(r"INSERT\s+INTO\s+sys_resource\s*\(", stmt, re.I):
                v2_matches = list(RESOURCE_ROW_V2_RE.finditer(stmt))
                if v2_matches:
                    for m in v2_matches:
                        key = unescape_sql(m.group(1))
                        resources[key] = {
                            "resource_key": key,
                            "resource_type": unescape_sql(m.group(2)),
                            "parent_key": sql_optional(m.group(3), m.group(4)),
                            "service_name": unescape_sql(m.group(5)),
                            "http_method": sql_optional(m.group(6), m.group(7)),
                            "path_pattern": sql_optional(m.group(8), m.group(9)),
                            "resource_name": unescape_sql(m.group(10)),
                            "access_mode": unescape_sql(m.group(11)),
                            "visibility": unescape_sql(m.group(12)),
                            "file": os.path.basename(path),
                        }
                        touched = True
                else:
                    for m in RESOURCE_ROW_RE.finditer(stmt):
                        key = unescape_sql(m.group(1))
                        resources[key] = {
                            "resource_key": key,
                            "resource_type": unescape_sql(m.group(2)),
                            "parent_key": "",
                            "service_name": unescape_sql(m.group(3)),
                            "http_method": unescape_sql(m.group(4)),
                            "path_pattern": unescape_sql(m.group(5)),
                            "resource_name": unescape_sql(m.group(6)),
                            "access_mode": unescape_sql(m.group(7)),
                            "visibility": unescape_sql(m.group(8)),
                            "file": os.path.basename(path),
                        }
                        touched = True
            elif re.search(r"INSERT\s+INTO\s+sys_resource_permission", stmt, re.I):
                for m in PERM_ROW_RE.finditer(stmt):
                    key = unescape_sql(m.group(1))
                    code = unescape_sql(m.group(2))
                    bindings.setdefault(key, set()).add(code)
                    touched = True
        if touched:
            files.append(os.path.basename(path))
    return resources, bindings, files


def main() -> int:
    scan = perm_scan.scan_repository(BACKEND)
    if not scan.endpoints:
        print("[FAIL] 未扫描到任何接口端点 —— 扫描对象为 0，判失败", file=sys.stderr)
        return 1
    resources, bindings, seed_files = scan_resource_seeds()
    if not resources:
        print("[FAIL] 未从迁移解析到任何资源种子（sys_resource）—— 扫描对象为 0，判失败", file=sys.stderr)
        return 1

    violations: List[str] = []
    # 1) 资源种子自身合法性
    for key, r in sorted(resources.items()):
        mode = r["access_mode"]
        rtype = r["resource_type"]
        if mode not in VALID_MODES:
            violations.append("资源 {0}（{1}）治理状态非法：{2}".format(key, r["file"], mode))
        if mode == "UNGOVERNED":
            violations.append("资源 {0}（{1}）未治理（UNGOVERNED 禁入 CI，请绑定权限/白名单/内网/仅登录）"
                              .format(key, r["file"]))
        if mode == "PERMISSION" and not bindings.get(key):
            violations.append("资源 {0} 为 PERMISSION 但未绑定任何权限码".format(key))
        if rtype in ("DATA_OBJECT", "FIELD"):
            if mode != "ABAC":
                violations.append("数据资源 {0} 治理状态应为 ABAC（实际 {1}）".format(key, mode))
            if rtype == "FIELD":
                parent = r.get("parent_key") or ""
                parent_row = resources.get(parent)
                if not parent:
                    violations.append("字段资源 {0} 缺少 parent_key".format(key))
                elif parent_row is None or parent_row["resource_type"] != "DATA_OBJECT":
                    violations.append("字段资源 {0} 的父资源 {1} 不存在或不是 DATA_OBJECT".format(key, parent))
        elif mode == "ABAC":
            violations.append("非数据资源 {0} 不应使用 ABAC 治理状态".format(key))
    for key in sorted(bindings):
        if key not in resources:
            violations.append("权限绑定 {0} 指向的资源键不在资源种子中".format(key))

    # 1.1) 源码中的数据资源声明必须已登记（@DataResource / @DataField → sys_resource）
    for decl in scan.data_resources:
        row = resources.get(decl.key)
        if row is None:
            violations.append("数据对象缺少资源行：{0}（{1}#{2}，{3}）".format(
                decl.key, decl.class_name, decl.member, decl.file))
        elif row["resource_type"] != "DATA_OBJECT":
            violations.append("数据对象 {0} 资源类型应为 DATA_OBJECT（实际 {1}）".format(decl.key, row["resource_type"]))
    for field in scan.data_fields:
        key = field.resource_key
        row = resources.get(key)
        if row is None:
            violations.append("数据字段缺少资源行：{0}（{1}#{2}，{3}）".format(
                key, field.class_name, field.field_name, field.file))
        elif row["resource_type"] != "FIELD":
            violations.append("数据字段 {0} 资源类型应为 FIELD（实际 {1}）".format(key, row["resource_type"]))
        elif (row.get("parent_key") or "") != field.parent_key:
            violations.append("数据字段 {0} 的 parent_key 与源码不一致（期望 {1}）".format(key, field.parent_key))
    # 1.2) 方法级 @DataResource（对象级判权执行点）必须指向已声明的数据对象，且动作在声明动作集内
    declared_by_key = {decl.key: decl for decl in scan.data_resources}
    for point in scan.data_points:
        decl = declared_by_key.get(point.key)
        if decl is None:
            violations.append("数据执行点指向未声明的数据对象：{0}（{1}#{2}，{3}）".format(
                point.key, point.class_name, point.method_name, point.file))
        elif point.action not in decl.actions:
            violations.append("数据执行点动作 {0} 未在对象 {1} 的声明动作集内（{2}#{3}）".format(
                point.action, point.key, point.class_name, point.method_name))

    onboarded: Set[str] = {r["service_name"] for r in resources.values() if r["resource_type"] == "API"}
    scanned_services: Set[str] = {e.service_name for e in scan.endpoints if e.service_name}
    for svc in sorted(onboarded):
        if svc not in scanned_services:
            violations.append("资源种子中的服务 {0} 在源码里没有任何接口（服务名写错或服务已删除）".format(svc))

    # 2) 已接入服务：受保护接口必须与清单一致
    covered = 0
    for ep in scan.endpoints:
        if ep.service_name not in onboarded or not ep.annotated:
            continue
        key = ep.resource_key
        r = resources.get(key)
        if r is None:
            violations.append("接口缺失资源行：{0}（{1}#{2}，{3}）".format(
                key, ep.class_name, ep.method_name, ep.file))
            continue
        covered += 1
        expected_mode = "PERMISSION" if ep.perm_codes else "AUTHENTICATED"
        if r["access_mode"] != expected_mode:
            violations.append("资源 {0} 治理状态 {1} 与注解不一致（期望 {2}）".format(
                key, r["access_mode"], expected_mode))
        expected_codes = set(ep.perm_codes)
        actual_codes = bindings.get(key, set())
        if expected_codes and actual_codes != expected_codes:
            violations.append("资源 {0} 权限绑定不一致：注解 {1} ≠ 清单 {2}".format(
                key, sorted(expected_codes), sorted(actual_codes)))

    # 3) 未接入服务只报告
    pending = Counter(e.service_name for e in scan.endpoints
                      if e.annotated and e.service_name not in onboarded
                      and e.service_name not in SDK_MODULES)
    print("扫描端点 {0} 个（受 @RequirePermission 保护 {1} 个）；资源种子 {2} 条（{3}）；已接入服务 {4} 个；"
          "已校验受保护接口 {5} 个".format(
              len(scan.endpoints), sum(1 for e in scan.endpoints if e.annotated),
              len(resources), ",".join(seed_files) or "-", len(onboarded), covered))
    if pending:
        print("未接入服务（{0} 个，待分批接入）：{1}".format(
            len(pending), ", ".join("{0}({1})".format(k, v) for k, v in pending.most_common(8))))
    mode_counter = Counter(r["access_mode"] for r in resources.values())
    type_counter = Counter(r["resource_type"] for r in resources.values())
    print("资源治理状态分布：{0}；资源类型分布：{1}".format(dict(mode_counter), dict(type_counter)))
    print("数据资源声明扫描：数据对象 {0} 个、字段 {1} 个、执行点 {2} 个".format(
        len(scan.data_resources), len(scan.data_fields), len(scan.data_points)))

    if violations:
        for v in violations[:40]:
            print("  FAIL {0}".format(v))
        if len(violations) > 40:
            print("  …… 另有 {0} 条".format(len(violations) - 40))
        print("[FAIL] 接口资源覆盖门禁失败：{0} 项".format(len(violations)), file=sys.stderr)
        return 1
    print("[OK] 已接入服务受保护接口均有资源且治理状态/权限绑定与源码一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
