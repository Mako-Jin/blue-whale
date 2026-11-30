-- =====================================================================
-- Wave 5.78 M3 剩余：ERP MRP 计划订单转单权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-mrp-convert.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : MRP 计划订单支持转采购申请 / 转生产订单（同一计划订单只能转一次）。
-- 权限编号 : 已用至 557（MES 对账），本脚本使用 558；559–569 预留。
-- 角色     : 沿用 25113 erp_mfg，不新增角色。
-- 授权口径 : tenant_admin / erp_manager / erp_mfg 获得 558；
--            erp_member 不授予（转单为写操作）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. MRP 计划订单转单权限 558
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 558, 0, 'sys:erp:mrp:order:convert', 'MRP计划订单转单', 'API', '/erp/mfg/mrp/orders/{id}/convert/purchase,/erp/mfg/mrp/orders/{id}/convert/production', 'POST', 558, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 558 OR perm_code = 'sys:erp:mrp:order:convert');

-- ---------------------------------------------------------------------
-- 2. 授权：tenant_admin / erp_manager / erp_mfg：558
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id = 558 AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_mfg')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id = 558;
-- =====================================================================
