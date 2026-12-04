#!/usr/bin/env python3
"""把网关动态路由发布到 Nacos 并校验。

默认只做 dry-run（打印目标与内容摘要）；显式加 ``--publish`` 才写入。
认证与地址通过参数或环境变量提供：

=====================  =========================================
参数 / 环境变量        说明
=====================  =========================================
--nacos / NACOS_ADDR   Nacos 地址，默认 http://127.0.0.1:8848
--namespace / NACOS_NAMESPACE
                       命名空间 ID（tenant），默认空
--group / NACOS_GROUP  配置分组，默认 DEFAULT_GROUP
--user / NACOS_USER    用户名（开启鉴权时必填）
--password / NACOS_PASSWORD
                       密码
=====================  =========================================

用法::

    python scripts/gateway/publish_nacos_routes.py            # dry-run
    python scripts/gateway/publish_nacos_routes.py --publish  # 发布并回读校验

兼容 Nacos 2.x（v1 接口）与 Nacos 3.x（v3 管理接口，需显式提供账号）。

退出码：0 成功；1 失败。
"""

from __future__ import annotations

import argparse
import hashlib
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_FILE = REPO_ROOT / "deploy" / "nacos" / "whale-gateway-routes.yaml"
DATA_ID = "whale-gateway-routes.yaml"


def http_request(url: str, method: str = "GET", form: dict | None = None,
                 headers: dict | None = None) -> str:
    """发送 HTTP 请求并返回文本响应。"""
    data = urllib.parse.urlencode(form).encode("utf-8") if form is not None else None
    request = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    with urllib.request.urlopen(request, timeout=15) as response:  # noqa: S310 - 内网 Nacos
        return response.read().decode("utf-8")


def login(base: str, user: str | None, password: str | None) -> str | None:
    """开启鉴权时登录并返回 accessToken；兼容 Nacos 3.x 的 v3 登录接口。"""
    if not user:
        return None
    import json

    try:
        body = http_request(f"{base}/nacos/v1/auth/login", method="POST",
                            form={"username": user, "password": password or ""})
    except urllib.error.HTTPError as exc:
        if exc.code not in (404, 405):
            raise
        query = urllib.parse.urlencode({"username": user, "password": password or ""})
        body = http_request(f"{base}/nacos/v3/auth/user/login?{query}", method="POST")
    token = json.loads(body).get("accessToken")
    if not token:
        raise RuntimeError("Nacos 登录失败：响应中没有 accessToken")
    return token


def publish(base: str, content: str, namespace: str, group: str, token: str | None) -> None:
    """发布配置；Nacos 2.x 走 v1，Nacos 3.x 回退到 v3 管理接口。"""
    form = {"dataId": DATA_ID, "group": group, "type": "yaml", "content": content}
    if namespace:
        form["tenant"] = namespace
    if token:
        form["accessToken"] = token
    try:
        body = http_request(f"{base}/nacos/v1/cs/configs", method="POST", form=form)
        if body.strip().lower() != "true":
            raise RuntimeError(f"Nacos 发布失败：{body[:200]}")
        return
    except urllib.error.HTTPError as exc:
        if exc.code not in (404, 405):
            raise
    if not token:
        raise RuntimeError("Nacos 3.x 管理接口需要鉴权，请提供 --user/--password 或 NACOS_USER/NACOS_PASSWORD")
    import json

    v3_form = {
        "namespaceId": namespace,
        "groupName": group,
        "dataId": DATA_ID,
        "type": "yaml",
        "content": content,
    }
    body = http_request(f"{base}/nacos/v3/admin/cs/config", method="POST", form=v3_form,
                        headers={"accessToken": token})
    result = json.loads(body)
    if result.get("code") != 0:
        raise RuntimeError(f"Nacos 发布失败：{body[:200]}")


def verify(base: str, content: str, namespace: str, group: str, token: str | None) -> None:
    """回读配置并与本地内容比较（发布后短暂 404 时重试）；兼容 Nacos 3.x 的 v3 管理接口。"""
    query = {"dataId": DATA_ID, "group": group}
    if namespace:
        query["tenant"] = namespace
    if token:
        query["accessToken"] = token
    url = f"{base}/nacos/v1/cs/configs?{urllib.parse.urlencode(query)}"
    actual = ""
    for attempt in range(6):
        try:
            actual = http_request(url)
            break
        except urllib.error.HTTPError as exc:
            if exc.code in (404, 405) and attempt == 0:
                actual = _fetch_v3(base, namespace, group, token)
                break
            if exc.code == 404 and attempt < 5:
                time.sleep(1)
                continue
            raise
    expected = content.rstrip("\n")
    if actual.rstrip("\n") != expected:
        raise RuntimeError(
            f"回读内容与本地不一致：local={hashlib.md5(content.encode()).hexdigest()[:8]} "
            f"remote={hashlib.md5(actual.encode()).hexdigest()[:8]}")
    print(f"[OK] 回读校验通过（{len(expected.splitlines())} 行）")


def _fetch_v3(base: str, namespace: str, group: str, token: str | None) -> str:
    """通过 Nacos 3.x 管理接口回读配置内容。"""
    if not token:
        raise RuntimeError("Nacos 3.x 管理接口需要鉴权，请提供 --user/--password")
    import json

    query = urllib.parse.urlencode(
        {"namespaceId": namespace, "groupName": group, "dataId": DATA_ID})
    body = http_request(f"{base}/nacos/v3/admin/cs/config?{query}", headers={"accessToken": token})
    return json.loads(body).get("data", {}).get("content", "")


def main() -> int:
    """入口：读取制品、登录、发布并校验。"""
    parser = argparse.ArgumentParser(description="发布网关 Nacos 动态路由")
    parser.add_argument("--file", type=Path, default=DEFAULT_FILE, help="路由制品路径")
    parser.add_argument("--nacos", default=os.getenv("NACOS_ADDR", "http://127.0.0.1:8848"))
    parser.add_argument("--namespace", default=os.getenv("NACOS_NAMESPACE", ""))
    parser.add_argument("--group", default=os.getenv("NACOS_GROUP", "DEFAULT_GROUP"))
    parser.add_argument("--user", default=os.getenv("NACOS_USER"))
    parser.add_argument("--password", default=os.getenv("NACOS_PASSWORD"))
    parser.add_argument("--publish", action="store_true", help="实际发布（默认 dry-run）")
    args = parser.parse_args()

    if not args.file.exists():
        print(f"[FAIL] 路由制品不存在：{args.file}\n"
              f"       先执行 python scripts/gateway/build_nacos_routes.py", file=sys.stderr)
        return 1
    content = args.file.read_text(encoding="utf-8")
    base = args.nacos.rstrip("/")
    print(f"目标：{base} namespace={args.namespace or '(public)'} group={args.group} dataId={DATA_ID}")
    print(f"内容：{len(content.splitlines())} 行 / {len(content.encode('utf-8'))} 字节")
    if not args.publish:
        print("[DRY-RUN] 未写入；确认无误后加 --publish")
        return 0

    try:
        token = login(base, args.user, args.password)
        publish(base, content, args.namespace, args.group, token)
        print("[OK] 已发布，等待网关刷新后核对 /actuator/routeGovernance")
        verify(base, content, args.namespace, args.group, token)
    except (urllib.error.URLError, RuntimeError, ValueError) as exc:
        print(f"[FAIL] {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
