-- =====================================================================
-- BlueWhale ERP - V48 M5 计量增强：量具借还
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.7
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) 借还单号租户内唯一；同量具同时只允许一条未归还记录，
--               由应用层校验（MySQL 无法对部分行建唯一键）。
-- 取舍     : 借用人暂为文本，不关联员工档案；不做借还审批流。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_tool_loan (
    id                    BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id             BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    loan_no               VARCHAR(64)   NOT NULL            COMMENT '借还单号（租户内唯一）',
    tool_no               VARCHAR(64)   NOT NULL            COMMENT '量具编号',
    borrower              VARCHAR(64)   NOT NULL            COMMENT '借用人',
    loan_date             DATE          NOT NULL            COMMENT '借出日期',
    expected_return_date  DATE          DEFAULT NULL        COMMENT '预计归还日期',
    actual_return_date    DATE          DEFAULT NULL        COMMENT '实际归还日期',
    status                VARCHAR(16)   NOT NULL DEFAULT 'LOANED' COMMENT '借还状态：LOANED/RETURNED',
    remark                VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time           DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted               TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_qc_tool_loan_no (tenant_id, loan_no),
    KEY idx_qc_tool_loan_tool (tenant_id, tool_no, status),
    KEY idx_qc_tool_loan_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='量具借还记录';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'erp_qc_tool_loan';
--   SHOW INDEX FROM erp_qc_tool_loan;
-- =====================================================================
