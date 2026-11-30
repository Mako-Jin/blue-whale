-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资增强第四期（多币种结算）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) ALTER TABLE ADD COLUMN，仅追加列；
--            2) 不修改既有金额列，本币（CNY）为计薪与计税口径。
-- 说明     : 薪资批次记录结算币种与本币兑结算币种汇率；
--            工资条记录发放币种、汇率与实发折算金额（实发 × 汇率）；
--            默认 CNY / 1，历史数据不受影响。
-- =====================================================================

ALTER TABLE erp_hr_payroll_run
    ADD COLUMN currency VARCHAR(8) NOT NULL DEFAULT 'CNY' COMMENT '结算币种（ISO 4217 三位代码）' AFTER period,
    ADD COLUMN exchange_rate DECIMAL(18,6) NOT NULL DEFAULT 1 COMMENT '本币兑结算币种汇率' AFTER currency;

ALTER TABLE erp_hr_payslip
    ADD COLUMN currency VARCHAR(8) NOT NULL DEFAULT 'CNY' COMMENT '发放币种（ISO 4217 三位代码）' AFTER org_code,
    ADD COLUMN exchange_rate DECIMAL(18,6) NOT NULL DEFAULT 1 COMMENT '本币兑发放币种汇率' AFTER currency,
    ADD COLUMN payable_amount DECIMAL(18,2) NOT NULL DEFAULT 0 COMMENT '实发折算发放币种金额' AFTER net_pay;
