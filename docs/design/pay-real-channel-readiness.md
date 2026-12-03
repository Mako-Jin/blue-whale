# whale-pay 真实渠道接入骨架设计（回调 / 对账 / 入站鉴权）

| 项 | 内容 |
|---|---|
| 需求来源 | 2026-11-22 支付模块完善与扩展评审（完善 8 项 / 扩展 10 项 / 必做三项） |
| 状态 | 设计定稿，实现待启动 |
| 最后更新 | 2026-11-22 |
| 作者 | BlueWhale |
| 落点 | `whale-services/whale-service-pay`、`whale-sdk/whale-pay-client`（新建）、`whale-spring-boot-starter`（令牌已具备） |
| 前置文档 | [支付评审整改 2026-11-21](../reviews/2026-11-21-pay-review-remediation.md)、[网络边界](../design/network-boundary.md)、[分布式基础设施](distributed.md) |

---

## 0. 判断与边界

现有实现对「单渠道、mock、单租户、低并发」是自洽的：三段式事务（抢占 → 事务外调渠道 → 记账）已经把 P0-2 的本地回滚风险挡住，`PAYING` 停留单也有定时对账兜底。

但要走真实资金，缺的不是代码量，而是三块骨架：

| 骨架 | 缺口的本质 | 不做的后果 |
|---|---|---|
| 渠道异步回调入站 | 只有出站通知，没有入站回调 | 真实渠道 `pay()` 只能拿到「受理中」，订单永久停在 `PAYING` |
| 批量对账 + 差异闭环 | 只有单笔手工比对，mock 下永远一致 | 渠道与本地不一致时无人发现，资金差异不可追溯 |
| 内网入站鉴权 + 客户端 SDK | 共享令牌 + 调用方手工拼头 | 租户头可被伪造；业务方接入成本高、各行其是 |

**设计原则**

1. **单一状态推进入口**：支付成功/退款成功只允许经由 `PaySettlementService` 推进，`pay()`、回调、对账三处复用同一套条件更新与记账逻辑，禁止各写一份。
2. **不一致优先暴露，不猜测**：任何金额、币种、单号不匹配一律落差异/告警，不做「看起来像就补偿」。
3. **资金动作幂等靠数据库**：唯一键 + 条件更新，不依赖应用层判重。
4. **设计先行**：本文定稿后再改 Service，避免在现有事务模型上反复打补丁。

**非目标（本轮不做）**：组合支付/余额抵扣、手续费与结算分账、多币种折算、事件总线化、风控限流。这些在第五节列为后续演进，不进入本轮实现范围。

---

## 1. 骨架一：渠道异步回调入站

### 1.1 目标

真实渠道（支付宝/微信）以异步通知为准。本骨架负责：验签 → 幂等 → 定位支付单 → **复用统一状态推进** → 触发业务通知 → 全程留痕。

### 1.2 接口契约

```
POST /pay/v1/callback/{channel}
Content-Type: application/x-www-form-urlencoded | application/json
```

| 项 | 约定 |
|---|---|
| 鉴权 | **不走** `X-Internal-Token`、**不信任** `X-Tenant-Id`；仅凭渠道验签，租户由支付单反查 |
| 网关 | 新增白名单：`Path=/pay/v1/callback/**`，方法 `POST`，**剥离**权限头与租户头，不透传 `X-Permission-Codes` |
| 响应 | 成功返回渠道要求的固定体（如支付宝 `success`、微信 `{"code":"SUCCESS"}`），失败返回渠道要求的失败体，HTTP 一律 200（渠道按响应体判断重发） |
| 限流 | 网关侧按 IP + 渠道维度限流，防止伪造回调打满数据库 |

请求体不定义为强类型 DTO，统一转成 `ChannelCallbackRequest`：

```java
public record ChannelCallbackRequest(
        String channel,          // 路径参数，如 ALIPAY
        String channelTradeNo,   // 渠道流水号（幂等键）
        String outTradeNo,       // 商户支付单号（= pay_order.order_no）
        String event,            // PAID / REFUNDED / CLOSED
        BigDecimal amount,       // 渠道实收金额
        String currency,
        String rawBody,          // 原始报文（留痕，脱敏后入库）
        Map<String, String> headers
) {}
```

由 `PayChannelAdapter#parseCallback(rawBody, headers)` 解析，**签名校验在适配器内完成**，解析失败或验签失败直接抛业务异常。

### 1.3 回调日志表

```sql
CREATE TABLE IF NOT EXISTS pay_channel_callback_log (
    id                BIGINT       NOT NULL            COMMENT '主键ID（雪花）',
    tenant_id         BIGINT       DEFAULT NULL        COMMENT '租户ID（由支付单反查，未匹配为 NULL）',
    channel           VARCHAR(32)  NOT NULL            COMMENT '渠道编码',
    channel_trade_no  VARCHAR(64)  DEFAULT NULL        COMMENT '渠道流水号',
    out_trade_no      VARCHAR(64)  DEFAULT NULL        COMMENT '商户支付单号',
    event             VARCHAR(32)  NOT NULL            COMMENT '事件：PAID/REFUNDED/CLOSED/UNKNOWN',
    idempotency_key   VARCHAR(128) NOT NULL            COMMENT '幂等键：channel+tradeNo+event',
    result            VARCHAR(24)  NOT NULL            COMMENT '结果：PROCESSED/DUPLICATE/REJECTED/FAILED',
    reject_reason     VARCHAR(64)  DEFAULT NULL        COMMENT '拒绝原因：SIGN_INVALID/AMOUNT_MISMATCH/ORDER_NOT_FOUND/STATUS_CONFLICT',
    amount            DECIMAL(18,2) DEFAULT NULL       COMMENT '渠道金额',
    currency          VARCHAR(8)   DEFAULT NULL        COMMENT '渠道币种',
    raw_body          TEXT         NULL                COMMENT '原始报文（敏感字段脱敏后截断）',
    create_time       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_idempotency (idempotency_key),
    KEY idx_tenant_trade (tenant_id, channel_trade_no),
    KEY idx_out_trade (out_trade_no),
    KEY idx_result_time (result, create_time)
) COMMENT='渠道回调日志表';
```

- **幂等键**：`channel + ':' + channelTradeNo + ':' + event`。插入撞唯一键即视为重发，读原记录返回渠道成功响应，不再推进状态。
- **先落日志再处理**：验签通过即插入 `PROCESSED` 之外的初始记录，处理结果回写 `result`；验签失败也落库（`REJECTED/SIGN_INVALID`），用于攻击面观测。
- 日志表**不参与**租户插件自动过滤（`tenant_id` 可空），管理端查询显式带租户条件。

### 1.4 统一状态推进服务

新增 `PaySettlementService`，把现有 `settlePayment` / `settleRefund` / `settleReconciledPayment` 三处重复逻辑收敛：

```java
public interface PaySettlementService {
    /** 渠道已确认支付：PAYING|CREATED → PAID（条件更新），写流水 + PAID 通知。 */
    SettleResult markPaid(PayOrderPo order, ChannelSettlement settlement);

    /** 渠道已确认退款：退款单 → SUCCESS，原子累计退款额，写流水 + REFUNDED 通知。 */
    SettleResult markRefunded(PayOrderPo order, PayRefundPo refund, ChannelSettlement settlement);
}
```

`ChannelSettlement` 承载：渠道流水号、金额、币种、渠道时间、来源（`SYNC` / `CALLBACK` / `RECONCILE`）。

| 调用方 | 入参状态 | 结果 |
|---|---|---|
| `PayOrderServiceImpl#pay`（同步受理成功） | `PAYING` | `markPaid` 直接收敛 |
| 回调 `PAID` | `PAYING` / `CREATED` / 已 `PAID` | 收敛或幂等返回 |
| 停留单对账 | `PAYING` | 收敛或保持 |
| 退款回调 | 退款单 `CREATED` | 收敛 |

**并发控制**：`markPaid` 仍是条件更新 `WHERE id=? AND status IN ('CREATED','PAYING')`，影响行数 0 时读最新状态：
- 已是 `PAID` / `REFUNDED` → 幂等成功（回调重发）；
- 其他 → `STATUS_CONFLICT`，落差异日志并告警。

### 1.5 回调处理流程

```
验签 → 插入 callback_log(幂等键)
  ├─ 撞唯一键 → 返回渠道成功（DUPLICATE）
  ├─ 验签失败 → REJECTED/SIGN_INVALID + 告警
  ├─ 按 out_trade_no 查支付单（显式忽略租户拦截，查到后 set TenantContext）
  │   ├─ 不存在 → REJECTED/ORDER_NOT_FOUND + 告警
  │   ├─ 金额/币种与本地不符 → REJECTED/AMOUNT_MISMATCH + 告警（禁止自动补偿）
  │   └─ 一致 → markPaid / markRefunded（独立事务）
  └─ 回写 result → 返回渠道成功体
```

**为什么金额不符不自动补偿**：金额不一致说明渠道与本地对同一笔资金的理解已经分裂，自动改本地等于掩盖问题；必须进差异表由人工核实。

### 1.6 与 `pay()` 的关系

`pay()` 的同步返回值只代表「渠道受理」，真实结果以回调为准：

| 渠道返回 | `pay()` 处理 | 后续 |
|---|---|---|
| 明确成功（mock / 同步返回 SUCCESS） | `markPaid` | 无 |
| 受理中（`ACCEPTED`） | 保持 `PAYING` | 等回调或对账 |
| 明确失败 | `PAYING → CREATED` | 允许重试 |

这要求把 `PayChannelResult` 扩展为携带 `status` 的结果（当前已落 `SUCCESS` / `ACCEPTED`，金额、币种与渠道原始状态在回调阶段补充），保留原 `providerTradeNo` 访问器以免影响现有调用方。

---

## 2. 骨架二：批量对账 + 差异闭环

### 2.1 目标

按日/按渠道把渠道账单与本地 `pay_order`、`pay_refund`、`pay_transaction` 比对，产出差异，支持人工确认、以渠道为准补偿、挂起，并把差异数接入概览告警。

### 2.2 表设计

```sql
-- 对账批次
CREATE TABLE IF NOT EXISTS pay_reconcile_batch (
    id             BIGINT      NOT NULL,
    tenant_id      BIGINT      NOT NULL DEFAULT 1,
    channel        VARCHAR(32) NOT NULL            COMMENT '渠道编码，ALL 表示全渠道',
    biz_date       DATE        NOT NULL            COMMENT '对账业务日',
    status         VARCHAR(16) NOT NULL DEFAULT 'RUNNING'
                                                   COMMENT 'RUNNING/SUCCESS/FAILED/PARTIAL',
    local_count    INT         NOT NULL DEFAULT 0  COMMENT '本地记录数',
    channel_count  INT         NOT NULL DEFAULT 0  COMMENT '渠道记录数',
    diff_count     INT         NOT NULL DEFAULT 0  COMMENT '差异数',
    started_at     DATETIME    NOT NULL,
    finished_at    DATETIME    DEFAULT NULL,
    error_message  VARCHAR(512) DEFAULT NULL,
    create_time    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted        TINYINT     NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_batch (tenant_id, channel, biz_date),
    KEY idx_status_time (status, create_time)
) COMMENT='对账批次表';

-- 差异明细
CREATE TABLE IF NOT EXISTS pay_reconcile_diff (
    id                BIGINT        NOT NULL,
    tenant_id         BIGINT        NOT NULL DEFAULT 1,
    batch_id          BIGINT        NOT NULL            COMMENT '批次ID',
    channel           VARCHAR(32)   NOT NULL,
    biz_date          DATE          NOT NULL,
    order_no          VARCHAR(64)   DEFAULT NULL        COMMENT '支付单号',
    channel_trade_no  VARCHAR(64)   DEFAULT NULL        COMMENT '渠道流水号',
    diff_type         VARCHAR(24)   NOT NULL            COMMENT 'LOCAL_ONLY/CHANNEL_ONLY/STATUS_MISMATCH/AMOUNT_MISMATCH',
    local_status      VARCHAR(16)   DEFAULT NULL,
    channel_status    VARCHAR(16)   DEFAULT NULL,
    local_amount      DECIMAL(18,2) DEFAULT NULL,
    channel_amount    DECIMAL(18,2) DEFAULT NULL,
    currency          VARCHAR(8)    DEFAULT NULL,
    handle_status     VARCHAR(16)   NOT NULL DEFAULT 'OPEN'
                                                       COMMENT 'OPEN/CONFIRMED/COMPENSATED/SUSPENDED',
    handle_remark     VARCHAR(255)  DEFAULT NULL,
    handled_by        BIGINT        DEFAULT NULL,
    handled_at        DATETIME      DEFAULT NULL,
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted           TINYINT       NOT NULL DEFAULT 0,
    PRIMARY KEY (id),
    UNIQUE KEY uk_diff (batch_id, channel, order_no, diff_type),
    KEY idx_tenant_open (tenant_id, handle_status, create_time),
    KEY idx_order (order_no)
) COMMENT='对账差异表';
```

### 2.3 差异分类与处置

| 类型 | 含义 | 自动补偿 | 处置 |
|---|---|---|---|
| `LOCAL_ONLY` | 本地有、渠道无 | 否 | 人工核实（可能渠道延迟入账）→ 确认本地 / 挂起 |
| `CHANNEL_ONLY` | 渠道有、本地无 | 否（需补单，涉及资金入账） | 人工核实 → 补建支付单或挂起 |
| `STATUS_MISMATCH` | 单号一致、状态不同 | **允许**（渠道 PAID 且本地 `PAYING`） | 自动/人工调 `markPaid` |
| `AMOUNT_MISMATCH` | 单号一致、金额不同 | **禁止** | 必须人工，落审计 |

`handle_status` 状态机：

```
OPEN ──确认本地无误──> CONFIRMED
  │
  ├──以渠道为准/人工触发──> COMPENSATED（仅 STATUS_MISMATCH 可走自动补偿）
  └──暂不处理──> SUSPENDED（超过 N 天仍未处置 → 继续告警）
```

### 2.4 任务编排

| 环节 | 做法 |
|---|---|
| 触发 | `@Scheduled(cron = "0 30 2 * * ?")` 日切后跑 T-1；另提供管理端手动触发 `POST /pay/v1/reconcile/batch` |
| 多实例 | ShedLock（与通知重试共用锁表），同一时刻仅一个实例执行 |
| 取数 | 渠道适配器新增 `List<ChannelBillItem> downloadBill(LocalDate bizDate)`；不支持账单下载的渠道降级为「按本地订单逐笔 `query`」（只取状态码比对），批次标记 `PARTIAL` |
| 租户 | 批次按租户拆分：先跨租户列出 `pay_order` 的 `tenant_id`，逐租户还原上下文比对，避免流水写错租户 |
| 幂等 | 唯一键 `uk_batch(tenant_id, channel, biz_date)`，重复触发读已有批次直接返回 |
| 降级 | 渠道账单接口异常 → 批次 `FAILED`，记录错误，不产出差异，避免把「取不到账单」误判成「渠道无单」 |

### 2.5 管理端接口

| 方法 | 路径 | 权限 | 说明 |
|---|---|---|---|
| GET | `/pay/v1/reconcile/batch/page` | `sys:pay:reconcile` | 批次列表 |
| GET | `/pay/v1/reconcile/diff/page` | `sys:pay:reconcile` | 差异列表，支持 `handleStatus`/`diffType`/`bizDate` 过滤 |
| POST | `/pay/v1/reconcile/diff/{id}/handle` | `sys:pay:reconcile:handle`（新增） | 处置：`CONFIRM` / `COMPENSATE` / `SUSPEND` |
| POST | `/pay/v1/reconcile/batch` | `sys:pay:reconcile:run`（新增） | 手动触发某日/某渠道 |

处置接口要求：`COMPENSATE` 仅对 `STATUS_MISMATCH` 放行，其余返回 400；每次处置写 `audit_log`。

### 2.6 与现有对账的关系

| 机制 | 频率 | 作用 | 关系 |
|---|---|---|---|
| `reconcileStalePaying`（已有） | 每 60s | 实时收敛 `PAYING` 停留单 | 保留，是「秒级兜底」 |
| 单笔 `GET /order/{id}/reconcile`（已有） | 手工 | 单笔排查 | 保留 |
| 批量对账（本节） | 每日 | 全量核对 + 差异闭环 | 新增，是「日级兜底」 |

三者共用 `PaySettlementService.markPaid`，不重复实现状态推进。

### 2.7 概览告警

`PayOverviewStatQuery` 增加 `openDiffCount(tenantId)`；`PayOverviewProvider` 增加：

- KPI：`reconcileDiff`（未处置差异数），`>0` 时 `OverviewTone.WARN`；
- 告警：`>= 1` 时 `WARNING`「存在 N 笔对账差异待处理」；`AMOUNT_MISMATCH` 数 `>0` 时 `CRITICAL`。

---

## 3. 骨架三：内网入站鉴权 + 客户端 SDK

### 3.1 现状与缺口

| 项 | 现状 | 缺口 |
|---|---|---|
| 令牌 | starter 已支持共享令牌 + 按服务签发（`issuers`/`issuer-id`/`issuer-secret`）+ 租户白名单 | 部署侧仍跑共享令牌，未下发身份与白名单 |
| 租户 | `PayInternalController` 已强制 `TenantContext.requireId()` | 共享令牌下租户头与调用方未强绑定 |
| 调用方 | 业务方手写 `RestClient`，自行拼 `X-Internal-Token`、`X-Tenant-Id` | 无统一重试、幂等键、异常映射 |

### 3.2 鉴权落地（部署侧为主）

1. 为每个调用方服务签发 `issuer-id` / `issuer-secret`，在 `whale-pay` 侧配置 `whale.internal-token.issuers`（服务 → secret）与该服务允许的租户白名单。
2. 网关对 `/pay/v1/internal/**` 继续 403；K8s NetworkPolicy / 安全组只放行白名单服务的 8086 直连。
3. `pay` 侧对「租户不在白名单」的请求返回 403 并记录审计，不依赖调用方自觉。
4. 共享令牌模式保留为本地开发默认，生产禁止。

**验收**：跨租户越权用例——服务 A 携带不属于自己的 `X-Tenant-Id` 调用内网接口，必须 403；未带令牌 403；令牌正确但租户越界 403。

### 3.3 `whale-pay-client` SDK

新建模块 `whale-backend/whale-sdk/whale-pay-client`，与 `whale-auth-sdk` 同级。

**依赖与配置**

```yaml
whale:
  pay:
    client:
      base-url: http://whale-pay:8086      # 或经 Nacos 服务发现
      internal-token: ${PAY_INTERNAL_TOKEN}
      tenant-id: ${TENANT_ID}
      connect-timeout: 2s
      read-timeout: 5s
      max-retries: 2                        # 仅对幂等接口重试（GET / create / refund）
```

**API**

```java
public interface WhalePayClient {
    PayOrderView create(PayCreateCommand command);      // 幂等：orderNo
    PayOrderView pay(String orderNo);                   // 非幂等重试需业务确认
    PayOrderView cancel(String orderNo);                // 幂等
    PayOrderView getByOrderNo(String orderNo);
    PayRefundView refund(PayRefundCommand command);     // 幂等：refundNo
}
```

**关键约定**

| 项 | 做法 |
|---|---|
| 头部 | 自动注入 `X-Internal-Token`、`X-Tenant-Id`、`X-Trace-Id`（取当前 trace，无则生成） |
| 幂等键 | `create` 未传 `orderNo` 时按 `bizType + businessKey` 生成；`refund` 未传 `refundNo` 时生成并记录日志，保证重试可复用 |
| 重试 | 仅 `connect timeout` / `5xx` / `Result.code == SYSTEM_ERROR` 重试；`PARAM_ERROR` / `NOT_FOUND` 不重试 |
| 异常 | `Result.code != 0` 抛 `PayClientException(code, messageKey, message)`，不透传 HTTP 细节 |
| 版本 | 默认 `/pay/v1`，可配置，便于后续 v2 灰度 |

**接入成本**：业务方从「手写 RestClient + 拼头 + 解析 Result」降为注入一个 Bean，P0-1 的鉴权顺势由 SDK 统一落地。

---

## 4. 次优三件（设计要点，随后续迭代）

### 4.1 支付超时自动关单

- `pay_order` 增加 `close_reason VARCHAR(32)`（`TIMEOUT` / `MANUAL` / `CHANNEL_CLOSED`）。
- 扫描 `CREATED AND create_time < now - timeout`（默认 30 分钟，可按渠道/业务方配置）。
- 支持关单的渠道调 `close(order)`；不支持的渠道直接置 `CANCELLED` 并记录 `close_reason=TIMEOUT`。
- 关单失败进重试（复用通知任务的退避模型或独立 `pay_close_task`），不阻塞扫描。
- 概览 `staleOrders` 从「只统计」升级为「统计 + 自动处置计数」。

### 4.2 通知可观测 + ShedLock

| 项 | 做法 |
|---|---|
| 指标 | Micrometer：`pay.notify.pending`(Gauge)、`pay.notify.dead`(Gauge)、`pay.notify.oldest_pending_age_seconds`、`pay.notify.delivery`(Counter，tag: event/bizType/targetService/result)、`pay.notify.delivery_duration`(Timer) |
| traceId | `enqueue` 时把当前 trace 写入 `payload.traceId`；投递时透传 `X-Trace-Id`，异步线程不再断链 |
| ShedLock | 通知重试与批量对账共用 `shedlock` 表，`@SchedulerLock(name="pay-notify-retry", lockAtMostFor="5m")`，避免 N 个实例每 30s 全表扫 |
| 死信运维 | `notify/page` 增加 `bizType` 过滤；新增 `POST /pay/v1/notify/retry-batch`（按 ID 列表，去重保序，返回逐项结果）；任务详情返回 `payload` |

### 4.3 管理端部分退款 + 渠道能力矩阵

- 新增 `POST /pay/v1/order/{id}/refund/partial`：`{ amount, reason, clientRequestId }`，`clientRequestId` 作为 `refundNo` 透传，复用现有幂等链路。
- 支付单 VO 增加 `refundableAmount = amount - refundAmount`；退款单列表按 `payOrderNo` 聚合展示累计退款进度。
- 适配器新增能力声明：

```java
public interface PayChannelAdapter {
    Set<ChannelFeature> features();   // PARTIAL_REFUND / REFUND_QUERY / ASYNC_CALLBACK / CLOSE
}
```

创建/退款时按能力校验（不支持部分退款直接 400）；`GET /pay/v1/channel/capabilities` 供前端渲染。

---

## 5. 完善项与骨架的耦合点

以下项不单独实施，但必须在上述骨架落地时一并处理，否则骨架会带病上线：

| 项 | 处理时机 | 要求 |
|---|---|---|
| `Money` 值对象 | 骨架一、二施工前 | `pay_order`/`pay_reconcile_diff` 的金额比较统一走 `Money`，封装 compare/相加与精度校验；统计 SQL 在多币种上线前必须 `GROUP BY currency`，当前单币种可先加注释约束 |
| 状态机显式化 | 骨架一 | `PayOrderStatus.allowedTransitions()`，`markPaid`/`cancel`/`markRefunded` 从状态机取合法目标，非法转换统一报错 |
| 配置校验 | 骨架一、三 | `PayNotifyProperties` 加 `@Min/@Max`；`mock=false` 且白名单含无适配器渠道时拒绝启动（网关已有校验，补 `@PostConstruct` 显式守卫） |
| `PayChannelResult` 扩展 | 骨架一 | 已增加 `status`（`SUCCESS`/`ACCEPTED`）；金额、币种与渠道原始状态待回调入站时补充，避免先落无用字段 |
| 数据生命周期 | 骨架二之后 | 已完成（阶段 6，见 7.6）：`pay_transaction` / `pay_notify_task` 按 `create_time` 归档到 `*_history`；`SUCCESS` 通知保留 30 天，`DEAD` 永久保留；补 `idx_tenant_create_time` |
| 测试补齐 | 每块骨架 | 见第六节 |

---

## 6. 验收与测试矩阵

| 类别 | 用例 | 归属 |
|---|---|---|
| 回调幂等 | 同一 `channelTradeNo` 重发 3 次，只产生 1 条流水、1 条通知 | 骨架一 |
| 回调验签 | 篡改签名 → `REJECTED/SIGN_INVALID`，状态不变，告警 | 骨架一 |
| 回调金额不符 | 渠道金额 ≠ 本地 → `REJECTED/AMOUNT_MISMATCH`，禁止改状态 | 骨架一 |
| 回调未知单号 | `out_trade_no` 不存在 → `REJECTED/ORDER_NOT_FOUND` | 骨架一 |
| 回调并发 | 回调与同步 `pay()` 同时到达 → 只有一个 `markPaid` 成功，另一个幂等 | 骨架一 |
| 对账差异 | 构造 LOCAL_ONLY / CHANNEL_ONLY / STATUS_MISMATCH / AMOUNT_MISMATCH 各 1 笔 | 骨架二 |
| 对账幂等 | 同日同渠道重复触发，不产生重复批次/差异 | 骨架二 |
| 对账补偿 | `STATUS_MISMATCH` 补偿后订单 `PAID`，差异 `COMPENSATED` | 骨架二 |
| 对账降级 | 渠道账单接口超时 → 批次 `FAILED`，无差异产出 | 骨架二 |
| 跨租户越权 | 服务 A 用他人租户头调内网接口 → 403 | 骨架三 |
| SDK 幂等 | 同 `clientRequestId` 重复退款 → 返回原退款单，不重复扣款 | 骨架三 |
| 并发退款 | 同 `refundNo` 并发 → 唯一键兜底，仅一笔成功 | 既有 + 骨架三 |
| ArchUnit | callback 控制器不直接依赖 Mapper；渠道适配器不被 controller 直接引用 | 全部 |

集成测试需 MySQL：`PayConcurrencyIntegrationTest` 用 Testcontainers MySQL 起真库 + 真 Flyway，
无 Docker 环境由 `disabledWithoutDocker = true` 自动跳过（不静默通过，Surefire 报告保留 Skipped 计数）。

---

## 7. 实施顺序

```text
阶段 0  文档定稿（本文） ✅
阶段 1  统一状态推进 PaySettlementService + PayChannelResult 扩展 + 状态机 ✅
阶段 2  回调入站（表 + 控制器 + 适配器 parseCallback + 幂等 + 日志） ✅
阶段 3  批量对账（表 + 任务 + 差异处置接口 + 概览告警） ✅
阶段 4  内网鉴权部署侧切换 + whale-pay-client SDK ✅
阶段 5  次优三件（超时关单、通知指标 + ShedLock、部分退款 + 能力矩阵） ✅
阶段 6  数据生命周期与归档 ✅
```

**依赖**：阶段 2、3 都依赖阶段 1，否则状态推进会重复实现三份；阶段 4 可与 2、3 并行（改动面不重叠）。

### 7.1 阶段 1 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| `PayChannelStatus` | 新增，取值 `SUCCESS` / `ACCEPTED`；渠道失败仍由适配器抛异常表达 |
| `PayChannelResult` | 增加 `status`，保留 `providerTradeNo` 与单参构造，既有适配器无需改动 |
| `PayOrderStatus` | 新增 `allowedTransitions()` / `canTransitionTo()`；`CREATED → PAID` 供回调直达 |
| `PaySettlementService` | 新增统一下账入口 `markPaid` / `markRefunded`，收敛原 `settlePayment`、`settleReconciledPayment`、退款记账三份逻辑 |
| `PayOrderServiceImpl` | 同步支付与停留单对账改为调用 `markPaid`；`claimTransition` 接入状态机校验；受理中（`ACCEPTED`）保持 `PAYING` |
| `PayRefundServiceImpl` | 退款记账改为调用 `markRefunded`，移除自带的流水与通知写入 |

验证：`mvn test` 70 项通过（新增状态机 4 项、落账服务 4 项、受理中 1 项），`mvn checkstyle:check` 通过。

### 7.2 阶段 2 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| `V5__pay_channel_callback.sql` | 新增 `pay_channel_callback_log`：幂等键唯一、租户可空、结果与拒绝原因留痕 |
| `PayChannelCallbackLogPo` / `PayChannelCallbackLogMapper` | 日志实体与 Mapper；整个 Mapper `@InterceptorIgnore(tenantLine)`，主键 `FOR UPDATE` 串行化同一幂等键 |
| `PayChannelAdapter#parseCallback` | 新增回调解析 SPI，验签在适配器内完成；`successResponse` / `failureResponse` 默认实现，真实渠道可按协议覆盖 |
| `MockPayChannelAdapter` | 解析 JSON 回调（`outTradeNo` / `channelTradeNo` / `refundNo` / `event` / `amount` / `currency`） |
| `PayChannelGateway` | 新增 `parseCallback` / `successResponse` / `failureResponse` 路由 |
| `PayChannelCallbackService(Impl)` | 验签 → 幂等占位 → 行锁 → 跨租户反查 → 金额币种校验 → 复用 `PaySettlementService#markPaid / markRefunded` → 回写日志；入站租户头全程忽略 |
| `PayChannelCallbackController` | `POST /pay/v1/callback/{channel}`，HTTP 恒 200，响应体由渠道适配器决定 |
| `PayOrderMapper` | 新增 `selectTenantIdsByOrderNo`（跨租户）与 `closeIfUnpaid`（关单条件更新） |
| 网关 `white-list` | 放行 `/pay/v1/callback/**`；白名单请求会剥离客户端伪造的身份/租户头 |

**与定稿的差异（理由随行）**

1. `ChannelCallbackRequest` 增加 `refundNo`：退款回调必须靠商户退款单号定位 `pay_refund`，仅 `outTradeNo` 无法区分同单多笔部分退款。
2. 拒绝原因补充 `REFUND_NOT_FOUND` 与 `EVENT_UNSUPPORTED`：分别用于退款单无法定位与未知事件留痕，均只写日志、不改资金状态。
3. 并发幂等未引入 `PROCESSING` 状态：改为事务内 `SELECT ... FOR UPDATE` 锁定日志行，避免新增状态与「进程崩溃后永久 PROCESSING」；上次中断留下的 `FAILED` 行在渠道重发时可重新处理。
4. 验签失败无法取得渠道流水号，幂等键追加随机段（`channel:INVALID:<uuid>`），保证每次尝试都留痕，不被唯一键吞掉。
5. MOCK 适配器不做签名校验（仅本地开发），真实渠道必须在各自适配器内验签；失败响应体默认 `FAIL`，真实渠道按自身协议覆盖。

**验证**：`mvn test` 78 项通过（新增回调 8 项：支付成功、验签失败、金额不符、未知单号、重复回调、失败重试、退款成功、关单冲突），`mvn checkstyle:check` 通过。

### 7.3 阶段 3 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| `V6__pay_reconcile.sql` | 新增 `pay_reconcile_batch`、`pay_reconcile_diff`；批次唯一键 `(tenant_id, channel, biz_date)`，差异唯一键 `(batch_id, channel, order_no, diff_type)` |
| `PayReconcileBatchPo` / `PayReconcileDiffPo` / Mapper | 批次重新领取用条件更新；差异提供未处置计数与处置条件更新 |
| `PayReconcileBatchStatus` / `PayReconcileDiffType` / `PayReconcileHandleStatus` / `PayReconcileAction` | 状态、差异类型、处置状态与动作枚举，落库字符串与枚举名一致 |
| `PayChannelAdapter#supportsBillDownload` / `downloadBill` | 默认不支持账单下载；支持时由渠道实现返回 `ChannelBillItem`。不用「空列表」表达不支持，避免误判为渠道当日无单 |
| `PayChannelGateway` | 新增 `supportsBillDownload` / `downloadBill` 路由 |
| `PayReconcileService(Impl)` | 日切 `@Scheduled(cron = "${whale.pay.reconcile.batch-cron:0 30 2 * * ?}")` 跑 T-1；手动触发；跨租户列租户后逐租户还原上下文；批次唯一键抢占执行；账单比对四类差异；不支持账单下载降级为逐笔状态查询并标记 `PARTIAL`；账单取数异常落 `FAILED` 且不产出差异；补偿复用 `PaySettlementService#markPaid` |
| `PayReconcileController` | `GET /pay/v1/reconcile/batch/page`、`GET /pay/v1/reconcile/diff/page`、`POST /pay/v1/reconcile/diff/{id}/handle`、`POST /pay/v1/reconcile/batch`；处置与触发写审计日志 |
| 概览 | `PayOverviewStatQuery` 增加 `openDiffCount` / `openAmountMismatchCount`；度支殿新增「对账差异」KPI，金额不一致 `CRITICAL`、存在未处置差异 `WARNING` |

**与定稿的差异（理由随行）**

1. ~~未引入 ShedLock~~：阶段 3 当时以批次唯一键完成单实例抢占；阶段 5 已引入 ShedLock（`shedlock` 表、`@SchedulerLock`），通知重试与日切对账共用，见 7.5。
2. 未构建 `Money` 值对象：对账按单笔金额与币种比对，币种不一致直接落 `AMOUNT_MISMATCH`，不产生跨币种汇总；概览 `SUM(amount)` 的多币种分组仍列为待做项（阶段 5/6），本阶段未放大该问题。
3. `LOCAL_ONLY` 只对已落账（`PAID`/`REFUNDED`）的本地单产出：`PAYING` 单可能尚未入账，若也判「本地有渠道无」会产生大量噪音；停留在 `PAYING` 的单由已有的秒级停留单对账兜底。
4. 新增权限码 `sys:pay:reconcile:handle` / `sys:pay:reconcile:run` 未在 auth 模块补种子数据：按本轮「只改已改名的 whale-service-*/whale-ops-* 模块」约定，auth 不在改动范围，权限下发列入待做项。
5. 渠道账单行缺少商户单号时以渠道流水号作为差异单号兜底，保证 `CHANNEL_ONLY` 可追溯。

**验证**：`mvn test` 88 项通过（新增对账 9 项：LOCAL_ONLY、CHANNEL_ONLY、AMOUNT_MISMATCH、STATUS_MISMATCH、降级 PARTIAL、账单取数失败、批次幂等、补偿拒绝、补偿成功；概览新增 1 项差异告警），`checkstyle:check` 通过。

### 7.4 阶段 4 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| 新模块 `whale-sdk/whale-pay-client` | 与 `whale-auth-sdk` / `whale-overview-sdk` 同级，已注册进 `whale-sdk/pom.xml` |
| `WhalePayClient` | `create` / `pay` / `cancel` / `getByOrderNo` / `refund`，视图为 SDK 自有 `PayOrderView` / `PayRefundView`，不反向依赖服务端模块 |
| `HttpWhalePayClient` | 自动注入 `X-Internal-Token`（配置优先，否则取 starter 当前令牌）、`X-Tenant-Id`（配置优先，否则取租户上下文）、`X-Trace-Id`（沿用当前 trace，缺失生成 32 位） |
| 幂等键 | `create` 缺 `orderNo` 时按 `bizType-businessKey` 生成；`refund` 缺 `refundNo` 时生成一次并在本次调用重试间复用 |
| 重试 | 仅连接/读超时、HTTP 5xx、服务端 `Result.code == 500` 在幂等接口重试；`pay` 永不自动重试；`PARAM_ERROR` / `NOT_FOUND` 直接抛 |
| 异常 | `PayClientException(code, messageKey, message)`，`code` 对齐 `Result.code` 或 HTTP 状态码 |
| 配置 | `whale.pay.client.{base-url,internal-token,tenant-id,connect-timeout,read-timeout,max-retries,api-version,enabled}` |
| 自动装配 | `WhalePayClientAutoConfiguration` 注册进 `AutoConfiguration.imports`；存在宿主 `RestClient.Builder` 时沿用其消息转换器 |

**部署侧**：2026-12-02 已补齐 pay/mall 的 `application-issuer.yml`、`docker-compose.pay-issuer.yml`、
`k8s/pay-network-policy.yaml` 与 `scripts/bw-pay-internal-boundary-smoke.py`（见 7.8）；共享令牌继续作为本地开发默认。

**验证**：新增 6 项单测（头部注入与单号生成、退款号生成、业务错误不重试、5xx 重试、`pay` 不重试、本地参数校验），`checkstyle:check` 通过。

### 7.5 阶段 5 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| `V7__pay_close_and_shedlock.sql` | `pay_order` 增加 `close_reason` / `close_attempts` / `next_close_at` 与 `idx_status_create_time`；新建 `shedlock` 表，DDL 均按 `information_schema` 判重可重复执行 |
| `PayCloseReason` | `TIMEOUT` / `MANUAL` / `CHANNEL_CLOSED`；人工取消写 `MANUAL`，渠道关单回调写 `CHANNEL_CLOSED`，超时任务写 `TIMEOUT` |
| `PayCloseService(Impl)` + `PayCloseProperties` | `@Scheduled(fixedDelayString="${whale.pay.close.interval-ms:300000}")` 跨租户扫 `CREATED` 且建单早于 `timeout-minutes`（默认 30）的单；渠道声明 `CLOSE` 时先调 `close(order)`，否则直接本地取消；失败按 `backoff-seconds * 2^n`（上限 `max-backoff-seconds`）写 `next_close_at`，本轮继续处理其余单；逐单还原租户上下文 |
| `PayChannelFeature` + 适配器能力 | `PayChannelAdapter#features()`（默认空）、`#close(order)`（默认不支持）；`MockPayChannelAdapter` 声明全部四项能力并实现关单；`PayChannelGateway` 新增 `supports` / `features` / `close` / `capabilities` |
| 通知可观测 | Micrometer `pay.notify.pending` / `dead` / `oldest_pending_age_seconds`（Gauge）+ `pay.notify.delivery`（Counter，tag event/bizType/targetService/result）+ `pay.notify.delivery_duration`（Timer）；`enqueue` 把 `RequestContextHolder` 的 trace 写入 `payload.traceId`，投递时存在则透传 `X-Trace-Id` |
| 通知运维接口 | `notify/page` 增加 `bizType` 过滤；新增 `GET /pay/v1/notify/{id}`（返回含 `payload`）；新增 `POST /pay/v1/notify/retry-batch`（`LinkedHashSet` 去重保序、逐项捕获 `NOT_FOUND`、单项失败不影响其余） |
| 部分退款 | 新增 `POST /pay/v1/order/{id}/refund/partial`（`amount` / `reason` / `clientRequestId`→`refundNo`）；`refundPartial` 校验已支付、金额不超过剩余可退；`doRefund` 统一做渠道能力校验，金额小于剩余可退且渠道无 `PARTIAL_REFUND` 时 400 |
| 退款进度 | `PayOrderVO.refundableAmount = amount - refundAmount`（仅 `PAID` 非 0）；`PayRefundVO` 增加 `orderAmount` / `totalRefundedAmount`，列表与详情按 `payOrderNo` 批量回填支付单累计退款 |
| 渠道能力接口 | 新增 `GET /pay/v1/channel/capabilities`（`sys:pay:list`），按渠道返回能力编码，供前端渲染按钮可用性 |
| ShedLock | pay pom 引入 `shedlock-spring` / `shedlock-provider-jdbc-template` 7.11.0；`PaySchedulerConfig` 使用 `JdbcTemplateLockProvider.usingDbTime()`；`pay-notify-retry`（`lockAtMostFor=5m`）与 `pay-reconcile-batch`（`30m`）共用 `shedlock` 表 |
| 概览 | 待支付 KPI 副标追加「今日自动关单 N」；`PayOverviewStatQuery#timedOutClosedBetween` 统计 `close_reason=TIMEOUT` 且 `update_time` 落在当日窗口的笔数 |
| i18n | 三份 `messages*.properties` 同步新增 2 个业务错误键 + 7 个校验键 |

**与定稿的差异（理由随行）**

1. 关单失败重试未新建 `pay_close_task`，改为 `pay_order.close_attempts` + `next_close_at` 内联退避：两者语义等价（指数退避、扫描过滤），但省掉一张表与一套 Mapper，且失败单天然回到同一扫描入口；后续若需要人工查看「关单失败队列」，再抽出独立表。
2. ShedLock 版本声明在 pay 模块（`shedlock.version` 属性）而非 `whale-parent` 的 `dependencyManagement`：遵守本轮「只改已改名的 `whale-service-*/whale-ops-*` 模块」约束；若其他服务后续需要同类锁，再上提到 parent 统一管理。
3. `pay.notify.delivery_duration` 额外携带 `result` 标签（定稿只要求 delivery Counter 带 result）：可分别观察成功/失败耗时，不增加基数上限（四个标签均为低基数字段）。
4. 「今日自动关单」以 `update_time` 圈定时间窗，未新增 `close_time` 列：`CANCELLED` 单的状态只写一次，`update_time` 即关单时刻；避免为统计再冗余一列。
5. 渠道能力接口、部分退款、批量重试分别复用既有 `sys:pay:list` / `sys:pay:refund` / `sys:pay:notify:retry`，未新增权限码，auth 侧无需补种子。

**验证**：`mvn -pl whale-services/whale-service-pay test` 96 项通过（新增 8 项：超时关单 4、通知批量重试 1、部分退款 2、剩余可退金额 1），Checkstyle 门禁通过（仅魔术数字 info 级提示）。

### 7.6 阶段 6 落地记录（2026-11-22）

| 改动 | 内容 |
|---|---|
| `V8__pay_archive.sql` | 新建 `pay_transaction_history` / `pay_notify_task_history`（结构对齐主表，主键沿用雪花 ID）；主表补 `idx_tenant_create_time` |
| `PayArchiveMapper` | `INSERT IGNORE ... SELECT` + `DELETE ... LIMIT` 成对出现，均 `@InterceptorIgnore(tenantLine)` 跨租户执行 |
| `PayArchiveService(Impl)` + `PayArchiveProperties` | `@Scheduled(cron = "${whale.pay.archive.cron:0 0 3 * * ?}")` + `@SchedulerLock(name = "pay-archive", lockAtMostFor = "30m")`；流水保留 180 天、成功通知保留 30 天；按 `batch-size`（500）分批，单轮最多 `max-batches-per-run`（200）批；流水/通知任一阶段异常只记日志，不阻断另一阶段 |

**与定稿的差异（理由随行）**

1. 只归档 `SUCCESS` 通知，`PENDING` / `DEAD` 永久留在热表：与定稿「`DEAD` 永久保留」一致；`PENDING` 尚未投递成功，迁移会让重试器扫不到，必须留在热表。
2. 归档不做「先查 ID 再按 ID 搬删」，而是同谓词、同排序、同 LIMIT 的 `SELECT` / `DELETE`：两条语句选中的集合一致，省掉大 ID 列表与动态 SQL；中断重跑由 `INSERT IGNORE` + 主键兜底，不丢不重。
3. 归档结果只落日志，未新增管理端接口与指标：本轮目标是热表瘦身，运维可通过 `pay_%_history` 行数与日志观测；容量/告警列入待做项。

**验证**：`mvn -pl whale-services/whale-service-pay test` 100 项通过（新增归档 4 项：分批搬迁、通知截止时间、流水失败不阻断通知、单轮批次上限），Checkstyle 无 warning/error 级违规。

### 7.7 待做项 1 落地记录：归档容量 / 合规保留期 / 运维告警（2026-11-26）

| 改动 | 内容 |
|---|---|
| `PayArchiveProperties` | 新增 `compliance-retention-days`（默认 1825 = 5 年）与启动期 `@PostConstruct validate()`：批次上下界、保留天数为正、`transaction < compliance`、`notify ≤ transaction` 四组关系任一不成立即拒绝启动 |
| `PayArchiveMapper` | 新增 6 个只读查询：热表积压 2（谓词与搬迁语句逐字一致）、归档表总行数 2、归档表超合规期 2 |
| `PayArchiveMonitor`（新） | 6 个指标：`pay.archive.rows` / `pay.archive.failures`（Counter，按 `table` 分标签）、`pay.archive.stale.days`、`pay.archive.hot.backlog`、`pay.archive.history.rows`、`pay.archive.history.overdue`（Gauge，按 `table` 分标签）；积压每 10 分钟刷一次（走索引），容量每小时一次（无谓词 `COUNT(*)`） |
| `PayArchiveServiceImpl` | 每轮写指标：两段分别记搬迁行数与失败数；<b>只有两段都干净结束</b>才记「完整成功」 |
| `PayOverviewProvider` | 度支殿概览新增两条告警：归档断流 ≥ 2 天、热表积压 ≥ 50000 行（阈值均可调常量），读内存快照、轮询不查库 |
| `V9__pay_archive_monitor_index.sql` | 四张表补单列 `idx_create_time`（热表现有 `(tenant_id, create_time)` 最左列是租户，跨租户归档谓词用不上） |
| `deploy/monitoring/prometheus-rules.yml` | 新增 `bluewhale-pay` 组三条规则：`PayArchiveStalled`（warning，1h）、`PayArchiveBacklogHigh`（warning，30m）、`PayArchiveHistoryOverdue`（info，24h） |

**与定稿的差异（理由随行）**

1. <b>热表保留期（180 天）与合规保留期（5 年）拆成两个数。</b>定稿把两件事写在一句里，实际是两个不同性质的参数：热表保留期是<b>性能</b>取舍，合规保留期是<b>法律下限</b>（《非银行支付机构网络支付业务管理办法》要求客户交易记录自交易完成起至少保存 5 年）。归档只搬不删，180 天热表 + 5 年历史表同时满足两者；一旦 `transaction-retention-days ≥ compliance-retention-days`，归档就退化成「到期即删」，所以这两者的关系必须由启动期校验守住，不能只写在注释里。
2. <b>超期数据不做自动物理清理。</b>支付流水是资金证据，`DELETE` 一次就不可回滚；`pay.archive.history.overdue` 与 `PayArchiveHistoryOverdue` 只把「该评估了」说出来，处置走独立的人工流程（对应 compliance 团队 label）。
3. <b>断流天数在内存里，不新建心跳表。</b>代价是进程重启后归零，首轮 3 点归档前 `pay.archive.stale.days = -1`；因此 `-1` 与 `0` 必须可区分（单元测试钉住），告警表达式用 `> 1` 天然排除 `-1`，避免每次发版假报。为这一条指标新建一张心跳表，收益不抵一次迁移。
4. <b>「完整成功」而不是「跑过」。</b>两段中任一段抛异常就不刷新成功时间——否则断流告警永远不响，失败只能靠翻日志发现，等于把本项要解决的问题又留在了原地。
5. <b>积压 / 容量查询走定时刷新而不是 Gauge 回调。</b>沿用 `AuditArchiveBacklogGauge` 的既有取舍：`COUNT(*)` 在百万行表上是秒级扫描，Prometheus 15 秒抓一次等于让监控自己压垮库。查询失败沿用上次值（清零会让积压曲线凭空回落，看起来像"自己好了"）。

**验证**：支付模块 139 项通过（新增 16 项：配置校验 6、监控 7、概览告警 3），Checkstyle 0 违规，概览文案 i18n 门禁 519 条 PASS（新增 2 条动态模板并在三份词条包登记）。三次负向验证全部精确报红后 `cp` 回拷还原：① 去掉 `recordSuccess()` → `shouldArchiveInBatches` 红；② 从未成功谎报为 0 → `shouldReportStaleDaysSemantics` 红；③ 改坏断流阈值 → `shouldAlertOnArchiveStale` 红；④ 注册表删一条 → i18n 门禁 FAIL（`[registry] 源码有模板但注册表缺失`）。
<b>验证补充</b>：`V9` 迁移与两个 `COUNT` 查询的索引命中当时未在真实 MySQL 上跑（本机 Docker/库不可用，受 B3 约束）；
2026-11-28 真库补验后已收口，证据见下一段。

<b>2026-11-28 补验（MySQL 8.0.45 真库，Docker 已起）</b>：本条已收口。
① 迁移：`bluewhale_pay` 当时只到 `V2`（`V3`–`V9` 七个版本全部未应用），一次 `migrate` 全部通过；
`V9` 原文重放第二次，四条 `information_schema` 守卫全部走「已存在，跳过」，幂等成立。
② 索引命中：克隆四张表到临时库，按生产形态灌数（各 20 万行、3% 越过 180 天保留期）后 `EXPLAIN`：

| 语句（`PayArchiveMapper` 原文） | 命中索引 | 估算行数 |
|---|---|---|
| `COUNT(*) FROM pay_transaction WHERE create_time < ?` | `idx_create_time`（range） | 3,681 |
| `… FROM pay_transaction WHERE create_time < ? ORDER BY id LIMIT 500` | `idx_create_time`（range + filesort） | 3,681 |
| `DELETE FROM pay_transaction WHERE create_time < ? ORDER BY id LIMIT 500` | `idx_create_time`（range + filesort） | 3,681 |
| `COUNT(*) FROM pay_notify_task WHERE status='SUCCESS' AND create_time < ?` | `idx_create_time`（range） | 3,681 |
| `… FROM pay_notify_task WHERE status='SUCCESS' … ORDER BY id LIMIT 500` | `idx_create_time`（range + filesort） | 3,681 |
| `COUNT(*) FROM pay_transaction_history WHERE create_time < ?` | `idx_create_time`（range，覆盖索引） | 3,681 |
| `COUNT(*) FROM pay_notify_task_history WHERE create_time < ?` | `idx_create_time`（range，覆盖索引） | 3,681 |

对照实验（同一语句 `IGNORE INDEX (idx_create_time)`）证明索引确实在起作用：交易积压退化为
`idx_tenant_create_time` 的 skip scan（估 66,376 行，18×），通知积压退化为 `idx_status_retry`
的 ref（估 99,361 行，27×）。两条谓词实际命中行数均为 3,681，与估算一致。
注：若把数据改成「一半行已过期」（即归档长时间停摆的极端态），通知积压会改走 `idx_status_retry`——
两种计划扫描量相当（99k vs 99k），属优化器的合理选择，不构成缺陷；生产常态是热表刚越过保留期，
此时单列索引优势明显。

---


### 7.8 部署侧按服务签发 + CI 集成基座（2026-12-02）

| 交付 | 内容 |
|---|---|
| `whale-service-pay/application-issuer.yml` | profile `issuer` 下启用：出站身份 `pay`，入站只信任 `mall`，租户白名单 `WHALE_PAY_TRUSTED_TENANTS`；密钥为空启动即失败 |
| `whale-mall/application-issuer.yml` | 入站只信任 `pay`（支付回调）；出站调支付显式携带 `mall.<密钥>`，调消息服务仍用共享令牌 |
| `InternalTokenSupport.builder(String outboundToken)` | 同一服务分目标签发的最小扩展，避免商城全量切换影响消息/文件等下游 |
| `deploy/backend/docker-compose.pay-issuer.yml` | pay/mall 叠加编排；密钥缺失时 compose 直接失败，回滚即去掉 `-f` |
| `deploy/backend/k8s/pay-network-policy.yaml` | 支付 8086 仅允许 `app=mall` 与监控入站 |
| `PayConcurrencyIntegrationTest` | Testcontainers MySQL + 真 Flyway，断言与 `pay-concurrency-smoke.py` 一致：并发支付 1 成功、流水/通知各 1；并发全额退款 1 成功且金额不翻倍；重复退款被拒 |
| `PayArchiveIndexPlanTest` | Testcontainers MySQL：每表造 1000 行 + `ANALYZE TABLE`，`EXPLAIN` 断言四条归档/监控查询均 `type=range` 且命中 `idx_create_time`（把 7.7 的一次性真库取证固化为随 CI 回归的门禁） |
| `scripts/bw-pay-internal-boundary-smoke.py` | 实机验收：无令牌 / 共享令牌 / 跨租户 / 缺租户头均 403，白名单租户 200 且业务码 0 |

验证（2026-12-03 更新，Docker 29.9.2 / Compose v5.6.1 实机）：
pay 模块 **144 项 0 跳过全绿**（含并发集成 2 项 + 索引计划 3 项，此前无 Docker 时恒为 Skipped）；
Checkstyle 0 违规；starter/mall 相关测试通过；compose 叠加在密钥齐全时正确注入、缺失时 fail-fast；
令牌层 403 口径由 `InternalTokenFilterTest` 覆盖。

实机取证方式（无需整栈，单服务即可复现）：
`docker run -d --name bw-b5-mysql -e MYSQL_ROOT_PASSWORD=<口令> -e MYSQL_DATABASE=bluewhale_pay -p 127.0.0.1:13306:3306 mysql:8.4`，
再用 `SPRING_PROFILES_ACTIVE=dev,issuer` + `WHALE_PAY_ISSUER_SECRET` / `WHALE_MALL_ISSUER_SECRET` / `WHALE_PAY_TRUSTED_TENANTS`
直跑 `whale-service-pay.jar`（关闭 Nacos 即可，pay 只依赖 MySQL，ShedLock 走 JDBC）。结果 **5/5 通过**：
`no-token` / `shared-token` / `cross-tenant` / `missing-tenant` 四个 403，`issuer.allowed` 200 且 `code=0`；
库中只多出 `B5-OK-*` 一张 CREATED 单，四类被拒请求零落库。
（`PayConcurrencyIntegrationTest` 与 `PayArchiveIndexPlanTest` 同为 `disabledWithoutDocker`，CI runner 与有 Docker 的开发机自动执行。）

---

## 8. 需求项 / 完成项 / 待做项 / 已修正问题项

### 需求项

1. 渠道异步回调入站，支持验签、幂等、留痕、统一状态推进。
2. 批量对账与差异闭环（批次、差异表、处置、告警）。
3. 内网入站鉴权落地 + 客户端 SDK。
4. 支付超时自动关单。
5. 通知投递可观测 + ShedLock。
6. 管理端部分退款 + 渠道能力矩阵。
7. 金额/币种值对象、状态机显式化、配置校验、数据生命周期。

### 完成项

| 项 | 状态 |
|---|---|
| 支付/退款三段式事务（P0-2） | 已完成，见 [支付评审整改](../reviews/2026-11-21-pay-review-remediation.md) |
| `PAYING` 停留单定时对账 | 已完成 |
| 单笔手工对账接口 | 已完成 |
| 内网令牌 starter 按服务签发 + 租户白名单 | 已完成（代码侧） |
| 阶段 1：统一状态推进 + 状态机 + 渠道结果状态 | 已完成（2026-11-22，见 7.1） |
| 阶段 2：渠道异步回调入站（验签/幂等/留痕/统一落账） | 已完成（2026-11-22，见 7.2） |
| 阶段 3：批量对账 + 差异闭环（批次/差异/处置/概览告警） | 已完成（2026-11-22，见 7.3） |
| 阶段 4：内网鉴权 + `whale-pay-client` SDK（代码 + 部署配置） | 已完成（2026-11-22 代码 / 2026-12-02 部署配置，见 7.4、7.8） |
| 并发/幂等 CI 集成基座（Testcontainers） | 已完成（2026-12-02，见 7.8） |
| 阶段 5：超时关单 + 通知可观测 + 部分退款/能力矩阵 | 已完成（2026-11-22，见 7.5） |
| 阶段 6：数据生命周期与归档 | 已完成（2026-11-22，见 7.6） |
| 归档容量 / 合规保留期 / 运维告警（待做项 1） | 已完成（2026-11-26，见 7.7） |
| 本设计文档 | 已完成 |

### 待做项

1. ~~部署侧下发 `issuer-id`/`issuer-secret` 与租户白名单，配置 NetworkPolicy~~ → 已完成（2026-12-02 配置，2026-12-03 实机取证 5/5，见 7.8）。
2. ~~并发/幂等/故障注入集成测试（需 MySQL 环境）~~ → 已完成（2026-12-02，Testcontainers 基座随 CI 回归，见 7.8）。
3. `Money` 值对象：**评估后不做**。仓库里金额口径的真实缺陷是「跨币种 `SUM` 混算」，该问题已按币种分组解决（见已修正问题项 7）；
   `Money` 只是把「金额 + 币种」绑成一个类型，改动要穿透 PO/VO/DTO/converter、对账/通知/归档与前端契约，
   而「每张支付单只有一个币种」已由 `pay_order.currency` 约束住，收益不足以覆盖回归面。
   后续若出现跨币种结算（汇率、多币种余额），应以一次独立的领域改造引入，而不是在统计口径里顺手加。
4. ~~`V9` 迁移与归档积压 / 容量两个 `COUNT` 查询的索引命中待真实 MySQL 验证~~ → 2026-11-28 已在 MySQL 8.0.45
   真库收口（`V3`–`V9` 一次 migrate 全通、`V9` 原文重放两次四守卫全跳过；七条归档/监控语句全部命中
   `idx_create_time`，`IGNORE INDEX` 对照退化为 18×/27× 扫描量）。证据见 7.7 末段。
   2026-12-03 再固化为自动化用例 `PayArchiveIndexPlanTest`（四条查询断言 `type=range` + `idx_create_time`），
   避免后续改索引或改谓词时静默退化为全索引扫描。
   待做项 2（并发/幂等/故障注入集成测试）已于 2026-12-02 补齐 Testcontainers 基座（见 7.8）。

### 已修正问题项

1. ~~`settlePayment`、`settleReconciledPayment`、退款记账三处状态推进逻辑重复~~ → 已由 `PaySettlementService` 收敛（阶段 1）。
2. ~~概览统计 SQL `SUM(amount)` 未按币种分组，多币种上线会算错~~ → 2026-11-26 已修（见已修正问题项 7）。
3. ~~`PayChannelResult` 只有流水号、无法表达「受理中」~~ → 已增加 `PayChannelStatus`（阶段 1）。
4. 回调路径若复用 `X-Internal-Token` 会与渠道验签冲突，已明确回调独立鉴权、网关剥离权限头。
5. ~~auth 模块缺 `sys:pay:reconcile:handle` / `sys:pay:reconcile:run` 权限种子~~ → 已由 auth `V48__pay_reconcile_action_permissions.sql`
   补齐（id 2426/2427）并授予 `tenant_admin`；按三员分立口径不授予 `system_admin`，`super_admin` 由内置全量覆盖。
   存量教训：`@RequirePermission` 只是字符串，漏种子时编译/启动/单测全绿、只有真人点按钮才 403，
   `scripts/security/check-perm-coverage.py` 可复查。
6. ~~`queryStatus` 扩展为可返回渠道流水号的 `queryResult`，补齐自动收敛时 `channel_trade_no` 为空~~ → 2026-11-26 已改：
   `PayChannelAdapter#query(PayOrderPo)` 返回 `PayChannelQueryResult(status, providerTradeNo)`（替代只回状态码的
   `queryStatus`，仓内唯一实现 `MockPayChannelAdapter` 同步改造）。停留单自动收敛（`convergeIfChannelPaid`）与
   手工单笔对账（`reconcile`）都优先用本地已记录流水号、为空才用查询结果，收敛落账不再出现空 `channel_trade_no`；
   `PayReconcileServiceImpl` 降级逐笔对账改调 `query(...).status()`。单测新增 4 项（收敛补齐、本地优先、对账视图回退、
   本地优先），支付模块 119 项 + checkstyle 0；两次负向验证（不补流水号、视图不回退）均精确报红后 cp 回拷还原。
7. ~~概览统计跨币种混算~~ → 2026-11-26 已修：`sumPaidBetween` / `sumPaidByDay` / `sumPaidByChannel` / `sumRefundBetween`
   四处聚合全部带 `currency` 分组（`amount` 是原币金额，1000 CNY + 1000 USD 得不到有意义的数）。
   出口 `PayOverviewProvider` 先定「展示币种」（单币种即它；多币种优先 CNY，否则取金额最大者），KPI 与两张图只统计该币种，
   其余币种按币种码写进口径说明、`已到账`/`成功退款` 副标带币种码，本屏不做汇率换算。
   真实 MySQL 8 复现：旧写法 `3 笔/2500.00`，新写法 `CNY 2/1500.00 + USD 1/1000.00`；
   支付模块 123 项（新增 5）+ checkstyle 0，概览文案 i18n 门禁 517 条 PASS（新增 4 条动态模板，同批修掉文件配额告警的漏登记）。
8. ~~归档结果只落日志、容量与保留期无合规口径、失败无人知道~~ → 2026-11-26 已修（见 7.7）：
   热表保留期（性能参数）与合规保留期（5 年法定下限）拆成两个数并由启动期校验守住关系，
   归档结果落 6 个 `pay.archive.*` 指标 + 度支殿两条告警 + Prometheus 三条规则 + 四张表 `idx_create_time`。
   关键取舍：超期数据不自动物理清理（资金证据），断流天数放内存不新建心跳表（`-1` 与 `0` 语义在单测里钉住）。

---

## 9. 风险与未决问题

| 风险 | 影响 | 缓解 |
|---|---|---|
| 渠道账单格式差异大 | 每个渠道都要单独实现 `downloadBill` | 先接一个渠道跑通，抽象 `ChannelBillItem` 再复制 |
| 回调路径暴露公网 | 伪造回调刷库 | 验签 + 网关限流 + 幂等表唯一键；异常回调只记日志不改状态 |
| 差异自动补偿误操作 | 把错误数据写正 | 仅 `STATUS_MISMATCH` 允许自动补偿，其余强制人工 + 审计 |
| ShedLock 依赖 | 新增中间件表 | 复用现有 MySQL，不引入 Redis 锁，避免与 `whale-auth` 的 Redisson 混用 |
| 阶段 1 改动面大 | 影响现有支付/退款 | 已用单测锁定行为后替换内部实现，对外接口不变（阶段 1 已完成） |
