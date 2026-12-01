-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 绩效增强（360 评估与权重汇总）权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-performance-360.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 360 汇总为绩效周期详情内的按钮，不新增菜单；
--            录入考核与调整评估人权重复用既有 appraise 权限。
-- 权限编号 : 已用至 597（岗位维护），本脚本使用 598。
-- 授权口径 : tenant_admin / erp_manager / erp_hr；不授予只读角色 erp_member。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 598
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 598, 0, 'sys:erp:hr:performance:compute', '绩效结果汇总', 'API', '/erp/hr/performance/{id}/compute', 'POST', 598, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 598 OR perm_code = 'sys:erp:hr:performance:compute');

-- ---------------------------------------------------------------------
-- 2. 授权：598
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (598) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id = 598;
-- =====================================================================
