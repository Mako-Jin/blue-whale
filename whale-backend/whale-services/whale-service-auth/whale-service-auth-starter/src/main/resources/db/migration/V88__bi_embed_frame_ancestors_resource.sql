-- =============================================================================
-- 文件        : V88__bi_embed_frame_ancestors_resource.sql
-- 说明        : 登记 BI 嵌入页 frame-ancestors 策略接口资源（WHITELIST）
-- 背景        : /bi/embed/{code} 的 CSP frame-ancestors 原为 Nginx 静态 `*`，
--               现由 Nginx auth_request 子请求按分享域名白名单动态下发：
--               GET /bi/open/v1/embed/frame-ancestors（原始页面 URI 经
--               X-Bi-Original-Uri 传入）。该接口在网关「/bi/open/**」白名单层
--               已跳过 JWT，与 embed/{code}/data、open/v1/query 同属 WHITELIST；
--               但资源驱动判权按资源注册表 fail-closed，清单缺行会 403。
--               V77 生成的 whale-bi 清单不含此新端点，故在此补登记并保持幂等。
-- 口径        : access_mode=WHITELIST（网关白名单跳过登录态，策略与取数层自行校验）；
--               执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, seed.parent_key, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-bi:GET:/bi/open/v1/embed/frame-ancestors' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/open/v1/embed/frame-ancestors' AS path_pattern, '嵌入页 frame-ancestors 策略（Nginx 子请求）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);
