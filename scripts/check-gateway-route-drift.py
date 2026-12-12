#!/usr/bin/env python3
"""网关路由漂移门禁：兜底路由 ↔ Nacos 权威制品必须逐条一致。

为什么需要
----------
网关路由有两份来源，运行期是「按 id 合并」：

1. `whale-backend/whale-services/whale-service-gateway/src/main/resources/gateway-routes-fallback.yaml`
   —— 冷备，打进网关镜像，Nacos 不可用时兜底；
2. `deploy/nacos/whale-gateway-routes.yaml` —— 发布到 Nacos 的**权威**制品，由
   `scripts/gateway/build_nacos_routes.py` 生成。

合并语义让「制品少了某条」只在**真链路**上表现为 404：
2026-12-11 加 BI 路由时只改了兜底，制品停在 56 条，`/bi/**` 全靠兜底按 id 补齐才没 404；
而 `build_nacos_routes.py --check` 当时只校验结构、也没有任何 CI 调用它，
所以这件事是人工核账才发现的（见 `docs/reviews/2026-12-12-bi-deploy-integration.md`）。

本门禁只做一件事：**两份文件的 id 集合与 uri 必须一致**。它是纯标准库实现
（CI 不装 PyYAML），因此按行解析这两份「机器生成、结构固定」的文件。

退出码：0 一致；1 存在漂移或解析不到路由（扫描对象为 0 一律失败）。

用法::

    python3 scripts/check-gateway-route-drift.py
    python3 scripts/check-gateway-route-drift.py --fallback a.yaml --artifact b.yaml
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]

DEFAULT_FALLBACK = (
    REPO_ROOT / "whale-backend" / "whale-services" / "whale-service-gateway"
    / "src" / "main" / "resources" / "gateway-routes-fallback.yaml"
)
DEFAULT_ARTIFACT = REPO_ROOT / "deploy" / "nacos" / "whale-gateway-routes.yaml"

#: 路由条目起始行（`- id: whale-service-auth`）
ROUTE_ID = re.compile(r"^(?P<indent>\s*)-\s+id:\s*(?P<id>\S+)\s*$")
#: 路由内的 uri 行（与 id 同级或更深）
ROUTE_URI = re.compile(r"^(?P<indent>\s*)uri:\s*(?P<uri>\S.*?)\s*$")


def _scalar(raw: str) -> str:
    """去掉 YAML 标量的引号与行尾注释（只处理本项目会用到的形态）。"""
    value = raw.split(" #", 1)[0].strip()
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
        value = value[1:-1]
    return value


def parse_routes(path: Path) -> tuple[dict[str, str], list[str]]:
    """按行解析出 {id: uri} 与错误列表。

    只认 `- id:` 开头的条目；`uri:` 必须出现在该条目之后、下一条目之前。
    """
    if not path.exists():
        return {}, [f"文件不存在：{path}"]
    routes: dict[str, str] = {}
    errors: list[str] = []
    current: str | None = None
    current_indent = -1
    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.rstrip()
        stripped = line.strip()
        if not stripped or stripped.startswith("#"):
            continue
        match_id = ROUTE_ID.match(line)
        if match_id:
            route_id = _scalar(match_id.group("id"))
            if route_id in routes:
                errors.append(f"路由 id 重复：{route_id}")
            routes.setdefault(route_id, "")
            current = route_id
            current_indent = len(match_id.group("indent"))
            continue
        match_uri = ROUTE_URI.match(line)
        if match_uri and current is not None and len(match_uri.group("indent")) > current_indent:
            if routes[current]:
                errors.append(f"{current} 出现多个 uri")
            routes[current] = _scalar(match_uri.group("uri"))
            continue
        # 缩进回到条目层级以外的其他键（如 predicates 之后的 filters）不影响 id 归属
    return routes, errors


def fail(message: str) -> None:
    """统一失败输出（`::error` 前缀便于在 GitHub Actions 里定位）。"""
    print(f"[FAIL] {message}")


def main() -> int:
    """入口：解析两份路由并逐条比对 id 与 uri。"""
    parser = argparse.ArgumentParser(description="网关兜底路由与 Nacos 制品漂移门禁")
    parser.add_argument("--fallback", default=str(DEFAULT_FALLBACK), help="兜底路由文件")
    parser.add_argument("--artifact", default=str(DEFAULT_ARTIFACT), help="Nacos 路由制品")
    args = parser.parse_args()

    fallback, fallback_errors = parse_routes(Path(args.fallback))
    artifact, artifact_errors = parse_routes(Path(args.artifact))

    failures: list[str] = list(fallback_errors) + list(artifact_errors)

    # 零对象守卫：解析到 0 条说明路径错/格式变了，绝不能当成「一致」放过
    if not fallback:
        failures.append(f"兜底路由解析到 0 条（{args.fallback}），门禁无法判定")
    if not artifact:
        failures.append(f"Nacos 制品解析到 0 条（{args.artifact}），门禁无法判定")

    missing_uri = [rid for rid, uri in fallback.items() if not uri]
    if missing_uri:
        failures.append(f"兜底路由缺 uri：{', '.join(sorted(missing_uri))}")

    for rid, uri in artifact.items():
        if not uri:
            failures.append(f"制品路由缺 uri：{rid}")

    only_fallback = sorted(set(fallback) - set(artifact))
    only_artifact = sorted(set(artifact) - set(fallback))
    if only_fallback:
        failures.append(
            "制品缺失（只在兜底里，Nacos 权威源发布后真链路会 404）："
            + ", ".join(only_fallback)
        )
    if only_artifact:
        failures.append(
            "制品残留（只在制品里，兜底丢失：Nacos 故障时该路由消失）："
            + ", ".join(only_artifact)
        )

    uri_drift = sorted(
        rid for rid in set(fallback) & set(artifact) if fallback[rid] and fallback[rid] != artifact[rid]
    )
    if uri_drift:
        detail = ", ".join(f"{rid}(兜底={fallback[rid]}, 制品={artifact[rid]})" for rid in uri_drift)
        failures.append(f"uri 不一致：{detail}")

    if failures:
        print(f"[FAIL] 兜底 {len(fallback)} 条 / 制品 {len(artifact)} 条，发现 {len(failures)} 处问题：")
        for item in failures:
            print(f"  - {item}")
        print("  修复：python scripts/gateway/build_nacos_routes.py（重新生成制品后一并提交）")
        return 1

    print(f"[OK] 兜底与制品一致：{len(fallback)} 条路由，id 与 uri 全部对齐")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
