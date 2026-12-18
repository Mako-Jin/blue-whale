#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""接口/数据资源清单生成器：扫描后端控制器，产出资源清单 JSON 与 Flyway 资源种子 SQL。

用法
----
    python scripts/security/gen-resource-manifest.py --service whale-service-auth --out out.json
    python scripts/security/gen-resource-manifest.py --service whale-service-auth --emit-sql V70__xxx.sql
    python scripts/security/gen-resource-manifest.py --all --out manifest.json     # 全仓清单（B1 起分批落地）

治理状态归类口径（仅 API 资源）
------------------------------
- 方法有 `@RequirePermission("码")` → `PERMISSION`，绑定该权限码；
- 方法有 `@RequirePermission`（空值，仅要求登录）→ `AUTHENTICATED`；
- 无 `@RequirePermission` 且已存在同资源键的 Flyway 资源行 → 继承该行的治理状态与权限绑定
  （`classifiedBy=manifest-inherited`）：`@RequirePermission` 退场后资源表即真源，重生成清单不丢绑定；
- 无注解且路径含 `/internal` → `INTERNAL`（内网令牌）；
- 无注解且命中 `sys_gateway_whitelist` 迁移种子 → `WHITELIST`；
- 其余无注解接口默认 `AUTHENTICATED`（由各服务安全配置决定，清单会标注 `classifiedBy=default`）。

资源种子是「构建期清单」：真源入 Flyway（先迁移后起服），启动上报只做对账。
"""
from __future__ import annotations

import argparse
import io
import json
import os
import re
import sys
from typing import Dict, List, Optional, Tuple

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402

ROOT = perm_scan.ROOT
BACKEND = perm_scan.backend_dir()
AUTH_MIGRATION = os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
    BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-starter",
    "src", "main", "resources", "db", "migration",
)

MANIFEST_SQL_MARKER = "-- RESOURCE_MANIFEST_SQL v1"
RESOURCE_ACCESS_MODES = {"PERMISSION", "AUTHENTICATED", "WHITELIST", "INTERNAL", "UNGOVERNED"}


def sql_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("'", "''")


def ant_to_regex(pattern: str) -> re.Pattern:
    """把 Ant 风格路径（`**` / `*` / `?`）编译为正则。"""
    out = ["^"]
    i = 0
    n = len(pattern)
    while i < n:
        ch = pattern[i]
        if ch == "*":
            if i + 1 < n and pattern[i + 1] == "*":
                out.append(".*")
                i += 2
                while i < n and pattern[i] == "*":
                    i += 1
                continue
            out.append("[^/]*")
        elif ch == "?":
            out.append("[^/]")
        else:
            out.append(re.escape(ch))
        i += 1
    out.append("$")
    return re.compile("".join(out))


GATEWAY_APP_YML = os.path.join(
    BACKEND, "whale-services", "whale-service-gateway", "src", "main", "resources", "application.yml",
)


def load_gateway_local_whitelist() -> List[Tuple[str, str]]:
    """从网关本地兜底 white-list（application.yml）解析放行路径（http_method=*）。

    网关按「远程 sys_gateway_whitelist ∪ 本地 white-list」放行；只解析远程迁移会漏掉
    /pay/v1/callback/** 这类仅配在本地兜底的外部回调，清单会误判为 AUTHENTICATED。
    """
    patterns: List[Tuple[str, str]] = []
    if not os.path.isfile(GATEWAY_APP_YML):
        return patterns
    text = io.open(GATEWAY_APP_YML, encoding="utf-8", errors="replace").read()
    in_section = False
    for line in text.splitlines():
        stripped = line.strip()
        if not in_section:
            if stripped == "white-list:":
                in_section = True
            continue
        if not stripped or stripped.startswith("#"):
            continue
        indent = len(line) - len(line.lstrip())
        if indent <= 4:
            break
        m = re.match(r"^\s*-\s*['\"]?(/[^'\"\s#]+)['\"]?\s*$", line)
        if m:
            patterns.append((m.group(1), "*"))
    return patterns


def load_whitelist_patterns() -> List[Tuple[str, str]]:
    """从 Flyway 迁移 + 网关本地兜底配置解析网关白名单（path_pattern, http_method）。"""
    patterns: List[Tuple[str, str]] = []
    if os.path.isdir(AUTH_MIGRATION):
        for path in sorted(os.listdir(AUTH_MIGRATION)):
            if not path.startswith("V") or not path.endswith(".sql"):
                continue
            text = io.open(os.path.join(AUTH_MIGRATION, path), encoding="utf-8", errors="replace").read()
            for stmt in text.split(";"):
                if "sys_gateway_whitelist" not in stmt or "INSERT" not in stmt.upper():
                    continue
                for m in re.finditer(r"'(/[^']*)'\s*,\s*'([^']*)'", stmt):
                    patterns.append((m.group(1), m.group(2)))
    patterns.extend(load_gateway_local_whitelist())
    return patterns


# 内网令牌默认保护路径（与 InternalTokenProperties.pathPatterns 缺省值及 assistant 显式配置对齐）：
# 这类接口不经 @RequirePermission，由 InternalTokenFilter 校验 X-Internal-Token，治理状态应为 INTERNAL。
INTERNAL_TOKEN_PATTERNS = ("/**/internal/**", "/audit/v1/log/ingest", "/audit/v1/log/ingest/**",
                           "/assistant/openapi/**")

# 自带独立鉴权、不走平台登录态的端点（不命中网关白名单也不走内网令牌）：
# /agent/mcp 由 McpController 校验 X-MCP-Token，IDE 直连 8090，无 X-User-Id。
SELF_AUTH_WHITELIST_PATTERNS = ("/agent/mcp",)

# 公共 SDK 模块（非独立部署服务）：其控制器装配在宿主服务里，路径常带 ${...} 占位符，
# 资源清单按宿主服务登记；生成器不为 SDK 模块名产出资源，门禁也不把它们算作待接入服务。
SDK_MODULES = ("whale-i18n-sdk", "whale-overview-sdk", "whale-spring-boot-starter")


def strip_version_segment(path: str) -> str:
    """去掉路径中的 API 版本段：/audit/v1/log/x -> /audit/log/x。

    部分历史白名单种子（如 V13）按未版本化路径登记，随后由 V38 等迁移 UPDATE 追加 /v1；
    扫描器只解析 INSERT 种子，因此匹配时同时尝试去掉版本段的形态。
    """
    m = re.match(r"^(/[^/]+)/v\d+(/.*)$", path)
    return m.group(1) + m.group(2) if m else path


def matches_whitelist(patterns: List[Tuple[str, str]], path: str, verb: str) -> bool:
    candidates = [path, strip_version_segment(path)]
    for pattern, method in patterns:
        if method not in ("*", verb):
            continue
        if "{version}" in pattern:
            pattern = pattern.replace("{version}", "*")
        regex = ant_to_regex(pattern)
        if any(regex.match(candidate) for candidate in candidates):
            return True
    return False


def matches_internal_token(path: str) -> bool:
    return any(ant_to_regex(pattern).match(path) for pattern in INTERNAL_TOKEN_PATTERNS)


def classify(ep: perm_scan.Endpoint, whitelist: List[Tuple[str, str]],
             existing: Optional[Dict[str, Dict[str, str]]] = None,
             bindings: Optional[Dict[str, set]] = None) -> Tuple[str, List[str], str]:
    """返回 (access_mode, perm_codes, classified_by)。

    优先级：`@RequirePermission`（注解仍在时的真源）→ 既有 Flyway 资源行继承（注解退场后
    资源表为真源）→ 路径/白名单规则归类（新接口首次登记）。
    """
    if ep.annotated:
        if ep.perm_codes:
            return "PERMISSION", sorted(ep.perm_codes), "annotation"
        return "AUTHENTICATED", [], "annotation-empty"
    if existing:
        row = existing.get(ep.resource_key)
        if row is not None:
            mode = row.get("access_mode", "")
            if mode in RESOURCE_ACCESS_MODES and mode != "UNGOVERNED":
                if mode != "PERMISSION":
                    return mode, [], "manifest-inherited"
                codes = sorted((bindings or {}).get(ep.resource_key, set()))
                if codes:
                    return "PERMISSION", codes, "manifest-inherited"
    if "/internal/" in ep.path or ep.path.endswith("/internal") or matches_internal_token(ep.path):
        return "INTERNAL", [], "internal-path"
    if matches_whitelist(whitelist, ep.path, ep.http_method):
        return "WHITELIST", [], "gateway-whitelist"
    if any(ant_to_regex(pattern).match(ep.path) for pattern in SELF_AUTH_WHITELIST_PATTERNS):
        return "WHITELIST", [], "self-auth"
    return "AUTHENTICATED", [], "default"


def build_resources(scan: perm_scan.ScanResult, services: Optional[List[str]],
                    whitelist: List[Tuple[str, str]], kind: str = "all",
                    existing: Optional[Dict[str, Dict[str, str]]] = None,
                    bindings: Optional[Dict[str, set]] = None) -> List[Dict[str, object]]:
    resources: List[Dict[str, object]] = []
    seen = set()
    if kind in ("all", "api"):
        for ep in scan.endpoints:
            if services and ep.service_name not in services:
                continue
            if not ep.service_name or not ep.http_method:
                continue
            if ep.service_name in SDK_MODULES:
                continue
            key = ep.resource_key
            if key in seen:
                continue
            seen.add(key)
            access_mode, perm_codes, classified_by = classify(ep, whitelist, existing, bindings)
            inherited = (existing or {}).get(key) if classified_by == "manifest-inherited" else None
            resource_name = ((inherited or {}).get("resource_name") or ep.name)[:128]
            visibility = (inherited or {}).get("visibility") or "INTERNAL"
            resources.append({
                "resourceKey": key,
                "resourceType": "API",
                "parentKey": None,
                "serviceName": ep.service_name,
                "httpMethod": ep.http_method,
                "pathPattern": ep.path,
                "resourceName": resource_name,
                "accessMode": access_mode,
                "visibility": visibility,
                "permCodes": perm_codes,
                "classifiedBy": classified_by,
                "source": "{0}#{1}".format(ep.class_name, ep.method_name),
            })
    if kind in ("all", "data"):
        for decl in scan.data_resources:
            if services and decl.service_name not in services:
                continue
            if not decl.service_name or decl.service_name in SDK_MODULES:
                continue
            if decl.key in seen:
                continue
            seen.add(decl.key)
            resources.append({
                "resourceKey": decl.key,
                "resourceType": "DATA_OBJECT",
                "parentKey": None,
                "serviceName": decl.service_name,
                "httpMethod": None,
                "pathPattern": None,
                "resourceName": decl.name[:128],
                "accessMode": "ABAC",
                "visibility": "INTERNAL",
                "permCodes": [],
                "classifiedBy": "data-resource",
                "source": "{0}#{1}".format(decl.class_name, decl.member),
            })
        for field in scan.data_fields:
            if services and field.service_name not in services:
                continue
            if not field.service_name or field.service_name in SDK_MODULES:
                continue
            key = field.resource_key
            if key in seen:
                continue
            seen.add(key)
            resources.append({
                "resourceKey": key,
                "resourceType": "FIELD",
                "parentKey": field.parent_key,
                "serviceName": field.service_name,
                "httpMethod": None,
                "pathPattern": None,
                "resourceName": field.name[:128],
                "accessMode": "ABAC",
                "visibility": "INTERNAL",
                "permCodes": [],
                "classifiedBy": "data-field",
                "source": "{0}#{1}".format(field.class_name, field.field_name),
            })
    resources.sort(key=lambda r: r["resourceKey"])
    return resources


def sql_literal(value: Optional[object]) -> str:
    """SQL 字面量：None → NULL，其余按 MySQL 字符串字面量转义。"""
    if value is None:
        return "NULL"
    return "'{0}'".format(sql_escape(str(value)))


def emit_sql(resources: List[Dict[str, object]], service_note: str) -> str:
    """生成幂等资源种子 SQL（执行期取号，不硬编码 id）。"""
    out: List[str] = []
    out.append("-- =============================================================================")
    out.append("-- 文件        : {0}".format(service_note))
    out.append("-- 说明        : 接口资源清单种子（构建期清单，类 Swagger 的资源注册表）")
    out.append("-- 生成器      : scripts/security/gen-resource-manifest.py --emit-sql")
    out.append("-- 口径        : API: PERMISSION=绑定权限码 / AUTHENTICATED=仅需登录 / WHITELIST=网关白名单 /")
    out.append("--               INTERNAL=内网令牌；DATA_OBJECT/FIELD: ABAC=数据策略治理；")
    out.append("--               执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。")
    out.append("-- =============================================================================")
    out.append(MANIFEST_SQL_MARKER)
    out.append("")
    out.append("INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method,"
               " path_pattern, resource_name, source, access_mode, visibility, status)")
    out.append("SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, seed.parent_key,"
               " seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST',"
               " seed.access_mode, seed.visibility, 1")
    out.append("FROM (")
    out.append("    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn")
    out.append("    FROM (")
    rows = []
    for r in resources:
        rows.append(
            "        SELECT {0} AS resource_key, {1} AS resource_type, {2} AS parent_key, {3} AS service_name,"
            " {4} AS http_method, {5} AS path_pattern, {6} AS resource_name, {7} AS access_mode,"
            " {8} AS visibility".format(
                sql_literal(r["resourceKey"]), sql_literal(r["resourceType"]), sql_literal(r.get("parentKey")),
                sql_literal(r["serviceName"]), sql_literal(r.get("httpMethod")), sql_literal(r.get("pathPattern")),
                sql_literal(r["resourceName"]), sql_literal(r["accessMode"]), sql_literal(r["visibility"]))
        )
    out.append("\n        UNION ALL\n".join(rows))
    out.append("    ) AS raw")
    out.append(") AS seed")
    out.append("CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base")
    out.append("WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);")
    out.append("")

    bindings = []
    for r in resources:
        for code in r["permCodes"]:
            bindings.append("        SELECT '{0}' AS resource_key, '{1}' AS perm_code".format(
                sql_escape(str(r["resourceKey"])), sql_escape(str(code))))
    if bindings:
        out.append("INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)")
        out.append("SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'")
        out.append("FROM (")
        out.append("    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn")
        out.append("    FROM (")
        out.append("\n        UNION ALL\n".join(bindings))
        out.append("    ) AS raw")
        out.append(") AS seed")
        out.append("JOIN sys_resource r ON r.resource_key = seed.resource_key")
        out.append("CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base")
        out.append("WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp"
                   " WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);")
        out.append("")
    return "\n".join(out)


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser()
    ap.add_argument("--service", action="append", default=[], help="服务名（可重复）；缺省需 --all")
    ap.add_argument("--all", action="store_true", help="全仓所有服务")
    ap.add_argument("--kind", choices=("all", "api", "data"), default="all",
                    help="资源类别：all=接口+数据资源（默认）/ api=仅接口 / data=仅数据资源")
    ap.add_argument("--out", metavar="JSON", help="写出资源清单 JSON")
    ap.add_argument("--emit-sql", metavar="SQL", help="写出资源种子 SQL")
    return ap.parse_args()


def main() -> int:
    args = parse_args()
    if not args.service and not args.all:
        print("必须指定 --service <name> 或 --all", file=sys.stderr)
        return 2
    scan = perm_scan.scan_repository(BACKEND)
    if not scan.endpoints:
        print("[FAIL] 未扫描到任何接口端点 —— 扫描对象为 0，判失败", file=sys.stderr)
        return 1
    if scan.unresolved:
        for src, args_text, why in scan.unresolved[:20]:
            print("  UNRESOLVED {0} <- {1}: {2}".format(args_text, src, why), file=sys.stderr)
        print("[FAIL] 存在无法解析的 @RequirePermission 参数", file=sys.stderr)
        return 1
    services = None if args.all else args.service
    whitelist = load_whitelist_patterns()
    existing, bindings, _ = perm_scan.scan_resource_seeds(AUTH_MIGRATION)
    resources = build_resources(scan, services, whitelist, args.kind, existing, bindings)
    if not resources:
        print("[FAIL] 指定服务未扫描到任何资源", file=sys.stderr)
        return 1
    if args.out:
        payload = {
            "generatedBy": "scripts/security/gen-resource-manifest.py",
            "services": sorted({str(r["serviceName"]) for r in resources}),
            "total": len(resources),
            "resources": resources,
        }
        with io.open(args.out, "w", encoding="utf-8", newline="\n") as fh:
            json.dump(payload, fh, ensure_ascii=False, indent=2)
            fh.write("\n")
        print("[OUT] {0} 条资源 -> {1}".format(len(resources), args.out))
    if args.emit_sql:
        note = args.emit_sql.rsplit("/", 1)[-1].rsplit("\\", 1)[-1]
        sql = emit_sql(resources, note)
        with io.open(args.emit_sql, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(sql)
        print("[EMIT-SQL] {0} 条资源 -> {1}".format(len(resources), args.emit_sql))
    if not args.out and not args.emit_sql:
        from collections import Counter
        by_mode = Counter(str(r["accessMode"]) for r in resources)
        by_svc = Counter(str(r["serviceName"]) for r in resources)
        print("资源 {0} 条；服务 {1} 个；治理状态 {2}".format(len(resources), len(by_svc), dict(by_mode)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
