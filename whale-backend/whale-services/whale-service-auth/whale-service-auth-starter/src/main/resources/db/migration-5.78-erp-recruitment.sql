-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：ERP 招聘与入职权限增量迁移（幂等）
-- =====================================================================
-- 适用库   : bluewhale_auth
-- 执行方式 : mysql -u<user> -p bluewhale_auth < migration-5.78-erp-recruitment.sql
-- 幂等说明 : 权限与授权均为 NOT EXISTS 幂等插入，可重复执行；
--            不修改/删除任何既有数据。
-- 背景     : 候选人建档/面试/Offer 与接受后一键入职，挂在「组织与员工」页内。
-- 权限编号 : 已用至 581（劳动合同），本脚本使用 582–584。
-- 授权口径 : 查询 tenant_admin / erp_manager / erp_hr / erp_member；
--            建档、面试、Offer 与入职 tenant_admin / erp_manager / erp_hr。
-- 菜单     : 招聘为「组织与员工」页内页签，不新增菜单。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 权限定义 582–584
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 582, 0, 'sys:erp:hr:recruit:list', '招聘候选人查询', 'API', '/erp/hr/recruit/candidate/page,/erp/hr/recruit/candidate/{id}', 'GET', 582, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 582 OR perm_code = 'sys:erp:hr:recruit:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 583, 0, 'sys:erp:hr:recruit:edit', '招聘流程维护', 'API', '/erp/hr/recruit/candidate,/erp/hr/recruit/candidate/{id}/status,/erp/hr/recruit/candidate/{id}/interview,/erp/hr/recruit/candidate/{id}/offer,/erp/hr/recruit/offer/{id}/send,/erp/hr/recruit/offer/{id}/accept,/erp/hr/recruit/offer/{id}/reject', 'POST', 583, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 583 OR perm_code = 'sys:erp:hr:recruit:edit');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 584, 0, 'sys:erp:hr:recruit:hire', '招聘入职办理', 'API', '/erp/hr/recruit/offer/{id}/hire', 'POST', 584, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 584 OR perm_code = 'sys:erp:hr:recruit:hire');

-- ---------------------------------------------------------------------
-- 2. 只读授权：582
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (582) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr', 'erp_member')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- ---------------------------------------------------------------------
-- 3. 写操作授权：583–584
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id, r.id AS role_id, p.id AS permission_id FROM sys_role r JOIN sys_permission p ON p.id IN (583, 584) AND p.deleted = 0 AND p.status = 1 WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'erp_manager', 'erp_hr')) src
WHERE NOT EXISTS (SELECT 1 FROM sys_role_permission tgt WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id));

-- =====================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE id BETWEEN 582 AND 584;
-- =====================================================================
