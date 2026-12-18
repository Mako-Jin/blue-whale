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
2. 已接入服务（清单里出现过的服务）的**全部接口**必须有资源行（`@RequirePermission` 注解可选）：
   - 有注解有权限码 → `access_mode=PERMISSION` 且绑定权限码集合与注解一致；
   - 有注解空权限码（仅登录）→ `access_mode=AUTHENTICATED`；
   - 无注解 → 以资源行为真源（含 `gen-resource-manifest.py` 继承的既有绑定），仅要求行存在；
   - 资源行不得残留源码已不存在的接口（端点删除/改路径需同步更新清单）；
3. 任何资源种子不允许 `UNGOVERNED`（未治理禁入 CI）；`PERMISSION` 至少 1 个权限绑定；
4. 绑定指向的资源键必须存在；清单里的服务必须在源码里存在端点（防服务名写错）；
5. 未接入服务只报告待接入数量，不判失败（B1 起分批接入）。

环境变量 `WHALE_BACKEND_DIR` / `WHALE_AUTH_MIGRATION_DIR` 仅用于门禁负向验证。
"""
from __future__ import annotations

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

# 公共 SDK 模块（非独立部署服务，控制器装配在宿主服务中，路径常带占位符）：不计入待接入服务；
# 宿主显式开启功能开关时 perm_scan 已按宿主服务归属展开，其接口随宿主一并校验。
SDK_MODULES = set(perm_scan.SDK_MODULES)

# 资源种子解析统一收口到 perm_scan（清单生成器「种子继承」与门禁共用同一套口径，避免漂移）
def scan_resource_seeds() -> Tuple[Dict[str, Dict[str, str]], Dict[str, Set[str]], List[str]]:
    """解析 Flyway V*.sql 中的资源种子与权限绑定。"""
    return perm_scan.scan_resource_seeds(AUTH_MIGRATION)


def _seg_match(pattern_seg: str, path_seg: str) -> bool:
    """模板段匹配：`{var}` / `*` 匹配任意单段，其余按字面量比较（模板 vs 模板口径）。"""
    if pattern_seg.startswith("{") and pattern_seg.endswith("}"):
        return bool(path_seg)
    if pattern_seg == "*":
        return bool(path_seg)
    return pattern_seg == path_seg


def _path_match(pattern: str, path: str) -> bool:
    """按 Spring PathPattern 的常见形态匹配（含尾部 `**`），用于运行期首条命中校验。"""
    ps = pattern.strip("/").split("/") if pattern.strip("/") else []
    xs = path.strip("/").split("/") if path.strip("/") else []
    if "**" in ps:
        head = ps[:ps.index("**")]
        return len(xs) >= len(head) and all(_seg_match(p, x) for p, x in zip(head, xs))
    return len(ps) == len(xs) and all(_seg_match(p, x) for p, x in zip(ps, xs))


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

    # 2) 已接入服务：全部接口必须有资源行；带 @RequirePermission 时校验与注解一致
    #    （注解可选：退场后资源行即真源，无注解接口不再从注解回推）
    covered = 0
    endpoint_keys: Set[str] = set()
    for ep in scan.endpoints:
        if ep.service_name not in onboarded or not ep.http_method or ep.service_name in SDK_MODULES:
            continue
        key = ep.resource_key
        endpoint_keys.add(key)
        r = resources.get(key)
        if r is None:
            violations.append("接口缺失资源行：{0}（{1}#{2}，{3}）".format(
                key, ep.class_name, ep.method_name, ep.file))
            continue
        covered += 1
        if not ep.annotated:
            continue
        expected_mode = "PERMISSION" if ep.perm_codes else "AUTHENTICATED"
        if r["access_mode"] != expected_mode:
            violations.append("资源 {0} 治理状态 {1} 与注解不一致（期望 {2}）".format(
                key, r["access_mode"], expected_mode))
        expected_codes = set(ep.perm_codes)
        actual_codes = bindings.get(key, set())
        if expected_codes and actual_codes != expected_codes:
            violations.append("资源 {0} 权限绑定不一致：注解 {1} ≠ 清单 {2}".format(
                key, sorted(expected_codes), sorted(actual_codes)))

    # 2.1) 资源行不得残留已不存在的接口（端点删除/改路径后清单需同步更新）
    for key, r in sorted(resources.items()):
        if r["resource_type"] == "API" and key not in endpoint_keys:
            violations.append("资源行对应接口已不存在：{0}（{1}）".format(key, r["file"]))

    # 2.2) 运行期匹配自证：服务侧快照按 resource_key 升序取首条命中（findEnabledByService 排序），
    #      校验每个接口首条命中就是自己的资源行（防止 `{id}` 之类模板行遮蔽静态路径行）
    rules_by_service: Dict[str, List[Dict[str, str]]] = {}
    for r in resources.values():
        if r["resource_type"] == "API":
            rules_by_service.setdefault(r["service_name"], []).append(r)
    for svc_rules in rules_by_service.values():
        svc_rules.sort(key=lambda x: x["resource_key"])
    runtime_checked = 0
    for ep in scan.endpoints:
        if ep.service_name not in onboarded or not ep.http_method or ep.service_name in SDK_MODULES:
            continue
        runtime_checked += 1
        hits = [r for r in rules_by_service.get(ep.service_name, [])
                if (r["http_method"] or "").upper() == ep.http_method.upper()
                and _path_match(r["path_pattern"] or "", ep.path)]
        if not hits:
            violations.append("接口运行期无资源行命中：{0}".format(ep.resource_key))
        elif hits[0]["resource_key"] != ep.resource_key:
            violations.append("接口运行期首条命中被遮蔽：{0} -> {1}".format(
                ep.resource_key, hits[0]["resource_key"]))

    # 3) 未接入服务只报告
    pending = Counter(e.service_name for e in scan.endpoints
                      if e.annotated and e.service_name not in onboarded
                      and e.service_name not in SDK_MODULES)
    print("扫描端点 {0} 个（受 @RequirePermission 保护 {1} 个）；资源种子 {2} 条（{3}）；已接入服务 {4} 个；"
          "已校验接口 {5} 个；运行期首条命中校验 {6} 个".format(
              len(scan.endpoints), sum(1 for e in scan.endpoints if e.annotated),
              len(resources), ",".join(seed_files) or "-", len(onboarded), covered, runtime_checked))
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
    print("[OK] 已接入服务全部接口均有资源行；带注解接口治理状态/权限绑定与源码一致")
    return 0


if __name__ == "__main__":
    sys.exit(main())
