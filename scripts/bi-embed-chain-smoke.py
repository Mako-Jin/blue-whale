#!/usr/bin/env python
"""BI 嵌入链路冒烟（§13 验收场景 3 的接口层证据 + 网关放行矩阵）。

链路：登录 → 生成匿名嵌入链接（ts+nonce+sign）→ 嵌入取数（合法宿主 200）→
换宿主 / 错签 / 过期 / nonce 重放逐项拒绝 → 票据通道 → 网关放行矩阵。

两处口径必须分清，否则会误判：
1. **请求头 Origin 是「嵌入页自己」的来源**（页面由 app.localhost 提供），网关 CORS 按它判定；
2. **body.origin 是「宿主页面」的来源**（EmbedPage 从 ancestorOrigins/document.referrer 读出后回传），
   BI 的域名白名单校验的是它。
真实浏览器里两者不同，脚本必须分别构造，否则「换域名 403」验的是 CORS 而不是业务白名单。

退出码：0 全通过；1 有失败；2 缺凭据（未验证）。
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

BASE = "http://127.0.0.1:8080"
ENV_FILE = os.path.join("deploy", "backend", ".env")

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))
import qa_credentials  # noqa: E402

# 嵌入页自身来源（网关 CORS 白名单内）与宿主页面来源（分享的 domain_whitelist 内）
EMBED_ORIGIN = "https://app.localhost"
HOST_ORIGIN_OK = "http://127.0.0.1:8099"
HOST_ORIGIN_BAD = "https://evil.example.com"

PASS: list[str] = []
FAIL: list[str] = []

CODE_SHARE_DOMAIN_FORBIDDEN = 43045
CODE_TICKET_INVALID = 43046
CODE_SHARE_SIGNATURE_INVALID = 43061
CODE_SHARE_SIGNATURE_EXPIRED = 43062
CODE_SHARE_NONCE_REPLAYED = 43063
CODE_OPEN_SIGN_MISSING = 43052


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


def credentials() -> tuple[str, str]:
    """凭据解析统一走 scripts/lib（401 时有可执行提示，不再误判为「口令错」）。"""
    return qa_credentials.credentials()


def call(method: str, path: str, token: str | None = None, body=None,
         header_origin: str | None = None) -> tuple[int, dict]:
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json; charset=utf-8", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if header_origin:
        headers["Origin"] = header_origin
        headers["Referer"] = header_origin + "/"
    request = urllib.request.Request(BASE + path, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            raw = response.read()
            return response.status, json.loads(raw or b"{}")
    except urllib.error.HTTPError as exc:
        raw = exc.read()
        try:
            return exc.code, json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return exc.code, {"raw": raw.decode("utf-8", "replace")[:200]}
    except urllib.error.URLError as exc:
        return 0, {"message": f"不可达: {exc.reason}"}


def code_of(payload: dict) -> int:
    value = payload.get("code")
    if isinstance(value, int):
        return value
    if isinstance(value, str) and value.isdigit():
        return int(value)
    return 0


def check(name: str, ok: bool, detail: str = "") -> bool:
    if ok:
        PASS.append(name)
        print(f"  [PASS] {name}" + (f" — {detail}" if detail else ""))
    else:
        FAIL.append(f"{name} {detail}".strip())
        print(f"  [FAIL] {name}" + (f" — {detail}" if detail else ""))
    return ok


def login() -> str:
    user, password = credentials()
    if not password:
        print(qa_credentials.missing_credential_hint())
        sys.exit(2)
    status, payload = call("POST", "/auth/v1/login", body={"username": user, "password": password})
    data = payload.get("data") or {}
    token = data.get("accessToken") or data.get("token") or ""
    if status != 200 or not token:
        print(qa_credentials.login_failure_hint(status, payload, user), file=sys.stderr)
        sys.exit(1)
    print(f"  登录成功：{user}")
    return token


def pick_share(token: str, code: str) -> str:
    if code:
        return code
    status, payload = call("GET", "/bi/v1/share/page?current=1&size=20&status=1", token=token)
    rows = ((payload.get("data") or {}).get("records")) or []
    for row in rows:
        if row.get("anonymous") in (1, True):
            return row.get("shareCode") or row.get("code") or ""
    return ""


def parse_link(url: str) -> dict[str, str]:
    params = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(url).query))
    return {key: params.get(key, "") for key in ("ts", "nonce", "sign")}


def share_sign(secret: str, code: str, ts: str, nonce: str) -> str:
    message = f"{code}|{ts}|{nonce}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def embed(code: str, body: dict, header_origin: str | None) -> tuple[int, dict]:
    return call("POST", f"/bi/open/v1/embed/{code}/data", body=body, header_origin=header_origin)


def step_link(token: str, code: str) -> dict[str, str] | None:
    print("\n-- 1. 匿名嵌入链接 --")
    status, payload = call("GET", f"/bi/v1/share/{code}/anonymous-link", token=token)
    data = payload.get("data") or {}
    url = data.get("embedUrl") or ""
    ok = check("生成匿名嵌入链接", status == 200 and bool(url),
               f"http={status} code={code_of(payload)} msg={payload.get('message') or '-'}")
    if not ok:
        return None
    params = parse_link(url)
    signed = all(params.get(key) for key in ("ts", "nonce", "sign"))
    check("链接含 ts/nonce/sign 三元组", signed,
          f"validSeconds={data.get('validSeconds')} expireAt={data.get('expireAt')}")
    check("链接前缀与嵌入页一致（/bi/embed/）", "/bi/embed/" in url, f"url={url[:70]}")
    return params if signed else None


def step_positive(code: str, params: dict[str, str]) -> None:
    print("\n-- 2. 合法宿主匿名取数 --")
    body = dict(params, origin=HOST_ORIGIN_OK)
    status, payload = embed(code, body, EMBED_ORIGIN)
    data = payload.get("data") or {}
    components = data.get("components") or []
    check("白名单宿主 + 合法签名 → 取数成功",
          status == 200 and code_of(payload) == 0 and len(components) > 0,
          f"http={status} code={code_of(payload)} components={len(components)}")


def step_negative(code: str, params: dict[str, str], secret: str) -> None:
    print("\n-- 3. 匿名通道负向 --")

    status, payload = embed(code, dict(params, origin=HOST_ORIGIN_BAD), EMBED_ORIGIN)
    check("换宿主域名被拒（43045）", code_of(payload) == CODE_SHARE_DOMAIN_FORBIDDEN,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")

    status, payload = embed(code, {"ts": params["ts"], "nonce": uuid.uuid4().hex[:16],
                                   "sign": "0" * 64, "origin": HOST_ORIGIN_OK}, EMBED_ORIGIN)
    check("错签名被拒（43061）", code_of(payload) == CODE_SHARE_SIGNATURE_INVALID,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")

    if secret:
        stale_ts = str(int(time.time()) - 7200)
        stale_nonce = uuid.uuid4().hex[:16]
        status, payload = embed(code, {"ts": stale_ts, "nonce": stale_nonce,
                                       "sign": share_sign(secret, code, stale_ts, stale_nonce),
                                       "origin": HOST_ORIGIN_OK}, EMBED_ORIGIN)
        check("过期时间戳被拒（43062）", code_of(payload) == CODE_SHARE_SIGNATURE_EXPIRED,
              f"http={status} code={code_of(payload)} msg={payload.get('message')}")
    else:
        print("  [SKIP] 过期时间戳：环境无 WHALE_BI_SECRET_KEY，构造不出合法签名")

    status, payload = embed(code, dict(params, origin=HOST_ORIGIN_OK), EMBED_ORIGIN)
    check("nonce 重放被拒（43063）", code_of(payload) == CODE_SHARE_NONCE_REPLAYED,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")

    status, payload = embed(code, {"ticket": "", "ts": params["ts"], "nonce": params["nonce"],
                                   "sign": params["sign"]}, None)
    check("缺宿主来源被拒（43045）", code_of(payload) == CODE_SHARE_DOMAIN_FORBIDDEN,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")


def step_ticket(token: str, code: str) -> None:
    print("\n-- 4. 票据通道 --")
    status, payload = call("POST", f"/bi/v1/share/{code}/ticket", token=token)
    ticket = (payload.get("data") or {}).get("ticket") or ""
    if not check("签发嵌入票据", status == 200 and bool(ticket),
                 f"http={status} code={code_of(payload)} msg={payload.get('message')}"):
        return
    status, payload = embed(code, {"ticket": ticket, "origin": HOST_ORIGIN_OK}, EMBED_ORIGIN)
    components = (payload.get("data") or {}).get("components") or []
    check("票据通道取数成功（不校验宿主域名）",
          status == 200 and code_of(payload) == 0 and len(components) > 0,
          f"http={status} components={len(components)}")

    status, payload = embed(code, {"ticket": "forged-ticket-0000", "origin": HOST_ORIGIN_OK},
                            EMBED_ORIGIN)
    check("伪造票据被拒（43046）", code_of(payload) == CODE_TICKET_INVALID,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")


def step_gateway(code: str) -> None:
    print("\n-- 5. 网关放行矩阵 --")
    status, payload = call("POST", "/bi/open/v1/query", body={"datasetId": "1"})
    check("开放 API 无签名 → 43052（穿过 JWT 到达签名闸门）",
          code_of(payload) == CODE_OPEN_SIGN_MISSING,
          f"http={status} code={code_of(payload)} msg={payload.get('message')}")

    status, payload = call("GET", "/bi/v1/dataset/page")
    check("管理端无 token → 401", status == 401, f"http={status} code={code_of(payload)}")

    status, payload = embed(code, {"ticket": "x"}, None)
    check("嵌入取数无凭证 → 43046", code_of(payload) == CODE_TICKET_INVALID,
          f"http={status} code={code_of(payload)}")

    status, payload = embed(code, {"ticket": "x"}, EMBED_ORIGIN)
    check("嵌入页自身来源通过 CORS（http(s) in dev 白名单）", status == 200,
          f"http={status} code={code_of(payload)}（403 且空体即为 CORS 未命中）")


def main() -> int:
    global BASE
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default=os.environ.get("BW_BASE", BASE))
    parser.add_argument("--share-code", default=os.environ.get("BI_SHARE_CODE", ""))
    args = parser.parse_args()
    BASE = args.base.rstrip("/")

    token = login()
    code = pick_share(token, args.share_code)
    if not code:
        print("[FAIL] 没有开启匿名嵌入的分享配置，无法验证场景 3")
        return 1
    print(f"  分享编码：{code}")

    secret = load_env().get("WHALE_BI_SECRET_KEY", "")
    params = step_link(token, code)
    if params:
        step_positive(code, params)
        step_negative(code, params, secret)
    step_ticket(token, code)
    step_gateway(code)

    total = len(PASS) + len(FAIL)
    print(f"\n== 合计 {total} 项：通过 {len(PASS)}，失败 {len(FAIL)} ==")
    for name in FAIL:
        print("  失败: " + name)
    return 1 if FAIL else 0


if __name__ == "__main__":
    sys.exit(main())
