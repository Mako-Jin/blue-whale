#!/usr/bin/env python3
"""从网关兜底路由生成 Nacos 权威配置制品。

兜底文件 ``gateway-routes-fallback.yaml`` 是冷备；Nacos 才是路由定义的权威写入源。
本脚本读取兜底路由，为缺失 ``order`` 的条目按路径具体度补齐（越具体越先命中），
输出可直接发布到 Nacos 的 ``deploy/nacos/whale-gateway-routes.yaml``。

用法::

    python scripts/gateway/build_nacos_routes.py
    python scripts/gateway/build_nacos_routes.py --check   # 只校验，不写文件

退出码：0 成功；1 路由结构非法（多 pattern、缺 id/uri 等）。
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import yaml

REPO_ROOT = Path(__file__).resolve().parents[2]
FALLBACK = (REPO_ROOT / "whale-backend" / "whale-services" / "whale-service-gateway"
            / "src" / "main" / "resources" / "gateway-routes-fallback.yaml")
OUTPUT = REPO_ROOT / "deploy" / "nacos" / "whale-gateway-routes.yaml"

HEADER = """# 网关动态路由（Nacos 权威源，dataId=whale-gateway-routes.yaml，group=DEFAULT_GROUP）
# 由 scripts/gateway/build_nacos_routes.py 从兜底路由生成；结构与 whale.gateway.dynamic-routes 一致。
# order 约定：路径越具体越小（越先命中）；已有 order 保持不变。
# 发布：python scripts/gateway/publish_nacos_routes.py --publish
# 注意：一条路由只能有一个 Path pattern，禁止写成 "/a/**,/b/**"。
"""


def path_depth(pattern: str) -> int:
    """计算 Path pattern 的路径层级（去掉 /** 后按 / 分段）。"""
    normalized = pattern.strip().rstrip("*").rstrip("/")
    return len([segment for segment in normalized.split("/") if segment])


def route_order(route: dict) -> int:
    """按第一条 Path pattern 的具体度给出 order；无 Path 断言返回 0。"""
    for predicate in route.get("predicates") or []:
        if predicate.get("name") != "Path":
            continue
        patterns = (predicate.get("args") or {}).get("patterns")
        if not patterns:
            return 0
        return -path_depth(str(patterns))
    return 0


def validate(routes: list[dict]) -> list[str]:
    """校验路由结构，返回错误列表。"""
    errors: list[str] = []
    seen: set[str] = set()
    for index, route in enumerate(routes, start=1):
        route_id = route.get("id")
        if not route_id:
            errors.append(f"第 {index} 条路由缺少 id")
            continue
        if route_id in seen:
            errors.append(f"路由 id 重复：{route_id}")
        seen.add(route_id)
        if not route.get("uri"):
            errors.append(f"{route_id} 缺少 uri")
        for predicate in route.get("predicates") or []:
            if predicate.get("name") != "Path":
                continue
            patterns = (predicate.get("args") or {}).get("patterns")
            if patterns and "," in str(patterns):
                errors.append(f"{route_id} 的 Path 断言含多个 pattern（网关不会按逗号切分）：{patterns}")
    return errors


def build(fallback_path: Path) -> dict:
    """读取兜底文件并补齐 order，返回可直接发布的配置树。"""
    with fallback_path.open("r", encoding="utf-8") as handle:
        document = yaml.safe_load(handle) or {}
    routes = ((document.get("whale") or {}).get("gateway") or {}).get("dynamic-routes") or []
    errors = validate(routes)
    if errors:
        raise ValueError("；".join(errors))
    for route in routes:
        route.setdefault("order", route_order(route))
    return {"whale": {"gateway": {"dynamic-routes": routes}}}


def main() -> int:
    """入口：校验并生成 Nacos 配置制品。"""
    parser = argparse.ArgumentParser(description="生成网关 Nacos 动态路由制品")
    parser.add_argument("--check", action="store_true", help="只校验兜底路由，不写文件")
    args = parser.parse_args()

    try:
        config = build(FALLBACK)
    except ValueError as exc:
        print(f"[FAIL] 兜底路由校验失败：{exc}", file=sys.stderr)
        return 1

    routes = config["whale"]["gateway"]["dynamic-routes"]
    if args.check:
        print(f"[OK] 兜底路由 {len(routes)} 条，结构合法")
        return 0

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(HEADER)
        yaml.safe_dump(config, handle, allow_unicode=True, sort_keys=False, width=120)
    print(f"[OK] 已生成 {OUTPUT.relative_to(REPO_ROOT)}（{len(routes)} 条路由）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
