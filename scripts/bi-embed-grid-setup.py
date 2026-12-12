#!/usr/bin/env python
"""准备 §13 场景 2/3 的验证数据：GRID 卡片大屏 + 匿名分享。

做三件事（幂等，按编码复用已存在的记录）：
1. 建/取 GRID 大屏 `embed_card_board`，布局为「图表 + 文本」两张卡片（12 栅格内满宽）；
2. 保存布局并发布（生成版本快照）；
3. 建/取匿名分享 `embed_card_share`（域名白名单 `127.0.0.1,localhost`，24h 过期）。

最后打印一行 JSON：shareCode / dashboardCode / version / components。
浏览器侧的量测（360px 不溢出、字体 ≥11px、换域名被拒）由
`whale-frontend/e2e/tools/bi-embed-360.mjs` 消费该输出。

退出码：0 成功；1 失败；2 缺凭据。
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta

BASE = "http://127.0.0.1:8080"
ENV_FILE = os.path.join("deploy", "backend", ".env")
BOARD_CODE = "embed_card_board"
BOARD_NAME = "今日经营（嵌入卡片）"
SHARE_CODE = "embed_card_share"
ALLOWED_HOSTS = "127.0.0.1,localhost"

# 复用 M2 已跑通的图表（有真实数据集与数据）
CHART_ID = "2131390582033850369"

LAYOUT = {
    "themeCode": "tech",
    "background": "#0b1c33",
    "components": [
        {
            "id": "g1", "type": "text", "title": None, "locked": False, "zIndex": 1,
            "x": 0, "y": 0, "w": 12, "h": 2, "chartId": None,
            "props": {"text": "今日经营 · 嵌入卡片", "align": "left", "fontSize": 13},
            "style": {},
        },
        {
            "id": "g2", "type": "chart", "title": "月度销售趋势", "locked": False, "zIndex": 2,
            "x": 0, "y": 2, "w": 12, "h": 8, "chartId": CHART_ID,
            "props": {}, "style": {"padding": 8},
        },
    ],
}


def load_env() -> dict[str, str]:
    values: dict[str, str] = {}
    if not os.path.exists(ENV_FILE):
        return values
    with open(ENV_FILE, encoding="utf-8", errors="replace") as handle:
        for line in handle:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def call(method: str, path: str, token: str | None = None, body=None) -> tuple[int, dict]:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return exc.code, {"raw": raw.decode("utf-8", "replace")[:200]}
    except urllib.error.URLError as exc:
        return 0, {"message": f"不可达: {exc.reason}"}


def fail(message: str) -> int:
    print(f"[FAIL] {message}")
    return 1


def login() -> str:
    env = load_env()
    user = os.environ.get("QA_USERNAME") or env.get("QA_ADMIN_USER", "")
    password = os.environ.get("QA_PASSWORD") or env.get("QA_ADMIN_PASSWORD", "")
    if not password:
        print("[SKIP] 缺少凭据：QA_USERNAME/QA_PASSWORD 或 deploy/backend/.env 的 QA_ADMIN_*")
        sys.exit(2)
    status, payload = call("POST", "/auth/v1/login", body={"username": user, "password": password})
    token = (payload.get("data") or {}).get("accessToken") or ""
    if status != 200 or not token:
        print(f"[FAIL] 登录失败：HTTP {status} {payload.get('message')}")
        sys.exit(1)
    return token


def ensure_dashboard(token: str) -> dict:
    """建或取 GRID 大屏，保存布局并发布。"""
    status, payload = call("GET", f"/bi/v1/dashboard/page?current=1&size=50&keyword={BOARD_CODE}",
                           token=token)
    rows = ((payload.get("data") or {}).get("records")) or []
    existing = next((row for row in rows if row.get("code") == BOARD_CODE), None)

    if existing is None:
        status, payload = call("POST", "/bi/v1/dashboard", token=token, body={
            "code": BOARD_CODE, "name": BOARD_NAME, "layoutMode": "GRID",
            "designWidth": 360, "designHeight": 640, "description": "§13 场景 2/3 验证用 GRID 卡片",
        })
        if status != 200 or not payload.get("data"):
            raise RuntimeError(f"建大屏失败：{status} {payload.get('message')}")
        dashboard = payload["data"]
        print(f"  新建大屏 id={dashboard['id']}")
    else:
        dashboard = existing
        print(f"  复用大屏 id={dashboard['id']}")

    if dashboard.get("layoutMode") != "GRID":
        status, payload = call("PUT", f"/bi/v1/dashboard/{dashboard['id']}", token=token, body={
            "name": BOARD_NAME, "layoutMode": "GRID", "designWidth": 360, "designHeight": 640,
            "description": "§13 场景 2/3 验证用 GRID 卡片",
        })
        if status != 200:
            raise RuntimeError(f"改布局模式失败：{status} {payload.get('message')}")

    status, payload = call("PUT", f"/bi/v1/dashboard/{dashboard['id']}/save-layout", token=token,
                           body={
                               "layoutMode": "GRID", "designWidth": 360, "designHeight": 640,
                               "layoutJson": json.dumps(LAYOUT, ensure_ascii=False),
                               "version": int(dashboard.get("version") or 0),
                           })
    if status != 200:
        raise RuntimeError(f"保存布局失败：{status} {payload.get('message')}")
    dashboard = payload["data"]

    status, payload = call("POST", f"/bi/v1/dashboard/{dashboard['id']}/publish", token=token,
                           body={"remark": "§13 场景 2/3 验证发布"})
    if status != 200:
        raise RuntimeError(f"发布失败：{status} {payload.get('message')}")
    return {"dashboard": dashboard, "version": payload.get("data")}


def ensure_share(token: str, dashboard_id: int) -> dict:
    status, payload = call("GET", "/bi/v1/share/page?current=1&size=50", token=token)
    rows = ((payload.get("data") or {}).get("records")) or []
    for row in rows:
        if row.get("shareCode") == SHARE_CODE and row.get("status") in (1, "1"):
            return row
    expire = (datetime.now() + timedelta(hours=24)).strftime("%Y-%m-%dT%H:%M:%S")
    status, payload = call("POST", "/bi/v1/share", token=token, body={
        "dashboardId": dashboard_id, "shareCode": SHARE_CODE, "anonymous": True,
        "domainWhitelist": ALLOWED_HOSTS, "expireAt": expire,
        "description": "§13 场景 3 外部宿主嵌入验证",
    })
    if status != 200:
        raise RuntimeError(f"建分享失败：{status} {payload.get('message')}")
    print(f"  新建分享 code={SHARE_CODE}")
    return payload["data"]


def main() -> int:
    global BASE
    BASE = os.environ.get("BW_BASE", BASE).rstrip("/")
    link_count = 2
    for index, argument in enumerate(sys.argv[1:]):
        if argument == "--links" and index + 2 <= len(sys.argv) - 1:
            link_count = max(1, int(sys.argv[index + 2]))
    token = login()
    try:
        result = ensure_dashboard(token)
        share = ensure_share(token, int(result["dashboard"]["id"]))
        links = []
        for _ in range(link_count):
            status, payload = call("GET", f"/bi/v1/share/{share['shareCode']}/anonymous-link",
                                   token=token)
            link = ((payload.get("data") or {}).get("embedUrl")) or ""
            if not link:
                return fail(f"生成匿名链接失败：{payload.get('message')}")
            links.append(link)
    except RuntimeError as exc:
        return fail(str(exc))

    print(json.dumps({
        "shareCode": share["shareCode"],
        "dashboardCode": BOARD_CODE,
        "dashboardId": result["dashboard"]["id"],
        "version": (result["version"] or {}).get("versionNo") if isinstance(result["version"], dict)
        else result["version"],
        "embedUrl": links[0],
        "links": links,
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
