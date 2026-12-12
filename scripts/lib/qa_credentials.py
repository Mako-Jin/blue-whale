#!/usr/bin/env python3
"""冒烟脚本的管理员凭据解析与登录失败提示（单一真源）。

为什么单独抽出来
----------------
`deploy/backend/.env` 用 `QA_ADMIN_USER` / `QA_ADMIN_PASSWORD` 给冒烟脚本提供凭据，
但 **`qa_admin` 不是 Flyway 种子**——auth 的迁移只建菜单/权限/白名单，不建账号；
内置 `admin` 又由 `AdminPasswordInitializer` 在首启时按随机口令轮换。
于是新环境里所有冒烟脚本都是同一句：

    [FAIL] 登录失败：HTTP 401

这看起来像「口令错了」，实际是「账号根本不存在」。2026-12-12 在 BI 链路验收时
就卡在这里，同一环境的手工补账号动作重复了两遍。

本模块的职责只有两件：
1. 统一解析凭据（`QA_USERNAME`/`QA_PASSWORD` 覆盖 `.env` 的 `QA_ADMIN_*`）；
2. 登录失败时给出**可执行**的下一步，而不是一句 401。

不要在这里做任何写库/建号动作——建号是 `scripts/dev/provision-qa-account.py`。
"""

from __future__ import annotations

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

#: 本地联调环境变量文件（口令只从这里/环境读，仓库不落明文）
ENV_PATH = REPO_ROOT / "deploy" / "backend" / ".env"

#: 账号供给脚本的命令（登录失败提示里引用）
PROVISION_CMD = "python scripts/dev/provision-qa-account.py"


def load_env(path: Path | None = None) -> dict[str, str]:
    """读取 `.env` 为字典；文件缺失或行格式异常时静默跳过该行。"""
    values: dict[str, str] = {}
    target = path or ENV_PATH
    if not target.exists():
        return values
    for raw in target.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def credentials() -> tuple[str, str]:
    """解析管理员凭据：显式环境变量优先，其次 `deploy/backend/.env`。"""
    env = load_env()
    user = os.environ.get("QA_USERNAME") or env.get("QA_ADMIN_USER", "")
    password = os.environ.get("QA_PASSWORD") or env.get("QA_ADMIN_PASSWORD", "")
    return user, password


def missing_credential_hint() -> str:
    """口令缺失时的提示（属于「没配置」，不是「配置错」）。"""
    return (
        "[SKIP] 缺少冒烟凭据：QA_USERNAME/QA_PASSWORD 或 deploy/backend/.env 的 QA_ADMIN_*\n"
        f"       本地补账号：{PROVISION_CMD}"
    )


def login_failure_hint(status: int, payload: dict, user: str) -> str:
    """按失败形态给出可执行的下一步，供各冒烟脚本原样打印。

    :param status: HTTP 状态码（0 表示不可达）
    :param payload: 响应体（解析成 dict，失败时可能是 `{"raw": ...}`）
    :param user: 尝试登录的用户名
    :return: 多行提示文本
    """
    message = payload.get("message") if isinstance(payload, dict) else ""
    detail = f"HTTP {status} {message or ''}".strip()

    if status == 0:
        return (
            f"[FAIL] 登录失败：{detail}\n"
            "       网关不可达。先确认容器在跑：\n"
            "       docker compose -f deploy/backend/docker-compose.services.yml "
            "--env-file deploy/backend/.env up -d auth gateway\n"
            "       curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:8080/actuator/health"
        )

    if status in (401, 403):
        lines = [
            f"[FAIL] 登录失败：{detail}（用户名 {user or '<空>'}）",
            "       401 有两种原因，别当成同一种：",
            "       ① 口令错 —— 核对 .env 的 QA_ADMIN_PASSWORD / 环境变量 QA_PASSWORD；",
            "       ② 账号不存在 —— qa_admin 不是 Flyway 种子，新环境默认没有这个用户，",
            f"          此时所有冒烟脚本都会 401。补账号：{PROVISION_CMD}",
        ]
        if not user:
            lines.append("       用户名本身为空：检查 .env 的 QA_ADMIN_USER")
        return "\n".join(lines)

    if payload.get("data") in ({}, None) and "mustChange" in str(payload):
        return f"[FAIL] 登录失败：{detail}\n       账号被标记强制改密，先改密再跑冒烟"

    return f"[FAIL] 登录失败：{detail}"


def verify_login(base: str, user: str, password: str) -> tuple[int, dict]:
    """经网关做一次真实登录，返回 (状态码, 响应体)。

    供供给脚本自检「写进去了但登不上」这一类问题；用 urllib 避免引入新依赖。
    """
    import json
    import urllib.error
    import urllib.request

    body = json.dumps({"username": user, "password": password}).encode("utf-8")
    request = urllib.request.Request(
        base.rstrip("/") + "/auth/v1/login",
        data=body,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=15) as response:
            return response.status, json.loads(response.read() or b"{}")
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return exc.code, {"raw": raw.decode("utf-8", "replace")[:200]}
    except (urllib.error.URLError, OSError) as exc:
        return 0, {"message": f"不可达: {exc}"}
