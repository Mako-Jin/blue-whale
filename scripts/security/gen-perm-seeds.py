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

PERM_RE = re.compile(r'@RequirePermission\(\s*"([^"]+)"\s*\)')
SEED_RE = re.compile(r"'(sys:[A-Za-z0-9:._*-]+)'")
INTEGRATION_RE = re.compile(r"INSERT\s+INTO\s+sys_permission", re.I)

MAPPING_RE = re.compile(
    r"@(Get|Post|Put|Delete|Patch)Mapping\b\s*(?:\(([^)]*)\))?|"
    r"@RequestMapping\b\s*\(([^)]*)\)"
)
VERB = {"Get": "GET", "Post": "POST", "Put": "PUT", "Delete": "DELETE", "Patch": "PATCH"}

PATH_ATTR_RE = re.compile(r'(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"')
CLASS_DECL_RE = re.compile(r"^\s*(?:public\s+|final\s+|abstract\s+)*class\s+\w+")
DOC_LINE_CLEAN = re.compile(r"^\s*/?\*+\s?|^\s*\*/\s*$")


def iter_java_files() -> List[str]:
    """列出参与判定的 Java 源文件（排除 target 与测试）。"""
    files: List[str] = []
    for path in glob.glob(os.path.join(BACKEND, "**", "*.java"), recursive=True):
        norm = path.replace("\\", "/")
        if "/target/" in norm or "/src/test/" in norm:
            continue
        files.append(path)
    return files


def class_level_mapping(lines: List[str]) -> Tuple[str, str]:
    """取文件内类级 `@RequestMapping` 的 (path, version)。

    约定：一个 Controller 文件只有一个类级映射；取类声明之前最近的一条。
    没有则返回空串（顶层路径直接由方法映射给出）。
    """
    class_idx = None
    for i, line in enumerate(lines):
        if CLASS_DECL_RE.match(line):
            class_idx = i
            break
    upper = lines if class_idx is None else lines[:class_idx]
    for i in range(len(upper) - 1, -1, -1):
        m = MAPPING_RE.search(upper[i])
        if not m or m.group(3) is None:
            continue
        args = m.group(3)
        pm = PATH_ATTR_RE.search(args)
        path = pm.group(1) if pm else ""
        vm = re.search(r'version\s*=\s*"([^"]*)"', args)
        return path, (vm.group(1) if vm else "")
    return "", ""


def javadoc_summary(lines: List[str], start: int) -> str:
    """取 start 之前最近一段 `/** */` 的首句（用作权限名）。"""
    end = start - 1
    while end >= 0 and (not lines[end].strip() or lines[end].strip().startswith("@")):
        end -= 1
    if end < 0 or not lines[end].strip().endswith("*/"):
        return ""
    begin = end
    while begin >= 0 and "/**" not in lines[begin]:
        begin -= 1
    if begin < 0:
        return ""
    body = []
    for line in lines[begin:end + 1]:
        text = DOC_LINE_CLEAN.sub("", line).strip()
        if not text or text.startswith("@") or text.startswith("/**"):
            continue
        body.append(text)
    if not body:
        return ""
    summary = body[0]
    for sep in ("。", "；", "."):
        if sep in summary:
            summary = summary.split(sep)[0]
            break
    return summary.strip()


def render_path(base: str, version: str, method_path: str) -> str:
    """拼接类级与方法级路径，并把 `{version}` 渲染为实际版本号。"""
    segments = [s for s in (base, method_path) if s]
    if not segments:
        return ""
    path = "/".join(s.strip("/") for s in segments)
    path = "/" + path
    if "{version}" in path:
        path = path.replace("{version}", version or "1")
    return re.sub(r"/{2,}", "/", path)


BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT_RE = re.compile(r"//[^\n]*")


def strip_comments(text: str) -> str:
    """去掉 Java 注释后再匹配注解。

    必要性：javadoc 里常写 `{@code @RequirePermission("sys:x:y")}` 举例，
    不去注释会把它当成真实声明——本门禁第一次跑就栽在
    `sys:tenant:config:list/edit` 这条**注释里的示例**上。
    """
    return LINE_COMMENT_RE.sub("", BLOCK_COMMENT_RE.sub("", text))


def scan_handlers() -> Dict[str, Dict[str, str]]:
    """扫描全部 `@RequirePermission` 处理方法的（权限码 -> 名称/路径/方法/来源）。"""
    found: Dict[str, Dict[str, str]] = {}
    for path in iter_java_files():
        raw = io.open(path, encoding="utf-8", errors="replace").read()
        if "@RequirePermission" not in raw:
            continue
        text = strip_comments(raw)
        lines = text.splitlines()
        base, version = class_level_mapping(lines)
        for idx, line in enumerate(lines):
            for code in PERM_RE.findall(line):
                mapping = None
                for back in range(idx, min(idx + 6, len(lines))):
                    m = MAPPING_RE.search(lines[back])
                    if m:
                        mapping = m
                        break
                if mapping is None:
                    for fwd in range(idx, max(idx - 6, 0), -1):
                        m = MAPPING_RE.search(lines[fwd])
                        if m:
                            mapping = m
                            break
                name = javadoc_summary(lines, idx)
                verb, method_path = "", ""
                if mapping is not None:
                    if mapping.group(1):
                        verb = VERB.get(mapping.group(1), "")
                        args = mapping.group(2) or ""
                        pm = PATH_ATTR_RE.search(args)
                        method_path = pm.group(1) if pm else ""
                    else:
                        args = mapping.group(3) or ""
                        pm = PATH_ATTR_RE.search(args)
                        method_path = pm.group(1) if pm else ""
                        vm = re.search(r"method\s*=\s*(?:RequestMethod\.)?([A-Z]+)", args)
                        verb = vm.group(1) if vm else ""
                rel = os.path.relpath(path, ROOT).replace("\\", "/")
                prev = found.get(code)
                entry = {
                    "name": name, "path": render_path(base, version, method_path),
                    "method": verb, "source": rel,
                }
                # 同一权限码可能挂在多个接口上：合并路径，保留第一个可用的名称
                if prev is None:
                    found[code] = entry
                else:
                    paths = {p for p in (prev.get("path"), entry["path"]) if p}
                    prev["path"] = ",".join(sorted(paths))
                    if not prev.get("name") and entry.get("name"):
                        prev["name"] = entry["name"]
                    if not prev.get("method") and entry.get("method"):
                        prev["method"] = entry["method"]
    return found


GENERATED_SENTINEL = "-- 由 scripts/security/gen-perm-seeds.py --emit 生成"


def scan_seeds(include_generated: bool = True) -> Dict[str, str]:
    """从 **Flyway 真源**解析已声明的权限码（`perm_code` -> 声明它的迁移文件）。

    口径只认 `db/migration/V*.sql`：同目录下的 `migration-5.x-*.sql` 是手工脚本，
    私有化交付时不会被执行，把它们算作「已登记」会让门禁假绿——2026-12-13 实测库里
    212 个权限码只有 123 个来自 Flyway，其余 89 个是有人在开发库手跑脚本留下的。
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
        for code in SEED_RE.findall(text):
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
    # 生成时排除自己的产物（自引用会让缺口"凭空消失"）；校验时把产物算作合法种子
    seeds = scan_seeds(include_generated=not args.emit)
    if not handlers:
        print("[FAIL] 未从源码解析到任何 @RequirePermission —— 扫描对象为 0，判失败", file=sys.stderr)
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
        print("代码要求 {0} 个权限码；Flyway 种子已登记 {1} 个；缺失 {2} 个（另有通配符码 {3} 个）".format(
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
