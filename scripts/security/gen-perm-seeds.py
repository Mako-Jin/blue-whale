#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""从 `@RequirePermission` 反推权限种子（名称/路径/方法），并比对迁移真源。

为什么要它
----------
`@RequirePermission("sys:oa:approval:register")` 只是个字符串：拼错或漏建种子时编译、启动、单测全绿，
只有真人点那个按钮才会 403。2026-12-13 实测 `bluewhale_auth.sys_permission` 只有 212 行，
而代码里要求 813 个码 —— 缺的 609 个**谁都拿不到**（超管的权限等于「库里全部码」，
没入库就不在全集里），于是 OA/PDM 链路冒烟直接 403。

同一种失败模式在仓库里有前科：CRM 的 7 个分析权限因撞号被幂等条件整条跳过，`crm_analyst` 看板全部 403
（见 docs/design/crm-module-panorama.md:531）。

三种输出
--------
    python scripts/security/gen-perm-seeds.py --report          # 只报缺口（人类可读）
    python scripts/security/gen-perm-seeds.py --check           # 门禁：缺一条即 rc=1
    python scripts/security/gen-perm-seeds.py --emit out.sql    # 生成幂等种子 SQL


真源口径（重要）
----------------
比对基准**不是运行库**，而是 `whale-service-auth` 迁移目录里的 `sys_permission` 种子
（业务私有化交付时先跑迁移、后起服务，迁移才是唯一可复现的真源）。
解析不到任何一行种子或任何一条注解 → rc=1（扫描对象为 0 一律 FAIL，避免「删了修复对象反而变绿」）。
"""
from __future__ import annotations

import argparse
import glob
import io
import os
import re
import sys
from typing import Dict, List, Optional, Tuple

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# 环境变量只服务于「门禁自身的负向验证」（扫空目录必须 rc=1），生产与 CI 都不设置。
BACKEND = os.environ.get("WHALE_BACKEND_DIR") or os.path.join(ROOT, "whale-backend")
AUTH_MIGRATION = os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
    BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-starter",
    "src", "main", "resources", "db", "migration",
)

INTEGRATION_RE = re.compile(r"INSERT\s+(?:IGNORE\s+)?INTO\s+`?sys_permission`?", re.I)

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402  同目录共享的注解扫描库（常量解析 + 接口映射合并）

# 无法解析的 @RequirePermission 参数（非常量/未知常量）在 main 中判失败
UNRESOLVED: List[Tuple[str, str, str]] = []


def scan_handlers() -> Dict[str, Dict[str, str]]:
    """扫描全部 `@RequirePermission` 处理方法的（权限码 -> 名称/路径/方法/来源）。

    用共享的语法级扫描器：解析常量引用（`CrmPermissions.XXX` / 本地 `PERM_LIST`），
    并把「映射注解在 API 接口、权限注解在实现类」的方法按方法名合并出真实路径。
    """
    scan = perm_scan.scan_repository(BACKEND)
    UNRESOLVED.extend(scan.unresolved)
    return perm_scan.permission_handlers(scan)


def scan_resource_handlers() -> Dict[str, Dict[str, str]]:
    """从 Flyway 资源种子（PERMISSION 资源 + 绑定）汇总权限码 -> 名称/路径/方法/来源。

    `@RequirePermission` 退场后，资源行与 `sys_resource_permission` 绑定即「代码仍在使用
    该权限码」的真源；与注解汇总合并，避免删注解后门禁因扫描对象为 0 而假红。
    """
    resources, bindings, _ = perm_scan.scan_resource_seeds(AUTH_MIGRATION)
    found: Dict[str, Dict[str, str]] = {}
    for key, row in resources.items():
        if row.get("resource_type") != "API" or row.get("access_mode") != "PERMISSION":
            continue
        for code in bindings.get(key, set()):
            if "*" in code:
                continue
            path = row.get("path_pattern") or ""
            method = row.get("http_method") or ""
            entry = found.get(code)
            if entry is None:
                found[code] = {
                    "name": row.get("resource_name") or code,
                    "path": path,
                    "method": method,
                    "source": "resource:{0}".format(row.get("file") or key),
                }
            else:
                paths = sorted({p for p in entry["path"].split(",") if p} | ({path} if path else set()))
                methods = sorted({m for m in entry["method"].split(",") if m} | ({method} if method else set()))
                entry["path"] = ",".join(paths)
                entry["method"] = ",".join(methods)
    return found


GENERATED_SENTINEL = "-- 由 scripts/security/gen-perm-seeds.py --emit 生成"


SEED_LITERAL_RE = re.compile(r"'(sys:[A-Za-z0-9:._*-]+)'")
# 只认真实向 sys_permission 写入的语句（INSERT / INSERT IGNORE）；UPDATE 改名语句不算独立声明
PERMISSION_INSERT_RE = re.compile(r"^\s*INSERT\s+(?:IGNORE\s+)?INTO\s+`?sys_permission`?(?:\s|\()", re.I)


def strip_sql_line_comments(text: str) -> str:
    """去掉 `--` 行注释（感知单引号字符串，避免把注释里的引号/伪权限码当 SQL）。"""
    out = []
    for line in text.splitlines():
        in_quote = False
        buf = []
        i = 0
        n = len(line)
        while i < n:
            ch = line[i]
            if in_quote:
                buf.append(ch)
                if ch == "'":
                    if i + 1 < n and line[i + 1] == "'":
                        buf.append(line[i + 1])
                        i += 2
                        continue
                    in_quote = False
            elif ch == "'":
                in_quote = True
                buf.append(ch)
            elif ch == "-" and i + 1 < n and line[i + 1] == "-":
                break
            else:
                buf.append(ch)
            i += 1
        out.append("".join(buf))
    return "\n".join(out)


def scan_seeds(include_generated: bool = True) -> Dict[str, str]:
    """从 **Flyway 真源**解析已声明的权限码（`perm_code` -> 声明它的迁移文件）。

    口径只认 `db/migration/V*.sql` 中**真实 `INSERT INTO sys_permission`** 写入的权限码：
    同目录下的 `migration-5.x-*.sql` 是手工脚本，私有化交付时不会被执行，把它们算作
    「已登记」会让门禁假绿——2026-12-13 实测库里 212 个权限码只有 123 个来自 Flyway，
    其余 89 个是有人在开发库手跑脚本留下的。

    只认写入语句而不是全文正则：角色授权清单（`perm_code IN (...)`）与资源绑定
    （`sys_resource_permission` 的 `perm_code`）里也会出现权限码字面量，按全文匹配会把
    「被引用但从未入库」的码误判成已声明（2026-12-19 实测 17 个 mall 绑定码因此假绿）。
    """
    seeds: Dict[str, str] = {}
    if not os.path.isdir(AUTH_MIGRATION):
        return seeds
    for path in sorted(glob.glob(os.path.join(AUTH_MIGRATION, "V*.sql"))):
        text = io.open(path, encoding="utf-8", errors="replace").read()
        if not INTEGRATION_RE.search(text):
            continue
        # 生成物不算独立真源：否则重新 --emit 会把上一次产物当"已登记"，逐步收敛成空文件
        if not include_generated and GENERATED_SENTINEL in text:
            continue
        name = os.path.basename(path)
        for stmt in perm_scan.split_sql_statements(strip_sql_line_comments(text)):
            if not PERMISSION_INSERT_RE.match(stmt):
                continue
            for code in SEED_LITERAL_RE.findall(stmt):
                seeds.setdefault(code, name)
    return seeds


def scan_used_ids() -> set[int]:
    """收集**全仓** SQL 里已被 `sys_permission` 插入占用的 ID。

    范围比种子真源宽：手工脚本（`migration-5.x-*.sql`）随时可能被纳入 Flyway，
    新号段必须同时避开它们，否则又会重演「撞号 → 幂等条件整条跳过 → 权限从未入库」。
    """
    used: set[int] = set()
    for path in glob.glob(os.path.join(BACKEND, "**", "*.sql"), recursive=True):
        if "/target/" in path.replace("\\", "/"):
            continue
        try:
            text = io.open(path, encoding="utf-8", errors="replace").read()
        except OSError:
            continue
        for m in INTEGRATION_RE.finditer(text):
            tail = text[m.end():m.end() + 8000]
            for mm in re.finditer(r"\(\s*(\d{1,5})\s*,", tail):
                used.add(int(mm.group(1)))
    return used


def sql_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("'", "''")


def emit_sql(missing: Dict[str, Dict[str, str]], id_start: int) -> str:
    """生成「执行期分配 ID」的幂等种子。

    不用硬编码 ID：`sys_permission.id` 不自增，而各环境已用号段并不一致
    ——2026-12-13 实测仓库 SQL 最大 2423、开发库已到 2479，硬编码 2430 起插会直接撞主键；
    仓库既有的「`WHERE NOT EXISTS (id = N)` 双守卫」遇到撞号就**整条静默跳过**，
    正是 CRM 7 个权限从未入库、`crm_analyst` 全 403 的病根（crm-module-panorama.md:531）。
    这里改为 `MAX(id) + ROW_NUMBER()` 在插入时取号：任何环境都不会撞，且仍按 perm_code 判重。
    """
    codes = sorted(missing)
    declared = id_start  # 仅作报表提示：实际取号由 MAX(id) 决定
    out = [
        "-- 权限种子覆盖补齐：代码里 @RequirePermission 引用、但 Flyway 迁移从未登记的权限码。",
        "-- 由 scripts/security/gen-perm-seeds.py --emit 生成；名称取控制器注释首句，",
        "-- 路径/方法取类级 @RequestMapping + 方法映射（`{version}` 已按 version 属性渲染）。",
        "--",
        "-- 权限编号 : 执行期取号（MAX(id) + ROW_NUMBER()），不占用固定号段，声明仅供参考 {0}+".format(declared),
        "-- 为此前各环境已用号段不一致（仓库 SQL 2423 / 开发库 2479），硬编码号段必撞主键；",
        "-- 而「撞号即整条跳过」的双守卫写法会让权限静默缺失（CRM 7 项前科，见 crm-module-panorama.md:531）。",
        "--",
        "-- 幂等：按 perm_code 判重，重复执行零写入；授权一律按 perm_code 而非 id。",
        "",
        "INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)",
        "SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,",
        "       base.max_id + seed.rn, 1",
        "FROM (",
        "    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,",
        "           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn",
        "    FROM (",
    ]
    rows = []
    for code in codes:
        entry = missing[code]
        name = entry.get("name") or code
        path = entry.get("path") or None
        method = entry.get("method") or None
        path_sql = "NULL" if path is None else "'{0}'".format(sql_escape(path))
        method_sql = "NULL" if method is None else "'{0}'".format(sql_escape(method))
        rows.append(
            "        SELECT '{0}' AS perm_code, '{1}' AS perm_name, {2} AS path, {3} AS method".format(
                sql_escape(code), sql_escape(name), path_sql, method_sql)
        )
    out.append("\n        UNION ALL\n".join(rows))
    out.append("    ) AS raw")
    out.append(") AS seed")
    out.append("CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM (SELECT id FROM sys_permission) AS t) AS base")
    out.append("WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);")
    out.append("")
    return "\n".join(out)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--report", action="store_true", help="按服务族汇总缺口")
    ap.add_argument("--check", action="store_true", help="门禁模式：有缺口即 rc=1")
    ap.add_argument("--emit", metavar="SQL", help="写出幂等种子 SQL")
    ap.add_argument("--id-start", type=int, default=2430, help="起始 ID（默认 2430：全仓已占用最大 2423）")
    args = ap.parse_args()

    handlers = scan_handlers()
    # 注解退场后权限码引用来自资源绑定；两者取并集，注解优先保留名称/路径元数据
    for code, entry in scan_resource_handlers().items():
        if code not in handlers:
            handlers[code] = entry
    # 生成时排除自己的产物（自引用会让缺口"凭空消失"）；校验时把产物算作合法种子
    seeds = scan_seeds(include_generated=not args.emit)
    if UNRESOLVED:
        for src, args_text, why in UNRESOLVED[:20]:
            print("  UNRESOLVED @RequirePermission({0})  <- {1}：{2}".format(args_text, src, why), file=sys.stderr)
        print("[FAIL] {0} 处 @RequirePermission 参数无法静态解析（常量不在索引/歧义），会漏扫权限码".format(
            len(UNRESOLVED)), file=sys.stderr)
        return 1
    if not handlers:
        print("[FAIL] 未从源码 @RequirePermission 或资源清单权限绑定解析到任何权限码 —— 扫描对象为 0，判失败",
              file=sys.stderr)
        return 1
    if not seeds:
        print("[FAIL] 未从迁移解析到任何权限种子 —— 真源解析为 0，判失败", file=sys.stderr)
        return 1

    missing_all = {c: v for c, v in handlers.items() if c not in seeds}
    # 通配符码（`sys:config:*`）无法通过「精确包含」判定生效：种进库也只是多一行死码，
    # 单独列出交治理，不计入「缺种子」缺口，也不由本脚本生成。
    wildcards = sorted(c for c in missing_all if "*" in c)
    missing = {c: v for c, v in missing_all.items() if "*" not in c}
    if not args.report and not args.check and not args.emit:
        args.report = True

    if args.report:
        print("源码/资源清单要求 {0} 个权限码；Flyway 种子已登记 {1} 个；缺失 {2} 个（另有通配符码 {3} 个）".format(
            len(handlers), len(seeds), len(missing), len(wildcards)))
        families: Dict[str, int] = {}
        for code in missing:
            parts = code.split(":")
            key = parts[1] if len(parts) > 2 else "(platform)"
            families[key] = families.get(key, 0) + 1
        for family, count in sorted(families.items(), key=lambda kv: -kv[1]):
            print("  {0:<12} {1}".format(family, count))
        unnamed = sum(1 for v in missing.values() if not v.get("name"))
        nopath = sum(1 for v in missing.values() if not v.get("path"))
        print("其中缺中文名 {0} 条、缺路径 {1} 条（生成时回落为码本身/NULL）".format(unnamed, nopath))
        if wildcards:
            print("通配符码（精确匹配永不成立，需单独治理）：{0}".format(", ".join(wildcards)))

    if args.emit and missing:
        sql = emit_sql(missing, args.id_start)
        with io.open(args.emit, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(sql)
        print("[EMIT] {0}：{1} 行种子 -> {2}".format(len(missing), len(missing), args.emit))

    if args.check:
        if missing:
            for code in sorted(missing)[:20]:
                print("  MISSING {0}  <- {1}".format(code, missing[code]["source"]))
            if len(missing) > 20:
                print("  …… 另有 {0} 条".format(len(missing) - 20))
            print("[FAIL] {0} 个权限码在迁移里没有种子：这些接口对所有人 403（超管也不行）".format(len(missing)))
            return 1
        print("[OK] {0} 个权限码与迁移种子一致".format(len(handlers)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
