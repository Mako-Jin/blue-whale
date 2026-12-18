#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""权限资源化观测门禁：已接入服务的「资源驱动指标」必须真的能被 Prometheus 抓到。

为什么需要它
------------
资源驱动判权（P4）把漂移信号都埋在指标 ``whale.permission.resource{result=...}``
（missing / mismatch / ungoverned / deny / allow）里。但指标埋点对、抓取链路断的情况
不会报任何错，单测与其余门禁全绿，线上却「指标恒为空，永远看不出 missing/mismatch」：

- 服务没配 ``management.endpoints.web.exposure.include``（默认只开 health）→ /actuator/prometheus 404；
- 没引 ``micrometer-registry-prometheus`` → 端点存在但没有指标；
- ``deploy/monitoring/prometheus.yml`` / ``infrastructure/prometheus/prometheus-docker.yml``
  漏配抓取作业或端口写错 → Prometheus 里根本没有这条序列；
- 服务把 ``whale.permission.resource-driven.enabled`` 默认关掉 → 走注解路径，指标不产生；
- 告警规则缺位 → 漂移了也没人知道。

本门禁按「已接入资源清单的 36 个服务」逐项核对上述接线，任何一条缺失即阻断。

用法::

    python3 scripts/security/check-resource-observability.py
"""
from __future__ import annotations

import glob
import os
import re
import sys
from typing import Dict, List, Optional, Tuple

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402

ROOT = perm_scan.ROOT
BACKEND = os.environ.get("WHALE_BACKEND_DIR") or perm_scan.backend_dir()
AUTH_MIGRATION = os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
    BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-starter",
    "src", "main", "resources", "db", "migration",
)
METRIC_NAME = "whale.permission.resource"
METRIC_PROM_NAME = "whale_permission_resource_total"
PROM_CONFIGS = [
    ("deploy/monitoring/prometheus.yml", "127.0.0.1"),
    ("infrastructure/prometheus/prometheus-docker.yml", "host.docker.internal"),
]
RULES_FILE = "deploy/monitoring/prometheus-rules.yml"

NAME_RE = re.compile(r"^\s+name:\s*(whale-[\w-]+)", re.M)
PORT_RE = re.compile(r"^\s+port:\s*(?:\$\{SERVER_PORT:(\d+)\}|(\d+))", re.M)
EXPOSURE_RE = re.compile(r"exposure:\s*\n(?:\s+.*\n){0,4}?\s+include:\s*(.+)")
RD_BLOCK_RE = re.compile(r"resource-driven:\s*\n((?:[ \t]+.*\n){0,8})")
ENABLED_RE = re.compile(r"^\s+enabled:\s*(.+)$", re.M)


def load_onboarded_services() -> List[str]:
    """已接入资源清单（有资源种子行）的服务名列表。"""
    resources, _, _ = perm_scan.scan_resource_seeds(AUTH_MIGRATION)
    return sorted({r["service_name"] for r in resources.values() if r.get("service_name")})


def locate_services() -> Tuple[Dict[str, str], Dict[str, str]]:
    """扫描各服务主 application.yml，返回 (服务名 -> yml 路径, 服务名 -> 默认端口)。"""
    ymls: Dict[str, str] = {}
    ports: Dict[str, str] = {}
    pattern = os.path.join(BACKEND, "**", "src", "main", "resources", "application.yml")
    for path in sorted(glob.glob(pattern, recursive=True)):
        norm = path.replace("\\", "/")
        if "/target/" in norm:
            continue
        try:
            text = open(path, encoding="utf-8").read()
        except OSError:
            continue
        m = NAME_RE.search(text)
        if not m:
            continue
        name = m.group(1)
        if name in ymls:
            continue
        ymls[name] = path
        pm = PORT_RE.search(text)
        if pm:
            ports[name] = pm.group(1) or pm.group(2)
    return ymls, ports


def parse_prom_jobs(rel_path: str, host: str) -> Dict[str, Optional[str]]:
    """解析 Prometheus 抓取配置，返回 job_name -> target 端口（无端口为 None）。"""
    path = os.path.join(ROOT, rel_path)
    if not os.path.exists(path):
        return {}
    text = open(path, encoding="utf-8").read()
    jobs: Dict[str, Optional[str]] = {}
    for block in re.split(r"\n\s*-\s*job_name:", text)[1:]:
        name = block.strip().split("\n", 1)[0].strip().strip("'\"")
        pm = re.search(re.escape(host) + r":(\d+)", block)
        jobs[name] = pm.group(1) if pm else None
    return jobs


def enabled_default(value: str) -> Optional[str]:
    """解析 ``${VAR:true}`` / ``true`` / ``false`` 中的默认布尔值。"""
    raw = value.strip().strip("'\"")
    m = re.match(r"^\$\{[A-Za-z0-9_]+:(.*)\}$", raw)
    if m:
        raw = m.group(1).strip()
    if raw.lower() in ("true", "false"):
        return raw.lower()
    return None


def check_metric_instrumentation(violations: List[str]) -> None:
    """指标埋点必须同时存在于业务 starter 与 auth 自有拦截器，且告警规则引用它。"""
    sources = {
        "业务 starter": os.path.join(
            BACKEND, "whale-common", "whale-spring-boot-starter", "src", "main", "java",
            "com", "bluewhale", "common", "security", "RequirePermissionInterceptor.java"),
        "auth 拦截器": os.path.join(
            BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-infrastructure",
            "src", "main", "java", "com", "bluewhale", "auth", "infrastructure", "security",
            "PermissionInterceptor.java"),
    }
    for label, path in sources.items():
        if not os.path.exists(path):
            violations.append("找不到{0}源码：{1}".format(label, path))
            continue
        text = open(path, encoding="utf-8").read()
        if '"{0}"'.format(METRIC_NAME) not in text:
            violations.append("{0}未埋点指标 {1}".format(label, METRIC_NAME))
    rules = os.path.join(ROOT, RULES_FILE)
    if not os.path.exists(rules):
        violations.append("缺少告警规则文件：{0}".format(RULES_FILE))
    elif METRIC_PROM_NAME not in open(rules, encoding="utf-8").read():
        violations.append("告警规则 {0} 未引用 {1}（漂移无告警）".format(RULES_FILE, METRIC_PROM_NAME))


def main() -> int:
    services = load_onboarded_services()
    if not services:
        print("[FAIL] 未解析到任何已接入服务（资源种子为空），判失败", file=sys.stderr)
        return 1
    ymls, ports = locate_services()
    prom_jobs = {rel: parse_prom_jobs(rel, host) for rel, host in PROM_CONFIGS}
    violations: List[str] = []

    check_metric_instrumentation(violations)

    for svc in services:
        yml = ymls.get(svc)
        if not yml:
            violations.append("服务 {0} 找不到主 application.yml（无法核对指标暴露）".format(svc))
            continue
        text = open(yml, encoding="utf-8").read()

        # 1) actuator 暴露 prometheus 端点
        m = EXPOSURE_RE.search(text)
        if not m:
            violations.append("服务 {0} 缺 management.endpoints.web.exposure.include（/actuator/prometheus 恒 404）".format(svc))
        else:
            include = m.group(1).strip().strip("'\"")
            if "prometheus" not in include and include != "*":
                violations.append("服务 {0} 的 exposure.include 未包含 prometheus（当前 {1}）".format(svc, include))

        # 2) micrometer prometheus 注册表依赖
        norm = yml.replace("\\", "/")
        module_dir = norm.split("/src/main/resources/")[0]
        pom = module_dir + "/pom.xml"
        if not os.path.exists(pom):
            violations.append("服务 {0} 找不到 pom.xml（{1}）".format(svc, pom))
        elif "micrometer-registry-prometheus" not in open(pom, encoding="utf-8").read():
            violations.append("服务 {0} 未引入 micrometer-registry-prometheus（指标端点存在但无数据）".format(svc))

        # 3) 资源驱动开关默认开启（关闭则走注解路径，不产生指标）
        rd = RD_BLOCK_RE.search(text)
        if not rd:
            violations.append("服务 {0} 缺 whale.permission.resource-driven 配置块".format(svc))
        else:
            em = ENABLED_RE.search(rd.group(1))
            if not em:
                violations.append("服务 {0} 缺 whale.permission.resource-driven.enabled".format(svc))
            else:
                default = enabled_default(em.group(1))
                if default != "true":
                    violations.append("服务 {0} 的 resource-driven.enabled 默认值不是 true（当前 {1}）".format(
                        svc, em.group(1).strip()))

        # 4) 两份 Prometheus 配置都要有抓取作业且端口与服务端口一致
        for rel, _host in PROM_CONFIGS:
            jobs = prom_jobs[rel]
            if svc not in jobs:
                violations.append("服务 {0} 在 {1} 中缺抓取作业（指标永远采不到）".format(svc, rel))
                continue
            actual = ports.get(svc)
            if actual and jobs[svc] != actual:
                violations.append("服务 {0} 在 {1} 中端口不一致：配置 {2} ≠ server.port {3}".format(
                    svc, rel, jobs[svc], actual))

    if violations:
        for v in violations:
            print("[FAIL] " + v)
        print("[FAIL] 共 {0} 项观测接线问题（已检查 {1} 个服务）".format(len(violations), len(services)))
        return 1

    print("[OK] {0} 个已接入服务的资源驱动指标观测接线完整：exposure/依赖/开关默认/两份 Prometheus 作业与端口/告警规则".format(
        len(services)))
    print("     抓取作业数：" + "、".join("{0}={1}".format(rel, len(jobs)) for rel, jobs in prom_jobs.items()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
