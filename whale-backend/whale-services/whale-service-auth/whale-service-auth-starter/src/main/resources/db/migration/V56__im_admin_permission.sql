-- =============================================================================
-- 文件        : V56__im_admin_permission.sql
-- 说明        : whale-im 运行记录管理权限点种子（待确认列表）
--
-- 背景：
--   whale-im 新增 GET /im/v1/agent-runs/pending（跨会话查询 WAITING_CONFIRM 运行），
--   用于管理员集中处理智能体写操作确认。接口要求 sys:im:admin，但该权限码此前
--   只在代码注解中出现，从未播种——除硬旁路的 super_admin 外一律 403。
--
-- 边界：
--   1. 权限 ID 121 接续 IM 段位 120（init.sql 约定 IM 预留 120–139），全库未占用；
--   2. 只授予 tenant_admin：待确认列表按租户隔离，平台运营不代租户审批；
--      super_admin 由系统内置全量权限覆盖；
--   3. 均为 NOT EXISTS 插入，可重复执行。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 121, 0, 'sys:im:admin', 'IM 运行记录管理（待确认列表）', 'API',
       '/im/v1/agent-runs/pending', 'GET', 121, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 121 OR perm_code = 'sys:im:admin');

-- ---------------------------------------------------------------------
-- 2. 授权：租户管理员
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
       r.id AS role_id, p.id AS permission_id
FROM sys_role r
JOIN sys_permission p ON p.perm_code = 'sys:im:admin'
     AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code = 'tenant_admin'
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));

-- =============================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE perm_code = 'sys:im:admin';
--   SELECT r.role_code, p.perm_code FROM sys_role_permission rp
--     JOIN sys_role r ON r.id = rp.role_id
--     JOIN sys_permission p ON p.id = rp.permission_id
--    WHERE p.perm_code = 'sys:im:admin';
-- =============================================================================
