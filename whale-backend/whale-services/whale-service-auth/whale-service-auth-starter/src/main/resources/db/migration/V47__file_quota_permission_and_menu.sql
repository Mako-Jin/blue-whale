-- =============================================================================
-- 文件        : V47__file_quota_permission_and_menu.sql
-- 说明        : 多维配额用量视图与租户配额设置的权限点、菜单种子
--
-- 背景：
--   whale-file 的 GET /file/v1/quota 扩展为个人/租户/桶三维；新增
--   GET /file/v1/quota/buckets（按桶用量，租户管理员视图）。批次 7 的
--   「多维配额用量查询接口与租户管理员视图」需要一个只读权限码，
--   与「管理全租户文件」的 sys:file:manage（id 280）区分开。
--
-- 边界：
--   1. sys:file:quota:list 授予 tenant_admin 与 system_admin（只读）；
--      sys:file:quota:manage 是平台超管动作（可改任意租户的配额），
--      不授予租户管理员，super_admin 由系统内置全量权限覆盖；
--   2. 权限 ID 2424/2425 接续 V40 的 2423，全库未占用；
--   3. 菜单判重键 = (tenant_id, path)，主键 MD5 派生，可重复执行；
--   4. 存量业务租户复制平台菜单；新租户由开通流程复制平台模板。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2424, 0, 'sys:file:quota:list', '配额用量查询', 'API', '/file/quota/buckets', 'GET', 2424, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2424 OR perm_code = 'sys:file:quota:list');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2425, 0, 'sys:file:quota:manage', '租户配额设置', 'API', '/file/quota/settings', 'PUT', 2425, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2425 OR perm_code = 'sys:file:quota:manage');

-- ---------------------------------------------------------------------
-- 2. 授权：只读码给租户管理员与系统管理员；管理码不给租户管理员
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED), r.id, p.id
FROM sys_role r
JOIN sys_permission p ON p.perm_code = 'sys:file:quota:list' AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'system_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));

-- ---------------------------------------------------------------------
-- 3. 菜单：平台租户
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:file-quota')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '配额用量', '/system/file-quota', 'file/quota/index', 'dashboard', 101,
       'MENU', 'sys:file:quota:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu
    WHERE tenant_id = 1 AND path = '/system/file-quota' AND deleted = 0);

-- ---------------------------------------------------------------------
-- 4. 菜单：存量业务租户复制
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:file-quota')), 1, 15), 16, 10) AS UNSIGNED),
       t.id, 0, m.name, m.path, m.component, m.icon, m.sort,
       m.menu_type, m.permission_code, m.visible, m.status
FROM sys_tenant t
JOIN sys_menu m ON m.tenant_id = 1 AND m.path = '/system/file-quota' AND m.menu_type = 'MENU' AND m.deleted = 0
WHERE t.id <> 1 AND t.deleted = 0
  AND NOT EXISTS (SELECT 1 FROM sys_menu x WHERE x.tenant_id = t.id AND x.path = m.path AND x.deleted = 0);

-- =============================================================================
-- 完成。校验建议：
--   SELECT id, perm_code FROM sys_permission WHERE perm_code LIKE 'sys:file:quota:%';
--   SELECT tenant_id, path, component FROM sys_menu WHERE path = '/system/file-quota';
-- =============================================================================
