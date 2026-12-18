-- =============================================================================
-- 文件        : V78__b2_4_platform_services_api_resource_manifest.sql
-- 说明        : 接口资源清单种子（构建期清单，类 Swagger 的资源注册表）
-- 生成器      : scripts/security/gen-resource-manifest.py --emit-sql
-- 口径        : PERMISSION=绑定权限码 / AUTHENTICATED=仅需登录 / WHITELIST=网关白名单 /
--               INTERNAL=内网令牌；执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-agent:DELETE:/agent/v1/conversation/{id}' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'DELETE' AS http_method, '/agent/v1/conversation/{id}' AS path_pattern, '删除会话及其消息' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/conversation/page' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/conversation/page' AS path_pattern, '我的会话分页' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/conversation/{id}/messages' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/conversation/{id}/messages' AS path_pattern, '会话消息（含引用块）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/facts' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/facts' AS path_pattern, '查询结构化事实' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/index/status' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/index/status' AS path_pattern, '查询索引状态' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/doc/page' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/knowledge/doc/page' AS path_pattern, '分页查询文档采集台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/files/page' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/knowledge/files/page' AS path_pattern, '分页查询文件采集台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/stats' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/knowledge/stats' AS path_pattern, '查询文件知识库统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/search' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'GET' AS http_method, '/agent/v1/search' AS path_pattern, '检索知识块' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/mcp' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/mcp' AS path_pattern, '处理 MCP 请求' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/chat' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/chat' AS path_pattern, '提问（SSE 流式）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/feedback' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/feedback' AS path_pattern, '回答评价' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/index/rebuild' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/index/rebuild' AS path_pattern, '触发全量重建（异步）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/rebuild' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/knowledge/doc/rebuild' AS path_pattern, '触发文档知识全量重建（异步）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/sync' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/knowledge/doc/sync' AS path_pattern, '手动触发一轮文档知识同步' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/{pageId}/reindex' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/knowledge/doc/{pageId}/reindex' AS path_pattern, '重建单个文档页面的索引' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/files/{fileId}/reindex' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/knowledge/files/{fileId}/reindex' AS path_pattern, '重建单个文件的索引' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/rebuild' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/knowledge/rebuild' AS path_pattern, '触发全量重建（异步）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/ops/{confirmationId}/confirm' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/ops/{confirmationId}/confirm' AS path_pattern, '确认并执行平台操作（一次性）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/ops/{confirmationId}/reject' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/ops/{confirmationId}/reject' AS path_pattern, '拒绝执行平台操作' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/data-query' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/data-query' AS path_pattern, '只读数据查询工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/doc-read' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/doc-read' AS path_pattern, '文档读取工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/fact-get' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/fact-get' AS path_pattern, '结构化事实查询工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/iot-device-history' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/iot-device-history' AS path_pattern, 'IoT 设备遥测历史工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/iot-device-state' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/iot-device-state' AS path_pattern, 'IoT 设备实时态工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/knowledge-search' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/knowledge-search' AS path_pattern, '知识检索工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/platform-op' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/platform-op' AS path_pattern, '创建平台操作确认令牌（Python 工具回调，不执行写操作）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/tools/twin-scene-overview' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'POST' AS http_method, '/agent/v1/tools/twin-scene-overview' AS path_pattern, '孪生场景概要工具' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:PUT:/agent/v1/knowledge/doc/{pageId}/enabled' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'PUT' AS http_method, '/agent/v1/knowledge/doc/{pageId}/enabled' AS path_pattern, '启用或停用文档知识' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-agent:PUT:/agent/v1/knowledge/files/{fileId}/enabled' AS resource_key, 'API' AS resource_type, 'whale-agent' AS service_name, 'PUT' AS http_method, '/agent/v1/knowledge/files/{fileId}/enabled' AS path_pattern, '启用或停用文件知识' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:DELETE:/archive/v1/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'DELETE' AS http_method, '/archive/v1/category/{id}' AS path_pattern, '删除门类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:DELETE:/archive/v1/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'DELETE' AS http_method, '/archive/v1/rule/{id}' AS path_pattern, '删除归档规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/internal/files/{fileId}/security' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/internal/files/{fileId}/security' AS path_pattern, '查询文件所属档案条目的密级' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/category/tree' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/category/tree' AS path_pattern, '查询门类树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/page' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/item/page' AS path_pattern, '分页查询档案条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/item/{id}' AS path_pattern, '查询条目详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}/files/{fileId}/download' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/item/{id}/files/{fileId}/download' AS path_pattern, '下载档案文件（经档案权限校验后由文件服务内网流式代理读取）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}/files/{fileId}/preview' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/item/{id}/files/{fileId}/preview' AS path_pattern, '在线预览 / 播放档案文件：透传 {@code Range} 与 {@code If-Range}，返回 200 / 206 / 416' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/ping' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/ping' AS path_pattern, '返回服务名，证明请求已到达 whale-archive' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/rule/page' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/rule/page' AS path_pattern, '分页查询归档规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/stats' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/stats' AS path_pattern, '档案统计：总量、状态分布与年度/密级/门类分布' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/sync/status' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'GET' AS http_method, '/archive/v1/sync/status' AS path_pattern, '查询同步运行状态与条目/台账统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/internal/items' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/internal/items' AS path_pattern, '业务快照入档：生成「待整理」档案条目，档号在确认归档时分配' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/internal/items/lock-reconcile' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/internal/items/lock-reconcile' AS path_pattern, '补扫当前租户已归档条目的文件锁定（修复历史上线前未锁定的快照/原件）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/category' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/v1/category' AS path_pattern, '新增门类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/item/{id}/confirm' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/v1/item/{id}/confirm' AS path_pattern, '确认归档：分配档号并置为已归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/item/{id}/destroy' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/v1/item/{id}/destroy' AS path_pattern, '销毁登记：已归档条目置为已销毁' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/rule' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/v1/rule' AS path_pattern, '新增归档规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/sync/run' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'POST' AS http_method, '/archive/v1/sync/run' AS path_pattern, '手动触发一轮档案同步' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'PUT' AS http_method, '/archive/v1/category/{id}' AS path_pattern, '修改门类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'PUT' AS http_method, '/archive/v1/item/{id}' AS path_pattern, '整理待整理条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-archive' AS service_name, 'PUT' AS http_method, '/archive/v1/rule/{id}' AS path_pattern, '修改归档规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:DELETE:/assistant/v1/definitions/{id}' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'DELETE' AS http_method, '/assistant/v1/definitions/{id}' AS path_pattern, '删除助手（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:DELETE:/assistant/v1/sessions/{id}' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'DELETE' AS http_method, '/assistant/v1/sessions/{id}' AS path_pattern, '删除会话及其消息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/page' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/definitions/page' AS path_pattern, '助手定义分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/published' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/definitions/published' AS path_pattern, '已发布助手清单（问答视角：平台工作台 / 业务内嵌入口选择助手用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/{id}' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/definitions/{id}' AS path_pattern, '助手详情（含工具白名单）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/{id}/tools' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/definitions/{id}/tools' AS path_pattern, '查看助手工具白名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/info' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/info' AS path_pattern, '服务信息快照（无需权限码，网关 JWT 鉴权已兜底）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/sessions/page' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/sessions/page' AS path_pattern, '我的会话分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/sessions/{id}/messages' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/sessions/{id}/messages' AS path_pattern, '会话消息（含引用块）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/tools' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/tools' AS path_pattern, 'whale-ai 工具注册表清单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/usage/page' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'GET' AS http_method, '/assistant/v1/usage/page' AS path_pattern, '用量分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/openapi/v1/chat' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/openapi/v1/chat' AS path_pattern, '开放问答（同步返回完整回答）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/openapi/v1/chat/stream' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/openapi/v1/chat/stream' AS path_pattern, '开放问答（SSE 流式逐帧返回，Wave 6.05）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/v1/definitions' AS path_pattern, '创建助手（草稿态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions/{id}/disable' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/v1/definitions/{id}/disable' AS path_pattern, '停用助手' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/v1/definitions/{id}/publish' AS path_pattern, '发布助手' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/sessions' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/v1/sessions' AS path_pattern, '创建会话（助手必须已发布）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/sessions/{id}/stream' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'POST' AS http_method, '/assistant/v1/sessions/{id}/stream' AS path_pattern, '流式问答（SSE）：事件序列 meta、tool（多次）、delta（多次）、done，异常下发 error' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:PUT:/assistant/v1/definitions/{id}' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'PUT' AS http_method, '/assistant/v1/definitions/{id}' AS path_pattern, '更新助手（编码不可改）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-assistant:PUT:/assistant/v1/definitions/{id}/tools' AS resource_key, 'API' AS resource_type, 'whale-assistant' AS service_name, 'PUT' AS http_method, '/assistant/v1/definitions/{id}/tools' AS path_pattern, '整表覆盖式设置工具白名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:DELETE:/config/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'DELETE' AS http_method, '/config/item/{id}' AS path_pattern, '删除配置项（逻辑删除，落 DELETE 历史）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:GET:/config/item/page' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'GET' AS http_method, '/config/item/page' AS path_pattern, '分页查询配置项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:GET:/config/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'GET' AS http_method, '/config/item/{id}' AS path_pattern, '配置项详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:GET:/config/item/{id}/history' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'GET' AS http_method, '/config/item/{id}/history' AS path_pattern, '配置项变更历史（按版本号倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:POST:/config/item' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'POST' AS http_method, '/config/item' AS path_pattern, '创建配置项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:POST:/config/item/{id}/rollback' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'POST' AS http_method, '/config/item/{id}/rollback' AS path_pattern, '回滚配置值到目标版本（产生新版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-config:PUT:/config/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-config' AS service_name, 'PUT' AS http_method, '/config/item/{id}' AS path_pattern, '更新配置项（值变更版本号 +1）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:DELETE:/contract/v1/seal/{id}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'DELETE' AS http_method, '/contract/v1/seal/{id}' AS path_pattern, '删除印章' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:DELETE:/contract/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'DELETE' AS http_method, '/contract/v1/{id}' AS path_pattern, '删除合同（仅 DRAFT，逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/internal/by-biz' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/internal/by-biz' AS path_pattern, '按弱关联业务查询合同投影' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/internal/customers/references/count' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/internal/customers/references/count' AS path_pattern, '统计客户被合同引用的行数（客户合并预览用）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/internal/seal/granted' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/internal/seal/granted' AS path_pattern, '查询用户可用印章列表' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/internal/seal/{sealId}/grant-check' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/internal/seal/{sealId}/grant-check' AS path_pattern, '校验用户对印章的授权' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/page' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/page' AS path_pattern, '分页查询合同' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/page' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/seal/page' AS path_pattern, '分页查询印章' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/seal/{id}/download' AS path_pattern, '导出印章原图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/grants' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/seal/{id}/grants' AS path_pattern, '查询印章授权记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/preview' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/seal/{id}/preview' AS path_pattern, '印章预览（低分辨率 + 半透明水印）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/sign/pending' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/sign/pending' AS path_pattern, '当前用户待签署任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/{id}' AS path_pattern, '合同详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/evidence' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/{id}/evidence' AS path_pattern, '查询证据链' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/sign/tasks' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/{id}/sign/tasks' AS path_pattern, '查询合同签署任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'GET' AS http_method, '/contract/v1/{id}/versions' AS path_pattern, '合同版本列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/internal/customers/references/rewrite' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/internal/customers/references/rewrite' AS path_pattern, '客户合并：把源客户合同引用重写到目标客户（幂等，重复执行返回 0）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/sign/callback/{provider}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/sign/callback/{provider}' AS path_pattern, '接收三方签署结果回调' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1' AS path_pattern, '新建合同（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/seal' AS path_pattern, '新建印章' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal/upload-image' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/seal/upload-image' AS path_pattern, '上传印章图片（转存 whale-file，返回文件ID）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal/{id}/grant' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/seal/{id}/grant' AS path_pattern, '新增用章授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/sign-task/{id}/refuse' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/sign-task/{id}/refuse' AS path_pattern, '拒签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/sign-task/{id}/sign' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/sign-task/{id}/sign' AS path_pattern, '本地签署' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/archive' AS path_pattern, '归档合同（仅 EFFECTIVE）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/effective' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/effective' AS path_pattern, '合同生效（仅 SIGNED）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/sign/start' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/sign/start' AS path_pattern, '发起签署' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/submit' AS path_pattern, '提交审批（启动流程实例）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/terminate' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/terminate' AS path_pattern, '终止合同' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/verify' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/verify' AS path_pattern, '验签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/versions' AS path_pattern, '基于当前版本发起修订（版本号 +1，合同回到 DRAFT）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/void' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/void' AS path_pattern, '作废合同（保留签署证据）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/withdraw' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'POST' AS http_method, '/contract/v1/{id}/withdraw' AS path_pattern, '撤回审批（仅 APPROVING）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:PUT:/contract/v1/seal/{id}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'PUT' AS http_method, '/contract/v1/seal/{id}' AS path_pattern, '更新印章' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-contract:PUT:/contract/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-contract' AS service_name, 'PUT' AS http_method, '/contract/v1/{id}' AS path_pattern, '更新合同（仅 DRAFT）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:DELETE:/farm/v1/admin/crops/{id}' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'DELETE' AS http_method, '/farm/v1/admin/crops/{id}' AS path_pattern, '逻辑删除作物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/admin/crops' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/admin/crops' AS path_pattern, '全部作物（含停用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/crops' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/crops' AS path_pattern, '已启用作物目录' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/events' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/events' AS path_pattern, '订阅当前用户的农场状态变更（SSE）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/neighbors' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/neighbors' AS path_pattern, '同租户可参观的邻居列表（排除自己，按最近活跃倒序，最多 8 个）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/players/{playerId}/state' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/players/{playerId}/state' AS path_pattern, '只读围观其他玩家的农庄' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/state' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'GET' AS http_method, '/farm/v1/state' AS path_pattern, '当前用户农场状态' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/admin/crops' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/admin/crops' AS path_pattern, '新增作物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/admin/crops/{id}/enabled' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/admin/crops/{id}/enabled' AS path_pattern, '上下架作物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/players/{playerId}/plots/{index}/steal' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/players/{playerId}/plots/{index}/steal' AS path_pattern, '偷菜（固定 1 份）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/players/{playerId}/plots/{index}/water' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/players/{playerId}/plots/{index}/water' AS path_pattern, '帮忙浇水' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/plots/{index}/harvest' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/plots/{index}/harvest' AS path_pattern, '收获' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/plots/{index}/plant' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/plots/{index}/plant' AS path_pattern, '播种' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/plots/{index}/water' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/plots/{index}/water' AS path_pattern, '浇水' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/state/import' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'POST' AS http_method, '/farm/v1/state/import' AS path_pattern, '一次性导入本地旧存档（仅空白农场可用，幂等由服务端版本与空白校验保证）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-farm:PUT:/farm/v1/admin/crops/{id}' AS resource_key, 'API' AS resource_type, 'whale-farm' AS service_name, 'PUT' AS http_method, '/farm/v1/admin/crops/{id}' AS path_pattern, '编辑作物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/admin/sensitive/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'DELETE' AS http_method, '/forum/v1/admin/sensitive/{id}' AS path_pattern, '删除词条' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/board/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'DELETE' AS http_method, '/forum/v1/board/{id}' AS path_pattern, '删除版块（软删）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'DELETE' AS http_method, '/forum/v1/follow/{targetType}/{targetId}' AS path_pattern, '取关' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/reaction/thread/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'DELETE' AS http_method, '/forum/v1/reaction/thread/{id}' AS path_pattern, '取消投花 / 取消收藏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/thread/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'DELETE' AS http_method, '/forum/v1/thread/{id}' AS path_pattern, '删除帖子（软删）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/appeal/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/admin/appeal/page' AS path_pattern, '管理端申诉工单列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/audit/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/admin/audit/page' AS path_pattern, '待审队列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/report/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/admin/report/page' AS path_pattern, '举报工单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/sensitive/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/admin/sensitive/page' AS path_pattern, '词库分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/user/{id}/ban' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/admin/user/{id}/ban' AS path_pattern, '用户当前生效处置（供主页展示「禁言中，至 X 月 X 日」）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/appeal/material/{fileId}/preview' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/appeal/material/{fileId}/preview' AS path_pattern, '申诉材料图片预览（缩略图与原图共用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/board/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/board/page' AS path_pattern, '可见版块列表（平铺，前端按 parentId 组树）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/exp/me' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/exp/me' AS path_pattern, '我的经验（总额 + 最近流水）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/follow/{targetType}/{targetId}' AS path_pattern, '当前用户对某对象的关注态（详情页 / 版块页按钮选中态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/hot' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/hot' AS path_pattern, '热榜（读快照；快照为空时实时头部兜底）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/meta' AS path_pattern, '门面信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/appeals' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/appeals' AS path_pattern, '我的申诉' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/collections' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/collections' AS path_pattern, '我的收藏（按收藏时间倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/feed' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/feed' AS path_pattern, '结契动态（关注作者 ∪ 关注版块的已发布帖，排除本人与不可见版块）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/follows' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/follows' AS path_pattern, '我的关注（按关注时间倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/posts' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/posts' AS path_pattern, '我的回复（排除所在帖子已删的楼层）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/threads' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/my/threads' AS path_pattern, '我的帖子（含审核中 / 已处置）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/profile/me' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/profile/me' AS path_pattern, '我的主页（以身份头用户为准，不接收 userId）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/profile/{userId}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/profile/{userId}' AS path_pattern, '指定用户主页（仅本服务可得的公开统计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/search' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/search' AS path_pattern, '关键词检索' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/search/status' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/search/status' AS path_pattern, '检索状态（引擎、分词长度、索引覆盖条数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/tag/list' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/tag/list' AS path_pattern, '标签聚合（按帖子数降序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/thread/page' AS path_pattern, '帖子列表（按版块分页）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/thread/{id}' AS path_pattern, '帖子详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{id}/reactions/my' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/thread/{id}/reactions/my' AS path_pattern, '当前用户对某帖的互动状态（详情页按钮选中态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{threadId}/post/page' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'GET' AS http_method, '/forum/v1/thread/{threadId}/post/page' AS path_pattern, '楼层分页（默认按楼层号升序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/appeal/{id}/handle' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/appeal/{id}/handle' AS path_pattern, '复核申诉' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/audit/pass' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/audit/pass' AS path_pattern, '审核通过' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/audit/reject' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/audit/reject' AS path_pattern, '审核驳回（意见必填）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/count/reconcile' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/count/reconcile' AS path_pattern, '计数对账（默认只报告不修，需显式 {@code fix=true} 才写回）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/notify/flush' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/notify/flush' AS path_pattern, '补偿投递待发通知（由调度任务或运维手工触发）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/post/{id}/remove' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/post/{id}/remove' AS path_pattern, '删除楼层（治理处置）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/report/{id}/handle' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/report/{id}/handle' AS path_pattern, '处理举报工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/sensitive' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/sensitive' AS path_pattern, '新增/更新词条' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/sensitive/reload' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/sensitive/reload' AS path_pattern, '重载词库缓存' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/essence' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/thread/{id}/essence' AS path_pattern, '题金榜（加精，治理动作）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/remove' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/thread/{id}/remove' AS path_pattern, '删除帖子（治理处置）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/unessence' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/thread/{id}/unessence' AS path_pattern, '撤销精华（治理动作）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/user/{id}/ban' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/user/{id}/ban' AS path_pattern, '禁言/封号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/user/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/admin/user/{id}/release' AS path_pattern, '解除禁言/封号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/appeal' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/appeal' AS path_pattern, '提交申诉' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/board' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/board' AS path_pattern, '新建版块' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/hot/refresh' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/hot/refresh' AS path_pattern, '手工刷新热榜快照（运维补跑 / 定时任务未到时）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/report' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/report' AS path_pattern, '提交举报' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/search/reindex' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/search/reindex' AS path_pattern, '重建检索索引（回填 {@code content_text}，可重复执行）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/thread' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/thread' AS path_pattern, '发帖' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/thread/{threadId}/post' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'POST' AS http_method, '/forum/v1/thread/{threadId}/post' AS path_pattern, '回帖（楼层号由服务端分配）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/board/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'PUT' AS http_method, '/forum/v1/board/{id}' AS path_pattern, '更新版块（编码不可改）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'PUT' AS http_method, '/forum/v1/follow/{targetType}/{targetId}' AS path_pattern, '关注作者 / 版块' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/reaction/thread/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'PUT' AS http_method, '/forum/v1/reaction/thread/{id}' AS path_pattern, '投花 / 收藏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/thread/{id}' AS resource_key, 'API' AS resource_type, 'whale-forum' AS service_name, 'PUT' AS http_method, '/forum/v1/thread/{id}' AS path_pattern, '编辑帖子（审核版块内自动退回待审）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/devices/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'DELETE' AS http_method, '/iot/v1/devices/{id}' AS path_pattern, '删除设备（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/products/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'DELETE' AS http_method, '/iot/v1/products/{id}' AS path_pattern, '删除产品（逻辑删除；产品下需无设备）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'DELETE' AS http_method, '/iot/v1/rules/{id}' AS path_pattern, '删除规则（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/internal/device/state' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/internal/device/state' AS path_pattern, '查询设备实时态（影子 + 在线状态）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/internal/device/telemetry/history' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/internal/device/telemetry/history' AS path_pattern, '查询设备遥测历史（时间倒序；AI 工具 iot_device_history 用）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/commands/page' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/commands/page' AS path_pattern, '指令分页（设备/状态过滤）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/page' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/devices/page' AS path_pattern, '设备分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/devices/{id}' AS path_pattern, '设备详情（不回显 secret）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/shadow' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/devices/{id}/shadow' AS path_pattern, '设备影子（最新上报快照 + 期望值 + 版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/stream' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/devices/{id}/stream' AS path_pattern, '订阅设备实时事件（SSE）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/telemetry' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/devices/{id}/telemetry' AS path_pattern, '设备遥测查询（按时间倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/info' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/info' AS path_pattern, '服务信息快照（无需权限码，网关 JWT 鉴权已兜底）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/page' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/products/page' AS path_pattern, '产品分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/products/{id}' AS path_pattern, '产品详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/{productId}/thing-model' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/products/{productId}/thing-model' AS path_pattern, '查询产品物模型全集' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/rules/page' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/rules/page' AS path_pattern, '规则分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'GET' AS http_method, '/iot/v1/rules/{id}' AS path_pattern, '规则详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/internal/emqx/auth' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/internal/emqx/auth' AS path_pattern, '设备接入认证（EMQX HTTP Authentication 回调）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/internal/emqx/webhook' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/internal/emqx/webhook' AS path_pattern, '事件回调入口（连接/断开维护在线态；消息发布转遥测服务，其余事件回 200 忽略）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/devices' AS path_pattern, '注册设备（secret 仅本次响应返回一次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices/{id}/commands' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/devices/{id}/commands' AS path_pattern, '下发指令（messageId 幂等，重复下发返回既有指令）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices/{id}/secret' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/devices/{id}/secret' AS path_pattern, '重置设备密钥（旧 secret 立即失效；新 secret 仅本次返回）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/products' AS path_pattern, '创建产品（草稿态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products/{id}/disable' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/products/{id}/disable' AS path_pattern, '停用产品（设备接入认证随即 fail-closed）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/products/{id}/publish' AS path_pattern, '发布产品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/rules' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/rules' AS path_pattern, '创建规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/rules/{id}/enable' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'POST' AS http_method, '/iot/v1/rules/{id}/enable' AS path_pattern, '启用/停用规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/devices/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'PUT' AS http_method, '/iot/v1/devices/{id}' AS path_pattern, '更新设备（昵称/状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/products/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'PUT' AS http_method, '/iot/v1/products/{id}' AS path_pattern, '更新产品（编码不可改；已发布产品需先停用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/products/{productId}/thing-model' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'PUT' AS http_method, '/iot/v1/products/{productId}/thing-model' AS path_pattern, '整包覆盖式保存物模型（已发布产品拒绝；空列表 = 清空）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-iot' AS service_name, 'PUT' AS http_method, '/iot/v1/rules/{id}' AS path_pattern, '更新规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/${whale.overview.base-path:/monitor/overview}/halls' AS resource_key, 'API' AS resource_type, 'whale-monitor' AS service_name, 'GET' AS http_method, '/${whale.overview.base-path:/monitor/overview}/halls' AS path_pattern, '逐殿列表（屏风页的表格）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/${whale.overview.base-path:/monitor/overview}/halls/{nodeKey}' AS resource_key, 'API' AS resource_type, 'whale-monitor' AS service_name, 'GET' AS http_method, '/${whale.overview.base-path:/monitor/overview}/halls/{nodeKey}' AS path_pattern, '单殿详情（屏风页点行之后）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/v1/service/list' AS resource_key, 'API' AS resource_type, 'whale-monitor' AS service_name, 'GET' AS http_method, '/monitor/v1/service/list' AS path_pattern, '查询全部已注册服务的聚合概览（服务名 + 实例数 + 健康实例数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/v1/service/{serviceName}/instances' AS resource_key, 'API' AS resource_type, 'whale-monitor' AS service_name, 'GET' AS http_method, '/monitor/v1/service/{serviceName}/instances' AS path_pattern, '查询指定服务的实例列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:DELETE:/alert/v1/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'DELETE' AS http_method, '/alert/v1/rule/{id}' AS path_pattern, '删除告警规则（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:DELETE:/alert/v1/silence/{id}' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'DELETE' AS http_method, '/alert/v1/silence/{id}' AS path_pattern, '删除静默规则（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/meta/enums' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/meta/enums' AS path_pattern, '查询告警相关枚举' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/record/page' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/record/page' AS path_pattern, '分页查询告警记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/record/stats' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/record/stats' AS path_pattern, '告警统计聚合（看板）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/rule/page' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/rule/page' AS path_pattern, '分页查询告警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/rule/{id}' AS path_pattern, '告警规则详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/silence/page' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'GET' AS http_method, '/alert/v1/silence/page' AS path_pattern, '分页查询静默规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/internal/prometheus' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'POST' AS http_method, '/alert/v1/internal/prometheus' AS path_pattern, '接收 Alertmanager Webhook 告警' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/internal/record' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'POST' AS http_method, '/alert/v1/internal/record' AS path_pattern, '创建一条触发中告警记录' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/rule' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'POST' AS http_method, '/alert/v1/rule' AS path_pattern, '新增告警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/silence' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'POST' AS http_method, '/alert/v1/silence' AS path_pattern, '创建静默规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/record/{id}/ack' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'PUT' AS http_method, '/alert/v1/record/{id}/ack' AS path_pattern, '认领告警' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'PUT' AS http_method, '/alert/v1/rule/{id}' AS path_pattern, '更新告警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/rule/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-ops-alert' AS service_name, 'PUT' AS http_method, '/alert/v1/rule/{id}/status' AS path_pattern, '启停告警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:DELETE:/scene/v1/node/{nodeId}' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'DELETE' AS http_method, '/scene/v1/node/{nodeId}' AS path_pattern, '删除节点（存在子节点时拒绝）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/board/manufacturing' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/board/manufacturing' AS path_pattern, '制造看板实时数量' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/meta' AS path_pattern, '查询场景服务能力与预算参数' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/navigation' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/navigation' AS path_pattern, '当前用户可见的场景导航（2D 优先）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/page' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/page' AS path_pattern, '场景分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/preference' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/preference' AS path_pattern, '查询当前用户的场景偏好（无记录时返回默认 2D）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'GET' AS http_method, '/scene/v1/{id}' AS path_pattern, '场景详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'POST' AS http_method, '/scene/v1' AS path_pattern, '新建场景（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/node' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'POST' AS http_method, '/scene/v1/{id}/node' AS path_pattern, '新增节点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'POST' AS http_method, '/scene/v1/{id}/offline' AS path_pattern, '下线场景' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'POST' AS http_method, '/scene/v1/{id}/publish' AS path_pattern, '发布场景（校验节点树与入口后生成布局快照）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/node/{nodeId}/binding' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'PUT' AS http_method, '/scene/v1/node/{nodeId}/binding' AS path_pattern, '设置节点入口绑定（一个节点一个入口，重复调用即覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/preference' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'PUT' AS http_method, '/scene/v1/preference' AS path_pattern, '保存当前用户的场景偏好' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'PUT' AS http_method, '/scene/v1/{id}' AS path_pattern, '编辑场景' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}/node/{nodeId}' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'PUT' AS http_method, '/scene/v1/{id}/node/{nodeId}' AS path_pattern, '编辑节点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}/visibility' AS resource_key, 'API' AS resource_type, 'whale-scene' AS service_name, 'PUT' AS http_method, '/scene/v1/{id}/visibility' AS path_pattern, '替换场景可见性规则（DENY 优先）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:DELETE:/im/v1/conversations/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'DELETE' AS http_method, '/im/v1/conversations/{id}' AS path_pattern, '解散群聊（仅群主，逻辑删除）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:DELETE:/im/v1/conversations/{id}/members/{userId}' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'DELETE' AS http_method, '/im/v1/conversations/{id}/members/{userId}' AS path_pattern, '移除群成员（群主 / 管理员）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/agent-runs' AS path_pattern, '会话内运行记录分页（会话成员可见）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/by-message/{messageId}' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/agent-runs/by-message/{messageId}' AS path_pattern, '按机器人回复消息ID定位运行记录（历史消息的「工具轨迹」入口）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/pending' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/agent-runs/pending' AS path_pattern, '跨会话待确认运行记录分页（管理员权限）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/agent-runs/{id}' AS path_pattern, '查看运行轨迹（状态、工具调用、引用与确认信息），供机器人消息「工具轨迹」折叠展示' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/conversations' AS path_pattern, '我的会话列表' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations/{id}/members' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/conversations/{id}/members' AS path_pattern, '群成员列表' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/conversations/{id}/messages' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/conversations/{id}/messages' AS path_pattern, '历史消息游标拉取' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/ping' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'GET' AS http_method, '/im/v1/ping' AS path_pattern, '返回服务名，证明请求已到达 whale-service-im' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/agent-runs/{id}/confirm' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/agent-runs/{id}/confirm' AS path_pattern, '确认或拒绝一次待确认的写操作' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/agent-runs/{id}/feedback' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/agent-runs/{id}/feedback' AS path_pattern, '记录机器人回答评价（👍/👎）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations' AS path_pattern, '创建会话' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/bot' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/bot' AS path_pattern, '获取或初始化「当前用户 × 默认机器人」的会话（幂等）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/bot/{botId}' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/bot/{botId}' AS path_pattern, '获取或初始化「当前用户 × 指定机器人」的会话（幂等）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/bot' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/bot' AS path_pattern, '启用或停用群聊机器人（群主 / 管理员）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/members' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/members' AS path_pattern, '添加群成员（群主 / 管理员）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/messages' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/messages' AS path_pattern, '发送消息（{@code clientMsgId} 幂等）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/messages/{messageId}/recall' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/messages/{messageId}/recall' AS path_pattern, '撤回消息（仅发送者本人，超时拒绝）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/quit' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/quit' AS path_pattern, '主动退群（群主不可退群）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/read' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/read' AS path_pattern, '已读上报' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/conversations/{id}/transfer' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/conversations/{id}/transfer' AS path_pattern, '转让群主（仅群主）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/internal/notify' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/internal/notify' AS path_pattern, '向多个接收人的机器人会话投递通知' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:POST:/im/v1/ws-ticket' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'POST' AS http_method, '/im/v1/ws-ticket' AS path_pattern, '换取一次性 WS ticket' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/announcement' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/announcement' AS path_pattern, '更新群公告（群主 / 管理员，空串清除）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/draft' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/draft' AS path_pattern, '保存会话草稿（跨端同步）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/mute' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/members/{userId}/mute' AS path_pattern, '禁言成员（群主 / 管理员；截止时间为空表示解除禁言）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/members/{userId}/role' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/members/{userId}/role' AS path_pattern, '变更成员角色（仅群主；ADMIN 设置管理员 / MEMBER 撤销管理员）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/profile' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/profile' AS path_pattern, '更新群资料（群主 / 管理员；头像与简介）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-im:PUT:/im/v1/conversations/{id}/settings' AS resource_key, 'API' AS resource_type, 'whale-service-im' AS service_name, 'PUT' AS http_method, '/im/v1/conversations/{id}/settings' AS path_pattern, '更新会话个人设置（置顶 / 免打扰）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:DELETE:/job/internal/executor/register' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'DELETE' AS http_method, '/job/internal/executor/register' AS path_pattern, '注销执行器实例（优雅停机）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:DELETE:/job/v1/info/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'DELETE' AS http_method, '/job/v1/info/{id}' AS path_pattern, '删除任务 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/internal/executor/list' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/internal/executor/list' AS path_pattern, '查询执行器列表（含离线实例）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/alert/page' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/alert/page' AS path_pattern, '分页查询任务失败告警记录 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/graph' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/graph' AS path_pattern, '查询任务依赖拓扑图（可选按分组过滤） */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/graph/validate' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/graph/validate' AS path_pattern, '全量节点环检测：供保存前校验与数据体检 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/export' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/info/export' AS path_pattern, '导出任务定义与依赖边：可按分组与任务ID过滤，依赖以业务标识表达 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/export/download' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/info/export/download' AS path_pattern, '下载导出文件：内容与导出接口一致，带附件响应头便于直接另存后导入 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/page' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/info/page' AS path_pattern, '分页查询定时任务 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/info/{id}' AS path_pattern, '任务详情 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/{id}/dependencies' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/info/{id}/dependencies' AS path_pattern, '查询任务依赖关系（上游与下游） */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/page' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/log/page' AS path_pattern, '分页查询任务执行日志 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/stats' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/log/stats' AS path_pattern, '执行统计：按天趋势与失败/耗时 TopN */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/{id}/detail' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'GET' AS http_method, '/job/v1/log/{id}/detail' AS path_pattern, '回捞某次执行在执行器侧保存的完整日志' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/internal/executor/register' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/internal/executor/register' AS path_pattern, '注册执行器实例' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info' AS path_pattern, '新增任务 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/batch-delete' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info/batch-delete' AS path_pattern, '批量删除任务：逻辑删除，逐条处理，部分失败不影响其余 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/batch-status' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info/batch-status' AS path_pattern, '批量启停任务：逐条处理，部分失败不影响其余 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/import' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info/import' AS path_pattern, '导入任务定义与依赖边：冲突策略 SKIP / OVERWRITE，逐条处理并聚合失败明细 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/{id}/dependencies' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info/{id}/dependencies' AS path_pattern, '全量替换任务的上游依赖（保存后按是否存在上游重新调度） */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/{id}/run' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'POST' AS http_method, '/job/v1/info/{id}/run' AS path_pattern, '立即执行一次 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:PUT:/job/internal/executor/beat' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'PUT' AS http_method, '/job/internal/executor/beat' AS path_pattern, '执行器心跳续约' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:PUT:/job/v1/info/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'PUT' AS http_method, '/job/v1/info/{id}' AS path_pattern, '更新任务 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-job:PUT:/job/v1/info/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-service-job' AS service_name, 'PUT' AS http_method, '/job/v1/info/{id}/status' AS path_pattern, '启停任务：变更调度状态属敏感操作，必留痕 */' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/account/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'DELETE' AS http_method, '/mail/v1/account/{id}' AS path_pattern, '解绑邮箱账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/draft/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'DELETE' AS http_method, '/mail/v1/draft/{id}' AS path_pattern, '删除草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/message/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'DELETE' AS http_method, '/mail/v1/message/{id}' AS path_pattern, '移入回收站' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/account/current' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/account/current' AS path_pattern, '当前用户的默认邮箱账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/account/list' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/account/list' AS path_pattern, '当前用户绑定的全部邮箱账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/attachment/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/attachment/{id}/download' AS path_pattern, '下载附件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/delivery/report/page' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/delivery/report/page' AS path_pattern, '分页查询退信回执' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/draft/page' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/draft/page' AS path_pattern, '草稿分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/folder/list' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/folder/list' AS path_pattern, '列出文件夹（含未读数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/page' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/message/page' AS path_pattern, '分页查询邮件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/unread' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/message/unread' AS path_pattern, '未读统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/message/{id}' AS path_pattern, '邮件详情（可能触发正文回源）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/rule/list' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/rule/list' AS path_pattern, '规则列表（按优先级升序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/search/status' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'GET' AS http_method, '/mail/v1/search/status' AS path_pattern, '查看当前检索引擎状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/account' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/account' AS path_pattern, '绑定邮箱账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/draft' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/draft' AS path_pattern, '保存草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/folder/refresh' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/folder/refresh' AS path_pattern, '立即探测服务器文件夹并与本地对齐' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/internal/provision' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/internal/provision' AS path_pattern, '为用户开通邮箱（幂等：同一用户重复调用返回 EXISTS）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/apply' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/rule/apply' AS path_pattern, '对收件箱存量邮件回填规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/enabled' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/rule/enabled' AS path_pattern, '启用或停用规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/remove' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/rule/remove' AS path_pattern, '删除规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/save' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/rule/save' AS path_pattern, '新建或更新规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/search/reindex' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/search/reindex' AS path_pattern, '重建指定账号的检索索引' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/send' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/send' AS path_pattern, '发送邮件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/sync/{accountId}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'POST' AS http_method, '/mail/v1/sync/{accountId}' AS path_pattern, '同步指定账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/account/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'PUT' AS http_method, '/mail/v1/account/{id}' AS path_pattern, '更新邮箱账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/draft/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'PUT' AS http_method, '/mail/v1/draft/{id}' AS path_pattern, '更新草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/message/{id}/flagged' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'PUT' AS http_method, '/mail/v1/message/{id}/flagged' AS path_pattern, '标记星标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/message/{id}/seen' AS resource_key, 'API' AS resource_type, 'whale-service-mail' AS service_name, 'PUT' AS http_method, '/mail/v1/message/{id}/seen' AS path_pattern, '标记已读/未读' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/access/settings' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/access/settings' AS path_pattern, '查询调用方 IP 白名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/fence/page' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/fence/page' AS path_pattern, '分页查询围栏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/fence/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/fence/{id}' AS path_pattern, '围栏详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/location/nearby' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/location/nearby' AS path_pattern, '附近查询' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/location/{bizType}/{bizId}' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/location/{bizType}/{bizId}' AS path_pattern, '查询打点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/poi/search' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/poi/search' AS path_pattern, '地点检索' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/provider/health' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/provider/health' AS path_pattern, '供应商健康与今日配额' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/provider/settings' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'GET' AS http_method, '/map/v1/provider/settings' AS path_pattern, '查询全部供应商接入配置与本月用量' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/distance' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/distance' AS path_pattern, '批量直线距离（本地计算，不消耗供应商配额）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/fence' AS path_pattern, '保存围栏（按 id 是否为空决定新建或覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/match' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/fence/match' AS path_pattern, '反查某点命中的全部围栏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/{id}/contains' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/fence/{id}/contains' AS path_pattern, '判定某点是否在指定围栏内' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/{id}/remove' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/fence/{id}/remove' AS path_pattern, '删除围栏（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/geocode' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/geocode' AS path_pattern, '地址解析（带缓存）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/location/{bizType}/{bizId}/remove' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/location/{bizType}/{bizId}/remove' AS path_pattern, '取消打点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/regeo' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/regeo' AS path_pattern, '逆地理' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/route' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'POST' AS http_method, '/map/v1/route' AS path_pattern, '路径规划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/access/settings' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'PUT' AS http_method, '/map/v1/access/settings' AS path_pattern, '保存调用方 IP 白名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/location/{bizType}/{bizId}' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'PUT' AS http_method, '/map/v1/location/{bizType}/{bizId}' AS path_pattern, '打点（幂等覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/provider/settings/{provider}' AS resource_key, 'API' AS resource_type, 'whale-service-map' AS service_name, 'PUT' AS http_method, '/map/v1/provider/settings/{provider}' AS path_pattern, '保存供应商接入配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:DELETE:/message/v1/announce/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'DELETE' AS http_method, '/message/v1/announce/{id}' AS path_pattern, '删除公告（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:DELETE:/message/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'DELETE' AS http_method, '/message/v1/template/{id}' AS path_pattern, '删除模板（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/announce/page' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/announce/page' AS path_pattern, '分页查询公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/inapp/page' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/inapp/page' AS path_pattern, '分页查询本人站内信' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/inapp/unread-count' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/inapp/unread-count' AS path_pattern, '查询本人未读站内信数量' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/dashboard' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/record/dashboard' AS path_pattern, '投递看板：按时间窗聚合成功率、失败 TopN 与未匹配回执数' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/page' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/record/page' AS path_pattern, '分页查询消息记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/record/{id}' AS path_pattern, '查询消息详情（含投递明细）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/template/page' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/template/page' AS path_pattern, '分页查询模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'GET' AS http_method, '/message/v1/template/{id}' AS path_pattern, '模板详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/announce' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/announce' AS path_pattern, '发布一条系统公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/inapp/{messageId}/read' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/inapp/{messageId}/read' AS path_pattern, '标记本人某条站内信为已读' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/internal/preferences/resolve' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/internal/preferences/resolve' AS path_pattern, '按用户偏好裁决通知渠道' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/internal/receipt' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/internal/receipt' AS path_pattern, '上报渠道送达回执' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/internal/send' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/internal/send' AS path_pattern, '发送一条消息' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/record/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/record/{id}/retry' AS path_pattern, '重试消息中失败的投递' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/template' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'POST' AS http_method, '/message/v1/template' AS path_pattern, '新增模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:PUT:/message/v1/announce/{id}/revoke' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'PUT' AS http_method, '/message/v1/announce/{id}/revoke' AS path_pattern, '撤回公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-message:PUT:/message/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-message' AS service_name, 'PUT' AS http_method, '/message/v1/template/{id}' AS path_pattern, '更新模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/channel/capabilities' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/channel/capabilities' AS path_pattern, '渠道能力矩阵' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/internal/order/{orderNo}' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/internal/order/{orderNo}' AS path_pattern, '按支付单号查询' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/notify/page' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/notify/page' AS path_pattern, '通知任务分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/notify/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/notify/{id}' AS path_pattern, '通知任务详情（含载荷，用于死信排查）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/page' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/order/page' AS path_pattern, '分页查询支付单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id:\\d+}' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/order/{id:\\d+}' AS path_pattern, '支付单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id}/reconcile' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/order/{id}/reconcile' AS path_pattern, '支付单对账：比对本地状态与渠道状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id}/transactions' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/order/{id}/transactions' AS path_pattern, '支付/退款流水列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/reconcile/batch/page' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/reconcile/batch/page' AS path_pattern, '对账批次分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/reconcile/diff/page' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/reconcile/diff/page' AS path_pattern, '对账差异分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/refund/page' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/refund/page' AS path_pattern, '退款单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/refund/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'GET' AS http_method, '/pay/v1/refund/{id}' AS path_pattern, '退款单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/callback/{channel}' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/callback/{channel}' AS path_pattern, '接收渠道回调' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/internal/order' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/internal/order' AS path_pattern, '创建支付单（按 orderNo 幂等：已存在直接返回原单）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/internal/order/{orderNo}/cancel' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/internal/order/{orderNo}/cancel' AS path_pattern, '取消支付单（仅 CREATED 可取消；已取消幂等成功）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/internal/order/{orderNo}/pay' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/internal/order/{orderNo}/pay' AS path_pattern, '发起支付（MOCK 即时成功；成功后投递 PAID 业务通知）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/internal/refund' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/internal/refund' AS path_pattern, '创建退款单并执行（成功后投递 REFUNDED 业务通知）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/notify/retry-batch' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/notify/retry-batch' AS path_pattern, '批量手工重试通知任务（按入参顺序去重，逐项返回结果）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/notify/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/notify/{id}/retry' AS path_pattern, '手工重试通知任务（DEAD 任务人工介入入口）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/order' AS path_pattern, '创建支付单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/order/{id}/cancel' AS path_pattern, '取消支付单（CREATED → CANCELLED）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/order/{id}/pay' AS path_pattern, '支付支付单（CREATED → PAYING → PAID）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/refund' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/order/{id}/refund' AS path_pattern, '退款支付单（PAID → REFUNDED，当前为全额退款）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/refund/partial' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/order/{id}/refund/partial' AS path_pattern, '部分退款（PAID 状态，金额不超过剩余可退）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/reconcile/batch' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/reconcile/batch' AS path_pattern, '手动触发对账（缺省 T-1、全部渠道）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/reconcile/diff/{id:\\d+}/handle' AS resource_key, 'API' AS resource_type, 'whale-service-pay' AS service_name, 'POST' AS http_method, '/pay/v1/reconcile/diff/{id:\\d+}/handle' AS path_pattern, '处置一条对账差异（确认 / 补偿 / 挂起）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'DELETE' AS http_method, '/twin/v1/scenes/{id}' AS path_pattern, '删除场景（逻辑删除；场景下需无实体）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'DELETE' AS http_method, '/twin/v1/scenes/{sceneId}/bindings/{id}' AS path_pattern, '删除绑定' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'DELETE' AS http_method, '/twin/v1/scenes/{sceneId}/entities/{id}' AS path_pattern, '删除实体（逻辑删除；需无子节点）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'DELETE' AS http_method, '/twin/v1/scenes/{sceneId}/markers/{id}' AS path_pattern, '删除标注（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/internal/scene/overview' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/internal/scene/overview' AS path_pattern, '场景概要（sceneId 或 sceneCode 二选一）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/departments' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/alert-notify/departments' AS path_pattern, '部门树（供选择器按部门筛人）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/departments/children' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/alert-notify/departments/children' AS path_pattern, '部门树懒加载：按父部门取直接子节点（parentId 空 = 根节点）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/recipients' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/alert-notify/recipients' AS path_pattern, '分页检索候选接收人（用户名/昵称/手机号模糊匹配，仅启用用户）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alerts/summary' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/alerts/summary' AS path_pattern, '平台级告警统计：未恢复总数 / critical / warn / 未确认数' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alerts/unresolved' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/alerts/unresolved' AS path_pattern, '跨场景未恢复告警列表（按触发时间倒序，含场景编码/名称）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/page' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/page' AS path_pattern, '场景分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{id}' AS path_pattern, '场景详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/ai/insight/stream' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/ai/insight/stream' AS path_pattern, '流式 AI 解读（Wave 6.05）：GET SSE 逐帧返回 delta/done/error' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alert-dispatches' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/alert-dispatches' AS path_pattern, '场景告警投递记录（Wave 6.10 M2）：按时间倒序，可按结果/通道过滤' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alert-notify' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/alert-notify' AS path_pattern, '场景告警通知设置（Wave 6.10 M2）：原始配置 + 叠加全局后的生效值' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alerts' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/alerts' AS path_pattern, '场景告警历史（按触发时间倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alerts/unresolved' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/alerts/unresolved' AS path_pattern, '场景未恢复告警列表（前端角标数据源）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/bindings' AS path_pattern, '场景绑定列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings/state' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/bindings/state' AS path_pattern, '当前实时态快照（订阅 SSE 前先取一次，避免白屏等待首个 tick）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/bindings/{id}' AS path_pattern, '绑定详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/entities' AS path_pattern, '场景实体平铺列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities/tree' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/entities/tree' AS path_pattern, '场景实体树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/entities/{id}' AS path_pattern, '实体详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/markers' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/markers' AS path_pattern, '场景标注列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/markers/{id}' AS path_pattern, '标注详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/snapshots' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/snapshots' AS path_pattern, '场景快照列表（版本倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/snapshots/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/snapshots/{id}' AS path_pattern, '快照详情（含整包 JSON，回滚前预览用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/stream' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'GET' AS http_method, '/twin/v1/scenes/{sceneId}/stream' AS path_pattern, '订阅场景实时事件（ready / binding；心跳为注释帧）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes' AS path_pattern, '创建场景（草稿态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{id}/disable' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{id}/disable' AS path_pattern, '停用场景（恢复可编辑）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{id}/publish' AS path_pattern, '发布场景（整包冻结进发布快照）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/ai/insight' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/ai/insight' AS path_pattern, '生成 AI 解读（场景概要或指定实体）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/alerts/{alertId}/ack' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/alerts/{alertId}/ack' AS path_pattern, '确认告警（人工知悉；与恢复语义独立）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/bindings' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/bindings' AS path_pattern, '创建绑定' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/entities' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/entities' AS path_pattern, '创建实体（挂在指定父节点下）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/markers' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/markers' AS path_pattern, '创建标注' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/snapshots/{id}/rollback' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'POST' AS http_method, '/twin/v1/scenes/{sceneId}/snapshots/{id}/rollback' AS path_pattern, '回滚到指定快照（重建工作副本；场景须为草稿/停用态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'PUT' AS http_method, '/twin/v1/scenes/{id}' AS path_pattern, '更新场景（编码不可改；已发布场景需先停用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/alert-notify' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'PUT' AS http_method, '/twin/v1/scenes/{sceneId}/alert-notify' AS path_pattern, '保存场景告警通知设置（Wave 6.10 M2）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'PUT' AS http_method, '/twin/v1/scenes/{sceneId}/bindings/{id}' AS path_pattern, '更新绑定' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'PUT' AS http_method, '/twin/v1/scenes/{sceneId}/entities/{id}' AS path_pattern, '更新实体（编码不可改；移动父节点做环检测）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'API' AS resource_type, 'whale-twin' AS service_name, 'PUT' AS http_method, '/twin/v1/scenes/{sceneId}/markers/{id}' AS path_pattern, '更新标注（挂靠实体可换）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-agent:GET:/agent/v1/facts' AS resource_key, 'sys:agent:search' AS perm_code
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/doc/page' AS resource_key, 'sys:agent:knowledge:list' AS perm_code
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/files/page' AS resource_key, 'sys:agent:knowledge:list' AS perm_code
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/knowledge/stats' AS resource_key, 'sys:agent:knowledge:list' AS perm_code
        UNION ALL
        SELECT 'whale-agent:GET:/agent/v1/search' AS resource_key, 'sys:agent:search' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/chat' AS resource_key, 'sys:agent:chat' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/index/rebuild' AS resource_key, 'sys:agent:index:rebuild' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/rebuild' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/sync' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/doc/{pageId}/reindex' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/files/{fileId}/reindex' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:POST:/agent/v1/knowledge/rebuild' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:PUT:/agent/v1/knowledge/doc/{pageId}/enabled' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-agent:PUT:/agent/v1/knowledge/files/{fileId}/enabled' AS resource_key, 'sys:agent:knowledge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:DELETE:/archive/v1/category/{id}' AS resource_key, 'sys:archive:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:DELETE:/archive/v1/rule/{id}' AS resource_key, 'sys:archive:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/category/tree' AS resource_key, 'sys:archive:category:list' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/page' AS resource_key, 'sys:archive:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}' AS resource_key, 'sys:archive:item:read' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}/files/{fileId}/download' AS resource_key, 'sys:archive:item:download' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/item/{id}/files/{fileId}/preview' AS resource_key, 'sys:archive:item:download' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/rule/page' AS resource_key, 'sys:archive:rule:list' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/stats' AS resource_key, 'sys:archive:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-archive:GET:/archive/v1/sync/status' AS resource_key, 'sys:archive:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/category' AS resource_key, 'sys:archive:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/item/{id}/confirm' AS resource_key, 'sys:archive:item:archive' AS perm_code
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/item/{id}/destroy' AS resource_key, 'sys:archive:item:destroy' AS perm_code
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/rule' AS resource_key, 'sys:archive:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:POST:/archive/v1/sync/run' AS resource_key, 'sys:archive:sync:run' AS perm_code
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/category/{id}' AS resource_key, 'sys:archive:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/item/{id}' AS resource_key, 'sys:archive:item:edit' AS perm_code
        UNION ALL
        SELECT 'whale-archive:PUT:/archive/v1/rule/{id}' AS resource_key, 'sys:archive:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:DELETE:/assistant/v1/definitions/{id}' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:DELETE:/assistant/v1/sessions/{id}' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/page' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/published' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/{id}' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/definitions/{id}/tools' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/sessions/page' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/sessions/{id}/messages' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/tools' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:GET:/assistant/v1/usage/page' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions/{id}/disable' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/definitions/{id}/publish' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/sessions' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:POST:/assistant/v1/sessions/{id}/stream' AS resource_key, 'sys:assistant:chat' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:PUT:/assistant/v1/definitions/{id}' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-assistant:PUT:/assistant/v1/definitions/{id}/tools' AS resource_key, 'sys:assistant:define' AS perm_code
        UNION ALL
        SELECT 'whale-config:DELETE:/config/item/{id}' AS resource_key, 'sys:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-config:GET:/config/item/page' AS resource_key, 'sys:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-config:GET:/config/item/{id}' AS resource_key, 'sys:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-config:GET:/config/item/{id}/history' AS resource_key, 'sys:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-config:POST:/config/item' AS resource_key, 'sys:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-config:POST:/config/item/{id}/rollback' AS resource_key, 'sys:config:rollback' AS perm_code
        UNION ALL
        SELECT 'whale-config:PUT:/config/item/{id}' AS resource_key, 'sys:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-contract:DELETE:/contract/v1/seal/{id}' AS resource_key, 'sys:contract:seal:delete' AS perm_code
        UNION ALL
        SELECT 'whale-contract:DELETE:/contract/v1/{id}' AS resource_key, 'sys:contract:delete' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/page' AS resource_key, 'sys:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/page' AS resource_key, 'sys:contract:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/download' AS resource_key, 'sys:contract:seal:download' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/grants' AS resource_key, 'sys:contract:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/seal/{id}/preview' AS resource_key, 'sys:contract:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/sign/pending' AS resource_key, 'sys:contract:sign:execute' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}' AS resource_key, 'sys:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/evidence' AS resource_key, 'sys:contract:evidence:read' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/sign/tasks' AS resource_key, 'sys:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:GET:/contract/v1/{id}/versions' AS resource_key, 'sys:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1' AS resource_key, 'sys:contract:add' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal' AS resource_key, 'sys:contract:seal:add' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal/upload-image' AS resource_key, 'sys:contract:seal:add' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/seal/{id}/grant' AS resource_key, 'sys:contract:seal:grant' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/sign-task/{id}/refuse' AS resource_key, 'sys:contract:sign:execute' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/sign-task/{id}/sign' AS resource_key, 'sys:contract:sign:execute' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/archive' AS resource_key, 'sys:contract:archive' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/effective' AS resource_key, 'sys:contract:effective' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/sign/start' AS resource_key, 'sys:contract:sign:start' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/submit' AS resource_key, 'sys:contract:submit' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/terminate' AS resource_key, 'sys:contract:terminate' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/verify' AS resource_key, 'sys:contract:evidence:read' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/versions' AS resource_key, 'sys:contract:edit' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/void' AS resource_key, 'sys:contract:sign:void' AS perm_code
        UNION ALL
        SELECT 'whale-contract:POST:/contract/v1/{id}/withdraw' AS resource_key, 'sys:contract:withdraw' AS perm_code
        UNION ALL
        SELECT 'whale-contract:PUT:/contract/v1/seal/{id}' AS resource_key, 'sys:contract:seal:edit' AS perm_code
        UNION ALL
        SELECT 'whale-contract:PUT:/contract/v1/{id}' AS resource_key, 'sys:contract:edit' AS perm_code
        UNION ALL
        SELECT 'whale-farm:DELETE:/farm/v1/admin/crops/{id}' AS resource_key, 'sys:farm:crop:manage' AS perm_code
        UNION ALL
        SELECT 'whale-farm:GET:/farm/v1/admin/crops' AS resource_key, 'sys:farm:crop:view' AS perm_code
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/admin/crops' AS resource_key, 'sys:farm:crop:manage' AS perm_code
        UNION ALL
        SELECT 'whale-farm:POST:/farm/v1/admin/crops/{id}/enabled' AS resource_key, 'sys:farm:crop:manage' AS perm_code
        UNION ALL
        SELECT 'whale-farm:PUT:/farm/v1/admin/crops/{id}' AS resource_key, 'sys:farm:crop:manage' AS perm_code
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/admin/sensitive/{id}' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/board/{id}' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'sys:forum:reaction:use' AS perm_code
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/reaction/thread/{id}' AS resource_key, 'sys:forum:reaction:use' AS perm_code
        UNION ALL
        SELECT 'whale-forum:DELETE:/forum/v1/thread/{id}' AS resource_key, 'sys:forum:thread:remove' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/appeal/page' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/audit/page' AS resource_key, 'sys:forum:manage:audit' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/report/page' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/sensitive/page' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/admin/user/{id}/ban' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/appeal/material/{fileId}/preview' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/board/page' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/exp/me' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/hot' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/meta' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/appeals' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/collections' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/feed' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/follows' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/posts' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/my/threads' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/profile/me' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/profile/{userId}' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/search' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/search/status' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/tag/list' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/page' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{id}' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{id}/reactions/my' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:GET:/forum/v1/thread/{threadId}/post/page' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/appeal/{id}/handle' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/audit/pass' AS resource_key, 'sys:forum:manage:audit' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/audit/reject' AS resource_key, 'sys:forum:manage:audit' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/count/reconcile' AS resource_key, 'sys:forum:manage:ops' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/notify/flush' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/post/{id}/remove' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/report/{id}/handle' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/sensitive' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/sensitive/reload' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/essence' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/remove' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/thread/{id}/unessence' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/user/{id}/ban' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/admin/user/{id}/release' AS resource_key, 'sys:forum:manage:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/appeal' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/board' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/hot/refresh' AS resource_key, 'sys:forum:hot:refresh' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/report' AS resource_key, 'sys:forum:browse' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/search/reindex' AS resource_key, 'sys:forum:manage:ops' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/thread' AS resource_key, 'sys:forum:thread:add' AS perm_code
        UNION ALL
        SELECT 'whale-forum:POST:/forum/v1/thread/{threadId}/post' AS resource_key, 'sys:forum:post:add' AS perm_code
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/board/{id}' AS resource_key, 'sys:forum:manage:board' AS perm_code
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/follow/{targetType}/{targetId}' AS resource_key, 'sys:forum:reaction:use' AS perm_code
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/reaction/thread/{id}' AS resource_key, 'sys:forum:reaction:use' AS perm_code
        UNION ALL
        SELECT 'whale-forum:PUT:/forum/v1/thread/{id}' AS resource_key, 'sys:forum:thread:edit' AS perm_code
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/devices/{id}' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/products/{id}' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:DELETE:/iot/v1/rules/{id}' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/commands/page' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/page' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/shadow' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/stream' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/devices/{id}/telemetry' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/page' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/{id}' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/products/{productId}/thing-model' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/rules/page' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-iot:GET:/iot/v1/rules/{id}' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices/{id}/commands' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/devices/{id}/secret' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products/{id}/disable' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/products/{id}/publish' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/rules' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-iot:POST:/iot/v1/rules/{id}/enable' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/devices/{id}' AS resource_key, 'sys:iot:device' AS perm_code
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/products/{id}' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/products/{productId}/thing-model' AS resource_key, 'sys:iot:product' AS perm_code
        UNION ALL
        SELECT 'whale-iot:PUT:/iot/v1/rules/{id}' AS resource_key, 'sys:iot:rule' AS perm_code
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/v1/service/list' AS resource_key, 'sys:monitor:list' AS perm_code
        UNION ALL
        SELECT 'whale-monitor:GET:/monitor/v1/service/{serviceName}/instances' AS resource_key, 'sys:monitor:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:DELETE:/alert/v1/rule/{id}' AS resource_key, 'sys:alert:rule:delete' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:DELETE:/alert/v1/silence/{id}' AS resource_key, 'sys:alert:silence:delete' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/meta/enums' AS resource_key, 'sys:alert:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/record/page' AS resource_key, 'sys:alert:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/record/stats' AS resource_key, 'sys:alert:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/rule/page' AS resource_key, 'sys:alert:rule:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/rule/{id}' AS resource_key, 'sys:alert:rule:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:GET:/alert/v1/silence/page' AS resource_key, 'sys:alert:silence:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/rule' AS resource_key, 'sys:alert:rule:add' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:POST:/alert/v1/silence' AS resource_key, 'sys:alert:silence:add' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/record/{id}/ack' AS resource_key, 'sys:alert:record:edit' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/rule/{id}' AS resource_key, 'sys:alert:rule:edit' AS perm_code
        UNION ALL
        SELECT 'whale-ops-alert:PUT:/alert/v1/rule/{id}/status' AS resource_key, 'sys:alert:rule:edit' AS perm_code
        UNION ALL
        SELECT 'whale-scene:DELETE:/scene/v1/node/{nodeId}' AS resource_key, 'sys:scene:node:manage' AS perm_code
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/page' AS resource_key, 'sys:scene:list' AS perm_code
        UNION ALL
        SELECT 'whale-scene:GET:/scene/v1/{id}' AS resource_key, 'sys:scene:list' AS perm_code
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1' AS resource_key, 'sys:scene:add' AS perm_code
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/node' AS resource_key, 'sys:scene:node:manage' AS perm_code
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/offline' AS resource_key, 'sys:scene:offline' AS perm_code
        UNION ALL
        SELECT 'whale-scene:POST:/scene/v1/{id}/publish' AS resource_key, 'sys:scene:publish' AS perm_code
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/node/{nodeId}/binding' AS resource_key, 'sys:scene:binding:manage' AS perm_code
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}' AS resource_key, 'sys:scene:edit' AS perm_code
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}/node/{nodeId}' AS resource_key, 'sys:scene:node:manage' AS perm_code
        UNION ALL
        SELECT 'whale-scene:PUT:/scene/v1/{id}/visibility' AS resource_key, 'sys:scene:visibility:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-im:GET:/im/v1/agent-runs/pending' AS resource_key, 'sys:im:admin' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:DELETE:/job/v1/info/{id}' AS resource_key, 'sys:job:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/alert/page' AS resource_key, 'sys:job:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/graph' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/graph/validate' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/export' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/export/download' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/page' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/{id}' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/info/{id}/dependencies' AS resource_key, 'sys:job:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/page' AS resource_key, 'sys:job:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/stats' AS resource_key, 'sys:job:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:GET:/job/v1/log/{id}/detail' AS resource_key, 'sys:job:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info' AS resource_key, 'sys:job:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/batch-delete' AS resource_key, 'sys:job:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/batch-status' AS resource_key, 'sys:job:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/import' AS resource_key, 'sys:job:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/{id}/dependencies' AS resource_key, 'sys:job:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:POST:/job/v1/info/{id}/run' AS resource_key, 'sys:job:run' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:PUT:/job/v1/info/{id}' AS resource_key, 'sys:job:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-job:PUT:/job/v1/info/{id}/status' AS resource_key, 'sys:job:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/account/{id}' AS resource_key, 'sys:mail:account:remove' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/draft/{id}' AS resource_key, 'sys:mail:message:send' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:DELETE:/mail/v1/message/{id}' AS resource_key, 'sys:mail:message:remove' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/account/current' AS resource_key, 'sys:mail:account:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/account/list' AS resource_key, 'sys:mail:account:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/attachment/{id}/download' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/delivery/report/page' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/draft/page' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/folder/list' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/page' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/unread' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/message/{id}' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/rule/list' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:GET:/mail/v1/search/status' AS resource_key, 'sys:mail:message:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/account' AS resource_key, 'sys:mail:account:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/draft' AS resource_key, 'sys:mail:message:send' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/folder/refresh' AS resource_key, 'sys:mail:sync' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/apply' AS resource_key, 'sys:mail:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/enabled' AS resource_key, 'sys:mail:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/remove' AS resource_key, 'sys:mail:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/rule/save' AS resource_key, 'sys:mail:rule:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/search/reindex' AS resource_key, 'sys:mail:sync' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/send' AS resource_key, 'sys:mail:message:send' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:POST:/mail/v1/sync/{accountId}' AS resource_key, 'sys:mail:sync' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/account/{id}' AS resource_key, 'sys:mail:account:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/draft/{id}' AS resource_key, 'sys:mail:message:send' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/message/{id}/flagged' AS resource_key, 'sys:mail:message:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-mail:PUT:/mail/v1/message/{id}/seen' AS resource_key, 'sys:mail:message:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/access/settings' AS resource_key, 'sys:map:provider:view' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/fence/page' AS resource_key, 'sys:map:fence:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/fence/{id}' AS resource_key, 'sys:map:fence:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/location/nearby' AS resource_key, 'sys:map:location:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/location/{bizType}/{bizId}' AS resource_key, 'sys:map:location:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/poi/search' AS resource_key, 'sys:map:geo:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/provider/health' AS resource_key, 'sys:map:provider:view' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:GET:/map/v1/provider/settings' AS resource_key, 'sys:map:provider:view' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/distance' AS resource_key, 'sys:map:geo:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence' AS resource_key, 'sys:map:fence:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/match' AS resource_key, 'sys:map:fence:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/{id}/contains' AS resource_key, 'sys:map:fence:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/fence/{id}/remove' AS resource_key, 'sys:map:fence:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/geocode' AS resource_key, 'sys:map:geo:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/location/{bizType}/{bizId}/remove' AS resource_key, 'sys:map:location:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/regeo' AS resource_key, 'sys:map:geo:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:POST:/map/v1/route' AS resource_key, 'sys:map:geo:query' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/access/settings' AS resource_key, 'sys:map:provider:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/location/{bizType}/{bizId}' AS resource_key, 'sys:map:location:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-map:PUT:/map/v1/provider/settings/{provider}' AS resource_key, 'sys:map:provider:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:DELETE:/message/v1/announce/{id}' AS resource_key, 'sys:message:announce:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:DELETE:/message/v1/template/{id}' AS resource_key, 'sys:message:template:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/announce/page' AS resource_key, 'sys:message:announce:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/dashboard' AS resource_key, 'sys:message:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/page' AS resource_key, 'sys:message:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/record/{id}' AS resource_key, 'sys:message:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/template/page' AS resource_key, 'sys:message:template:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:GET:/message/v1/template/{id}' AS resource_key, 'sys:message:template:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/announce' AS resource_key, 'sys:message:announce:publish' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/record/{id}/retry' AS resource_key, 'sys:message:record:retry' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:POST:/message/v1/template' AS resource_key, 'sys:message:template:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:PUT:/message/v1/announce/{id}/revoke' AS resource_key, 'sys:message:announce:revoke' AS perm_code
        UNION ALL
        SELECT 'whale-service-message:PUT:/message/v1/template/{id}' AS resource_key, 'sys:message:template:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/channel/capabilities' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/notify/page' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/notify/{id}' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/page' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id:\\d+}' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id}/reconcile' AS resource_key, 'sys:pay:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/order/{id}/transactions' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/reconcile/batch/page' AS resource_key, 'sys:pay:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/reconcile/diff/page' AS resource_key, 'sys:pay:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/refund/page' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:GET:/pay/v1/refund/{id}' AS resource_key, 'sys:pay:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/notify/retry-batch' AS resource_key, 'sys:pay:notify:retry' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/notify/{id}/retry' AS resource_key, 'sys:pay:notify:retry' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order' AS resource_key, 'sys:pay:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/cancel' AS resource_key, 'sys:pay:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/pay' AS resource_key, 'sys:pay:pay' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/refund' AS resource_key, 'sys:pay:refund' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/order/{id}/refund/partial' AS resource_key, 'sys:pay:refund' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/reconcile/batch' AS resource_key, 'sys:pay:reconcile:run' AS perm_code
        UNION ALL
        SELECT 'whale-service-pay:POST:/pay/v1/reconcile/diff/{id:\\d+}/handle' AS resource_key, 'sys:pay:reconcile:handle' AS perm_code
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:DELETE:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/departments' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/departments/children' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alert-notify/recipients' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alerts/summary' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/alerts/unresolved' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/page' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/ai/insight/stream' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alert-dispatches' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alert-notify' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alerts' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/alerts/unresolved' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings/state' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities/tree' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/markers' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/snapshots' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/snapshots/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:GET:/twin/v1/scenes/{sceneId}/stream' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{id}/disable' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{id}/publish' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/ai/insight' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/alerts/{alertId}/ack' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/bindings' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/entities' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/markers' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:POST:/twin/v1/scenes/{sceneId}/snapshots/{id}/rollback' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/alert-notify' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/bindings/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/entities/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
        UNION ALL
        SELECT 'whale-twin:PUT:/twin/v1/scenes/{sceneId}/markers/{id}' AS resource_key, 'sys:twin:scene' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
