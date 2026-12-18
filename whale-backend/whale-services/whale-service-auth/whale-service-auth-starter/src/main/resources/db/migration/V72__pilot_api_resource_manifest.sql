-- =============================================================================
-- 文件        : V72__pilot_api_resource_manifest.sql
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
        SELECT 'whale-ops-audit:GET:/audit/v1/log/api/page' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/api/page' AS path_pattern, '后端接口日志分页查询（需审计日志查询权限' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/behavior/page' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/behavior/page' AS path_pattern, '前端用户行为埋点分页查询（需审计日志查询权限' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/export/{taskId}' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/export/{taskId}' AS path_pattern, '查询审计日志导出任务状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/frontend/page' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/frontend/page' AS path_pattern, '前端开发者日志分页查询（需审计日志查询权限' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/outbound/page' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/outbound/page' AS path_pattern, '后端出站三方调用日志分页查询（需审计日志查询权限' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/page' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/page' AS path_pattern, '分页条件查询：支持用户 / 模块 / 操作类型 / 结果 / 时间范围 / traceId' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/trace/{traceId}' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/trace/{traceId}' AS path_pattern, '按 traceId 聚合一次请求在各服务产生的审计轨迹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/{id}' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'GET' AS http_method, '/audit/v1/log/{id}' AS path_pattern, '单条详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/internal/mq/dlq/replay' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'POST' AS http_method, '/audit/internal/mq/dlq/replay' AS path_pattern, '重放死信队列消息（单次最多 100 条）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/v1/log/behavior/batch' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'POST' AS http_method, '/audit/v1/log/behavior/batch' AS path_pattern, '接收前端行为埋点批量上报（permitAll，投递落库后立即返回）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/v1/log/export' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'POST' AS http_method, '/audit/v1/log/export' AS path_pattern, '提交审计日志异步导出任务（AUTH-08）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/v1/log/frontend/batch' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'POST' AS http_method, '/audit/v1/log/frontend/batch' AS path_pattern, '接收前端 console 日志批量上报（permitAll，投递落库后立即返回）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/v1/log/ingest' AS resource_key, 'API' AS resource_type, 'whale-ops-audit' AS service_name, 'POST' AS http_method, '/audit/v1/log/ingest' AS path_pattern, '接收其他服务转发的审计记录（内网摄入，P1-3 跨库汇聚）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/internal/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'DELETE' AS http_method, '/file/v1/internal/{id}' AS path_pattern, '内网删除文件（逻辑删除，交由回收站保留期满后物理清理）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/share/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'DELETE' AS http_method, '/file/v1/share/{id}' AS path_pattern, '撤销分享链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'DELETE' AS http_method, '/file/v1/{id}' AS path_pattern, '删除文件元数据（逻辑删除并记录删除时间，物理对象保留至回收站到期清理）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/{id}/versions/{targetVersion}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'DELETE' AS http_method, '/file/v1/{id}/versions/{targetVersion}' AS path_pattern, '删除指定历史版本：逻辑删除并释放配额，由回收站到期任务物理清理' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/batch/download' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/batch/download' AS path_pattern, '打包下载多个文件（ZIP 流式响应，不支持 Range 续传）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/internal/changes' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/internal/changes' AS path_pattern, '按更新时间游标分页查询文件变更流' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/internal/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/internal/{id}' AS path_pattern, '文件元数据（变更视图，含状态与逻辑删除标记）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/internal/{id}/content' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/internal/{id}/content' AS path_pattern, '读取文件内容（支持 HTTP Range 分段）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/page' AS path_pattern, '分页查询文件元数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/quota' AS path_pattern, '查询个人、租户、桶三维存储配额与用量' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota/buckets' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/quota/buckets' AS path_pattern, '按桶查询当前租户的配额用量（租户管理员视图）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota/settings' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/quota/settings' AS path_pattern, '查询当前租户的生效配额设置与来源（全局默认 / 租户覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/recycle/page' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/recycle/page' AS path_pattern, '分页查询回收站文件（已逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/share/page' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/share/page' AS path_pattern, '分页查询分享链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/share/{token}' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/share/{token}' AS path_pattern, '凭令牌查看分享元数据' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/share/{token}/download' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/share/{token}/download' AS path_pattern, '凭令牌下载文件内容（支持 HTTP Range 分段，每次请求占用一次下载次数）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/storage/plugins' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/storage/plugins' AS path_pattern, '查询已装配的存储插件清单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/upload-policy' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/upload-policy' AS path_pattern, '查询当前生效的上传策略视图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/upload/chunk/{uploadId}/status' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/upload/chunk/{uploadId}/status' AS path_pattern, '查询分片上传会话的已上传分片索引' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/download' AS path_pattern, '流式下载文件内容（支持 HTTP Range 分段）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/presigned' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/presigned' AS path_pattern, '生成预签名下载 URL' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/preview' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/preview' AS path_pattern, '在线预览文件内容：安全类型以 {@code inline} 呈现，其余类型回落 {@code attachment} 下载' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/versions' AS path_pattern, '查询文件的版本组（包含根版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions/deleted' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/versions/deleted' AS path_pattern, '查询版本组内已逻辑删除的历史版本（不含根版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions/{targetVersion}/download' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'GET' AS http_method, '/file/v1/{id}/versions/{targetVersion}/download' AS path_pattern, '下载指定历史版本内容：不影响当前内容、不产生新版本；支持 HTTP Range' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/batch/delete' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/batch/delete' AS path_pattern, '批量逻辑删除文件（逐项返回结果，单项失败不影响其余项）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/upload' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/upload' AS path_pattern, '上传文件（内网服务间接口，外部经网关不可达）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/upload/chunk/complete' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/upload/chunk/complete' AS path_pattern, '完成内网分片上传并登记文件元数据' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/upload/chunk/init' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/upload/chunk/init' AS path_pattern, '初始化内网分片上传会话（供报表导出等可信服务上传大文件）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/upload/chunk/part' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/upload/chunk/part' AS path_pattern, '上传内网分片上传的单个分片' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/upload/rapid' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/upload/rapid' AS path_pattern, '内网秒传：按 MD5 与大小匹配已有物理对象，命中时仅登记新元数据' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/{id}/lock' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/{id}/lock' AS path_pattern, '归档锁定文件（状态置 2，幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/internal/{id}/unlock' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/internal/{id}/unlock' AS path_pattern, '解除归档锁定（状态恢复 1，幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/share' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/share' AS path_pattern, '创建分享链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/storage-migrations' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/storage-migrations' AS path_pattern, '触发一批存储迁移' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/upload' AS path_pattern, '上传文件（普通全量上传）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/complete' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/upload/chunk/complete' AS path_pattern, '完成分片上传：校验完整性后合并落存储并登记元数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/init' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/upload/chunk/init' AS path_pattern, '初始化分片上传会话（支持传入既有 uploadId 续传）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/part' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/upload/chunk/part' AS path_pattern, '上传单个分片（同一索引重复上传覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/rapid' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/upload/rapid' AS path_pattern, '秒传（哈希去重）：命中已有物理对象时仅登记新元数据，不重复上传内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/restore' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/{id}/restore' AS path_pattern, '恢复回收站文件：重新占用个人配额并清除逻辑删除标记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/{id}/versions' AS path_pattern, '上传文件新版本：写入新物理对象并登记版本行，版本号取组内最大值 + 1' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions/{targetVersion}/restore' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/{id}/versions/{targetVersion}/restore' AS path_pattern, '在配额内找回已删除的历史版本；文件本身必须未删除' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions/{targetVersion}/rollback' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'POST' AS http_method, '/file/v1/{id}/versions/{targetVersion}/rollback' AS path_pattern, '回滚到指定历史版本：把目标版本内容复制为新版本（版本号取组内最大值 + 1）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/quota/settings' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'PUT' AS http_method, '/file/v1/quota/settings' AS path_pattern, '保存当前租户的配额覆盖设置；平台超管权限，不授予租户管理员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/upload-policy' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'PUT' AS http_method, '/file/v1/upload-policy' AS path_pattern, '整表替换按权限码的上传规则，并返回更新后的视图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/{id}/move' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'PUT' AS http_method, '/file/v1/{id}/move' AS path_pattern, '跨桶移动文件：先迁移物理对象，成功后再更新元数据桶名' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/{id}/rename' AS resource_key, 'API' AS resource_type, 'whale-service-file' AS service_name, 'PUT' AS http_method, '/file/v1/{id}/rename' AS path_pattern, '重命名文件原始文件名（不改变对象键与存储文件名）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-ops-audit:GET:/audit/v1/log/api/page' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/behavior/page' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/export/{taskId}' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/frontend/page' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/outbound/page' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/page' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/trace/{traceId}' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:GET:/audit/v1/log/{id}' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-ops-audit:POST:/audit/v1/log/export' AS resource_key, 'sys:audit:log:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/share/{id}' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/{id}' AS resource_key, 'sys:file:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:DELETE:/file/v1/{id}/versions/{targetVersion}' AS resource_key, 'sys:file:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/batch/download' AS resource_key, 'sys:file:download' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/page' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota/buckets' AS resource_key, 'sys:file:quota:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/quota/settings' AS resource_key, 'sys:file:quota:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/recycle/page' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/share/page' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/storage/plugins' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/upload-policy' AS resource_key, 'sys:file:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/upload/chunk/{uploadId}/status' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/download' AS resource_key, 'sys:file:download' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/presigned' AS resource_key, 'sys:file:download' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/preview' AS resource_key, 'sys:file:download' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions/deleted' AS resource_key, 'sys:file:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:GET:/file/v1/{id}/versions/{targetVersion}/download' AS resource_key, 'sys:file:download' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/batch/delete' AS resource_key, 'sys:file:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/share' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/storage-migrations' AS resource_key, 'sys:file:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/complete' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/init' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/chunk/part' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/upload/rapid' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/restore' AS resource_key, 'sys:file:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions/{targetVersion}/restore' AS resource_key, 'sys:file:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:POST:/file/v1/{id}/versions/{targetVersion}/rollback' AS resource_key, 'sys:file:upload' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/quota/settings' AS resource_key, 'sys:file:quota:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/upload-policy' AS resource_key, 'sys:file:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/{id}/move' AS resource_key, 'sys:file:manage' AS perm_code
        UNION ALL
        SELECT 'whale-service-file:PUT:/file/v1/{id}/rename' AS resource_key, 'sys:file:upload' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
