"""冒烟脚本共用的内网令牌解析：脚本直打 `/internal/**` 时必须带 `X-Internal-Token`。

为什么需要
----------
2026-11-29 下发 `WHALE_INTERNAL_TOKEN` 后，各服务的 `InternalTokenFilter` 真的开始校验，
但冒烟脚本一直是在本机直连容器端口裸调 `/internal/**`：
`mall-smoke.py` 的 4 项内网断言当场变成 `403 内网接口令牌缺失或不正确`，
`file-smoke.py` / `pay-concurrency-smoke.py` 同样口径（它们此前只在令牌为空时跑过，绿过不代表现在绿）。
这类失效很容易被误读成「服务坏了」——实际上是脚本没跟上鉴权口径。

取法（与容器同源，不猜不写死）
------------------------------
1. 环境变量 `WHALE_INTERNAL_TOKEN`（CI / 生产 / 手工覆盖）；
2. 回落仓库 `deploy/backend/.env`（本机联调：容器就是吃这个文件起的），
   路径可用 `WHALE_ENV_FILE` 覆盖；
3. 都取不到就返回空串 —— 照常发请求，让服务侧的 403 把问题暴露出来，
   **不做静默跳过**（跳过会让「没验」看起来像「验过」）。

用法
----
    import smoke_internal_token as internal_token
    ...
    headers = internal_token.apply({**HEADERS, **(headers or {})}, path)
"""

import os
import sys

#: 令牌请求头名（与 `InternalTokenProperties.DEFAULT_HEADER` 一致）
TOKEN_HEADER = "X-Internal-Token"

_SCRIPTS_DIR = os.path.dirname(os.path.abspath(__file__))
# 本文件在 scripts/lib/ 下：仓库根 = scripts/lib 的上一级 的上一级
_REPO_ROOT = os.path.dirname(os.path.dirname(_SCRIPTS_DIR))
_DEFAULT_ENV_FILE = os.path.join(_REPO_ROOT, "deploy", "backend", ".env")

_cache = {}
_warned = set()


def _read_env_file(path):
    """从 .env 里取令牌；文件缺失或没有该键返回空串。"""
    try:
        with open(path, encoding="utf-8", errors="replace") as handle:
            for line in handle:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                if key.strip() == "WHALE_INTERNAL_TOKEN":
                    return value.strip().strip('"').strip("'")
    except OSError:
        return ""
    return ""


def token():
    """取内网令牌：环境变量 > deploy/backend/.env > 空串。结果进程内缓存。"""
    if "token" in _cache:
        return _cache["token"]
    value = os.environ.get("WHALE_INTERNAL_TOKEN", "").strip()
    if not value:
        value = _read_env_file(os.environ.get("WHALE_ENV_FILE", _DEFAULT_ENV_FILE))
    _cache["token"] = value
    return value


def is_internal(path):
    """判断请求路径是否落在内网段（`/xxx/v1/internal/**` 与 `/xxx/internal/**`）。"""
    return "/internal/" in (path or "")


def apply(headers, path):
    """给内网请求补令牌头；非内网路径原样返回。

    :param headers: 已有请求头（不会被就地修改）
    :param path: 请求路径
    :return: 新的请求头字典
    """
    merged = dict(headers or {})
    if not is_internal(path):
        return merged
    value = token()
    if value:
        merged[TOKEN_HEADER] = value
    elif path not in _warned:
        _warned.add(path)
        print(f"  WARN 直调内网接口但未取到 WHALE_INTERNAL_TOKEN（{path}），预期服务侧 403；"
              f"请设置环境变量或确认 {_DEFAULT_ENV_FILE} 存在",
              file=sys.stderr)
    return merged
