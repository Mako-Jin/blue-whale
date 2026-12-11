-- =============================================================================
-- 文件        : V63__bi_extract_menu_permission.sql
-- 说明        : whale-bi M5 抽取与对账页面落地：新增抽取任务查询权限、
--               授权给数据开发相关角色，并下发 /bi/extract 菜单
--
-- 背景：
--   V58 已登记 sys:bi:extract:manage（2473，维护类），但抽取任务列表/运行记录/
--   对账记录走 GET 查询，需要独立的 list 权限点。号段 2475 接在 BI 段 2460–2474
--   之后（BI 段已用满，本迁移把 BI 段上限扩展到 2475 并同步权限校验脚本）。
--
-- 幂等约定（照 V58 / V62）：
--   1. 权限点判重键 perm_code，其次 id；
--   2. 角色授权判重键 role_id + permission_id；
--   3. 菜单判重键 tenant_id + path，主键 MD5(tenant:menu:bi-<slug>) 前 15 位；
--   4. 全脚本无 DROP / TRUNCATE / DELETE。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点：抽取任务查询（GET）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2475, 0, 'sys:bi:extract:list', 'BI 抽取任务查询', 'API',
       '/bi/v1/extract,/bi/v1/extract/*', 'GET', 2475, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:extract:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2475);

-- ---------------------------------------------------------------------
-- 2. 授权：bi_admin 与 bi_developer（覆盖平台与业务租户同名角色）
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
      AND p.perm_code = 'sys:bi:extract:list'
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 3. 菜单：平台租户 /bi/extract（M5 页面已落地，直接可见）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:', 'bi-extract')), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, '抽取任务', '/bi/extract', 'bi/extract', 'sync', 77, 'MENU',
       'sys:bi:extract:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = 1 AND x.path = '/bi/extract' AND x.deleted = 0
);

-- ---------------------------------------------------------------------
-- 4. 菜单：复制到存量业务租户（主键口径与平台一致）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:bi-', REPLACE(SUBSTRING(m.path, 5), '/', '-'))), 1, 15),
                 16, 10) AS UNSIGNED),
       t.id, 0, m.name, m.path, m.component, m.icon, m.sort, 'MENU', m.permission_code, m.visible, 1
FROM sys_tenant t
JOIN sys_menu m ON m.tenant_id = 1 AND m.deleted = 0 AND m.path = '/bi/extract'
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x WHERE x.tenant_id = t.id AND x.path = m.path AND x.deleted = 0
  );
