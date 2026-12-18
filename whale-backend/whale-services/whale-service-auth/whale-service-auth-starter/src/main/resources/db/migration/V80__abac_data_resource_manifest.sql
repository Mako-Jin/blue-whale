-- =============================================================================
-- 文件        : V80__abac_data_resource_manifest.sql
-- 说明        : 接口资源清单种子（构建期清单，类 Swagger 的资源注册表）
-- 生成器      : scripts/security/gen-resource-manifest.py --emit-sql
-- 口径        : API: PERMISSION=绑定权限码 / AUTHENTICATED=仅需登录 / WHITELIST=网关白名单 /
--               INTERNAL=内网令牌；DATA_OBJECT/FIELD: ABAC=数据策略治理；
--               执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, seed.parent_key, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'data:crm:customer' AS resource_key, 'DATA_OBJECT' AS resource_type, NULL AS parent_key, 'whale-crm' AS service_name, NULL AS http_method, NULL AS path_pattern, '客户档案' AS resource_name, 'ABAC' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'data:crm:customer:taxNo' AS resource_key, 'FIELD' AS resource_type, 'data:crm:customer' AS parent_key, 'whale-crm' AS service_name, NULL AS http_method, NULL AS path_pattern, '税号' AS resource_name, 'ABAC' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);
