-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 劳动合同权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-contract.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 劳动合同签订/续签/终止与到期提醒，挂在「组织与员工」页内。
-- 权限编号 : 已用至 579（票据），本脚本使用 580–581；582 起预留。
-- 授权口径 : 查询 tenant_admin / erp_manager / erp_hr / erp_member；
--            录入、续签与终止 tenant_admin / erp_manager / erp_hr。
-- 菜单     : 合同为「组织与员工」页内页签，不新增菜单。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 580–581
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 580, 0, 'sys:erp:hr:contract:list', '劳动合同查询', 'API', '/erp/hr/contract/page,/erp/hr/contract/expiring', 'GET', 580, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 580 OR perm_code = 'sys:erp:hr:contract:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 581, 0, 'sys:erp:hr:contract:edit', '劳动合同维护', 'API', '/erp/hr/contract,/erp/hr/contract/{id}/renew,/erp/hr/contract/{id}/terminate', 'POST', 581, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 581 OR perm_code = 'sys:erp:hr:contract:edit');

-- ---------------------------------------------------------------------
-- 2. 只读授权：580
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (580) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：581
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (581) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 580 AND 581;
-- =====================================================================
