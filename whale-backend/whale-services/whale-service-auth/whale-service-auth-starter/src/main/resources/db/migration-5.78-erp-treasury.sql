-- =====================================================================
-- Wave 5.78 M2 财务扩展：ERP 资金管理权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-treasury.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 银行账户主数据、资金计划编制与期间现金流预测。
-- 权限编号 : 已用至 572（预算），本脚本使用 573–577；578 起预留。
-- 授权口径 : 银行账户查询、资金计划查询与现金流预测 tenant_admin / erp_manager / erp_finance / erp_member；
--            银行账户新增与启停、资金计划编制 tenant_admin / erp_manager / erp_finance。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 573–577
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 573, 0, 'sys:erp:treasury:bank:list', '银行账户查询', 'API', '/erp/finance/treasury/bank-account/page', 'GET', 573, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 573 OR perm_code = 'sys:erp:treasury:bank:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 574, 0, 'sys:erp:treasury:bank:edit', '银行账户维护', 'API', '/erp/finance/treasury/bank-account', 'POST', 574, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 574 OR perm_code = 'sys:erp:treasury:bank:edit');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 575, 0, 'sys:erp:treasury:plan:list', '资金计划查询', 'API', '/erp/finance/treasury/fund-plan/page', 'GET', 575, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 575 OR perm_code = 'sys:erp:treasury:plan:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 576, 0, 'sys:erp:treasury:plan:edit', '资金计划编制', 'API', '/erp/finance/treasury/fund-plan', 'POST', 576, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 576 OR perm_code = 'sys:erp:treasury:plan:edit');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 577, 0, 'sys:erp:treasury:cash-flow', '现金流预测', 'API', '/erp/finance/treasury/cash-flow', 'GET', 577, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 577 OR perm_code = 'sys:erp:treasury:cash-flow');

-- ---------------------------------------------------------------------
-- 2. 只读授权：573、575、577
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (573, 575, 577) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：574、576
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (574, 576) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 573 AND 577;
-- =====================================================================
