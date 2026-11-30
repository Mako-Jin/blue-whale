-- =====================================================================
-- Wave 5.78 M2 财务扩展：资金管理（银行账户 + 资金计划 + 现金流预测）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 资金计划按「期间 + 银行账户 + 方向 + 类别」唯一，重复录入走更新，不物理删除。
-- 说明     : 现金流预测为只读汇总，不落库；数据来源为资金计划与未结应收/应付（按到期日归集）。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_fin_bank_account (
    id             BIGINT       NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id      BIGINT       NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    account_no     VARCHAR(64)  NOT NULL            COMMENT '账户编码（租户内唯一）',
    account_name   VARCHAR(128) NOT NULL            COMMENT '账户名称',
    bank_name      VARCHAR(128) NOT NULL            COMMENT '开户行',
    account_number VARCHAR(64)  NOT NULL            COMMENT '银行账号',
    currency       VARCHAR(8)   NOT NULL DEFAULT 'CNY' COMMENT '币种',
    status         VARCHAR(16)  NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark         VARCHAR(255) DEFAULT NULL        COMMENT '备注',
    create_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT      NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_bank_account (tenant_id, account_no),
    KEY idx_fin_bank_account_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='银行账户';

CREATE TABLE IF NOT EXISTS erp_fin_fund_plan (
    id           BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id    BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    period_code  VARCHAR(8)    NOT NULL            COMMENT '期间 yyyyMM',
    account_id   BIGINT        NOT NULL            COMMENT '银行账户ID',
    account_no   VARCHAR(64)   NOT NULL            COMMENT '银行账户编码快照',
    account_name VARCHAR(128)  NOT NULL            COMMENT '银行账户名称快照',
    direction    VARCHAR(8)    NOT NULL            COMMENT '方向：IN 流入 / OUT 流出',
    category     VARCHAR(16)   NOT NULL            COMMENT '类别：OPERATING 经营 / INVESTING 投资 / FINANCING 筹资',
    plan_amount  DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '计划金额',
    remark       VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted      TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_fund_plan (tenant_id, period_code, account_id, direction, category),
    KEY idx_fin_fund_plan_period (tenant_id, period_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='资金计划';
