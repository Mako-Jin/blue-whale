-- =============================================================================
-- 文件        : V64__bi_pre_aggregate_menu_permission.sql
-- 说明        : whale-bi M5b 预聚合页面落地：新增预聚合查询/维护权限、
--               授权给数据开发相关角色，并下发 /bi/pre-aggregate 菜单
--
-- 号段：BI 段 2460–2519，V63 已用到 2475，本迁移取 2476（查询）与 2477（维护）。
--
-- 幂等约定（照 V58 / V62 / V63）：
--   1. 权限点判重键 perm_code，其次 id；
--   2. 角色授权判重键 role_id + permission_id；
--   3. 菜单判重键 tenant_id + path，主键 MD5(tenant:menu:bi-<slug>) 前 15 位；
--   4. 全脚本无 DROP / TRUNCATE / DELETE。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：预聚合查询（GET）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2476, 0, 'sys:bi:preagg:list', 'BI 预聚合查询', 'API',
       '/bi/v1/pre-aggregate,/bi/v1/pre-aggregate/*', 'GET', 2476, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:preagg:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2476);

-- ---------------------------------------------------------------------
-- 2. 权限点：预聚合维护（POST / PUT / DELETE）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2477, 0, 'sys:bi:preagg:manage', 'BI 预聚合维护', 'API',
       '/bi/v1/pre-aggregate', 'POST', 2477, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:preagg:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2477);

-- ---------------------------------------------------------------------
-- 3. 授权：bi_admin 与 bi_developer
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_role r
    JOIN sys_permission p ON p.deleted = 0 AND p.status = 1
    WHERE r.deleted = 0 AND r.status = 1
      AND r.role_code IN ('bi_admin', 'bi_developer')
      AND p.perm_code IN ('sys:bi:preagg:list', 'sys:bi:preagg:manage')
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 4. 菜单：平台租户 /bi/pre-aggregate（M5b 页面已落地，直接可见）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:', 'bi-pre-aggregate')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '预聚合', '/bi/pre-aggregate', 'bi/pre-aggregate', 'thunderbolt', 78, 'MENU',
       'sys:bi:preagg:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = 1 AND x.path = '/bi/pre-aggregate' AND x.deleted = 0
);

-- ---------------------------------------------------------------------
-- 5. 菜单：复制到存量业务租户（主键口径与平台一致）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:bi-', REPLACE(SUBSTRING(m.path, 5), '/', '-'))), 1, 15),
                 16, 10) AS UNSIGNED),
       t.id, 0, m.name, m.path, m.component, m.icon, m.sort, 'MENU', m.permission_code, m.visible, 1
FROM sys_tenant t
JOIN sys_menu m ON m.tenant_id = 1 AND m.deleted = 0 AND m.path = '/bi/pre-aggregate'
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x WHERE x.tenant_id = t.id AND x.path = m.path AND x.deleted = 0
  );
