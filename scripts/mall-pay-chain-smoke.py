"""商城↔支付真实链路冒烟：mall 建单 → pay 建支付单 → 支付成功 → pay 异步通知 → mall 转已支付
→ mall 发支付成功站内信。

与 `scripts/mall-smoke.py` 的区别（也是这个脚本存在的理由）：
mall-smoke 里的「支付成功」是自己 `POST /mall/internal/order/paid` 伪造的，
**pay 服务从头到尾没参与**，所以那条链路等于没验。本脚本只调 `/mall/order/{id}/pay`，
之后完全靠 pay 的通知任务（Nacos 服务发现 + HTTP 回调）把订单推成 PAID，
并且断言「没有手工回调也能变 PAID」。

用法：
    python scripts/mall-pay-chain-smoke.py
    MALL_SMOKE_BASE=http://127.0.0.1:9010 PAY_SMOKE_BASE=http://127.0.0.1:8086 \
        MESSAGE_SMOKE_BASE=http://127.0.0.1:8094 python scripts/mall-pay-chain-smoke.py

口径：
- 业务成功 = HTTP 200 且 code == 0；非 0 记失败并打印原因。
- 退出码：0 全绿；1 有失败断言。依赖缺失记 SKIP 并在汇总里单列，SKIP 不计失败但会打印。
- 「支付成功站内信」段的依赖是 whale-message：它在不在线决定这一段是 PASS 还是 SKIP，
  不要把它当成 mall 的失败——mall 的通知是旁路，消息服务挂了订单照样 PAID。
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime

MALL_BASE = os.environ.get("MALL_SMOKE_BASE", "http://127.0.0.1:9010").rstrip("/")
PAY_BASE = os.environ.get("PAY_SMOKE_BASE", "http://127.0.0.1:8086").rstrip("/")
MESSAGE_BASE = os.environ.get("MESSAGE_SMOKE_BASE", "http://127.0.0.1:8094").rstrip("/")

# 支付成功通知的业务类型：必须与 MallMessageClient 里的 BIZ_TYPE_ORDER_PAID 一致
ORDER_PAID_BIZ_TYPE = "mall-order-paid"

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
    for key, value in {**HEADERS, **(headers or {})}.items():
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


def wait_order_paid(order_id, deadline_sec=90):
    """轮询订单详情直到 PAID；返回 (final_status, elapsed)。"""
    started = time.time()
    status = None
    while time.time() - started < deadline_sec:
        detail = http(MALL_BASE, "GET", f"/mall/v1/order/{order_id}")
        payload = detail[0]
        data = payload.get("data") if payload.get("code") == 0 else None
        if isinstance(data, dict):
            status = data.get("status")
            if status == "PAID":
                return status, round(time.time() - started, 1), data
        time.sleep(3)
    return status, round(time.time() - started, 1), None


def query_paid_notices(order_no, size=10):
    """查消息服务里该订单的支付成功通知记录；服务不可达返回 None（区别于「查到 0 条」）。

    路径带版本（`/message/v1/`）：消息服务已版本化，直打 `/message/record/page` 会 404。
    权限码用 super_admin：`sys:message:record:list` 只授平台管理员。
    """
    payload, _ = http(MESSAGE_BASE, "GET", "/message/v1/record/page",
                      params={"current": 1, "size": size,
                              "bizType": ORDER_PAID_BIZ_TYPE, "bizId": order_no},
                      timeout=10)
    if payload.get("code") != 0:
        return None
    return (payload.get("data") or {}).get("records") or []


def wait_paid_notice(order_no, deadline_sec=60):
    """轮询直到出现支付成功通知记录；返回 (records, unavailable)。

    通知是旁路：mall 的事务提交后才发，几条轮询之内就该出现；
    超时返回空列表交给上层判失败，服务不可达单独用 `unavailable` 标出来走 SKIP。
    """
    started = time.time()
    records = []
    while time.time() - started < deadline_sec:
        fetched = query_paid_notices(order_no)
        if fetched is None:
            return [], True
        if fetched:
            return fetched, False
        time.sleep(2)
    return records, False


def main():
    # ---------- 1 最小数据准备（类目/商品/库存/运费/渠道） ----------
    section("1 数据准备")
    cat = call(MALL_BASE, "category.create", "POST", "/mall/v1/category",
               {"categoryName": f"支付链路类目-{RUN}", "sortNo": 1, "status": "ACTIVE"})
    cat_id = cat.get("id") if isinstance(cat, dict) else cat
    spu = call(MALL_BASE, "product.create", "POST", "/mall/v1/product", {
        "spuCode": f"PAYCHAIN-SPU-{RUN}",
        "spuName": f"支付链路商品-{RUN}",
        "categoryId": cat_id,
        "brand": "BlueWhale",
        "detail": "支付链路用例数据",
        "skus": [{"skuCode": f"PAYCHAIN-SKU-{RUN}", "specJson": '{"规格":"标准"}',
                  "status": "ENABLED", "sortNo": 1,
                  "prices": [{"priceType": "RETAIL", "price": 199.00}]}],
    })
    spu_id = spu.get("id") if isinstance(spu, dict) else spu
    detail = call(MALL_BASE, "product.detail", "GET", f"/mall/v1/product/{spu_id}") if spu_id else None
    skus = (detail or {}).get("skus") or []
    sku_id = skus[0].get("id") if skus else None
    if not sku_id:
        skip("chain.*", "SKU 未创建成功，后续无法下单")
        return finish()

    # 上架 + 期初库存：不上架下单会被拒
    call(MALL_BASE, "product.onSale", "PUT", f"/mall/v1/product/{spu_id}/status", params={"status": "ON_SALE"})
    call(MALL_BASE, "stock.init", "PUT", f"/mall/v1/stock/{sku_id}", {"delta": 50, "remark": "支付链路期初"})

    ft = call(MALL_BASE, "freight.create", "POST", "/mall/v1/freight-template",
              {"templateName": f"支付链路运费-{RUN}", "chargeType": "FIXED", "baseAmount": 0.00,
               "freeThreshold": 0.00, "status": "ACTIVE"})
    ft_id = ft.get("id") if isinstance(ft, dict) else ft
    ch = call(MALL_BASE, "channel.create", "POST", "/mall/v1/channel",
              {"channelCode": f"PAYCHAIN-CH-{RUN}", "channelName": f"支付链路渠道-{RUN}",
               "mode": "RETAIL", "settlementType": "ONLINE", "freightTemplateId": ft_id})
    ch_id = ch.get("id") if isinstance(ch, dict) else ch
    if ch_id:
        call(MALL_BASE, "channel.status", "PUT", f"/mall/v1/channel/{ch_id}/status", params={"status": "ACTIVE"})

    # ---------- 2 下单 ----------
    section("2 下单")
    call(MALL_BASE, "cart.add", "POST", "/mall/v1/cart/item",
         {"channelId": ch_id, "skuId": sku_id, "quantity": 1})
    cart = call(MALL_BASE, "cart.view", "GET", "/mall/v1/cart", params={"channelId": ch_id}) or {}
    item_ids = [it.get("id") for it in (cart.get("items") or []) if it.get("id")]
    if not item_ids:
        skip("chain.*", "购物车无条目，无法下单")
        return finish()
    call(MALL_BASE, "cart.select", "PUT", "/mall/v1/cart/select",
         {"channelId": ch_id, "itemIds": item_ids, "selected": True})
    order = call(MALL_BASE, "order.create", "POST", "/mall/v1/order",
                 {"channelId": ch_id, "itemIds": item_ids, "remark": "支付链路"},
                 headers={"Idempotency-Key": f"paychain-order-{RUN}"})
    order_id = (order or {}).get("id")
    order_no = (order or {}).get("orderNo")
    if not order_id:
        skip("chain.*", "订单未创建成功")
        return finish()
    record("order.status.PENDING_PAYMENT",
           (order or {}).get("status") == "PENDING_PAYMENT", (order or {}).get("status"))

    # ---------- 3 mall → pay：真实建支付单并支付 ----------
    section("3 mall → pay 建单并支付")
    before = call(MALL_BASE, "order.detail.beforePay", "GET", f"/mall/v1/order/{order_id}") or {}
    amount = before.get("payAmount") or before.get("totalAmount")
    pay_no = call(MALL_BASE, "order.pay", "POST", f"/mall/v1/order/{order_id}/pay")
    record("chain.mall_to_pay.payNo", bool(pay_no), pay_no)
    if not pay_no:
        skip("chain.pay_to_mall.*", "支付单未创建，pay 侧回调无从验证")
        return finish()

    # 支付单能在 pay 服务查到 = mall 真的调到了 pay（而不是本地假造单号）
    pay_page = call(PAY_BASE, "pay.order.page", "GET", "/pay/v1/order/page",
                    params={"current": 1, "size": 50})
    recs = (pay_page or {}).get("records") or []
    mine = [r for r in recs if str(r.get("orderNo")) == str(pay_no)]
    record("chain.mall_to_pay.payOrderExists", bool(mine),
           f"查到 {len(mine)} 条，payNo={pay_no}")
    paid_rec = mine[0] if mine else {}
    record("chain.pay.status.PAID", paid_rec.get("status") == "PAID", paid_rec.get("status"))
    if mine:
        record("chain.pay.amount.match", str(paid_rec.get("amount")) == str(amount),
               f"pay={paid_rec.get('amount')} order={amount}")

    # ---------- 4 pay → mall：只靠通知任务推进状态 ----------
    section("4 pay → mall 异步通知（不手工伪造回调）")
    final_status, elapsed, paid_detail = wait_order_paid(order_id, 90)
    record("chain.pay_to_mall.orderPaid", final_status == "PAID", f"status={final_status} 用时 {elapsed}s")
    if paid_detail:
        record("chain.pay_to_mall.payNoBackfill", str(paid_detail.get("payNo")) == str(pay_no),
               paid_detail.get("payNo"))
        record("chain.pay_to_mall.paidTime", bool(paid_detail.get("payTime")), paid_detail.get("payTime"))

    # ---------- 5 支付成功站内信（mall → message） ----------
    section("5 支付成功站内信（mall → message）")
    notices, unavailable = wait_paid_notice(order_no)
    if unavailable:
        skip("chain.mall_to_message.*", f"消息服务不可达 {MESSAGE_BASE}")
    elif not notices:
        record("chain.mall_to_message.record", False, f"订单 {order_no} 无支付成功通知记录")
    else:
        notice = notices[0]
        record("chain.mall_to_message.record", True, f"id={notice.get('id')}")
        record("chain.mall_to_message.template",
               notice.get("templateCode") == "MALL_ORDER_PAID", notice.get("templateCode"))
        # 渠道码必须是 INAPP：写成 IN_APP 消息服务回 400，旁路 catch 掉就静默不发
        record("chain.mall_to_message.channel", notice.get("channels") == "INAPP", notice.get("channels"))
        record("chain.mall_to_message.status", notice.get("status") == "SENT", notice.get("status"))
        # 模板渲染：变量替换成功才会带上订单号，占位符没换掉会原样留 ${orderNo}
        content = notice.get("content") or ""
        record("chain.mall_to_message.rendered", order_no in content and "${" not in content,
               content[:80])
        record("chain.mall_to_message.locale", notice.get("locale") == "zh-CN", notice.get("locale"))
        # 幂等：一条订单只应有一条通知（重放回调由 markPaid 的状态判断挡掉）
        record("chain.mall_to_message.single", len(notices) == 1, f"记录数={len(notices)}")

    # ---------- 6 负向：已支付订单不可重复支付 ----------
    section("6 负向")
    dup, _ = http(MALL_BASE, "POST", f"/mall/v1/order/{order_id}/pay")
    record("order.pay.afterPaid.rejected", dup.get("code") not in (0, None),
           f"code={dup.get('code')} {str(dup.get('message'))[:80]}")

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
    report = os.environ.get("MALL_PAY_CHAIN_REPORT", ".workbuddy/tmp/mall-pay-chain-report.json")
    os.makedirs(os.path.dirname(report), exist_ok=True)
    with open(report, "w", encoding="utf-8") as fh:
        json.dump({"run": RUN, "results": RESULTS}, fh, ensure_ascii=False, indent=2)
    print(f"报告：{os.path.abspath(report)}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
