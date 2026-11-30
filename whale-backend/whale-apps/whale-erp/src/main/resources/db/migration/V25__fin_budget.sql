-- =====================================================================
-- Wave 5.78 M2 财务扩展：预算编制与执行对比
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 预算按「期间 + 科目 + 部门」唯一，重复录入走更新，不物理删除。
-- 说明     : 执行对比取已记账（含已红冲）凭证分录的借方净额（借 − 贷），
--            按期间 + 科目汇总；不生成凭证，不做预算占用与强控。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_fin_budget (
    id            BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id     BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    period_code   VARCHAR(8)    NOT NULL            COMMENT '期间 yyyyMM',
    account_code  VARCHAR(64)   NOT NULL            COMMENT '科目编码',
    account_name  VARCHAR(128)  NOT NULL            COMMENT '科目名称快照',
    department    VARCHAR(64)   NOT NULL DEFAULT '' COMMENT '部门（空表示全公司）',
    budget_amount DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '预算金额',
    remark        VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted       TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_budget (tenant_id, period_code, account_code, department),
    KEY idx_fin_budget_period (tenant_id, period_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='预算编制';
