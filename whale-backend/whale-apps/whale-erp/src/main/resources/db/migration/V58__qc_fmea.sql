-- =====================================================================
-- BlueWhale ERP - V58 M5 质量增强：FMEA 失效模式与影响分析
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.20
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止破坏性语句（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) RPN = 严重度 S × 频度 O × 探测度 D，落库保存便于排序与追溯；
--            5) S/O/D 取值 1–10，由应用层校验。
-- 说明     : 按「物料 + 过程/工序 + 失效模式」登记，状态 OPEN/IN_PROGRESS/CLOSED。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_fmea (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    fmea_no           VARCHAR(32)   NOT NULL            COMMENT 'FMEA 编号（FMEA-yyyyMM-####）',
    item_code         VARCHAR(64)   NOT NULL            COMMENT '物料编码',
    item_name         VARCHAR(128)  DEFAULT NULL        COMMENT '物料名称快照',
    process_name      VARCHAR(128)  NOT NULL            COMMENT '过程/工序名称',
    failure_mode      VARCHAR(255)  NOT NULL            COMMENT '失效模式',
    failure_effect    VARCHAR(500)  DEFAULT NULL        COMMENT '失效影响',
    failure_cause     VARCHAR(500)  DEFAULT NULL        COMMENT '失效原因',
    severity          TINYINT       NOT NULL            COMMENT '严重度 S（1-10）',
    occurrence        TINYINT       NOT NULL            COMMENT '频度 O（1-10）',
    detection         TINYINT       NOT NULL            COMMENT '探测度 D（1-10）',
    rpn               INT           NOT NULL            COMMENT '风险优先数 RPN = S × O × D',
    action_plan       VARCHAR(500)  DEFAULT NULL        COMMENT '改进/预防措施',
    responsible       VARCHAR(128)  DEFAULT NULL        COMMENT '责任人',
    target_date       DATE          DEFAULT NULL        COMMENT '计划完成日期',
    status            VARCHAR(16)   NOT NULL DEFAULT 'OPEN' COMMENT '状态：OPEN / IN_PROGRESS / CLOSED',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_qc_fmea_no (tenant_id, fmea_no),
    KEY idx_qc_fmea_item (tenant_id, item_code),
    KEY idx_qc_fmea_rpn (tenant_id, rpn)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='FMEA 失效模式与影响分析';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'erp_qc_fmea';
--   SHOW INDEX FROM erp_qc_fmea;
-- =====================================================================
