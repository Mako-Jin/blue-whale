-- =====================================================================
-- Wave 5.78 M2 财务扩展：票据管理（应收/应付票据台账）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 票号在租户内唯一；票据只做状态流转，不做物理删除。
-- 说明     : 票据状态 HOLDING 持有 → ENDORSED 背书 / DISCOUNTED 贴现 / SETTLED 兑付，
--            仅持有态允许流转；到期日不得早于出票日，由应用层校验。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_fin_note (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    note_no           VARCHAR(64)   NOT NULL            COMMENT '票据号码（租户内唯一）',
    note_type         VARCHAR(16)   NOT NULL            COMMENT '票据类型：RECEIVABLE 应收票据 / PAYABLE 应付票据',
    counterparty_name VARCHAR(128)  NOT NULL            COMMENT '往来方名称',
    bank_name         VARCHAR(128)  NOT NULL            COMMENT '承兑行',
    face_amount       DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '票面金额',
    issue_date        DATE          NOT NULL            COMMENT '出票日',
    due_date          DATE          NOT NULL            COMMENT '到期日',
    status            VARCHAR(16)   NOT NULL DEFAULT 'HOLDING' COMMENT '状态：HOLDING 持有 / ENDORSED 背书 / DISCOUNTED 贴现 / SETTLED 兑付',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_note (tenant_id, note_no),
    KEY idx_fin_note_due (tenant_id, due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='票据台账';
