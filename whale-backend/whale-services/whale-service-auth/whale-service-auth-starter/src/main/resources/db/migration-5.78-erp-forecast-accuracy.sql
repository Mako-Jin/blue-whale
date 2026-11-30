-- =====================================================================
-- Wave 5.78 M3 剩余：ERP 预测准确率回算权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-forecast-accuracy.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 按期间回算需求预测准确率，取该期间最新已发布版本预测数量
--            对比实际发货出库数量，只读查询、不落表。
-- 权限编号 : 已用至 558（MRP 计划订单转单），本脚本使用 559；560–569 预留。
-- 角色     : 沿用 25113 erp_mfg，不新增角色。
-- 授权口径 : tenant_admin / erp_manager / erp_mfg / erp_member 均授予（只读）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 预测准确率回算权限 559
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 559, 0, 'sys:erp:forecast:accuracy', '预测准确率回算', 'API', '/erp/mfg/forecast/accuracy', 'GET', 559, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 559 OR perm_code = 'sys:erp:forecast:accuracy');

-- ---------------------------------------------------------------------
-- 2. 授权：tenant_admin / erp_manager / erp_mfg / erp_member：559
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id = 559 AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_mfg', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id = 559;
-- =====================================================================
