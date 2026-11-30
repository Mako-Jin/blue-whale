-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资增强第五期（银行代发文件）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) ALTER TABLE ADD COLUMN，仅追加列；
--            2) 不建物理外键；历史数据默认空字符串（视为未维护）。
-- 说明     : 员工档案追加开户银行与银行账号，供薪资批次导出银行代发文件使用；
--            账号仅允许数字（8–32 位），由领域层校验，库层保持字符串存储以保留前导零。
-- =====================================================================

ALTER TABLE erp_hr_employee
    ADD COLUMN bank_name VARCHAR(128) NOT NULL DEFAULT '' COMMENT '开户银行' AFTER user_id,
    ADD COLUMN bank_account VARCHAR(64) NOT NULL DEFAULT '' COMMENT '银行账号' AFTER bank_name;
