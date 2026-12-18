-- =============================================================================
-- 文件        : V84__auth_i18n_local_message_resources.sql
-- 说明        : 接口资源清单增量种子：auth 宿主开启的 whale-i18n-sdk 本地文案管理接口
--               （/auth/i18n/message/**，5 个端点）登记为 PERMISSION 并绑定 sys:i18n:* 权限码。
-- 口径        : SDK 控制器按显式开启宿主（whale.i18n.admin.enabled=true）归属，
--               路径占位符按宿主配置（whale.i18n.admin.path）展开；
--               PERMISSION=绑定权限码；执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-service-auth:DELETE:/auth/i18n/message/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/i18n/message/{id}' AS path_pattern, '删除国际化消息（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/i18n/message/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/i18n/message/page' AS path_pattern, '分页查询国际化消息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/i18n/message/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/i18n/message/{id}' AS path_pattern, '国际化消息详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/i18n/message' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/i18n/message' AS path_pattern, '新增国际化消息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/i18n/message/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/i18n/message/{id}' AS path_pattern, '更新国际化消息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-service-auth:DELETE:/auth/i18n/message/{id}' AS resource_key, 'sys:i18n:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/i18n/message/page' AS resource_key, 'sys:i18n:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/i18n/message/{id}' AS resource_key, 'sys:i18n:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/i18n/message' AS resource_key, 'sys:i18n:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/i18n/message/{id}' AS resource_key, 'sys:i18n:edit' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
