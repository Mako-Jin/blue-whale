-- =============================================================================
-- 文件        : V52__map_permission_bootstrap.sql
-- 说明        : 地图权限点纳入 Flyway，修复全新库缺权限、供应商管理码撞号问题
--
-- 背景：
--   地图 M0/M1 权限（2110–2115）历史上由非 Flyway 的
--   migration-5.91-map-m0.sql / migration-5.92-map-fence.sql 手工执行。
--   全新库只跑 Flyway 时缺少 sys:map:geo:query（2110）与
--   sys:map:provider:view（2113），导致管理页与解析接口 403；
--   同时 V51 用 2114 写入供应商管理码，与手工脚本的围栏管理码 2114 撞号：
--   先执行过 5.92 的环境里 V51 会被 NOT EXISTS 静默跳过。
--
-- 边界：
--   1. 只补地图「解析检索 + 供应商查看/管理」三枚权限，围栏/打点仍沿用历史脚本；
--   2. 2110/2113 为历史既定编号，若已被占用则保持原状不覆盖；
--   3. 供应商管理码优先占 2114，2114 已被围栏占用时退到 2116，避免同号静默跳过；
--   4. 授权按 (role_id, permission_id) 判重，可重复执行。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：解析与检索（只读外呼）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2110, 0, 'sys:map:geo:query', '地图地址解析与检索', 'API',
       '/map/geocode,/map/regeo,/map/poi/search,/map/route,/map/distance,'
       '/map/v1/geocode,/map/v1/regeo,/map/v1/poi/search,/map/v1/route,/map/v1/distance',
       'GET/POST', 2110, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2110 OR perm_code = 'sys:map:geo:query');

-- ---------------------------------------------------------------------
-- 2. 权限点：供应商查看（管理页 GET）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2113, 0, 'sys:map:provider:view', '查看地图供应商状态', 'API',
       '/map/provider/health,/map/provider/settings,'
       '/map/v1/provider/health,/map/v1/provider/settings',
       'GET', 2113, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2113 OR perm_code = 'sys:map:provider:view');

-- ---------------------------------------------------------------------
-- 3. 权限点：供应商管理（管理页 PUT）
--    优先 2114；若 2114 已被围栏管理占用，则使用 2116
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2114, 0, 'sys:map:provider:manage', '管理地图供应商配置', 'API',
       '/map/provider/settings/{provider},/map/access/settings,'
       '/map/v1/provider/settings/{provider},/map/v1/access/settings',
       'PUT', 2114, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:map:provider:manage')
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2114);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2116, 0, 'sys:map:provider:manage', '管理地图供应商配置', 'API',
       '/map/provider/settings/{provider},/map/access/settings,'
       '/map/v1/provider/settings/{provider},/map/v1/access/settings',
       'PUT', 2116, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:map:provider:manage')
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2116);

-- ---------------------------------------------------------------------
-- 4. 授权：租户管理员与系统管理员（super_admin 由内置全量权限覆盖）
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED), r.id, p.id
FROM sys_role r
JOIN sys_permission p
  ON p.perm_code IN ('sys:map:geo:query', 'sys:map:provider:view', 'sys:map:provider:manage')
 AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'system_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));
