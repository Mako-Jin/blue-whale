-- =============================================================================
-- 文件        : V71__api_resource_menu.sql
-- 说明        : 管理端「接口资源」菜单种子（/system/api-resource，权限码 sys:auth:resource:list）
--
-- 边界：
--   - 菜单判重键 = (tenant_id, path)，主键 MD5 派生，可重复执行；
--   - 平台租户（id=1）与存量业务租户各插入一份（V19/V21 模式）；
--   - 前端 dynamicRoutes 组件契约键为 system/api-resource。
-- =============================================================================

INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5('menu:api-resource'), 1, 15), 16, 10) AS UNSIGNED),
       1,
       COALESCE((SELECT id FROM sys_menu
                 WHERE tenant_id = 1 AND path = '/system' AND menu_type = 'DIR' AND deleted = 0
                 LIMIT 1), 0),
       '接口资源', '/system/api-resource', 'system/api-resource/index', 'api', 20,
       'MENU', 'sys:auth:resource:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu WHERE tenant_id = 1 AND path = '/system/api-resource' AND deleted = 0
);

INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:api-resource')), 1, 15), 16, 10) AS UNSIGNED),
       t.id, COALESCE(sysdir.id, 0), '接口资源', '/system/api-resource',
       'system/api-resource/index', 'api', 20,
       'MENU', 'sys:auth:resource:list', 1, 1
FROM sys_tenant t
LEFT JOIN sys_menu sysdir ON sysdir.tenant_id = t.id AND sysdir.path = '/system'
     AND sysdir.menu_type = 'DIR' AND sysdir.deleted = 0
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x
      WHERE x.tenant_id = t.id AND x.path = '/system/api-resource' AND x.deleted = 0
  );
