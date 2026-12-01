-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资年度汇算清缴
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，汇算以员工编号逻辑引用；
--            3) 同一员工同一纳税年度只允许一条汇算记录。
-- 说明     : 汇总一个纳税年度内已确认（已审批/已发放/已结账）工资条的收入、社保公积金、
--            专项附加扣除与已预扣税额，按综合所得年度税率重算应纳税额，
--            settle_amount = 年度应纳税额 − 已预扣税额（正为应补、负为应退）；
--            状态 DRAFT 草稿 / CONFIRMED 已确认 / CANCELLED 已取消。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_annual_settlement (
    id                       BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id                BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    employee_no              VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    employee_name            VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    tax_year                 INT           NOT NULL            COMMENT '纳税年度',
    total_income             DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度综合所得（应发合计）',
    total_social_insurance   DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度社保个人部分合计',
    total_housing_fund       DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度公积金个人部分合计',
    total_special_deduction  DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度专项附加扣除合计',
    total_tax_withheld       DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度已预扣税额合计',
    annual_threshold         DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度基本减除费用（起征点×12）',
    annual_taxable           DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度应纳税所得额',
    annual_tax               DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '年度应纳税额',
    settle_amount            DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '应补（正）/应退（负）税额',
    status                   VARCHAR(16)   NOT NULL DEFAULT 'DRAFT' COMMENT '状态：DRAFT/CONFIRMED/CANCELLED',
    remark                   VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time              DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time              DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted                  TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_annual_settlement (tenant_id, employee_no, tax_year),
    KEY idx_hr_annual_settlement_year (tenant_id, tax_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='薪资年度汇算清缴';
