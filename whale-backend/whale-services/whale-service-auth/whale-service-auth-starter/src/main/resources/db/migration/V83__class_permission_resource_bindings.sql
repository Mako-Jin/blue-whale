-- =============================================================================
-- 文件        : V83__class_permission_resource_bindings.sql
-- 说明        : 类级 @RequirePermission 端点资源治理补齐（whale-service-im / whale-agent）
-- 口径        : 运行期 RequirePermissionInterceptor 在方法级注解缺失时回落类级注解；
--               既有清单扫描仅识别方法级注解，这些端点被登记为 AUTHENTICATED，
--               资源驱动判权下会以 mismatch fail-closed 403。本迁移将其改为 PERMISSION
--               并绑定类级权限码，与注解路径语义一致；幂等可重复执行。
-- =============================================================================

UPDATE sys_resource
SET access_mode = 'PERMISSION'
WHERE resource_key IN (
    'whale-agent:POST:/agent/v1/ops/{confirmationId}/confirm',
    'whale-agent:POST:/agent/v1/ops/{confirmationId}/reject',
    'whale-agent:POST:/agent/v1/tools/data-query',
    'whale-agent:POST:/agent/v1/tools/doc-read',
    'whale-agent:POST:/agent/v1/tools/fact-get',
    'whale-agent:POST:/agent/v1/tools/iot-device-history',
    'whale-agent:POST:/agent/v1/tools/iot-device-state',
    'whale-agent:POST:/agent/v1/tools/knowledge-search',
    'whale-agent:POST:/agent/v1/tools/platform-op',
    'whale-agent:POST:/agent/v1/tools/twin-scene-overview',
    'whale-service-im:DELETE:/im/v1/conversations/{id}',
    'whale-service-im:DELETE:/im/v1/conversations/{id}/members/{userId}',
    'whale-service-im:GET:/im/v1/agent-runs',
    'whale-service-im:GET:/im/v1/agent-runs/by-message/{messageId}',
    'whale-service-im:GET:/im/v1/agent-runs/{id}',
    'whale-service-im:GET:/im/v1/conversations',
    'whale-service-im:GET:/im/v1/conversations/{id}/members',
    'whale-service-im:GET:/im/v1/conversations/{id}/messages',
    'whale-service-im:POST:/im/v1/agent-runs/{id}/confirm',
    'whale-service-im:POST:/im/v1/agent-runs/{id}/feedback',
    'whale-service-im:POST:/im/v1/conversations',
    'whale-service-im:POST:/im/v1/conversations/bot',
    'whale-service-im:POST:/im/v1/conversations/bot/{botId}',
    'whale-service-im:POST:/im/v1/conversations/{id}/bot',
    'whale-service-im:POST:/im/v1/conversations/{id}/members',
    'whale-service-im:POST:/im/v1/conversations/{id}/messages',
    'whale-service-im:POST:/im/v1/conversations/{id}/messages/{messageId}/recall',
    'whale-service-im:POST:/im/v1/conversations/{id}/quit',
    'whale-service-im:POST:/im/v1/conversations/{id}/read',
    'whale-service-im:POST:/im/v1/conversations/{id}/transfer',
    'whale-service-im:POST:/im/v1/ws-ticket',
    'whale-service-im:PUT:/im/v1/conversations/{id}/announcement',
    'whale-service-im:PUT:/im/v1/conversations/{id}/draft',
    'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/mute',
    'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/role',
    'whale-service-im:PUT:/im/v1/conversations/{id}/profile',
    'whale-service-im:PUT:/im/v1/conversations/{id}/settings'
);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-agent:POST:/agent/v1/ops/{confirmationId}/confirm' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/ops/{confirmationId}/reject' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/data-query' AS resource_key, 'sys:ai:data:read' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/doc-read' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/fact-get' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/iot-device-history' AS resource_key, 'sys:ai:data:read' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/iot-device-state' AS resource_key, 'sys:ai:data:read' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/knowledge-search' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/platform-op' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/twin-scene-overview' AS resource_key, 'sys:ai:data:read' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:DELETE:/im/v1/conversations/{id}' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:DELETE:/im/v1/conversations/{id}/members/{userId}' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/by-message/{messageId}' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/{id}' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations/{id}/members' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations/{id}/messages' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/agent-runs/{id}/confirm' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/agent-runs/{id}/feedback' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/bot' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/bot/{botId}' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/bot' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/members' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/messages' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/messages/{messageId}/recall' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/quit' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/read' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/transfer' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/ws-ticket' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/announcement' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/draft' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/mute' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/role' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/profile' AS resource_key, 'sys:im:chat' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/settings' AS resource_key, 'sys:im:chat' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
