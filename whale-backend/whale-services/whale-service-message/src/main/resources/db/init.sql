-- =====================================================================
-- BlueWhale 微服务平台 - 统一消息服务（whale-message）数据库初始化脚本
-- =====================================================================
-- 库名       : bluewhale_message
-- 数据库版本 : MySQL 8.0+
-- 字符集     : utf8mb4，排序规则 utf8mb4_general_ci
-- 存储引擎   : InnoDB
-- 公共字段   : id BIGINT（雪花算法生成）、create_time、update_time、
--              deleted TINYINT（逻辑删除：0 未删除 / 1 已删除）
-- 幂等约定   : CREATE TABLE IF NOT EXISTS；模板种子使用 NOT EXISTS 幂等插入，可重复执行
-- 租户隔离   : tenant_id 由 starter 的 TenantLineInnerInterceptor 自动追加/填充
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 消息模板
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_template (
    id               BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id        BIGINT        NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    template_code    VARCHAR(64)   NOT NULL                COMMENT '模板编码（租户内逻辑唯一）',
    template_name    VARCHAR(128)  NOT NULL                COMMENT '模板名称',
    locale           VARCHAR(16)   NOT NULL DEFAULT 'zh-CN' COMMENT '模板语言：zh-CN / en-US',
    title_template   VARCHAR(255)  DEFAULT NULL            COMMENT '标题模板，支持 ${key} 占位符',
    content_template TEXT          DEFAULT NULL            COMMENT '内容模板，支持 ${key} 占位符',
    status           TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    remark           VARCHAR(255)  DEFAULT NULL            COMMENT '备注',
    create_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted          TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenant_template_code_locale (tenant_id, template_code, locale),
    KEY idx_tenant_code_locale_status (tenant_id, template_code, locale, status),
    KEY idx_tenant_status (tenant_id, status)
) COMMENT='消息模板表';

-- ---------------------------------------------------------------------
-- 2. 逻辑消息记录
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_record (
    id               BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id        BIGINT        NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    biz_type         VARCHAR(32)   DEFAULT NULL            COMMENT '业务类型，如 PM_TASK / CONTRACT_EXPIRE',
    biz_id           VARCHAR(64)   DEFAULT NULL            COMMENT '业务标识',
    template_code    VARCHAR(64)   DEFAULT NULL            COMMENT '模板编码',
    idempotency_key  VARCHAR(96)   DEFAULT NULL            COMMENT '幂等键（租户内唯一；NULL 不参与唯一约束）',
    title            VARCHAR(128)  DEFAULT NULL            COMMENT '消息标题',
    content          TEXT          DEFAULT NULL            COMMENT '消息正文',
    locale           VARCHAR(16)   DEFAULT NULL            COMMENT '记录层展示语言：zh-CN / en-US',
    payload_json     TEXT          DEFAULT NULL            COMMENT '模板变量 JSON',
    recipients_json  TEXT          DEFAULT NULL            COMMENT '接收人列表 JSON（异步投递时重建投递对象）',
    channels         VARCHAR(128)  DEFAULT NULL            COMMENT '渠道列表（大写逗号分隔，如 INAPP,IM）',
    status           VARCHAR(16)   NOT NULL DEFAULT 'PENDING' COMMENT '消息状态：PENDING / DISPATCHING / SENT / DELIVERED / PARTIAL / FAILED / MOCKED / SKIPPED / EXPIRED',
    priority         TINYINT       NOT NULL DEFAULT 20     COMMENT '优先级：30 HIGH / 20 NORMAL / 10 LOW',
    callback_url     VARCHAR(512)  DEFAULT NULL            COMMENT '回执回调地址（业务方内网端点；空表示不回传）',
    expire_at        DATETIME      DEFAULT NULL            COMMENT '消息过期时间（超过后不再投递，投递记 EXPIRED）',
    trace_id         VARCHAR(64)   DEFAULT NULL            COMMENT '发送请求链路追踪ID（回执回调原样透传）',
    create_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted          TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenant_idempotency (tenant_id, idempotency_key),
    KEY idx_tenant_biz (tenant_id, biz_type, biz_id),
    KEY idx_tenant_create_time (tenant_id, create_time),
    KEY idx_tenant_status_create (tenant_id, status, create_time),
    KEY idx_status_create (status, create_time)
) COMMENT='逻辑消息记录表';

-- ---------------------------------------------------------------------
-- 3. 单渠道投递记录
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_delivery (
    id                 BIGINT       NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id          BIGINT       NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    message_id         BIGINT       NOT NULL                COMMENT '消息ID（逻辑关联 msg_record.id）',
    channel            VARCHAR(16)  NOT NULL                COMMENT '渠道：INAPP / EMAIL / SMS / IM',
    recipient          VARCHAR(128) NOT NULL                COMMENT '接收标识：用户ID / 邮箱 / 手机号',
    locale             VARCHAR(16)  DEFAULT NULL            COMMENT '本次投递使用的语言：zh-CN / en-US',
    status             VARCHAR(16)  NOT NULL                COMMENT '投递状态：SENT / DELIVERED / READ / BOUNCED / FAILED / SKIPPED / MOCKED',
    provider_message_id VARCHAR(128) DEFAULT NULL           COMMENT '渠道回执标识（可选）',
    error_message      VARCHAR(512) DEFAULT NULL            COMMENT '失败/跳过原因摘要',
    attempts           INT          NOT NULL DEFAULT 1      COMMENT '尝试次数',
    sent_at            DATETIME     DEFAULT NULL            COMMENT '投递时间',
    delivered_at       DATETIME     DEFAULT NULL            COMMENT '渠道确认送达时间',
    read_at            DATETIME     DEFAULT NULL            COMMENT '接收人阅读时间（仅可回传阅读态的渠道）',
    read_flag          TINYINT      NOT NULL DEFAULT 0      COMMENT '站内信已读标记：0 未读 / 1 已读（非 INAPP 渠道恒为 0）',
    create_time        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted            TINYINT      NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_message_channel_recipient (message_id, channel, recipient),
    KEY idx_tenant_message (tenant_id, message_id),
    KEY idx_tenant_sent (tenant_id, sent_at),
    KEY idx_tenant_status_sent (tenant_id, status, sent_at),
    KEY idx_tenant_provider (tenant_id, channel, provider_message_id),
    KEY idx_create_time (create_time)
) COMMENT='消息投递记录表';

-- ---------------------------------------------------------------------
-- 3.1 系统公告（标题/正文/业务类型在关联的 msg_record 上）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_announcement (
    id             BIGINT       NOT NULL               COMMENT '主键ID（雪花算法）',
    tenant_id      BIGINT       NOT NULL DEFAULT 1     COMMENT '租户ID（行级隔离）',
    record_id      BIGINT       NOT NULL               COMMENT '消息ID（关联 msg_record.id，标题/正文/业务类型在此）',
    status         VARCHAR(16)  NOT NULL DEFAULT 'PUBLISHED' COMMENT '公告状态：PUBLISHED 已发布 / REVOKED 已撤回',
    publisher_id   BIGINT       DEFAULT NULL           COMMENT '发布人用户ID',
    publish_time   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间',
    create_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT      NOT NULL DEFAULT 0     COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_record_id (record_id),
    KEY idx_tenant_status (tenant_id, status),
    KEY idx_publish_time (publish_time)
) COMMENT='系统公告表';

-- ---------------------------------------------------------------------
-- 3.2 送达回执流水（V2）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_receipt (
    id                  BIGINT       NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT       NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    receipt_key         VARCHAR(160) NOT NULL                COMMENT '回执幂等键：渠道:回执ID',
    channel             VARCHAR(16)  NOT NULL                COMMENT '渠道：INAPP / EMAIL / SMS / IM',
    provider_message_id VARCHAR(128) DEFAULT NULL            COMMENT '渠道侧消息标识',
    delivery_id         BIGINT       DEFAULT NULL            COMMENT '匹配到的投递记录ID',
    message_id          BIGINT       DEFAULT NULL            COMMENT '匹配到的消息ID',
    receipt_status      VARCHAR(16)  NOT NULL                COMMENT '回执状态：DELIVERED / READ / BOUNCED / UNMATCHED',
    match_status        VARCHAR(16)  NOT NULL DEFAULT 'MATCHED' COMMENT '匹配结果：MATCHED / UNMATCHED',
    receipt_time        DATETIME     DEFAULT NULL            COMMENT '渠道回执时间',
    error_code          VARCHAR(64)  DEFAULT NULL            COMMENT '返信错误码',
    error_message       VARCHAR(512) DEFAULT NULL            COMMENT '返信错误说明',
    raw_payload         TEXT         DEFAULT NULL            COMMENT '渠道原始回执报文',
    create_time         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT      NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenant_receipt_key (tenant_id, receipt_key),
    KEY idx_tenant_delivery (tenant_id, delivery_id),
    KEY idx_tenant_provider_msg (tenant_id, channel, provider_message_id),
    KEY idx_create_time (create_time)
) COMMENT='消息送达回执流水表';

-- ---------------------------------------------------------------------
-- 3.3 回执回调任务（V2，outbox）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_callback_task (
    id            BIGINT       NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id     BIGINT       NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    message_id    BIGINT       NOT NULL                COMMENT '消息ID',
    delivery_id   BIGINT       DEFAULT NULL            COMMENT '投递记录ID',
    receipt_id    BIGINT       NOT NULL                COMMENT '触发本回调的回执流水ID',
    callback_url  VARCHAR(512) NOT NULL                COMMENT '回调地址',
    payload_json  TEXT         DEFAULT NULL            COMMENT '回调报文 JSON',
    status        VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '回调状态：PENDING / DISPATCHING / SENT / FAILED / GAVE_UP',
    dispatch_owner VARCHAR(64) DEFAULT NULL            COMMENT '派发实例标识（抢占成功时写入）',
    dispatch_at   DATETIME     DEFAULT NULL            COMMENT '派发抢占时间（超时回收依据）',
    attempts      INT          NOT NULL DEFAULT 0      COMMENT '已尝试次数',
    next_retry_at DATETIME     DEFAULT NULL            COMMENT '下次重试时间',
    last_error    VARCHAR(512) DEFAULT NULL            COMMENT '最近一次失败原因',
    create_time   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted       TINYINT      NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenant_receipt_delivery (tenant_id, receipt_id, delivery_id),
    KEY idx_status_retry (status, next_retry_at),
    KEY idx_status_dispatch (status, dispatch_at),
    KEY idx_tenant_message (tenant_id, message_id)
) COMMENT='消息回执回调任务表（outbox）';

-- ---------------------------------------------------------------------
-- 4. 内置模板（平台租户共享）
-- ---------------------------------------------------------------------
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000001, 1, 'SYSTEM_NOTICE', '系统通知', 'zh-CN', '系统通知', '${content}', 1, '内置示例模板：标题固定，正文取请求 content 或 payload.content'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000001
                     OR (tenant_id = 1 AND template_code = 'SYSTEM_NOTICE' AND locale = 'zh-CN'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000002, 1, 'SYSTEM_NOTICE', 'System notice', 'en-US', 'System notice', '${content}', 1, '内置示例模板英文版：标题固定，正文取请求 content 或 payload.content'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000002
                     OR (tenant_id = 1 AND template_code = 'SYSTEM_NOTICE' AND locale = 'en-US'));

-- 商城支付成功站内信（whale-mall 在订单 PENDING_PAYMENT → PAID 之后发送，见 V11 迁移）
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000003, 1, 'MALL_ORDER_PAID', '订单支付成功', 'zh-CN', '订单支付成功', '您的订单 ${orderNo} 已支付成功，实付金额 ${amount} 元。', 1, '商城支付成功站内信：变量 orderNo / amount'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000003
                     OR (tenant_id = 1 AND template_code = 'MALL_ORDER_PAID' AND locale = 'zh-CN'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000004, 1, 'MALL_ORDER_PAID', 'Payment successful', 'en-US', 'Payment successful', 'Your order ${orderNo} has been paid successfully. Amount paid: ${amount}.', 1, 'Mall order paid notice (en): vars orderNo / amount'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000004
                     OR (tenant_id = 1 AND template_code = 'MALL_ORDER_PAID' AND locale = 'en-US'));

-- LMS / PARTY 通知模板（10 个场景 × 中英各一份，与 V12 迁移同口径）
-- 背景：lms/party 的所有通知场景此前一条模板都没有，发送侧 templateLookup.require 直接 404，
-- 通知恒落 FAILED 且只打 WARN，主流程不回滚，因此长期无人察觉。
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000301, 1, 'LMS_ENROLL', '报名成功通知', 'zh-CN', '报名成功通知', '您已成功报名课程，请登录平台在「我的学习」中查看。', 1, 'LMS 报名成功通知（lms NotifyScene.ENROLL）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000301 OR (tenant_id = 1 AND template_code = 'LMS_ENROLL' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000302, 1, 'LMS_ENROLL', 'Enrollment confirmed', 'en-US', 'Enrollment confirmed', 'You have enrolled successfully. Open My Learning on the platform to start.', 1, 'LMS enrollment notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000302 OR (tenant_id = 1 AND template_code = 'LMS_ENROLL' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000303, 1, 'LMS_CLASS_START', '开班提醒', 'zh-CN', '开班提醒', '您报名的培训班即将开班，请按通知时间参加。', 1, 'LMS 开班提醒（lms NotifyScene.CLASS_START）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000303 OR (tenant_id = 1 AND template_code = 'LMS_CLASS_START' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000304, 1, 'LMS_CLASS_START', 'Class starting soon', 'en-US', 'Class starting soon', 'Your training class is about to start. Please attend as scheduled.', 1, 'LMS class start reminder (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000304 OR (tenant_id = 1 AND template_code = 'LMS_CLASS_START' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000305, 1, 'LMS_URGE', '学习催办', 'zh-CN', '学习催办', '您有课程学习进度滞后，请及时完成学习。', 1, 'LMS 学习催办（lms NotifyScene.URGE）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000305 OR (tenant_id = 1 AND template_code = 'LMS_URGE' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000306, 1, 'LMS_URGE', 'Learning reminder', 'en-US', 'Learning reminder', 'Your learning progress is behind schedule. Please complete it soon.', 1, 'LMS learning urge notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000306 OR (tenant_id = 1 AND template_code = 'LMS_URGE' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000307, 1, 'LMS_CERT_ISSUE', '证书发放通知', 'zh-CN', '证书发放通知', '您的证书已发放，可在平台查看并下载。', 1, 'LMS 证书发放（lms NotifyScene.CERT_ISSUE）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000307 OR (tenant_id = 1 AND template_code = 'LMS_CERT_ISSUE' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000308, 1, 'LMS_CERT_ISSUE', 'Certificate issued', 'en-US', 'Certificate issued', 'Your certificate has been issued. View and download it on the platform.', 1, 'LMS certificate issue notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000308 OR (tenant_id = 1 AND template_code = 'LMS_CERT_ISSUE' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000309, 1, 'PARTY_PROBATION', '预备党员转正提醒', 'zh-CN', '预备党员转正提醒', '您的预备期即将届满，请及时提交转正申请。', 1, 'party 预备期转正提醒（party NotifyScene.PARTY_PROBATION）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000309 OR (tenant_id = 1 AND template_code = 'PARTY_PROBATION' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000310, 1, 'PARTY_PROBATION', 'Probation period ending', 'en-US', 'Probation period ending', 'Your probation period is ending. Please submit the conversion application in time.', 1, 'Party probation reminder (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000310 OR (tenant_id = 1 AND template_code = 'PARTY_PROBATION' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000311, 1, 'PARTY_FEE', '党费缴纳提醒', 'zh-CN', '党费缴纳提醒', '请及时缴纳本季度党费。', 1, 'party 党费提醒（party NotifyScene.PARTY_FEE）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000311 OR (tenant_id = 1 AND template_code = 'PARTY_FEE' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000312, 1, 'PARTY_FEE', 'Party dues reminder', 'en-US', 'Party dues reminder', 'Please pay your party dues for this quarter on time.', 1, 'Party dues reminder (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000312 OR (tenant_id = 1 AND template_code = 'PARTY_FEE' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000313, 1, 'PARTY_ACTIVITY', '组织生活通知', 'zh-CN', '组织生活通知', '支部组织生活安排已发布，请按时参加。', 1, 'party 组织生活通知（party NotifyScene.PARTY_ACTIVITY）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000313 OR (tenant_id = 1 AND template_code = 'PARTY_ACTIVITY' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000314, 1, 'PARTY_ACTIVITY', 'Party branch activity', 'en-US', 'Party branch activity', 'The branch activity schedule has been published. Please attend on time.', 1, 'Party branch activity notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000314 OR (tenant_id = 1 AND template_code = 'PARTY_ACTIVITY' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000315, 1, 'PARTY_BRANCH_TERM', '支部换届提醒', 'zh-CN', '支部换届提醒', '支部换届工作已启动，请关注后续安排。', 1, 'party 支部换届提醒（party NotifyScene.PARTY_BRANCH_TERM）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000315 OR (tenant_id = 1 AND template_code = 'PARTY_BRANCH_TERM' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000316, 1, 'PARTY_BRANCH_TERM', 'Branch re-election', 'en-US', 'Branch re-election', 'The branch re-election process has started. Please follow the upcoming arrangements.', 1, 'Party branch term reminder (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000316 OR (tenant_id = 1 AND template_code = 'PARTY_BRANCH_TERM' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000317, 1, 'UNION_ACTIVITY', '工会活动通知', 'zh-CN', '工会活动通知', '工会活动已发布，欢迎报名参加。', 1, 'party 工会活动通知（party NotifyScene.UNION_ACTIVITY）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000317 OR (tenant_id = 1 AND template_code = 'UNION_ACTIVITY' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000318, 1, 'UNION_ACTIVITY', 'Union activity', 'en-US', 'Union activity', 'A union activity has been published. You are welcome to sign up.', 1, 'Union activity notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000318 OR (tenant_id = 1 AND template_code = 'UNION_ACTIVITY' AND locale = 'en-US'));

INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000319, 1, 'UNION_PROPOSAL_FEEDBACK', '提案反馈通知', 'zh-CN', '提案反馈通知', '您的提案已有反馈，请登录平台查看。', 1, 'party 工会提案反馈（party NotifyScene.UNION_PROPOSAL_FEEDBACK）'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000319 OR (tenant_id = 1 AND template_code = 'UNION_PROPOSAL_FEEDBACK' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000320, 1, 'UNION_PROPOSAL_FEEDBACK', 'Proposal feedback', 'en-US', 'Proposal feedback', 'Your proposal has received feedback. Please check it on the platform.', 1, 'Union proposal feedback notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000320 OR (tenant_id = 1 AND template_code = 'UNION_PROPOSAL_FEEDBACK' AND locale = 'en-US'));

-- ---------------------------------------------------------------------
-- OA 通知模板（6 个场景 × 中英各一份，与 V13 迁移同口径）
-- 注：OA 只传模板变量、不自带 title/content，所以正文必须保留 ${} 占位符。
-- ---------------------------------------------------------------------
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000241, 1, 'OA_APPROVAL_TODO', '审批待办', 'zh-CN', '${applicant}提交的${title}待您审批', '申请人：${applicant}\n审批事项：${title}\n当前节点：${nodeName}\n处理入口：${businessUrl}', 1, 'M0-6 种子（V13 接管）：OA 审批待办通知'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000241 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_TODO' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000242, 1, 'OA_APPROVAL_TODO', 'Approval pending', 'en-US', '${title} submitted by ${applicant} awaits your approval', 'Applicant: ${applicant}\nItem: ${title}\nCurrent node: ${nodeName}\nOpen: ${businessUrl}', 1, 'OA approval todo notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000242 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_TODO' AND locale = 'en-US'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000243, 1, 'OA_APPROVAL_RESULT', '审批结果', 'zh-CN', '您的${title}已${result}', '审批事项：${title}\n审批结果：${result}\n审批意见：${comment}\n查看详情：${businessUrl}', 1, 'M0-6 种子（V13 接管）：OA 审批结果通知'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000243 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_RESULT' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000244, 1, 'OA_APPROVAL_RESULT', 'Approval result', 'en-US', 'Your ${title} has been ${result}', 'Item: ${title}\nResult: ${result}\nComment: ${comment}\nDetails: ${businessUrl}', 1, 'OA approval result notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000244 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_RESULT' AND locale = 'en-US'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000245, 1, 'OA_APPROVAL_CC', '审批抄送', 'zh-CN', '${applicant}的${title}已抄送给您', '申请人：${applicant}\n审批事项：${title}\n查看详情：${businessUrl}', 1, 'M0-6 种子（V13 接管）：OA 审批抄送通知'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000245 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_CC' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000246, 1, 'OA_APPROVAL_CC', 'Approval CC', 'en-US', 'You have been CC''d on ${title} from ${applicant}', 'Applicant: ${applicant}\nItem: ${title}\nDetails: ${businessUrl}', 1, 'OA approval CC notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000246 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_CC' AND locale = 'en-US'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000247, 1, 'OA_APPROVAL_URGE', '审批催办', 'zh-CN', '您有一条待审批被催办：${title}', '审批事项：${title}\n催办人：${urger}\n催办说明：${comment}\n处理入口：${businessUrl}', 1, 'M0-6 种子（V13 接管）：OA 审批催办通知'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000247 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_URGE' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000248, 1, 'OA_APPROVAL_URGE', 'Approval reminder', 'en-US', 'You have a pending approval that was urged: ${title}', 'Item: ${title}\nUrged by: ${urger}\nMessage: ${comment}\nOpen: ${businessUrl}', 1, 'OA approval urge notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000248 OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_URGE' AND locale = 'en-US'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000249, 1, 'OA_LEAVE_BALANCE', '假期额度提醒', 'zh-CN', '假期额度提醒：${leaveType}', '假期类型：${leaveType}\n当前额度：${balance}\n变动说明：${action}', 1, 'M0-6 种子（V13 接管）：OA 假期额度提醒'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000249 OR (tenant_id = 1 AND template_code = 'OA_LEAVE_BALANCE' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000250, 1, 'OA_LEAVE_BALANCE', 'Leave balance', 'en-US', 'Leave balance update: ${leaveType}', 'Leave type: ${leaveType}\nCurrent balance: ${balance}\nChange: ${action}', 1, 'OA leave balance notice (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000250 OR (tenant_id = 1 AND template_code = 'OA_LEAVE_BALANCE' AND locale = 'en-US'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000251, 1, 'OA_TRIP_REPORT_REMINDER', '出差报告未交提醒', 'zh-CN', '${destination}出差报告提交提醒', '申请人：${applicant}\n出差目的地：${destination}\n出差结束日期：${endDate}\n报告状态：待提交\n提交入口：${businessUrl}', 1, 'M1B-2b 种子（V13 接管）：OA 出差报告未交提醒'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000251 OR (tenant_id = 1 AND template_code = 'OA_TRIP_REPORT_REMINDER' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000252, 1, 'OA_TRIP_REPORT_REMINDER', 'Trip report reminder', 'en-US', 'Trip report reminder for ${destination}', 'Applicant: ${applicant}\nDestination: ${destination}\nTrip end date: ${endDate}\nReport status: not submitted\nSubmit at: ${businessUrl}', 1, 'OA trip report reminder (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000252 OR (tenant_id = 1 AND template_code = 'OA_TRIP_REPORT_REMINDER' AND locale = 'en-US'));

-- ---------------------------------------------------------------------
-- ERP 报表计划执行通知模板（中英各一份，与 V14 迁移同口径）
-- ---------------------------------------------------------------------
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000261, 1, 'ERP_REPORT_SCHEDULE_RUN', '报表计划已执行', 'zh-CN', '报表计划已执行：${scheduleName}', '计划编号：${scheduleNo}\n报表：${reportName}（${reportNo}）\n执行时间：${runTime}\n请登录 ERP 报表中心查看结果。', 1, 'ERP 报表计划执行通知：变量 scheduleNo / scheduleName / reportNo / reportName / runTime'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000261 OR (tenant_id = 1 AND template_code = 'ERP_REPORT_SCHEDULE_RUN' AND locale = 'zh-CN'));
INSERT INTO msg_template (id, tenant_id, template_code, template_name, locale, title_template, content_template, status, remark)
SELECT 900000000000000262, 1, 'ERP_REPORT_SCHEDULE_RUN', 'Report schedule executed', 'en-US', 'Report schedule executed: ${scheduleName}', 'Schedule: ${scheduleNo}\nReport: ${reportName} (${reportNo})\nExecuted at: ${runTime}\nOpen the ERP report center to view the result.', 1, 'ERP report schedule notification (en)'
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM msg_template WHERE id = 900000000000000262 OR (tenant_id = 1 AND template_code = 'ERP_REPORT_SCHEDULE_RUN' AND locale = 'en-US'));

-- ---------------------------------------------------------------------
-- 5. 操作审计日志表（whale-spring-boot-starter @AuditLog 切面采集，
--    结构与 bluewhale_auth.audit_log 一致；模板增删改与投递重试均写入）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
    id             BIGINT        NOT NULL               COMMENT '主键ID（雪花算法）',
    trace_id       VARCHAR(64)   DEFAULT NULL           COMMENT '链路追踪ID（跨服务调用串联）',
    user_id        BIGINT        DEFAULT NULL           COMMENT '操作用户ID（匿名访问为 NULL）',
    tenant_id      BIGINT        DEFAULT NULL           COMMENT '租户ID（网关可信注入）',
    username       VARCHAR(64)   DEFAULT NULL           COMMENT '操作用户名（冗余存储，用户删除后仍可追溯）',
    module         VARCHAR(64)   DEFAULT NULL           COMMENT '业务模块，如 whale-message',
    operation      VARCHAR(128)  DEFAULT NULL           COMMENT '操作描述',
    operate_type   VARCHAR(32)   DEFAULT NULL           COMMENT '操作类型：CREATE/UPDATE/DELETE/QUERY/OTHER 等',
    method         VARCHAR(255)  DEFAULT NULL           COMMENT '请求方法（全限定类名.方法名）',
    request_uri    VARCHAR(255)  DEFAULT NULL           COMMENT '请求URI',
    http_method    VARCHAR(16)   DEFAULT NULL           COMMENT 'HTTP 方法：GET/POST/PUT/DELETE',
    target_type    VARCHAR(64)   DEFAULT NULL           COMMENT '操作对象类型，如 msg_template / msg_record',
    target_id      VARCHAR(64)   DEFAULT NULL           COMMENT '操作对象ID',
    request_params TEXT          NULL                   COMMENT '请求参数（JSON，敏感字段已脱敏）',
    result_body    TEXT          NULL                   COMMENT '返回体（JSON，脱敏 + 截断）',
    response_code  INT           DEFAULT NULL           COMMENT '响应状态码',
    biz_status     TINYINT       NOT NULL DEFAULT 1     COMMENT '业务结果：1 成功 / 0 失败',
    error_msg      VARCHAR(512)  DEFAULT NULL           COMMENT '失败原因（异常类名 + 消息，已脱敏）',
    ip             VARCHAR(64)   DEFAULT NULL           COMMENT '操作IP地址（兼容 IPv6）',
    user_agent     VARCHAR(512)  DEFAULT NULL           COMMENT '用户代理（浏览器/客户端标识）',
    cost_ms        BIGINT        DEFAULT NULL           COMMENT '接口耗时（毫秒）',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间（即操作发生时间）',
    PRIMARY KEY (id),
    KEY idx_trace_id (trace_id),
    KEY idx_user_id (user_id),
    KEY idx_module (module),
    KEY idx_operate_type (operate_type),
    KEY idx_biz_status (biz_status),
    KEY idx_tenant_time (tenant_id, create_time),
    KEY idx_create_time (create_time)
) COMMENT='操作审计日志表';

-- ---------------------------------------------------------------------
-- 6. 后端接口日志表（whale-spring-boot-starter ApiLogFilter 采集，
--    结构与 bluewhale_auth.api_log 一致）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_log (
    id             BIGINT        NOT NULL               COMMENT '主键ID（雪花算法）',
    trace_id       VARCHAR(64)   DEFAULT NULL           COMMENT '链路追踪ID（跨服务调用串联）',
    user_id        BIGINT        DEFAULT NULL           COMMENT '操作用户ID（匿名访问为 NULL）',
    username       VARCHAR(64)   DEFAULT NULL           COMMENT '操作用户名',
    tenant_id      BIGINT        DEFAULT NULL           COMMENT '租户ID（网关可信注入）',
    module         VARCHAR(64)   DEFAULT NULL           COMMENT '业务模块，如 whale-message',
    request_uri    VARCHAR(255)  DEFAULT NULL           COMMENT '请求URI',
    http_method    VARCHAR(16)   DEFAULT NULL           COMMENT 'HTTP 方法：GET/POST/PUT/DELETE',
    query_string   VARCHAR(1024) DEFAULT NULL           COMMENT '查询串（敏感字段已脱敏）',
    request_params TEXT          NULL                   COMMENT '请求体（JSON，敏感字段已脱敏）',
    response_body  TEXT          NULL                   COMMENT '响应体（JSON，敏感字段已脱敏，超限截断）',
    response_code  INT           DEFAULT NULL           COMMENT '响应状态码（HTTP 状态）',
    biz_status     TINYINT       NOT NULL DEFAULT 1     COMMENT '业务结果：1 成功 / 0 失败',
    error_msg      VARCHAR(512)  DEFAULT NULL           COMMENT '失败原因（异常类名 + 消息）',
    ip             VARCHAR(64)   DEFAULT NULL           COMMENT '调用方IP（兼容 IPv6）',
    user_agent     VARCHAR(512)  DEFAULT NULL           COMMENT '用户代理（浏览器/客户端标识）',
    cost_ms        BIGINT        DEFAULT NULL           COMMENT '接口耗时（毫秒）',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    KEY idx_trace_id (trace_id),
    KEY idx_create_time (create_time),
    KEY idx_user_id (user_id),
    KEY idx_tenant_create (tenant_id, create_time),
    KEY idx_biz_status (biz_status)
) COMMENT='后端接口日志表';

-- ---------------------------------------------------------------------
-- 7. 消息归档水位（按租户单行，主键即 tenant_id；归档只导出不删除）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS msg_archive_watermark (
    id               BIGINT        NOT NULL                COMMENT '主键，即租户ID',
    last_create_time DATETIME      DEFAULT NULL            COMMENT '已归档最后一条消息的 create_time',
    last_id          BIGINT        DEFAULT NULL            COMMENT '已归档最后一条消息的 id（同时间戳内去重）',
    update_time      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id)
) COMMENT='消息归档水位表';
