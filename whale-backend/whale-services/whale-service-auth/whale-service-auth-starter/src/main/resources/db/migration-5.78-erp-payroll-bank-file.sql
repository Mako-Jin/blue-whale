-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 薪资增强（银行代发文件）权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-payroll-bank-file.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 银行代发文件为薪资批次行操作，不新增菜单。
-- 权限编号 : 已用至 592（自定义薪资项），本脚本使用 593。
-- 授权口径 : 仅导出审批通过批次的银行代发文件（含银行账号），
--            授予 tenant_admin / erp_manager / erp_hr，不授予 erp_member。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 593
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 593, 0, 'sys:erp:hr:payroll:bank:export', '银行代发文件导出', 'API', '/erp/hr/payroll/{id}/bank-file', 'GET', 593, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 593 OR perm_code = 'sys:erp:hr:payroll:bank:export');

-- ---------------------------------------------------------------------
-- 2. 授权：593
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (593) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id = 593;
-- =====================================================================
