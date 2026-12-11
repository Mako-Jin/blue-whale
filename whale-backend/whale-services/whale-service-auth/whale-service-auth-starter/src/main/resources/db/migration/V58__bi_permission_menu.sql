-- =============================================================================
-- 文件        : V58__bi_permission_menu.sql
-- 说明        : 自建 BI 平台（whale-bi，REQ-FUNC-096）权限点、角色、菜单与网关白名单
--
-- 背景：
--   whale-bi M0 新增管理接口（网关路由 /bi/**）：
--     /bi/v1/datasource/**    数据源分页/详情/增删改/试连
--     /bi/v1/dataset/**       数据集分页/详情/增删改/validate/fields/preview
--     /bi/v1/meta             服务元信息
--   前端页面 /bi/datasource、/bi/dataset、/bi/chart、/bi/dashboard、/bi/share、
--   /bi/theme、/bi/query-log。
--
-- 幂等约定（照 V10 / V36 / V57）：
--   1. 权限点号段 2460–2474，先判 perm_code 再判 id，重复执行不报错；
--   2. 平台租户角色 26007–26010；业务租户按 MD5(tenant:role) 派生主键复制；
--   3. 菜单判重键 = (tenant_id, path)，主键 = MD5(tenant:menu:bi-<slug>) 前 15 位；
--   4. 白名单判重键 = path_pattern + http_method + scope；
--   5. 全脚本无 DROP / TRUNCATE / DELETE。
--
-- 号段登记：
--   权限 2460–2474 = BI（15 个码）
--   角色 26007 = bi_admin / 26008 = bi_developer / 26009 = bi_designer / 26010 = bi_viewer
--   白名单 5801–5802 = BI 嵌入页与开放 API
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点（判重键：perm_code，其次 id）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2460, 0, 'sys:bi:datasource:list', 'BI 数据源查询', 'API',
       '/bi/v1/datasource/page,/bi/v1/datasource/*', 'GET', 2460, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:datasource:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2460);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2461, 0, 'sys:bi:datasource:manage', 'BI 数据源维护', 'API',
       '/bi/v1/datasource,/bi/v1/datasource/*,/bi/v1/datasource/test-connection', 'POST/PUT/DELETE', 2461, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:datasource:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2461);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2462, 0, 'sys:bi:dataset:list', 'BI 数据集查询', 'API',
       '/bi/v1/dataset/page,/bi/v1/dataset/*', 'GET', 2462, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dataset:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2462);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2463, 0, 'sys:bi:dataset:manage', 'BI 数据集维护', 'API',
       '/bi/v1/dataset,/bi/v1/dataset/*,/bi/v1/dataset/validate,/bi/v1/dataset/*/fields,/bi/v1/dataset/*/preview',
       'POST/PUT/DELETE', 2463, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dataset:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2463);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2464, 0, 'sys:bi:chart:list', 'BI 图表查询', 'API',
       '/bi/v1/chart/page,/bi/v1/chart/*', 'GET', 2464, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:chart:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2464);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2465, 0, 'sys:bi:chart:manage', 'BI 图表维护', 'API',
       '/bi/v1/chart,/bi/v1/chart/*,/bi/v1/chart/*/preview-data', 'POST/PUT/DELETE', 2465, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:chart:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2465);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2466, 0, 'sys:bi:dashboard:list', 'BI 大屏查询', 'API',
       '/bi/v1/dashboard/page,/bi/v1/dashboard/*', 'GET', 2466, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dashboard:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2466);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2467, 0, 'sys:bi:dashboard:manage', 'BI 大屏维护', 'API',
       '/bi/v1/dashboard,/bi/v1/dashboard/*,/bi/v1/dashboard/*/save-layout', 'POST/PUT/DELETE', 2467, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dashboard:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2467);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2468, 0, 'sys:bi:dashboard:publish', 'BI 大屏发布与回滚', 'API',
       '/bi/v1/dashboard/*/publish,/bi/v1/dashboard/*/rollback,/bi/v1/dashboard/*/versions', 'POST', 2468, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dashboard:publish' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2468);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2469, 0, 'sys:bi:dashboard:share', 'BI 分享与嵌入', 'API',
       '/bi/v1/share,/bi/v1/share/*,/bi/v1/share/*/ticket', 'POST/PUT/DELETE', 2469, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:dashboard:share' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2469);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2470, 0, 'sys:bi:theme:manage', 'BI 主题维护', 'API',
       '/bi/v1/theme,/bi/v1/theme/*', 'POST/PUT/DELETE', 2470, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:theme:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2470);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2471, 0, 'sys:bi:openapp:manage', 'BI 开放应用维护', 'API',
       '/bi/v1/open-app,/bi/v1/open-app/*', 'POST/PUT/DELETE', 2471, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:openapp:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2471);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2472, 0, 'sys:bi:querylog:list', 'BI 查询审计查询', 'API',
       '/bi/v1/query-log/page,/bi/v1/query-log/*', 'GET', 2472, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:querylog:list' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2472);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2473, 0, 'sys:bi:extract:manage', 'BI 抽取任务维护', 'API',
       '/bi/v1/extract,/bi/v1/extract/*', 'POST/PUT/DELETE', 2473, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:extract:manage' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2473);

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2474, 0, 'sys:bi:data:export', 'BI 数据导出', 'API',
       '/bi/v1/export,/bi/v1/export/*', 'POST', 2474, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE perm_code = 'sys:bi:data:export' AND deleted = 0)
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2474);

-- ---------------------------------------------------------------------
-- 2. 平台租户角色模板（判重键：tenant_id + role_code）
-- ---------------------------------------------------------------------
INSERT INTO sys_role (id, tenant_id, role_code, role_name, description, sort_no, status)
SELECT 26007, 1, 'bi_admin', 'BI 管理员',
       'BI 全量：数据源、数据集、图表、大屏、分享、主题、开放应用、查询审计、抽取与导出', 270, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE tenant_id = 1 AND role_code = 'bi_admin');

INSERT INTO sys_role (id, tenant_id, role_code, role_name, description, sort_no, status)
SELECT 26008, 1, 'bi_developer', 'BI 数据开发',
       'BI 数据开发：数据集 SQL 与字段管理、图表维护、大屏查看、查询审计查看', 271, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE tenant_id = 1 AND role_code = 'bi_developer');

INSERT INTO sys_role (id, tenant_id, role_code, role_name, description, sort_no, status)
SELECT 26009, 1, 'bi_designer', 'BI 设计者',
       'BI 设计者：数据集只读、图表维护、大屏全量（含发布与分享）、主题维护', 272, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE tenant_id = 1 AND role_code = 'bi_designer');

INSERT INTO sys_role (id, tenant_id, role_code, role_name, description, sort_no, status)
SELECT 26010, 1, 'bi_viewer', 'BI 查看者',
       'BI 查看者：只看数据集、图表与已发布大屏', 273, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_role WHERE tenant_id = 1 AND role_code = 'bi_viewer');

-- ---------------------------------------------------------------------
-- 3. 复制 BI 角色到存量业务租户（主键 = MD5(tenant:role) 前 15 位）
-- ---------------------------------------------------------------------
INSERT INTO sys_role (id, tenant_id, role_code, role_name, description, sort_no, status)
SELECT src.id, src.tenant_id, src.role_code, src.role_name, src.description, src.sort_no, 1
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':', x.role_code)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           t.id AS tenant_id, x.role_code AS role_code, x.role_name AS role_name,
           x.description AS description, x.sort_no AS sort_no
    FROM sys_tenant t
    CROSS JOIN (
        SELECT 'bi_admin' AS role_code, 'BI 管理员' AS role_name,
               'BI 全量：数据源、数据集、图表、大屏、分享、主题、开放应用、查询审计、抽取与导出' AS description,
               270 AS sort_no
        FROM DUAL
        UNION ALL SELECT 'bi_developer', 'BI 数据开发',
               'BI 数据开发：数据集 SQL 与字段管理、图表维护、大屏查看、查询审计查看', 271
        FROM DUAL
        UNION ALL SELECT 'bi_designer', 'BI 设计者',
               'BI 设计者：数据集只读、图表维护、大屏全量（含发布与分享）、主题维护', 272
        FROM DUAL
        UNION ALL SELECT 'bi_viewer', 'BI 查看者',
               'BI 查看者：只看数据集、图表与已发布大屏', 273
        FROM DUAL
    ) x
    WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role tgt
    WHERE tgt.id = src.id OR (tgt.tenant_id = src.tenant_id AND tgt.role_code = src.role_code)
);

-- ---------------------------------------------------------------------
-- 4. 授权（按 role_code 覆盖平台与业务租户内同名角色，判重键 role_id + permission_id）
--    4.1 bi_admin = 全部 sys:bi:*
--    4.2 bi_developer = 数据集 list/manage + 图表 list/manage + 大屏 list + 审计 list
--    4.3 bi_designer = 数据集 list + 图表 list/manage + 大屏 list/manage/publish/share + 主题
--    4.4 bi_viewer = 数据集 list + 图表 list + 大屏 list
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_role r
    JOIN sys_permission p ON p.deleted = 0 AND p.status = 1
    WHERE r.deleted = 0 AND r.status = 1
      AND ( (r.role_code = 'bi_admin' AND p.perm_code LIKE 'sys:bi:%')
         OR (r.role_code = 'bi_developer' AND p.perm_code IN (
                 'sys:bi:dataset:list', 'sys:bi:dataset:manage',
                 'sys:bi:chart:list', 'sys:bi:chart:manage',
                 'sys:bi:dashboard:list',
                 'sys:bi:querylog:list'))
         OR (r.role_code = 'bi_designer' AND p.perm_code IN (
                 'sys:bi:dataset:list',
                 'sys:bi:chart:list', 'sys:bi:chart:manage',
                 'sys:bi:dashboard:list', 'sys:bi:dashboard:manage',
                 'sys:bi:dashboard:publish', 'sys:bi:dashboard:share',
                 'sys:bi:theme:manage'))
         OR (r.role_code = 'bi_viewer' AND p.perm_code IN (
                 'sys:bi:dataset:list',
                 'sys:bi:chart:list',
                 'sys:bi:dashboard:list')) )
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 5. 菜单：平台租户 7 个页面（判重键 tenant_id + path）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(1, ':menu:', m.slug)), 1, 15), 16, 10) AS UNSIGNED),
       1, 0, m.name, m.path, m.component, m.icon, m.sort, 'MENU', m.perm_code, m.visible, 1
FROM (
    SELECT 'bi-datasource' AS slug, '数据源' AS name, '/bi/datasource' AS path,
           'bi/datasource' AS component, 'database' AS icon, 70 AS sort,
           'sys:bi:datasource:list' AS perm_code, 1 AS visible
    FROM DUAL
    UNION ALL SELECT 'bi-dataset', '数据集', '/bi/dataset', 'bi/dataset', 'table', 71,
           'sys:bi:dataset:list', 1 FROM DUAL
    -- M1–M4 页面尚未实现，先隐藏菜单；权限点保留，页面落地后把 visible 置 1
    UNION ALL SELECT 'bi-chart', '图表库', '/bi/chart', 'bi/chart', 'bar-chart', 72,
           'sys:bi:chart:list', 0 FROM DUAL
    UNION ALL SELECT 'bi-dashboard', '大屏看板', '/bi/dashboard', 'bi/dashboard', 'dashboard', 73,
           'sys:bi:dashboard:list', 0 FROM DUAL
    UNION ALL SELECT 'bi-share', '分享与开放', '/bi/share', 'bi/share', 'share', 74,
           'sys:bi:dashboard:share', 0 FROM DUAL
    UNION ALL SELECT 'bi-theme', '主题', '/bi/theme', 'bi/theme', 'palette', 75,
           'sys:bi:theme:manage', 0 FROM DUAL
    UNION ALL SELECT 'bi-query-log', '查询审计', '/bi/query-log', 'bi/query-log', 'file-search', 76,
           'sys:bi:querylog:list', 0 FROM DUAL
) m
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu x WHERE x.tenant_id = 1 AND x.path = m.path AND x.deleted = 0
);

-- ---------------------------------------------------------------------
-- 6. 菜单：复制到存量业务租户（主键口径与平台一致：MD5(tenant:menu:bi-<slug>)）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:bi-', REPLACE(SUBSTRING(m.path, 5), '/', '-'))), 1, 15),
                 16, 10) AS UNSIGNED),
       t.id, 0, m.name, m.path, m.component, m.icon, m.sort, 'MENU', m.permission_code, m.visible, 1
FROM sys_tenant t
JOIN sys_menu m ON m.tenant_id = 1 AND m.deleted = 0 AND m.path LIKE '/bi/%'
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x WHERE x.tenant_id = t.id AND x.path = m.path AND x.deleted = 0
  );

-- ---------------------------------------------------------------------
-- 7. 网关白名单：嵌入页与开放 API 免 JWT（鉴权在应用内：票据 / AppKey HMAC）
--    判重键：path_pattern + http_method + scope
-- ---------------------------------------------------------------------
INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, source, remark, status, sort_no)
SELECT 5801, '/bi/embed/**', '*', 'PLATFORM', 'MIGRATION',
       'BI 嵌入页（一次性票据/匿名签名由应用内校验）', 1, 104
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/bi/embed/**' AND http_method = '*' AND scope = 'PLATFORM');

INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, source, remark, status, sort_no)
SELECT 5802, '/bi/open/**', '*', 'PLATFORM', 'MIGRATION',
       'BI 开放 API（AppKey + HMAC 签名 + nonce 时间窗由应用内校验）', 1, 105
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/bi/open/**' AND http_method = '*' AND scope = 'PLATFORM');
