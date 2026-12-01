-- =====================================================================
-- BlueWhale ERP - V63 M6 预警增强：预警转计划建议
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.14
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止破坏性语句（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) 同一预警事件只允许一条未取消（非 CANCELLED）的计划建议，由应用层校验；
--            5) 计划建议状态 DRAFT → CONFIRMED / CANCELLED，确认与取消仅限草稿。
-- 说明     : 计划建议由预警事件触发，按规则类型映射计划类型，content 取事件建议或类型默认文案。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_bi_alert_plan (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    plan_no           VARCHAR(64)   NOT NULL            COMMENT '计划建议编号（租户内唯一）',
    event_id          BIGINT        NOT NULL            COMMENT '来源预警事件ID',
    event_no          VARCHAR(64)   NOT NULL            COMMENT '来源预警事件编号快照',
    rule_type         VARCHAR(24)   NOT NULL            COMMENT '规则类型快照',
    plan_type         VARCHAR(24)   NOT NULL            COMMENT '计划类型：REPLENISH/COLLECTION/QUALITY_ACTION/BUDGET_CONTROL/OTHER',
    object_key        VARCHAR(128)  NOT NULL            COMMENT '预警对象键快照',
    content           VARCHAR(512)  NOT NULL            COMMENT '计划建议内容',
    status            VARCHAR(16)   NOT NULL DEFAULT 'DRAFT' COMMENT '状态：DRAFT/CONFIRMED/CANCELLED',
    created_by        VARCHAR(64)   NOT NULL DEFAULT '' COMMENT '创建人',
    confirmed_by      VARCHAR(64)   DEFAULT NULL        COMMENT '确认人',
    confirmed_at      DATETIME      DEFAULT NULL        COMMENT '确认时间',
    cancelled_by      VARCHAR(64)   DEFAULT NULL        COMMENT '取消人',
    cancelled_at      DATETIME      DEFAULT NULL        COMMENT '取消时间',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_alert_plan_no (tenant_id, plan_no),
    KEY idx_bi_alert_plan_event (tenant_id, event_id),
    KEY idx_bi_alert_plan_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='预警计划建议';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_bi_alert_plan;
--   SHOW INDEX FROM erp_bi_alert_plan;
-- =====================================================================
