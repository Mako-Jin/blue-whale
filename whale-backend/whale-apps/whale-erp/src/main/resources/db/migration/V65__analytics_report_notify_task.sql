-- =====================================================================
-- BlueWhale ERP - V65 报表计划通知重试队列（M6：消息推送可靠投递）
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.24
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 一条计划执行事件对应一条通知任务；
--            4) 状态机：PENDING → SUCCESS / FAILED（重试次数耗尽即 FAILED）。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_bi_report_notify_task (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    schedule_no       VARCHAR(64)   NOT NULL            COMMENT '报表计划编号',
    schedule_name     VARCHAR(128)  DEFAULT NULL        COMMENT '报表计划名称',
    report_no         VARCHAR(64)   NOT NULL            COMMENT '报表编号',
    report_name       VARCHAR(128)  DEFAULT NULL        COMMENT '报表名称',
    channel           VARCHAR(16)   NOT NULL            COMMENT '计划渠道：INTERNAL / MESSAGE / EMAIL',
    recipients        VARCHAR(512)  DEFAULT NULL        COMMENT '接收人（逗号/分号/空白分隔）',
    run_time          DATETIME      NOT NULL            COMMENT '计划执行时间',
    status            VARCHAR(16)   NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING / SUCCESS / FAILED',
    attempt_count     INT           NOT NULL DEFAULT 0  COMMENT '已失败重试次数',
    next_retry_time   DATETIME      DEFAULT NULL        COMMENT '下次尝试时间（到期由重试任务扫描）',
    last_error        VARCHAR(512)  DEFAULT NULL        COMMENT '最近一次失败原因',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    KEY idx_bi_report_notify_due (tenant_id, status, next_retry_time),
    KEY idx_bi_report_notify_schedule (tenant_id, schedule_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='报表计划通知重试任务';

-- =====================================================================
-- 完成。校验建议：
--   SHOW TABLES LIKE 'erp_bi_report_notify_task';
-- =====================================================================
