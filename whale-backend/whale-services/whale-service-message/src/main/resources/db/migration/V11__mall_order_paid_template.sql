-- ---------------------------------------------------------------------
-- V11 订单支付成功站内信模板（MALL_ORDER_PAID）
--
-- 背景：「支付成功通知用户」此前是能力缺口而非待验链路——pay/mall 都没有 message
-- 客户端、也没有 MQ，msg_template 里只有 SYSTEM_NOTICE，所以支付完成后用户收不到
-- 任何通知（站内信、邮件、短信均无）。2026-11-29 定调：先只接站内信（INAPP），
-- 邮件/短信后续按渠道扩展（channels 数组天然可加，无需改本模板）。
--
-- 发送方：whale-mall 在支付回调把订单从 PENDING_PAYMENT 迁到 PAID 之后发出，
-- 用 orderNo 作幂等键——重复回调在 markPaid 里就 return 了，不会走到发送。
--
-- 变量：${orderNo} 订单号；${amount} 实付金额（元，BigDecimal.toPlainString）
-- 语法：TemplateRenderer 的 ${key}，由请求 payload 提供；未知占位符原样保留。
--
-- 语言：站内信按接收者语言渲染（V10 口径：显式 > 用户 ui.locale > zh-CN），
-- 因此必须中英各一份，缺英文时回落中文。
-- ---------------------------------------------------------------------
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000003, 1, 'MALL_ORDER_PAID', '订单支付成功', 'zh-CN',
       '订单支付成功', '您的订单 ${orderNo} 已支付成功，实付金额 ${amount} 元。', 1,
       '商城支付成功站内信：变量 orderNo / amount'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000003
                     OR (tenant_id = 1 AND template_code = 'MALL_ORDER_PAID' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000004, 1, 'MALL_ORDER_PAID', 'Payment successful', 'en-US',
       'Payment successful', 'Your order ${orderNo} has been paid successfully. Amount paid: ${amount}.', 1,
       'Mall order paid notice (en): vars orderNo / amount'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000004
                     OR (tenant_id = 1 AND template_code = 'MALL_ORDER_PAID' AND locale = 'en-US'));
