-- =====================================================================
-- Wave 5.78 M2 财务扩展：ERP 固定资产权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-asset.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 固定资产卡片、折旧计提与处置（附自动凭证）。
-- 权限编号 : 已用至 561（库存批次追溯），本脚本使用 562–566；567–569 预留。
-- 授权口径 : 查询 tenant_admin / erp_manager / erp_finance / erp_member；
--            建卡 / 修改 / 折旧 / 处置 tenant_admin / erp_manager / erp_finance。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 562–566
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 562, 0, 'sys:erp:asset:list', '固定资产查询', 'API', '/erp/finance/asset/page', 'GET', 562, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 562 OR perm_code = 'sys:erp:asset:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 563, 0, 'sys:erp:asset:add', '固定资产建卡', 'API', '/erp/finance/asset', 'POST', 563, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 563 OR perm_code = 'sys:erp:asset:add');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 564, 0, 'sys:erp:asset:edit', '固定资产修改', 'API', '/erp/finance/asset/{id}', 'PUT', 564, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 564 OR perm_code = 'sys:erp:asset:edit');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 565, 0, 'sys:erp:asset:depreciate', '固定资产折旧计提', 'API', '/erp/finance/asset/depreciate', 'POST', 565, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 565 OR perm_code = 'sys:erp:asset:depreciate');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 566, 0, 'sys:erp:asset:dispose', '固定资产处置', 'API', '/erp/finance/asset/{id}/dispose', 'POST', 566, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 566 OR perm_code = 'sys:erp:asset:dispose');

-- ---------------------------------------------------------------------
-- 2. 只读授权：562
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id = 562 AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：563–566
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (563, 564, 565, 566) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_finance')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 562 AND 566;
-- =====================================================================
