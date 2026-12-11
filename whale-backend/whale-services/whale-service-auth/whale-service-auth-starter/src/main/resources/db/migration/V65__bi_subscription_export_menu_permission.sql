-- =============================================================================
-- 文件        : V65__bi_subscription_export_menu_permission.sql
-- 说明        : whale-bi M5b-2 订阅推送与导出落地：新增订阅查询/维护与数据导出权限、
--               授权给数据相关角色，并下发 /bi/subscription 与 /bi/export 菜单
--
-- 号段：BI 段 2460–2519，V64 已用到 2477，本迁移取 2478（订阅查询）与 2479（订阅维护）；
--       数据导出沿用 V58 已登记的 sys:bi:data:export（2474，路径 /bi/v1/export），
--       本迁移只补角色授权与菜单，不重复建权限点。
--
-- 幂等约定（照 V58 / V63 / V64）：
--   1. 权限点判重键 perm_code，其次 id；
--   2. 角色授权判重键 role_id + permission_id；
--   3. 菜单判重键 tenant_id + path，主键 MD5(tenant:menu:bi-<slug>) 前 15 位；
--   4. 全脚本无 DROP / TRUNCATE / DELETE。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：订阅查询（GET）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2478, 0, 'sys:bi:subscription:list', 'BI 订阅查询', 'API',
       '/bi/v1/subscription,/bi/v1/subscription/*', 'GET', 2478, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:subscription:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2478);

-- ---------------------------------------------------------------------
-- 2. 权限点：订阅维护（POST / PUT / DELETE / 手动推送）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2479, 0, 'sys:bi:subscription:manage', 'BI 订阅维护', 'API',
       '/bi/v1/subscription', 'POST', 2479, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:subscription:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2479);

-- ---------------------------------------------------------------------
-- 3. 数据导出权限：沿用 V58 的 sys:bi:data:export（2474），此处不再插入，
--    仅在下方的角色授权里按 perm_code 引用。
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 4. 授权：bi_admin / bi_developer / bi_designer
--    导出同时授予 bi_viewer（业务看数人需要带走明细），订阅只给维护角色。
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_role r
    JOIN sys_permission p ON p.deleted = 0 AND p.status = 1
    WHERE r.deleted = 0 AND r.status = 1
      AND (
          (r.role_code IN ('bi_admin', 'bi_developer', 'bi_designer')
              AND p.perm_code IN ('sys:bi:subscription:list', 'sys:bi:subscription:manage',
                                  'sys:bi:data:export'))
          OR (r.role_code = 'bi_viewer' AND p.perm_code = 'sys:bi:data:export')
      )
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 5. 菜单：平台租户 /bi/subscription 与 /bi/export
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:', 'bi-subscription')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '订阅推送', '/bi/subscription', 'bi/subscription', 'bell', 79, 'MENU',
       'sys:bi:subscription:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = 1 AND x.path = '/bi/subscription' AND x.deleted = 0
);

INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:', 'bi-export')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '数据导出', '/bi/export', 'bi/export', 'download', 80, 'MENU',
       'sys:bi:data:export', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = 1 AND x.path = '/bi/export' AND x.deleted = 0
);

-- ---------------------------------------------------------------------
-- 6. 菜单：复制到存量业务租户（主键口径与平台一致）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:bi-', REPLACE(SUBSTRING(m.path, 5), '/', '-'))), 1, 15),
                 16, 10) AS UNSIGNED),
       t.id, 0, m.name, m.path, m.component, m.icon, m.sort, 'MENU', m.permission_code, m.visible, 1
FROM sys_tenant t
JOIN sys_menu m ON m.tenant_id = 1 AND m.deleted = 0 AND m.path IN ('/bi/subscription', '/bi/export')
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x WHERE x.tenant_id = t.id AND x.path = m.path AND x.deleted = 0
  );
