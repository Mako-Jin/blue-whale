#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""采集已接入服务的资源驱动判权指标（P1 观测）。

逐个抓取各服务 ``/actuator/prometheus``，解析 ``whale_permission_resource_total{result=...}``，
输出每服务 allow / deny / missing / mismatch / ungoverned 计数，并在出现漂移
（missing / mismatch / ungoverned > 0）时以非 0 退出。

用法::

    python3 scripts/security/collect-permission-resource-metrics.py                 # 采本地 127.0.0.1:<server.port>
    python3 scripts/security/collect-permission-resource-metrics.py --host 10.0.0.5 # 指定主机
    python3 scripts/security/collect-permission-resource-metrics.py --require-all    # 有服务不可达也判失败

说明：未启动的服务记为 unreachable 并继续（本地联调通常只起部分服务）；是否把不可达当失败由
``--require-all`` 决定。指标缺席（端点通但没有任何该指标序列）表示本次窗口内该服务未被资源驱动
拦截器处理过请求，单独标为 ``no-metric``，不算漂移，但需要实际访问后才会有数据。
"""
from __future__ import annotations

import argparse
import glob
import os
import re
import sys
import urllib.error
import urllib.request
from typing import Dict, List, Optional, Tuple

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import perm_scan  # noqa: E402

ROOT = perm_scan.ROOT
BACKEND = os.environ.get("WHALE_BACKEND_DIR") or perm_scan.backend_dir()
AUTH_MIGRATION = os.environ.get("WHALE_AUTH_MIGRATION_DIR") or os.path.join(
    BACKEND, "whale-services", "whale-service-auth", "whale-service-auth-starter",
    "src", "main", "resources", "db", "migration",
)
METRIC = "whale_permission_resource_total"
DRIFT_RESULTS = ("missing", "mismatch", "ungoverned")
ALL_RESULTS = ("allow", "deny", "missing", "mismatch", "ungoverned")

NAME_RE = re.compile(r"^\s+name:\s*(whale-[\w-]+)", re.M)
PORT_RE = re.compile(r"^\s+port:\s*(?:\$\{SERVER_PORT:(\d+)\}|(\d+))", re.M)
SAMPLE_RE = re.compile(r'^' + METRIC + r'\{[^}]*result="([^"]+)"[^}]*\}\s+([0-9.eE+-]+)\s*$')


def onboarded_services() -> List[str]:
    resources, _, _ = perm_scan.scan_resource_seeds(AUTH_MIGRATION)
    return sorted({r["service_name"] for r in resources.values() if r.get("service_name")})


def service_ports() -> Dict[str, str]:
    ports: Dict[str, str] = {}
    pattern = os.path.join(BACKEND, "**", "src", "main", "resources", "application.yml")
    for path in sorted(glob.glob(pattern, recursive=True)):
        if "/target/" in path.replace("\\", "/"):
            continue
        text = open(path, encoding="utf-8").read()
        m = NAME_RE.search(text)
        if not m or m.group(1) in ports:
            continue
        pm = PORT_RE.search(text)
        if pm:
            ports[m.group(1)] = pm.group(1) or pm.group(2)
    return ports


def fetch(address: str, timeout: float) -> Optional[str]:
    try:
        with urllib.request.urlopen(address, timeout=timeout) as resp:
            if resp.status != 200:
                return None
            return resp.read().decode("utf-8", errors="replace")
    except (urllib.error.URLError, TimeoutError, OSError):
        return None


def parse_counts(text: str) -> Tuple[Dict[str, float], bool]:
    """返回 (result -> 计数, 是否出现该指标)。"""
    counts: Dict[str, float] = {}
    seen = False
    for line in text.splitlines():
        m = SAMPLE_RE.match(line.strip())
        if not m:
            if line.startswith(METRIC + "{") or line.startswith(METRIC + " "):
                seen = True
            continue
        seen = True
        result = m.group(1)
        counts[result] = counts.get(result, 0.0) + float(m.group(2))
    return counts, seen


def main() -> int:
    parser = argparse.ArgumentParser(description="采集 whale.permission.resource 指标")
    parser.add_argument("--host", default="127.0.0.1", help="服务主机（默认 127.0.0.1）")
    parser.add_argument("--timeout", type=float, default=3.0, help="单服务抓取超时秒数")
    parser.add_argument("--require-all", action="store_true", help="有服务不可达时也判失败")
    parser.add_argument("--service", action="append", default=[], help="只采指定服务（可重复）")
    args = parser.parse_args()

    services = onboarded_services()
    if args.service:
        services = [s for s in services if s in set(args.service)]
    if not services:
        print("[FAIL] 没有可采集的服务（资源种子为空或 --service 全不匹配）", file=sys.stderr)
        return 1
    ports = service_ports()

    rows: List[Tuple[str, str, Dict[str, float]]] = []
    unreachable: List[str] = []
    no_metric: List[str] = []
    drift: List[str] = []

    for svc in services:
        port = ports.get(svc)
        if not port:
            unreachable.append(svc)
            continue
        body = fetch("http://{0}:{1}/actuator/prometheus".format(args.host, port), args.timeout)
        if body is None:
            unreachable.append(svc)
            continue
        counts, seen = parse_counts(body)
        rows.append((svc, port, counts))
        if not seen:
            no_metric.append(svc)
        for result in DRIFT_RESULTS:
            if counts.get(result, 0.0) > 0:
                drift.append("{0}:{1}={2:g}".format(svc, result, counts[result]))

    header = "{0:<24} {1:<6} {2}".format("service", "port", "  ".join("{0:>10}".format(r) for r in ALL_RESULTS))
    print(header)
    for svc, port, counts in rows:
        values = "  ".join("{0:>10g}".format(counts.get(r, 0.0)) for r in ALL_RESULTS)
        print("{0:<24} {1:<6} {2}".format(svc, port, values))

    reachable = len(rows)
    print("\n已采集 {0} 个服务；不可达 {1} 个：{2}".format(
        reachable, len(unreachable), ", ".join(unreachable) or "-"))
    if no_metric:
        print("端点可达但尚无该指标序列（未发生判权或未开资源驱动）{0} 个：{1}".format(
            len(no_metric), ", ".join(no_metric)))

    failed = False
    if drift:
        print("[FAIL] 存在资源驱动漂移（missing/mismatch/ungoverned > 0）：" + ", ".join(drift))
        failed = True
    if args.require_all and unreachable:
        print("[FAIL] --require-all：{0} 个服务不可达".format(len(unreachable)))
        failed = True
    if failed:
        return 1
    print("[OK] 可达服务无 missing / mismatch / ungoverned；allow/deny 见上表")
    return 0


if __name__ == "__main__":
    sys.exit(main())
