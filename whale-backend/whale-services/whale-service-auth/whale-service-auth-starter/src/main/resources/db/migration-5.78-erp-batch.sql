-- =====================================================================
-- Wave 5.78 M2 剩余：ERP 库存批次追溯权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-batch.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 库存批次登记分页与正反向追溯（收货/完工登记批次，发货按批次扣减）。
-- 权限编号 : 已用至 559（预测准确率），本脚本使用 560/561；562–569 预留。
-- 角色     : 沿用既有角色，不新增角色。
-- 授权口径 : 只读查询，tenant_admin / erp_manager / erp_mfg / erp_member 均授予。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 批次登记分页 560
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 560, 0, 'sys:erp:stock:batch:list', '库存批次查询', 'API', '/erp/scm/stock/batch/page', 'GET', 560, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 560 OR perm_code = 'sys:erp:stock:batch:list');

-- ---------------------------------------------------------------------
-- 2. 批次追溯 561
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 561, 0, 'sys:erp:stock:batch:trace', '库存批次追溯', 'API', '/erp/scm/stock/batch/{id}/trace', 'GET', 561, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 561 OR perm_code = 'sys:erp:stock:batch:trace');

-- ---------------------------------------------------------------------
-- 3. 授权：tenant_admin / erp_manager / erp_mfg / erp_member：560、561
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (560, 561) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_mfg', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id IN (560, 561);
-- =====================================================================
