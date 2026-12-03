-- =============================================================================
-- 文件        : V51__map_provider_settings.sql
-- 说明        : 地图供应商配置与 IP 白名单管理权限点、菜单种子
--
-- 背景：
--   whale-map 新增管理接口：
--     GET/PUT /map/v1/provider/settings[/{provider}]  供应商 Key / 基址 / 月度配额
--     GET/PUT /map/v1/access/settings                调用方 IP 白名单
--   GET 复用既有只读码 sys:map:provider:view（2113）；
--   PUT 动作新增 sys:map:provider:manage（2114）。
--
-- 边界：
--   1. 权限 ID 2114 接续地图段 2110–2113，全库未占用；
--   2. 配置是平台级共享资源，管理码授予 tenant_admin 与 system_admin，
--      与既有地图运维码的口径一致（super_admin 由内置全量权限覆盖）；
--   3. 菜单判重键 = (tenant_id, path)，主键 MD5 派生，可重复执行；
--   4. 存量业务租户复制平台菜单；新租户由开通流程复制平台模板。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：供应商配置与白名单保存
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2114, 0, 'sys:map:provider:manage', '管理地图供应商配置', 'API',
       '/map/provider/settings/{provider},/map/access/settings', 'PUT', 2114, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2114 OR perm_code = 'sys:map:provider:manage');

-- ---------------------------------------------------------------------
-- 2. 授权：租户管理员与系统管理员
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED), r.id, p.id
FROM sys_role r
JOIN sys_permission p ON p.perm_code = 'sys:map:provider:manage' AND p.deleted = 0 AND p.status = 1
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
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:map-provider')), 1, 15), 16, 10) AS UNSIGNED),
       1,
       COALESCE((SELECT id FROM sys_menu
                 WHERE tenant_id = 1 AND path = '/system' AND menu_type = 'DIR' AND deleted = 0
                 LIMIT 1), 0),
       '地图供应商配置', '/system/map-provider', 'map/provider/index', 'environment', 20,
       'MENU', 'sys:map:provider:view', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu WHERE tenant_id = 1 AND path = '/system/map-provider' AND deleted = 0
);

-- ---------------------------------------------------------------------
-- 4. 菜单：存量业务租户复制
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:map-provider')), 1, 15), 16, 10) AS UNSIGNED),
       t.id,
       COALESCE(sysdir.id, 0), '地图供应商配置', '/system/map-provider',
       'map/provider/index', 'environment', 20,
       'MENU', 'sys:map:provider:view', 1, 1
FROM sys_tenant t
LEFT JOIN sys_menu sysdir ON sysdir.tenant_id = t.id AND sysdir.path = '/system'
     AND sysdir.menu_type = 'DIR' AND sysdir.deleted = 0
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x
      WHERE x.tenant_id = t.id AND x.path = '/system/map-provider' AND x.deleted = 0
  );
