-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资增强第一期（累计预扣法 + 专项附加扣除）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS / ALTER TABLE ADD COLUMN；
--            2) 不建物理外键，扣除按员工编号逻辑引用；
--            3) 同一员工同一扣除类型只保留一条配置。
-- 说明     : 扣除类型 CHILDREN_EDUCATION 子女教育 / CONTINUING_EDUCATION 继续教育 /
--            HOUSING_LOAN 住房贷款利息 / HOUSING_RENT 住房租金 /
--            ELDERLY_CARE 赡养老人 / INFANT_CARE 婴幼儿照护；
--            状态 ENABLED 启用 / DISABLED 停用，仅启用参与计税；
--            金额非负、类型与状态合法性由领域层校验。
--            工资条补充本月专项附加扣除与本年度累计预扣字段。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_special_deduction (
    id              BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id       BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    employee_no     VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    deduction_type  VARCHAR(32)   NOT NULL            COMMENT '扣除类型：CHILDREN_EDUCATION/CONTINUING_EDUCATION/HOUSING_LOAN/HOUSING_RENT/ELDERLY_CARE/INFANT_CARE',
    monthly_amount  DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '每月扣除金额',
    status          VARCHAR(16)   NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark          VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted         TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_special_deduction (tenant_id, employee_no, deduction_type),
    KEY idx_hr_special_deduction_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='专项附加扣除';

ALTER TABLE erp_hr_payslip
    ADD COLUMN special_deduction DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '本月专项附加扣除' AFTER housing_fund,
    ADD COLUMN cumulative_income DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '本年累计收入' AFTER net_pay,
    ADD COLUMN cumulative_taxable DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '本年累计应纳税所得额' AFTER cumulative_income,
    ADD COLUMN cumulative_tax DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '本年累计应纳税额' AFTER cumulative_taxable;
