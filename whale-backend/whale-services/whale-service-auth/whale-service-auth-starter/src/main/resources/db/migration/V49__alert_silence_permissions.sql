-- =============================================================================
-- 文件        : V49__alert_silence_permissions.sql
-- 说明        : 告警静默与告警确认的权限点种子
--
-- 背景：
--   whale-ops-alert 的静默管理（/alert/v1/silence/**）与告警确认
--   （PUT /alert/v1/record/{id}/ack）一直用独立权限码，但四个码都没有播种：
--     sys:alert:silence:list / :add / :delete、sys:alert:record:edit
--   对比之下 sys:alert:record:list、sys:alert:rule:* 早已入库。缺失的后果是
--   「看得见告警列表，却确认不了、也静默不了」——除硬旁路的 super_admin 外一律 403，
--   而且编译、启动、单测全绿，只有真人点按钮才暴露（同类事故见 check-perm-coverage.py 注释）。
--
-- 边界：
--   1. 权限 ID 2428–2431 接续 V48 的 2426/2427，全库未占用；
--   2. 授予 tenant_admin（V10 已把告警记录只读纳入其全量权限，处置属同一职责面）
--      与 system_admin（V36 已授予告警规则维护，运维需要静默与确认）；
--      super_admin 由系统内置全量权限覆盖；
--   3. 均为 NOT EXISTS 插入，可重复执行。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2428, 0, 'sys:alert:silence:list', '告警静默查询', 'API', '/alert/v1/silence/page', 'GET', 2428, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2428 OR perm_code = 'sys:alert:silence:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2429, 0, 'sys:alert:silence:add', '新增告警静默', 'API', '/alert/v1/silence', 'POST', 2429, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2429 OR perm_code = 'sys:alert:silence:add');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2430, 0, 'sys:alert:silence:delete', '解除告警静默', 'API', '/alert/v1/silence/{id}', 'DELETE', 2430, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2430 OR perm_code = 'sys:alert:silence:delete');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2431, 0, 'sys:alert:record:edit', '告警确认处置', 'API', '/alert/v1/record/{id}/ack', 'PUT', 2431, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2431 OR perm_code = 'sys:alert:record:edit');

-- ---------------------------------------------------------------------
-- 2. 授权：租户管理员 + 系统管理员
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
       r.id AS role_id, p.id AS permission_id
FROM sys_role r
JOIN sys_permission p ON p.perm_code IN ('sys:alert:silence:list', 'sys:alert:silence:add',
                                         'sys:alert:silence:delete', 'sys:alert:record:edit')
     AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'system_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));

-- =============================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE perm_code LIKE 'sys:alert:%';
--   SELECT r.role_code, p.perm_code FROM sys_role_permission rp
--     JOIN sys_role r ON r.id = rp.role_id
--     JOIN sys_permission p ON p.id = rp.permission_id
--    WHERE p.perm_code LIKE 'sys:alert:silence:%' OR p.perm_code = 'sys:alert:record:edit';
-- =============================================================================
