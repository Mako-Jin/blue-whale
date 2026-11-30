-- =====================================================================
-- Wave 5.78 M2 财务扩展：ERP 成本核算权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-cost.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 成本归集、按完工数量分摊与标准成本差异。
-- 权限编号 : 已用至 566（固定资产），本脚本使用 567–569；570 起预留。
-- 授权口径 : 查询与分摊结果 tenant_admin / erp_manager / erp_finance / erp_member；
--            归集录入 / 运行分摊 tenant_admin / erp_manager / erp_finance。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 567–569
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 567, 0, 'sys:erp:cost:list', '成本核算查询', 'API', '/erp/finance/cost/collection/page', 'GET', 567, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 567 OR perm_code = 'sys:erp:cost:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 568, 0, 'sys:erp:cost:collect', '成本归集录入', 'API', '/erp/finance/cost/collection', 'POST', 568, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 568 OR perm_code = 'sys:erp:cost:collect');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 569, 0, 'sys:erp:cost:allocate', '成本分摊运行', 'API', '/erp/finance/cost/allocation/run', 'POST', 569, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 569 OR perm_code = 'sys:erp:cost:allocate');

-- ---------------------------------------------------------------------
-- 2. 只读授权：567
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id = 567 AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：568–569
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (568, 569) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 567 AND 569;
-- =====================================================================
