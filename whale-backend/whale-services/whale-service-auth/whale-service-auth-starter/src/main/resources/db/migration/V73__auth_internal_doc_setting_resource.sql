-- =============================================================================
-- 文件        : V73__auth_internal_doc_setting_resource.sql
-- 说明        : 接口资源清单增量种子：新增 auth 内网文档模式查询接口（供各服务裁剪 /v3/api-docs）
-- 生成器      : scripts/security/gen-resource-manifest.py --service whale-service-auth --emit-sql
-- 口径        : INTERNAL=内网令牌；执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-service-auth:GET:/auth/v1/internal/resource/doc-setting' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/resource/doc-setting' AS path_pattern, '查询接口文档两态设置' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);
