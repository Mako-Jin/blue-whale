-- =============================================================================
-- 文件        : V57__farm_permission_menu.sql
-- 说明        : 南郊农庄（whale-farm）管理端权限点与菜单种子
--
-- 背景：
--   whale-farm 新增管理接口：
--     GET    /farm/v1/admin/crops                 作物目录查询
--     POST   /farm/v1/admin/crops                 新增作物
--     PUT    /farm/v1/admin/crops/{id}            编辑作物
--     POST   /farm/v1/admin/crops/{id}/enabled    上下架
--     DELETE /farm/v1/admin/crops/{id}            逻辑删除
--   管理页路径 /farm/crops，组件标识 farm/crops。
--
-- 边界：
--   1. 权限 ID 2450/2451 接续既有号段，先判 perm_code 再判 ID，可重复执行；
--   2. 作物目录为平台级共享资源，管理码授予 tenant_admin 与 system_admin；
--   3. 菜单判重键 = (tenant_id, path)，主键 MD5 派生；
--   4. 存量业务租户复制平台菜单；新租户由开通流程复制平台模板。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：查看作物目录
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2450, 0, 'sys:farm:crop:view', '查看农庄作物目录', 'API',
       '/farm/admin/crops,/farm/v1/admin/crops', 'GET', 2450, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:farm:crop:view' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2450);

-- ---------------------------------------------------------------------
-- 2. 权限点：管理作物目录（新增 / 编辑 / 上下架 / 删除）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2451, 0, 'sys:farm:crop:manage', '管理农庄作物目录', 'API',
       '/farm/admin/crops,/farm/v1/admin/crops,/farm/admin/crops/{id},/farm/v1/admin/crops/{id}',
       'POST/PUT/DELETE', 2451, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:farm:crop:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2451);

-- ---------------------------------------------------------------------
-- 3. 菜单：平台租户 /farm/crops
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:farm-crops')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '农庄作物', '/farm/crops', 'farm/crops', 'experiment', 60,
       'MENU', 'sys:farm:crop:view', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu WHERE tenant_id = 1 AND path = '/farm/crops' AND deleted = 0
);

-- ---------------------------------------------------------------------
-- 4. 菜单：存量业务租户复制
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:farm-crops')), 1, 15), 16, 10) AS UNSIGNED),
       t.id, 0, '农庄作物', '/farm/crops', 'farm/crops', 'experiment', 60,
       'MENU', 'sys:farm:crop:view', 1, 1
FROM sys_tenant t
WHERE t.id <> 1 AND t.deleted = 0
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x
      WHERE x.tenant_id = t.id AND x.path = '/farm/crops' AND x.deleted = 0
  );

-- ---------------------------------------------------------------------
-- 5. 授权：租户管理员与系统管理员（按 perm_code，可重复执行）
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED), r.id, p.id
FROM sys_role r
JOIN sys_permission p
  ON p.perm_code IN ('sys:farm:crop:view', 'sys:farm:crop:manage')
 AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'system_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));
