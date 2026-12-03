"""支付内网按服务签发部署验收（B5）。

验四件事（对应待办总账 B5 的验收口径）：
1. 不带 `X-Internal-Token` 直连 `/pay/v1/internal/**` → 403；
2. 携带共享令牌 → 403（启用 issuers 后共享令牌不再被接受）；
3. 携带合法 mall 身份但租户不在白名单 → 403（跨租户越权）；
4. 合法 mall 身份 + 白名单租户 → 200 且业务码 0。

前置：pay 已用 `docker-compose.pay-issuer.yml` 叠加启动，并注入
`WHALE_PAY_ISSUER_SECRET` / `WHALE_MALL_ISSUER_SECRET` / `WHALE_PAY_TRUSTED_TENANTS`。

用法：
    docker compose -f docker-compose.services.yml -f docker-compose.pay-issuer.yml up -d pay mall
    export WHALE_MALL_ISSUER_SECRET=<mall 密钥>
    python scripts/bw-pay-internal-boundary-smoke.py
"""
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime

PAY_BASE = os.environ.get("PAY_SMOKE_BASE", "http://127.0.0.1:8086").rstrip("/")
ISSUER_ID = os.environ.get("WHALE_MALL_ISSUER_ID", "mall")
ISSUER_SECRET = os.environ.get("WHALE_MALL_ISSUER_SECRET", "").strip()
ALLOWED_TENANT = os.environ.get("WHALE_PAY_TRUSTED_TENANTS", "1").split(",")[0].strip() or "1"
DENIED_TENANT = os.environ.get("PAY_DENIED_TENANT", "999999")
RUN = datetime.now().strftime("%m%d%H%M%S")
RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(f"  {'OK  ' if ok else 'FAIL'} {name} -> {str(detail)[:200]}")


def post(path, token=None, tenant=ALLOWED_TENANT, body=None):
    headers = {"Content-Type": "application/json"}
    if token is not None:
        headers["X-Internal-Token"] = token
    if tenant is not None:
        headers["X-Tenant-Id"] = str(tenant)
    data = json.dumps(body or {}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(PAY_BASE + path, data=data, method="POST", headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", "replace")
        try:
            return err.code, json.loads(raw or "{}")
        except json.JSONDecodeError:
            return err.code, {"raw": raw[:120]}
    except Exception as err:  # 连接层异常
        return -1, {"message": f"连接失败: {err}"}


def main():
    if not ISSUER_SECRET:
        print("FAIL 未设置 WHALE_MALL_ISSUER_SECRET，无法验证按服务签发", file=sys.stderr)
        return 1
    issuer_token = f"{ISSUER_ID}.{ISSUER_SECRET}"
    print(f"目标 {PAY_BASE}，issuer={ISSUER_ID}，白名单租户={ALLOWED_TENANT}")

    # 建单端点是 POST /pay/v1/internal/order（单号在请求体里）；
    # /order/{orderNo} 只是 GET 查询，POST 过去会命中 405——第一批 403 断言挡在前面时不暴露，
    # 直到带上合法身份才现形。故五条用例统一打建单端点，只改凭证与租户，
    # 让「能否越权」成为唯一变量，而不是把失败归因混进路由错误。
    def create_body(tag):
        return {"orderNo": f"B5-{tag}-{RUN}", "bizType": "MALL_ORDER", "amount": 1.00,
                "currency": "CNY", "channel": "MOCK",
                "notifyUrl": "whale-mall/mall/internal/order/paid", "remark": "B5 验收"}

    endpoint = "/pay/v1/internal/order"

    status, payload = post(endpoint, token=None, body=create_body("NONE"))
    record("no-token.rejected", status == 403, f"http={status} {payload.get('message')}")

    status, payload = post(endpoint, token="shared-token-should-fail", body=create_body("SHARED"))
    record("shared-token.rejected", status == 403, f"http={status} {payload.get('message')}")

    status, payload = post(endpoint, token=issuer_token, tenant=DENIED_TENANT, body=create_body("CROSS"))
    record("cross-tenant.rejected", status == 403, f"http={status} {payload.get('message')}")

    status, payload = post(endpoint, token=issuer_token, tenant=None, body=create_body("NOTENANT"))
    record("missing-tenant.rejected", status == 403, f"http={status} {payload.get('message')}")

    status, payload = post(endpoint, token=issuer_token, tenant=ALLOWED_TENANT, body=create_body("OK"))
    record("issuer.allowed", status == 200 and payload.get("code") == 0,
           f"http={status} code={payload.get('code')}")

    failed = [item for item in RESULTS if not item["ok"]]
    print(f"\n=== 汇总 {len(RESULTS) - len(failed)}/{len(RESULTS)} 通过，失败 {len(failed)} ===")
    for item in failed:
        print(f"  FAIL {item['name']} -> {item['detail']}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
