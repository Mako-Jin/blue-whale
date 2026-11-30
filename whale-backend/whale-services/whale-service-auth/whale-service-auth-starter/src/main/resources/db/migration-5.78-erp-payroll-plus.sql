-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 薪资增强（累计预扣 + 专项附加扣除）权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-payroll-plus.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 专项附加扣除为「薪资」页内页签，不新增菜单。
-- 权限编号 : 已用至 586（班次与排班），本脚本使用 587–588。
-- 授权口径 : 查询 tenant_admin / erp_manager / erp_hr / erp_member；
--            扣除建档与启停 tenant_admin / erp_manager / erp_hr。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 587–588
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 587, 0, 'sys:erp:hr:payroll:deduction:list', '专项附加扣除查询', 'API', '/erp/hr/payroll/deduction/page', 'GET', 587, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 587 OR perm_code = 'sys:erp:hr:payroll:deduction:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 588, 0, 'sys:erp:hr:payroll:deduction:edit', '专项附加扣除维护', 'API', '/erp/hr/payroll/deduction,/erp/hr/payroll/deduction/{id}/status', 'POST', 588, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 588 OR perm_code = 'sys:erp:hr:payroll:deduction:edit');

-- ---------------------------------------------------------------------
-- 2. 只读授权：587
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (587) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：588
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (588) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 587 AND 588;
-- =====================================================================
