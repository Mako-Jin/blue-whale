-- =============================================================================
-- 文件        : V85__overview_sdk_resources.sql
-- 说明        : 概览 SDK（whale-overview-sdk）端点资源补齐：30 个宿主服务的
--               GET {base-path} 与 GET {base-path}/nodes 共 60 条接口资源
-- 背景        : OverviewController 由 SDK 统一提供、路径取各服务 whale.overview.base-path；
--               perm_scan 未按宿主归属该 SDK 控制器，资源清单缺这两类端点。资源驱动判权开启后
--               启动上报会以 source=REPORT / access_mode=UNGOVERNED 落库，快照命中即 fail-closed 403。
-- 口径        : 两个端点均不挂 @RequirePermission：GET {base-path} 的权限由控制器内按
--               provider.permissionCode() 动态判定（无码或已登录即可），GET {base-path}/nodes
--               仅返回节点清单；资源层统一登记 AUTHENTICATED（仅要求登录），具体权限仍由
--               控制器按各服务 provider 口径把守。visibility=INTERNAL。
-- 幂等        : 先按 resource_key 幂等 INSERT 缺失行，再把既有上报生成的 UNGOVERNED 行升级为
--               AUTHENTICATED / source=MANIFEST；执行期 MAX(id)+ROW_NUMBER() 取号。
-- =============================================================================

-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, seed.parent_key, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-agent:GET:/agent/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-monitor' AS service_name, 'GET' AS http_method, '/monitor/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-monitor' AS service_name, 'GET' AS http_method, '/monitor/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-music' AS service_name, 'GET' AS http_method, '/music/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-music' AS service_name, 'GET' AS http_method, '/music/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-party' AS service_name, 'GET' AS http_method, '/party/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-party' AS service_name, 'GET' AS http_method, '/party/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/overview' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-video' AS service_name, 'GET' AS http_method, '/video/overview' AS path_pattern, '查询概览快照' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/overview/nodes' AS resource_key, 'API' AS resource_type, NULL AS parent_key, 'whale-video' AS service_name, 'GET' AS http_method, '/video/overview/nodes' AS path_pattern, '列出本服务全部概览节点' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

-- 既有环境启动上报（source=REPORT）会把未登记端点落成 UNGOVERNED；升级为与清单一致的治理状态
UPDATE sys_resource
SET access_mode = 'AUTHENTICATED', source = 'MANIFEST'
WHERE access_mode = 'UNGOVERNED'
  AND resource_key IN (
    'whale-agent:GET:/agent/overview',
    'whale-agent:GET:/agent/overview/nodes',
    'whale-archive:GET:/archive/overview',
    'whale-archive:GET:/archive/overview/nodes',
    'whale-contract:GET:/contract/overview',
    'whale-contract:GET:/contract/overview/nodes',
    'whale-crm:GET:/crm/overview',
    'whale-crm:GET:/crm/overview/nodes',
    'whale-doc:GET:/doc/overview',
    'whale-doc:GET:/doc/overview/nodes',
    'whale-erp:GET:/erp/overview',
    'whale-erp:GET:/erp/overview/nodes',
    'whale-forum:GET:/forum/overview',
    'whale-forum:GET:/forum/overview/nodes',
    'whale-iot:GET:/iot/overview',
    'whale-iot:GET:/iot/overview/nodes',
    'whale-lms:GET:/lms/overview',
    'whale-lms:GET:/lms/overview/nodes',
    'whale-mall:GET:/mall/overview',
    'whale-mall:GET:/mall/overview/nodes',
    'whale-mes:GET:/mes/overview',
    'whale-mes:GET:/mes/overview/nodes',
    'whale-monitor:GET:/monitor/overview',
    'whale-monitor:GET:/monitor/overview/nodes',
    'whale-music:GET:/music/overview',
    'whale-music:GET:/music/overview/nodes',
    'whale-oa:GET:/oa/overview',
    'whale-oa:GET:/oa/overview/nodes',
    'whale-ops-audit:GET:/audit/overview',
    'whale-ops-audit:GET:/audit/overview/nodes',
    'whale-party:GET:/party/overview',
    'whale-party:GET:/party/overview/nodes',
    'whale-pdm:GET:/pdm/overview',
    'whale-pdm:GET:/pdm/overview/nodes',
    'whale-pm:GET:/pm/overview',
    'whale-pm:GET:/pm/overview/nodes',
    'whale-service-auth:GET:/auth/overview',
    'whale-service-auth:GET:/auth/overview/nodes',
    'whale-service-file:GET:/file/overview',
    'whale-service-file:GET:/file/overview/nodes',
    'whale-service-form:GET:/form/overview',
    'whale-service-form:GET:/form/overview/nodes',
    'whale-service-im:GET:/im/overview',
    'whale-service-im:GET:/im/overview/nodes',
    'whale-service-job:GET:/job/overview',
    'whale-service-job:GET:/job/overview/nodes',
    'whale-service-mail:GET:/mail/overview',
    'whale-service-mail:GET:/mail/overview/nodes',
    'whale-service-map:GET:/map/overview',
    'whale-service-map:GET:/map/overview/nodes',
    'whale-service-message:GET:/message/overview',
    'whale-service-message:GET:/message/overview/nodes',
    'whale-service-pay:GET:/pay/overview',
    'whale-service-pay:GET:/pay/overview/nodes',
    'whale-service-workflow:GET:/workflow/overview',
    'whale-service-workflow:GET:/workflow/overview/nodes',
    'whale-twin:GET:/twin/overview',
    'whale-twin:GET:/twin/overview/nodes',
    'whale-video:GET:/video/overview',
    'whale-video:GET:/video/overview/nodes'
);

