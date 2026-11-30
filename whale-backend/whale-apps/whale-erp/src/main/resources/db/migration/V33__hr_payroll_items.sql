-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资增强第三期（自定义薪资项）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS / ALTER TABLE ADD COLUMN；
--            2) 不建物理外键，工资条明细按工资条主键逻辑引用；
--            3) 薪资项编码租户内唯一，同一工资条同一薪资项仅一条明细。
-- 说明     : 薪资项类型 EARNING 收入项（计入应发与计税） / DEDUCTION 扣减项（税前扣减，
--            抵减应发与计税）；仅启用薪资项参与计薪；工资条保存薪资项快照与合计。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_payroll_item (
    id          BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id   BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    item_code   VARCHAR(32)   NOT NULL            COMMENT '薪资项编码（租户内唯一，大写字母/数字/下划线）',
    item_name   VARCHAR(64)   NOT NULL            COMMENT '薪资项名称',
    item_type   VARCHAR(16)   NOT NULL            COMMENT '类型：EARNING 收入项 / DEDUCTION 扣减项',
    amount      DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '默认金额',
    status      VARCHAR(16)   NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark      VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted     TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_payroll_item_code (tenant_id, item_code),
    KEY idx_hr_payroll_item_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='自定义薪资项';

CREATE TABLE IF NOT EXISTS erp_hr_payslip_item (
    id          BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id   BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    payslip_id  BIGINT        NOT NULL            COMMENT '工资条主键',
    item_code   VARCHAR(32)   NOT NULL            COMMENT '薪资项编码快照',
    item_name   VARCHAR(64)   NOT NULL            COMMENT '薪资项名称快照',
    item_type   VARCHAR(16)   NOT NULL            COMMENT '类型：EARNING / DEDUCTION',
    amount      DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '金额快照',
    create_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted     TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_payslip_item (tenant_id, payslip_id, item_code),
    KEY idx_hr_payslip_item_payslip (payslip_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='工资条薪资项明细';

ALTER TABLE erp_hr_payslip
    ADD COLUMN other_earning DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '其他收入（自定义收入项合计）' AFTER absence_deduction,
    ADD COLUMN other_deduction DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '其他扣减（自定义扣减项合计）' AFTER other_earning;
