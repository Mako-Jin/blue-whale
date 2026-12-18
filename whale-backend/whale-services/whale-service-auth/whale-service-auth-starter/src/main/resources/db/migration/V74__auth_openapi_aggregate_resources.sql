-- =============================================================================
-- 文件        : V74__auth_openapi_aggregate_resources.sql
-- 说明        : 接口资源清单增量种子：新增 auth 接口文档聚合接口（服务列表 / 按服务聚合 OpenAPI）
-- 生成器      : scripts/security/gen-resource-manifest.py --service whale-service-auth --emit-sql
-- 口径        : PERMISSION=绑定 sys:auth:resource:list；执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-service-auth:GET:/auth/v1/resource/openapi/services' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/openapi/services' AS path_pattern, '列出已登记 API 资源的服务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/openapi/{serviceName}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/openapi/{serviceName}' AS path_pattern, '查询指定服务聚合后的 OpenAPI 文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (resource_id, perm_code)
SELECT r.id, seed.perm_code
FROM (
    SELECT 'whale-service-auth:GET:/auth/v1/resource/openapi/services' AS resource_key, 'sys:auth:resource:list' AS perm_code
    UNION ALL
    SELECT 'whale-service-auth:GET:/auth/v1/resource/openapi/{serviceName}' AS resource_key, 'sys:auth:resource:list' AS perm_code
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
