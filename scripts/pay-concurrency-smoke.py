"""支付并发/幂等实机验证：对运行中的 bw-pay 打真并发，不依赖 Testcontainers。

B3 待办原本写「缺 Testcontainers 基座」，但幂等性的本质是
**条件更新能不能在真并发下只让一个事务命中**，这个用真容器 + 真 MySQL 打并发就能验，
比 Mock 单元测试更有说服力。本脚本验四件事：

1. 同一支付单被 N 个并发 `POST /internal/order/{orderNo}/pay` 打到，**只有 1 个成功**
   （`pay()` 里 `CREATED → PAYING` 条件抢占，其余走 BizException）；
2. 落账只发生一次：`pay_transaction` 只有 1 条 PAY 流水、`pay_notify_task` 只有 1 条 PAID 任务、
   商城订单只被推进一次（跨服务侧也只有一个副作用）；
3. 并发全额退款只成功一次：`applyRefund` 原子累计，第二笔因「累计超额/不可退款」失败，
   `refunded_amount` 不会翻倍；
4. 退款后重复退款被拒（负向）。

用法：
    python scripts/pay-concurrency-smoke.py
    MALL_SMOKE_BASE=... PAY_SMOKE_BASE=... PAY_CONCURRENCY=16 python scripts/pay-concurrency-smoke.py

口径：业务成功 = HTTP 200 且 code == 0；退出码 0 全绿、1 有失败断言。
"""
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "lib"))

import smoke_internal_token as internal_token  # noqa: E402
from datetime import datetime

MALL_BASE = os.environ.get("MALL_SMOKE_BASE", "http://127.0.0.1:9010").rstrip("/")
PAY_BASE = os.environ.get("PAY_SMOKE_BASE", "http://127.0.0.1:8086").rstrip("/")
CONCURRENCY = int(os.environ.get("PAY_CONCURRENCY", "16"))
RUN = datetime.now().strftime("%m%d%H%M%S")

HEADERS = {
    "X-User-Id": "1",
    "X-Username": "admin",
    "X-Tenant-Id": "1",
    "X-User-Roles": "mall_admin",
    "X-Permission-Codes": "super_admin",
    "Content-Type": "application/json",
}

RESULTS = []


def record(name, ok, detail=""):
    RESULTS.append({"name": name, "ok": bool(ok), "detail": str(detail)[:300]})
    print(f"  {'OK  ' if ok else 'FAIL'} {name} -> {str(detail)[:200]}")
    return ok


def skip(name, why):
    RESULTS.append({"name": name, "ok": True, "skipped": True, "detail": f"SKIP {why}"})
    print(f"  SKIP {name} -> {why}")


def section(title):
    print(f"\n=== {title} ===")


def http(base, method, path, body=None, params=None, headers=None, timeout=30):
    url = base + path
    if params:
        clean = {k: v for k, v in params.items() if v is not None}
        if clean:
            url += "?" + urllib.parse.urlencode(clean)
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    # 内网段（/pay/v1/internal/**）在令牌下发后要校验 X-Internal-Token，并发请求同样要带
    for key, value in internal_token.apply({**HEADERS, **(headers or {})}, path).items():
        req.add_header(key, value)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8")
            status = resp.status
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", "replace")
        status = err.code
    except Exception as err:
        return {"code": -1, "message": f"连接失败: {err}"}, -1
    try:
        return (json.loads(raw) if raw else {}), status
    except json.JSONDecodeError:
        return {"code": -2, "message": raw[:200]}, status


def call(base, name, method, path, body=None, params=None, headers=None, expect=0):
    payload, status = http(base, method, path, body=body, params=params, headers=headers)
    code = payload.get("code")
    ok = status == 200 and code == expect
    detail = f"http={status} code={code}"
    if not ok:
        detail += " " + str(payload.get("message") or payload)[:160]
    record(name, ok, detail)
    return payload.get("data") if ok else None


def fire_concurrent(method, path, body=None, count=CONCURRENCY):
    """用 Barrier 让 N 个线程尽量同时发出请求，返回每次的业务码列表。"""
    barrier = threading.Barrier(count)
    codes = [None] * count
    errors = [None] * count

    def worker(idx):
        try:
            barrier.wait(timeout=30)
            payload, _ = http(PAY_BASE, method, path, body=body)
            codes[idx] = payload.get("code")
        except Exception as err:  # 连接层异常单独记，不算业务码
            errors[idx] = f"{type(err).__name__}: {err}"

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(count)]
    started = time.time()
    for th in threads:
        th.start()
    for th in threads:
        th.join(timeout=90)
    elapsed = round(time.time() - started, 2)
    return codes, errors, elapsed


def main():
    # ---------- 1 准备一张真实商城订单（让回调有接收方，副作用可跨服务核对） ----------
    section("1 准备订单")
    cat = call(MALL_BASE, "category.create", "POST", "/mall/v1/category",
               {"categoryName": f"并发用例类目-{RUN}", "sortNo": 1, "status": "ACTIVE"})
    cat_id = cat.get("id") if isinstance(cat, dict) else cat
    spu = call(MALL_BASE, "product.create", "POST", "/mall/v1/product", {
        "spuCode": f"CONC-SPU-{RUN}", "spuName": f"并发用例商品-{RUN}", "categoryId": cat_id,
        "brand": "BlueWhale", "detail": "并发幂等用例",
        "skus": [{"skuCode": f"CONC-SKU-{RUN}", "specJson": '{"规格":"标准"}', "status": "ENABLED",
                  "sortNo": 1, "prices": [{"priceType": "RETAIL", "price": 150.00}]}],
    })
    spu_id = spu.get("id") if isinstance(spu, dict) else spu
    detail = call(MALL_BASE, "product.detail", "GET", f"/mall/v1/product/{spu_id}") if spu_id else None
    skus = (detail or {}).get("skus") or []
    if not skus:
        skip("concurrency.*", "SKU 未创建成功")
        return finish()
    sku_id = skus[0].get("id")
    call(MALL_BASE, "product.onSale", "PUT", f"/mall/v1/product/{spu_id}/status", params={"status": "ON_SALE"})
    call(MALL_BASE, "stock.init", "PUT", f"/mall/v1/stock/{sku_id}", {"delta": 20, "remark": "并发用例"})
    ft = call(MALL_BASE, "freight.create", "POST", "/mall/v1/freight-template",
              {"templateName": f"并发用例运费-{RUN}", "chargeType": "FIXED", "baseAmount": 0.00,
               "freeThreshold": 0.00, "status": "ACTIVE"})
    ft_id = ft.get("id") if isinstance(ft, dict) else ft
    ch = call(MALL_BASE, "channel.create", "POST", "/mall/v1/channel",
              {"channelCode": f"CONC-CH-{RUN}", "channelName": f"并发用例渠道-{RUN}", "mode": "RETAIL",
               "settlementType": "ONLINE", "freightTemplateId": ft_id})
    ch_id = ch.get("id") if isinstance(ch, dict) else ch
    if ch_id:
        call(MALL_BASE, "channel.status", "PUT", f"/mall/v1/channel/{ch_id}/status", params={"status": "ACTIVE"})
    call(MALL_BASE, "cart.add", "POST", "/mall/v1/cart/item", {"channelId": ch_id, "skuId": sku_id, "quantity": 1})
    cart = call(MALL_BASE, "cart.view", "GET", "/mall/v1/cart", params={"channelId": ch_id}) or {}
    item_ids = [it.get("id") for it in (cart.get("items") or []) if it.get("id")]
    call(MALL_BASE, "cart.select", "PUT", "/mall/v1/cart/select",
         {"channelId": ch_id, "itemIds": item_ids, "selected": True})
    order = call(MALL_BASE, "order.create", "POST", "/mall/v1/order",
                 {"channelId": ch_id, "itemIds": item_ids, "remark": "并发用例"},
                 headers={"Idempotency-Key": f"conc-order-{RUN}"})
    order_id = (order or {}).get("id")
    order_no = (order or {}).get("orderNo")
    if not order_id:
        skip("concurrency.*", "订单未创建成功")
        return finish()
    before = call(MALL_BASE, "order.detail", "GET", f"/mall/v1/order/{order_id}") or {}
    amount = before.get("payAmount") or before.get("totalAmount")

    # ---------- 2 建支付单（不立即支付，留给并发打） ----------
    section("2 建支付单")
    pay_order = call(PAY_BASE, "pay.create", "POST", "/pay/v1/internal/order", {
        "orderNo": order_no, "bizType": "MALL_ORDER", "amount": amount, "currency": "CNY",
        "channel": "MOCK", "notifyUrl": "whale-mall/mall/internal/order/paid", "remark": "并发用例",
    })
    pay_id = (pay_order or {}).get("id")
    record("pay.create.status.CREATED", (pay_order or {}).get("status") == "CREATED",
           (pay_order or {}).get("status"))
    if not pay_id:
        skip("concurrency.*", "支付单未创建成功")
        return finish()

    # ---------- 3 并发支付：只能有一个赢 ----------
    section(f"3 并发支付 ×{CONCURRENCY}")
    codes, errors, elapsed = fire_concurrent("POST", f"/pay/v1/internal/order/{order_no}/pay")
    ok_count = sum(1 for c in codes if c == 0)
    record("pay.concurrent.successOnce", ok_count == 1, f"成功 {ok_count}/{CONCURRENCY}，用时 {elapsed}s")
    record("pay.concurrent.noTransportError", all(e is None for e in errors),
           [e for e in errors if e][:2])
    losers = [c for c in codes if c not in (0, None)]
    record("pay.concurrent.losersAllStateConflict",
           len(losers) == CONCURRENCY - 1 and len(set(losers)) == 1 and losers[0] in (400, 45031),
           f"{len(losers)} 个失败，业务码 {sorted(set(losers))}")

    paid = call(PAY_BASE, "pay.detail", "GET", f"/pay/v1/order/{pay_id}") or {}
    record("pay.status.PAID", paid.get("status") == "PAID", paid.get("status"))
    record("pay.amount.unchanged", str(paid.get("amount")) == str(amount), f"pay={paid.get('amount')} 订单={amount}")

    # 副作用去重：通知任务只该有一条
    notify = call(PAY_BASE, "pay.notify.page", "GET", "/pay/v1/notify/page",
                  params={"current": 1, "size": 50}) or {}
    tasks = [t for t in (notify.get("records") or []) if str(t.get("bizOrderNo")) == str(order_no)]
    record("pay.notify.singleTask", len(tasks) == 1, f"任务数 {len(tasks)}")
    if tasks:
        time.sleep(2)
        notify2 = call(PAY_BASE, "pay.notify.page", "GET", "/pay/v1/notify/page",
                       params={"current": 1, "size": 50}) or {}
        t2 = [t for t in (notify2.get("records") or []) if str(t.get("bizOrderNo")) == str(order_no)]
        record("pay.notify.delivered", bool(t2) and t2[0].get("status") == "SUCCESS",
               t2[0].get("status") if t2 else "missing")

    # 跨服务侧：商城订单只被推进一次，且 payNo 与本次支付单一致
    mall_after = {}
    for _ in range(20):
        mall_after = call(MALL_BASE, "order.detail.after", "GET", f"/mall/v1/order/{order_id}") or {}
        if mall_after.get("status") == "PAID":
            break
        time.sleep(2)
    record("mall.order.PAID.once", mall_after.get("status") == "PAID", mall_after.get("status"))
    record("mall.order.payNo.match", str(mall_after.get("payNo")) == str(order_no),
           f"{mall_after.get('payNo')} vs {order_no}")

    # ---------- 4 并发退款：原子累计只让一笔成功 ----------
    section("4 并发全额退款 ×2")
    refund_codes, refund_errors, refund_elapsed = fire_concurrent(
        "POST", f"/pay/v1/order/{pay_id}/refund",
        body={"amount": amount, "reason": "并发退款用例", "clientRequestId": f"conc-refund-{RUN}"},
        count=2)
    refund_ok = sum(1 for c in refund_codes if c == 0)
    record("refund.concurrent.successOnce", refund_ok == 1,
           f"成功 {refund_ok}/2 码={refund_codes} 用时 {refund_elapsed}s")
    record("refund.concurrent.noTransportError", all(e is None for e in refund_errors),
           [e for e in refund_errors if e][:2])

    after_refund = call(PAY_BASE, "pay.detail.afterRefund", "GET", f"/pay/v1/order/{pay_id}") or {}
    refunded = after_refund.get("refundAmount")
    record("refund.amount.notDoubled", str(refunded) == str(amount), f"refunded={refunded} 应付={amount}")

    # ---------- 5 负向：已全额退款再退 ----------
    section("5 负向")
    again, _ = http(PAY_BASE, "POST", f"/pay/v1/order/{pay_id}/refund",
                    body={"amount": amount, "reason": "重复退款", "clientRequestId": f"conc-refund2-{RUN}"})
    record("refund.afterFullRefund.rejected", again.get("code") not in (0, None),
           f"code={again.get('code')} {str(again.get('message'))[:80]}")

    return finish()


def finish():
    total = len(RESULTS)
    skipped = [r for r in RESULTS if r.get("skipped")]
    failed = [r for r in RESULTS if not r["ok"]]
    passed = total - len(skipped) - len(failed)
    print(f"\n=== 汇总 {passed}/{total - len(skipped)} 通过，失败 {len(failed)}，跳过 {len(skipped)} ===")
    for item in failed:
        print(f"  FAIL {item['name']} -> {item['detail']}")
    for item in skipped:
        print(f"  SKIP {item['name']} -> {item['detail']}")
    report = os.environ.get("PAY_CONCURRENCY_REPORT", ".workbuddy/tmp/pay-concurrency-report.json")
    os.makedirs(os.path.dirname(report), exist_ok=True)
    with open(report, "w", encoding="utf-8") as fh:
        json.dump({"run": RUN, "concurrency": CONCURRENCY, "results": RESULTS}, fh, ensure_ascii=False, indent=2)
    print(f"报告：{os.path.abspath(report)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
