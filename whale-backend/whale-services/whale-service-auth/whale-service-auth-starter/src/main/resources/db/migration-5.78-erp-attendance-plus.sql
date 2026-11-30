-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 考勤增强（班次与排班）权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-attendance-plus.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 班次与排班为「考勤」页内页签，不新增菜单。
-- 权限编号 : 已用至 584（招聘与入职），本脚本使用 585–586。
-- 授权口径 : 查询 tenant_admin / erp_manager / erp_hr / erp_member；
--            班次建档/启停与排班登记 tenant_admin / erp_manager / erp_hr。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 585–586
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 585, 0, 'sys:erp:hr:shift:list', '考勤班次与排班查询', 'API', '/erp/hr/attendance/shift/page,/erp/hr/attendance/schedule/page', 'GET', 585, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 585 OR perm_code = 'sys:erp:hr:shift:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 586, 0, 'sys:erp:hr:shift:edit', '考勤班次与排班维护', 'API', '/erp/hr/attendance/shift,/erp/hr/attendance/shift/{id}/status,/erp/hr/attendance/schedule', 'POST', 586, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 586 OR perm_code = 'sys:erp:hr:shift:edit');

-- ---------------------------------------------------------------------
-- 2. 只读授权：585
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (585) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：586
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (586) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 585 AND 586;
-- =====================================================================
