-- =============================================================================
-- 文件        : V77__b2_3_content_collab_api_resource_manifest.sql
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
        SELECT 'whale-bi:DELETE:/bi/v1/chart/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/chart/{id}' AS path_pattern, '删除图表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/dashboard/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/dashboard/{id}' AS path_pattern, '删除大屏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/dataset/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/dataset/{id}' AS path_pattern, '删除数据集' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/datasource/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/datasource/{id}' AS path_pattern, '删除数据源（仍被数据集引用时拒绝）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/extract/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/extract/{id}' AS path_pattern, '删除抽取任务（同时删除宽表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/folder/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/folder/{id}' AS path_pattern, '删除目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/open-app/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/open-app/{id}' AS path_pattern, '删除应用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/pre-aggregate/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/pre-aggregate/{id}' AS path_pattern, '删除预聚合（同时删除汇总表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/scope-member/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/scope-member/{id}' AS path_pattern, '删除映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/share/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/share/{id}' AS path_pattern, '撤销分享' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/subscription/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/subscription/{id}' AS path_pattern, '删除订阅' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/theme/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'DELETE' AS http_method, '/bi/v1/theme/{id}' AS path_pattern, '删除主题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/open/v1/dashboard/{code}/spec' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/open/v1/dashboard/{code}/spec' AS path_pattern, '已发布大屏 spec（不含数据集 SQL）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/chart/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/chart/page' AS path_pattern, '分页查询图表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/chart/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/chart/{id}' AS path_pattern, '图表详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dashboard/page' AS path_pattern, '分页查询大屏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/published/{code}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dashboard/published/{code}' AS path_pattern, '查看已发布快照（默认最新版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dashboard/{id}' AS path_pattern, '大屏详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dashboard/{id}/versions' AS path_pattern, '发布版本列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dataset/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dataset/page' AS path_pattern, '分页查询数据集' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dataset/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/dataset/{id}' AS path_pattern, '数据集详情（含字段明细）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/datasource/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/datasource/page' AS path_pattern, '分页查询数据源' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/datasource/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/datasource/{id}' AS path_pattern, '数据源详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/export' AS path_pattern, '分页查询导出任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/export/{id}' AS path_pattern, '任务详情（前端轮询）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/export/{id}/download' AS path_pattern, '下载导出文件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/extract' AS path_pattern, '分页查询抽取任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/extract/{id}' AS path_pattern, '任务详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}/checks' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/extract/{id}/checks' AS path_pattern, '最近对账记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}/runs' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/extract/{id}/runs' AS path_pattern, '最近运行明细' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/folder' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/folder' AS path_pattern, '查询全部目录（平铺，前端组装树）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/meta' AS path_pattern, '查询服务元信息' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/open-app/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/open-app/page' AS path_pattern, '分页查询开放应用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/open-app/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/open-app/{id}' AS path_pattern, '应用详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/pre-aggregate' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/pre-aggregate' AS path_pattern, '分页查询预聚合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/pre-aggregate/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/pre-aggregate/{id}' AS path_pattern, '详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/query-log/page' AS path_pattern, '分页查询审计日志' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/slow' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/query-log/slow' AS path_pattern, '慢查询榜' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/summary' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/query-log/summary' AS path_pattern, '按渠道汇总' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/scope-member' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/scope-member' AS path_pattern, '查询数据集下的范围映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/share/page' AS path_pattern, '分页查询分享配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/{code}/anonymous-link' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/share/{code}/anonymous-link' AS path_pattern, '生成匿名嵌入链接（ts + nonce + sign）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/share/{id}' AS path_pattern, '分享配置详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/subscription' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/subscription' AS path_pattern, '分页查询订阅' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/subscription/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/subscription/{id}' AS path_pattern, '订阅详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/options' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/theme/options' AS path_pattern, '启用主题选项（下拉用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/page' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/theme/page' AS path_pattern, '分页查询主题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'GET' AS http_method, '/bi/v1/theme/{id}' AS path_pattern, '主题详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/open/v1/embed/{code}/data' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/open/v1/embed/{code}/data' AS path_pattern, '嵌入页取数（票据或匿名签名）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/open/v1/query' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/open/v1/query' AS path_pattern, '开放 API 取数' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/chart' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/chart' AS path_pattern, '新建图表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/chart/{id}/preview-data' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/chart/{id}/preview-data' AS path_pattern, '按图表配置取数（强制租户条件）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dashboard' AS path_pattern, '新建大屏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/published/{code}/data' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dashboard/published/{code}/data' AS path_pattern, '渲染已发布快照的组件数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/copy' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dashboard/{id}/copy' AS path_pattern, '复制大屏（只复制草稿布局）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dashboard/{id}/publish' AS path_pattern, '发布大屏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/rollback' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dashboard/{id}/rollback' AS path_pattern, '回滚到指定版本（复制旧快照新建版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dataset' AS path_pattern, '新建数据集' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/validate' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dataset/validate' AS path_pattern, '校验 SQL 并返回字段发现结果（不落库）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/{id}/fields' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dataset/{id}/fields' AS path_pattern, '重新发现字段并覆盖保存' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/{id}/preview' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/dataset/{id}/preview' AS path_pattern, '预览数据集前 50 行（强制租户条件）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/datasource' AS path_pattern, '新建数据源' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource/test-connection' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/datasource/test-connection' AS path_pattern, '测试未保存的数据源配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource/{id}/test-connection' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/datasource/{id}/test-connection' AS path_pattern, '测试已保存数据源的连接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/export' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/export' AS path_pattern, '提交导出任务（异步生成 CSV / XLSX 并上传 whale-file）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/extract' AS path_pattern, '新建抽取任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract/{id}/check' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/extract/{id}/check' AS path_pattern, '执行一次对账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract/{id}/run' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/extract/{id}/run' AS path_pattern, '手动运行一次抽取' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/folder' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/folder' AS path_pattern, '新建目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/open-app' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/open-app' AS path_pattern, '新建应用（返回一次性 AppSecret）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/open-app/{id}/rotate-secret' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/open-app/{id}/rotate-secret' AS path_pattern, '轮换 AppSecret（旧密钥立即失效）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/pre-aggregate' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/pre-aggregate' AS path_pattern, '新建预聚合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/pre-aggregate/{id}/refresh' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/pre-aggregate/{id}/refresh' AS path_pattern, '手动刷新一次汇总表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/scope-member' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/scope-member' AS path_pattern, '新增映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/share' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/share' AS path_pattern, '新建分享配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/share/{code}/ticket' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/share/{code}/ticket' AS path_pattern, '签发一次性嵌入票据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/subscription' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/subscription' AS path_pattern, '新建订阅' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/subscription/{id}/send' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/subscription/{id}/send' AS path_pattern, '立即推送一次（配置验证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/theme' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'POST' AS http_method, '/bi/v1/theme' AS path_pattern, '新建主题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/chart/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/chart/{id}' AS path_pattern, '编辑图表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dashboard/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/dashboard/{id}' AS path_pattern, '更新大屏元信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dashboard/{id}/save-layout' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/dashboard/{id}/save-layout' AS path_pattern, '保存布局（编辑器唯一写入口，乐观锁）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dataset/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/dataset/{id}' AS path_pattern, '编辑数据集' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/datasource/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/datasource/{id}' AS path_pattern, '编辑数据源' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/extract/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/extract/{id}' AS path_pattern, '编辑抽取任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/folder/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/folder/{id}' AS path_pattern, '编辑目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/open-app/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/open-app/{id}' AS path_pattern, '编辑应用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/pre-aggregate/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/pre-aggregate/{id}' AS path_pattern, '编辑预聚合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/scope-member/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/scope-member/{id}' AS path_pattern, '编辑映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/share/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/share/{id}' AS path_pattern, '编辑分享配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/subscription/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/subscription/{id}' AS path_pattern, '编辑订阅' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/theme/{id}' AS resource_key, 'API' AS resource_type, 'whale-bi' AS service_name, 'PUT' AS http_method, '/bi/v1/theme/{id}' AS path_pattern, '编辑主题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/comment/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/comment/{id}' AS path_pattern, '删除评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/page/{id}' AS path_pattern, '删除页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}/purge' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/page/{id}/purge' AS path_pattern, '彻底清除回收站子树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}/share/{shareId}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/page/{id}/share/{shareId}' AS path_pattern, '撤销页面分享链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{pageId}/attachment/{attachmentId}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/page/{pageId}/attachment/{attachmentId}' AS path_pattern, '解除附件引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/space/{id}' AS path_pattern, '归档空间（仅 OWNER）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{spaceId}/member/{memberId}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/space/{spaceId}/member/{memberId}' AS path_pattern, '移除成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{spaceId}/recycle' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/space/{spaceId}/recycle' AS path_pattern, '清空空间回收站' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/tag/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/tag/{id}' AS path_pattern, '删除标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'DELETE' AS http_method, '/doc/v1/template/{id}' AS path_pattern, '删除模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/internal/page/changes' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/internal/page/changes' AS path_pattern, '查询公开已发布页面的增量变更' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/internal/page/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/internal/page/{id}' AS path_pattern, '读取公开已发布页面快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/meta' AS path_pattern, '读取文档服务运行元信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/by-slug' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/by-slug' AS path_pattern, '按空间与路径定位页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/star/page' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/star/page' AS path_pattern, '分页查询我的收藏' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{id}' AS path_pattern, '页面详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/acl' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{id}/acl' AS path_pattern, '查询页面授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/approval' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{id}/approval' AS path_pattern, '查询页面发布审批状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/export' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{id}/export' AS path_pattern, '导出页面正文' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/share' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{id}/share' AS path_pattern, '查询页面分享记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/activity' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/activity' AS path_pattern, '分页查询页面动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/attachment' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/attachment' AS path_pattern, '查询页面附件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/attachment/{attachmentId}/content' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/attachment/{attachmentId}/content' AS path_pattern, '读取附件内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/backlink' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/backlink' AS path_pattern, '查询页面反向链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/comment' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/comment' AS path_pattern, '查询页面评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/comment/unread' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/comment/unread' AS path_pattern, '查询页面评论未读数' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/tag' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/tag' AS path_pattern, '查询页面标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/version/page' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/version/page' AS path_pattern, '分页查询版本历史' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/version/{revision}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/page/{pageId}/version/{revision}' AS path_pattern, '版本详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/recent' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/recent' AS path_pattern, '查询我的最近访问' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/search' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/search' AS path_pattern, '搜索已发布页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/share/{token}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/share/{token}' AS path_pattern, '按令牌读取分享页面（登录内只读）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/my' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/my' AS path_pattern, '查询我加入或拥有的空间' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/page' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/page' AS path_pattern, '分页查询我可访问的空间' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/{id}' AS path_pattern, '空间详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{id}/member' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/{id}/member' AS path_pattern, '查询空间成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/recycle/page' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/{spaceId}/recycle/page' AS path_pattern, '分页查询空间回收站' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/tag' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/{spaceId}/tag' AS path_pattern, '查询空间标签及页面数量' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/tree' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/space/{spaceId}/tree' AS path_pattern, '查询空间页面树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/template' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/template' AS path_pattern, '查询可用模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'GET' AS http_method, '/doc/v1/template/{id}' AS path_pattern, '查询模板详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/internal/approval/callback' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/internal/approval/callback' AS path_pattern, '接收工作流审批结果' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/internal/ops/orphan-attachment-cleanup' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/internal/ops/orphan-attachment-cleanup' AS path_pattern, '手工触发孤儿附件引用清理' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page' AS path_pattern, '新建页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/archive' AS path_pattern, '归档页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/duplicate' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/duplicate' AS path_pattern, '复制页面（可含子树）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/import' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/import' AS path_pattern, '导入 Markdown / HTML 覆盖页面正文' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/move' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/move' AS path_pattern, '移动页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/publish' AS path_pattern, '发布页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/restore' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/restore' AS path_pattern, '取消归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/share' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/share' AS path_pattern, '创建页面分享链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/star' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/star' AS path_pattern, '切换页面收藏状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/submit-approval' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/submit-approval' AS path_pattern, '提交发布审批；审批关闭时直接发布' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/trash/restore' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{id}/trash/restore' AS path_pattern, '恢复回收站子树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/attachment' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{pageId}/attachment' AS path_pattern, '上传附件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/comment' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{pageId}/comment' AS path_pattern, '新增评论或回复' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/comment/read' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{pageId}/comment/read' AS path_pattern, '标记页面评论已读' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/version' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{pageId}/version' AS path_pattern, '手动保存当前版本快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/version/{revision}/restore' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/page/{pageId}/version/{revision}/restore' AS path_pattern, '恢复历史版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/space' AS path_pattern, '创建空间' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space/{id}/member' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/space/{id}/member' AS path_pattern, '批量添加成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space/{spaceId}/tag' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/space/{spaceId}/tag' AS path_pattern, '创建空间标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/template' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/template' AS path_pattern, '新建模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/template/{id}/apply' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/template/{id}/apply' AS path_pattern, '从模板创建页面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/ws-ticket' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'POST' AS http_method, '/doc/v1/ws-ticket' AS path_pattern, '签发一次性协作 WS ticket' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/comment/{id}/resolve' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/comment/{id}/resolve' AS path_pattern, '解决或重新打开评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/page/{id}' AS path_pattern, '保存页面标题与正文' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}/acl' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/page/{id}/acl' AS path_pattern, '更新页面授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}/title' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/page/{id}/title' AS path_pattern, '仅更新页面标题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{pageId}/tag' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/page/{pageId}/tag' AS path_pattern, '全量替换页面标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/space/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/space/{id}' AS path_pattern, '更新空间信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/space/{spaceId}/member/{memberId}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/space/{spaceId}/member/{memberId}' AS path_pattern, '调整成员角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/tag/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/tag/{id}' AS path_pattern, '更新标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-doc' AS service_name, 'PUT' AS http_method, '/doc/v1/template/{id}' AS path_pattern, '更新模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/cert/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/cert/template/{id}' AS path_pattern, '删除模板（已被引用时拒绝）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/chapter/{chapterId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/course/chapter/{chapterId}' AS path_pattern, '删除章节及其课件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/ware/{wareId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/course/ware/{wareId}' AS path_pattern, '删除课件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/course/{id}' AS path_pattern, '逻辑删除课程（发布态不可删）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/credit/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/credit/rule/{id}' AS path_pattern, '删除规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/exam/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/exam/{id}' AS path_pattern, '删除考试（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/paper/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/paper/{id}' AS path_pattern, '删除试卷（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/paper/{id}/question/{questionId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/paper/{id}/question/{questionId}' AS path_pattern, '移出题目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/question/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/question/{id}' AS path_pattern, '删除题目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/training/session/{sessionId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/training/session/{sessionId}' AS path_pattern, '删除场次（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/training/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'DELETE' AS http_method, '/lms/v1/training/{id}' AS path_pattern, '逻辑删除培训班（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/export' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/analytics/export' AS path_pattern, '导出近 N 天快照为 CSV（聚合口径，不含个人信息）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/overview' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/analytics/overview' AS path_pattern, '看板总览' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/snapshot/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/analytics/snapshot/page' AS path_pattern, '历史快照分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/mine' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/attempt/mine' AS path_pattern, '我的作答记录分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/scores/mine' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/attempt/scores/mine' AS path_pattern, '我的成绩分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/{attemptId}/paper' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/attempt/{attemptId}/paper' AS path_pattern, '获取作答卷面' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/{attemptId}/result' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/attempt/{attemptId}/result' AS path_pattern, '查询某次作答结果（仅本人）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/cert/template/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/cert/template/page' AS path_pattern, '模板分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/cert/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/cert/template/{id}' AS path_pattern, '模板详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/mine' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/certificate/mine' AS path_pattern, '我的证书' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/certificate/page' AS path_pattern, '证书分页（管理端）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/certificate/{id}' AS path_pattern, '证书详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/course/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/course/page' AS path_pattern, '课程分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/course/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/course/{id}' AS path_pattern, '课程详情（含章节与课件）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/mine' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/credit/mine' AS path_pattern, '我的学分台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/credit/page' AS path_pattern, '台账分页（管理端）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/rule/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/credit/rule/page' AS path_pattern, '规则分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/credit/rule/{id}' AS path_pattern, '规则详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/summary' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/credit/summary' AS path_pattern, '年度汇总' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/exam/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/exam/page' AS path_pattern, '考试分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/exam/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/exam/{id}' AS path_pattern, '考试详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/grade/pending' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/grade/pending' AS path_pattern, '待判队列分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/grade/{attemptId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/grade/{attemptId}' AS path_pattern, '判分明细（含标准答案）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/member/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/integration/member/page' AS path_pattern, '员工快照分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/member/user/{userId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/integration/member/user/{userId}' AS path_pattern, '按平台账号查询快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/notify/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/integration/notify/page' AS path_pattern, '通知投递日志分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/learning/my' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/learning/my' AS path_pattern, '我的学习分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/meta' AS path_pattern, '查询 LMS 门禁状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/paper/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/paper/page' AS path_pattern, '试卷分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/paper/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/paper/{id}' AS path_pattern, '试卷详情（含题目清单）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/question/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/question/page' AS path_pattern, '题目分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/question/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/question/{id}' AS path_pattern, '题目详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/page' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/training/page' AS path_pattern, '培训班分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/training/{id}' AS path_pattern, '培训班详情（含场次与统计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/checkin' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/training/{id}/checkin' AS path_pattern, '签到明细（可按场次过滤）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/completion' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/training/{id}/completion' AS path_pattern, '完成认定（按签到与课程进度实时计算，不落库快照）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/hours' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/training/{id}/hours' AS path_pattern, '讲师课时台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/urge/leave-conflicts' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/urge/leave-conflicts' AS path_pattern, '查询培训班的场次与学员请假冲突（只读提示）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/urge/preview' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'GET' AS http_method, '/lms/v1/urge/preview' AS path_pattern, '预览单个培训班会催到谁（不投递）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/analytics/refresh' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/analytics/refresh' AS path_pattern, '刷新并落库某统计日的全院快照（同日重跑覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/attempt/start/{examId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/attempt/start/{examId}' AS path_pattern, '开始作答（存在未交卷记录时复用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/attempt/{attemptId}/submit' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/attempt/{attemptId}/submit' AS path_pattern, '交卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/cert/template' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/cert/template' AS path_pattern, '新建模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/certificate/issue' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/certificate/issue' AS path_pattern, '发证' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/certificate/{id}/renew' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/certificate/{id}/renew' AS path_pattern, '换发证书' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/course' AS path_pattern, '新建课程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course/chapter/{chapterId}/ware' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/course/chapter/{chapterId}/ware' AS path_pattern, '新增课件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course/{courseId}/chapter' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/course/{courseId}/chapter' AS path_pattern, '新增章节' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/credit/accrue' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/credit/accrue' AS path_pattern, '记账（同一业务事件幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/credit/rule' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/credit/rule' AS path_pattern, '新建规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/exam' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/exam' AS path_pattern, '新建考试' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/grade/{attemptId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/grade/{attemptId}' AS path_pattern, '提交判分' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/integration/member/sync' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/integration/member/sync' AS path_pattern, '触发员工目录全量同步' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/learning/enroll/{courseId}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/learning/enroll/{courseId}' AS path_pattern, '报名课程（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/learning/{courseId}/progress' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/learning/{courseId}/progress' AS path_pattern, '上报章节学习进度（只增不减）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/paper' AS path_pattern, '新建试卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper/{id}/generate' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/paper/{id}/generate' AS path_pattern, '规则抽题（可复现）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper/{id}/question' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/paper/{id}/question' AS path_pattern, '手工加题' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/question' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/question' AS path_pattern, '新建题目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/training' AS path_pattern, '新建培训班' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/session/{sessionId}/checkin' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/training/session/{sessionId}/checkin' AS path_pattern, '自助签到（学员本人）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/session/{sessionId}/checkin/supplement' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/training/session/{sessionId}/checkin/supplement' AS path_pattern, '补签（管理员，需留原因）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/training/{id}/assign' AS path_pattern, '批量必修分配（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/{id}/session' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/training/{id}/session' AS path_pattern, '新增场次（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/urge/run' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'POST' AS http_method, '/lms/v1/urge/run' AS path_pattern, '手动执行一轮催办（可按天补跑）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/attempt/{attemptId}/answers' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/attempt/{attemptId}/answers' AS path_pattern, '保存答案（可整卷或增量提交）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/cert/template/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/cert/template/{id}' AS path_pattern, '编辑模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/cert/template/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/cert/template/{id}/status' AS path_pattern, '启用 / 停用模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/certificate/{id}/revoke' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/certificate/{id}/revoke' AS path_pattern, '撤销证书' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/course/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/course/{id}' AS path_pattern, '编辑课程（发布态不可编辑）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/course/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/course/{id}/status' AS path_pattern, '课程发布 / 归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/credit/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/credit/rule/{id}' AS path_pattern, '编辑规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/credit/rule/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/credit/rule/{id}/status' AS path_pattern, '启用 / 停用规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/exam/{id}' AS path_pattern, '编辑考试（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/exam/{id}/close' AS path_pattern, '结课' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/exam/{id}/publish' AS path_pattern, '发布考试' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/paper/{id}' AS path_pattern, '编辑试卷（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/paper/{id}/archive' AS path_pattern, '归档试卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/paper/{id}/publish' AS path_pattern, '发布试卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/question/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/question/{id}' AS path_pattern, '编辑题目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/question/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/question/{id}/status' AS path_pattern, '启用 / 停用题目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/training/{id}' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/training/{id}' AS path_pattern, '编辑培训班（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/training/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-lms' AS service_name, 'PUT' AS http_method, '/lms/v1/training/{id}/status' AS path_pattern, '发布 / 结课' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/cart/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'DELETE' AS http_method, '/mall/v1/cart/item/{id}' AS path_pattern, '删除条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'DELETE' AS http_method, '/mall/v1/category/{id}' AS path_pattern, '删除类目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'DELETE' AS http_method, '/mall/v1/product/{id}' AS path_pattern, '删除商品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/activity/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/activity/page' AS path_pattern, '活动分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/activity/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/activity/{id}' AS path_pattern, '活动详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/admin/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/after-sale/admin/page' AS path_pattern, '售后列表（运营，全量）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/after-sale/page' AS path_pattern, '我的售后列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/after-sale/{id}' AS path_pattern, '售后详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/cart' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/cart' AS path_pattern, '查看购物车' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/category/tree' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/category/tree' AS path_pattern, '类目树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/channel/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/channel/page' AS path_pattern, '渠道分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/available' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/coupon/available' AS path_pattern, '当前订单可用的券（含不可用及原因）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/mine' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/coupon/mine' AS path_pattern, '我的券分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/coupon/page' AS path_pattern, '券模板分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/coupon/{id}' AS path_pattern, '券模板详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/freight-template/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/freight-template/page' AS path_pattern, '运费模板分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/freight-template/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/freight-template/{id}' AS path_pattern, '运费模板详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/member/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/member/page' AS path_pattern, '会员分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/member/{id}' AS path_pattern, '会员详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/meta' AS path_pattern, '门面信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/my' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/order/my' AS path_pattern, '我的订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/order/page' AS path_pattern, '运营订单列表（全量）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/order/{id}' AS path_pattern, '订单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/product/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/product/page' AS path_pattern, '商品分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/product/{id}' AS path_pattern, '商品详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/report/daily' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/report/daily' AS path_pattern, '运营日报表（按日聚合订单头，不建快照表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/order/{orderNo}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/shipment/order/{orderNo}' AS path_pattern, '某订单的发货单列表（买家可看自己的）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/shipment/page' AS path_pattern, '发货单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/shipment/{id}' AS path_pattern, '发货单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/stock/page' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'GET' AS http_method, '/mall/v1/stock/page' AS path_pattern, '库存分页（按 SKU 编码筛选）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/internal/order/paid' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/internal/order/paid' AS path_pattern, '支付结果回调（供 {@code whale-pay} 调用，幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/internal/order/refunded' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/internal/order/refunded' AS path_pattern, '退款结果回调（供 {@code whale-pay} 调用，幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/internal/shipment/delivered' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/internal/shipment/delivered' AS path_pattern, '签收回调（供物流平台/轨迹服务调用，幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/internal/stock/inbound' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/internal/stock/inbound' AS path_pattern, 'WMS 入库联动（供 WMS/ERP 调用，docNo 幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/activity' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/activity' AS path_pattern, '新建/更新活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/activity/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/activity/{id}/status' AS path_pattern, '启停活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale' AS path_pattern, '申请售后' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/approve' AS path_pattern, '审核通过（仅退款立即退款；退货类进入待退货）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/cancel' AS path_pattern, '买家撤销（仅待审核；换货单在待退货阶段也可撤销）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/confirm-return' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/confirm-return' AS path_pattern, '运营确认收到退货（待退货 → 审核通过并发起退款 / 换货补发中）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/exchange-shipment' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/exchange-shipment' AS path_pattern, '换货补发：创建补发发货单并把售后单结到已换货' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/reject' AS path_pattern, '驳回售后（待审核与待退货均可驳）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/return-logistics' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/after-sale/{id}/return-logistics' AS path_pattern, '买家回填退货物流单号（待退货状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/cart/item' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/cart/item' AS path_pattern, '加入购物车' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/category' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/category' AS path_pattern, '新建类目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/channel' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/channel' AS path_pattern, '新建渠道' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/coupon' AS path_pattern, '新建券模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon/{id}/claim' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/coupon/{id}/claim' AS path_pattern, '买家领券' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/coupon/{id}/status' AS path_pattern, '启停券模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/freight-template' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/freight-template' AS path_pattern, '新建运费模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/freight-template/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/freight-template/{id}/status' AS path_pattern, '启停运费模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/member' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/member' AS path_pattern, '登记会员（按用户 ID upsert）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/member/{id}/remove' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/member/{id}/remove' AS path_pattern, '删除会员登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order' AS path_pattern, '下单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/preview' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order/preview' AS path_pattern, '下单试算' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order/{id}/cancel' AS path_pattern, '取消订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order/{id}/complete' AS path_pattern, '完成订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order/{id}/pay' AS path_pattern, '买家发起支付（创建支付单并支付；成功后由 whale-pay 异步回调推进订单状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/refund' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/order/{id}/refund' AS path_pattern, '整单退款（商城运营）：订单进入 REFUNDING，退款成功由 whale-pay 回调终态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/product' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/product' AS path_pattern, '新建商品（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/shipment' AS path_pattern, '建发货单并发货' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/shipment/{id}/cancel' AS path_pattern, '作废发货单（释放已发数量与预占库存）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment/{id}/delivered' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'POST' AS http_method, '/mall/v1/shipment/{id}/delivered' AS path_pattern, '手工签收（物流平台未接通时的兜底）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/cart/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/cart/item/{id}' AS path_pattern, '修改数量' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/cart/select' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/cart/select' AS path_pattern, '批量修改选中态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/category/{id}' AS path_pattern, '编辑类目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/channel/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/channel/{id}' AS path_pattern, '编辑渠道' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/channel/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/channel/{id}/status' AS path_pattern, '启用 / 停用渠道' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/coupon/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/coupon/{id}' AS path_pattern, '编辑券模板（不影响已领出的券）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/freight-template/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/freight-template/{id}' AS path_pattern, '编辑运费模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/product/{id}' AS path_pattern, '编辑商品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/product/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/product/{id}/status' AS path_pattern, '上架 / 下架' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/stock/{skuId}' AS resource_key, 'API' AS resource_type, 'whale-mall' AS service_name, 'PUT' AS http_method, '/mall/v1/stock/{skuId}' AS path_pattern, '调整可售库存（增量）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/album/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/album/{id}' AS path_pattern, '逻辑删除专辑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/artist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/artist/{id}' AS path_pattern, '逻辑删除歌手' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/official/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/playlist/official/{id}' AS path_pattern, '逻辑删除官方歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/official/{id}/song/{songId}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/playlist/official/{id}/song/{songId}' AS path_pattern, '从官方歌单移除歌曲（运营维护，幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/playlist/{id}' AS path_pattern, '逻辑删除自己的歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/{id}/song/{songId}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/playlist/{id}/song/{songId}' AS path_pattern, '从歌单移除歌曲（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/song/{id}' AS path_pattern, '逻辑删除歌曲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/song/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/song/{id}/like' AS path_pattern, '取消收藏（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/tag/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/tag/{id}' AS path_pattern, '逻辑删除标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/user/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'DELETE' AS http_method, '/music/v1/user/song/{id}' AS path_pattern, '用户删除自己的作品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/stream/{songId}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/stream/{songId}' AS path_pattern, '按票据流式播放歌曲音频' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/album/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/album/page' AS path_pattern, '专辑分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/album/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/album/{id}' AS path_pattern, '专辑详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/appeal/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/appeal/page' AS path_pattern, '申诉复核分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/artist/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/artist/page' AS path_pattern, '歌手分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/artist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/artist/{id}' AS path_pattern, '歌手详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/chart/hot' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/chart/hot' AS path_pattern, '热门榜单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/chart/new' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/chart/new' AS path_pattern, '新歌榜单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/comment/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/comment/page' AS path_pattern, '审核队列分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/copyright/agreement/current' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/copyright/agreement/current' AS path_pattern, '查询当前协议版本与本人签署状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/home' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/home' AS path_pattern, '首页聚合：热门歌曲、新歌、官方歌单与热门标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/meta' AS path_pattern, '读取音乐服务运行元信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/my/likes' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/my/likes' AS path_pattern, '我的收藏分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/my/songs' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/my/songs' AS path_pattern, '我的作品（含自听作品，供编辑回填）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/play/history' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/play/history' AS path_pattern, '最近播放分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/official/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/playlist/official/page' AS path_pattern, '官方歌单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/playlist/page' AS path_pattern, '歌单分页：公开歌单（含官方）与本人私有歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/playlist/{id}' AS path_pattern, '歌单详情（含歌曲与排序号）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/public/song/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/public/song/page' AS path_pattern, '用户侧公开歌曲分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/public/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/public/song/{id}' AS path_pattern, '用户侧歌曲详情，私有 / 下架 / 跨租户一律按不存在处理' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/search' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/search' AS path_pattern, '站内搜索；关键词为空时返回稳定的空结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/song/page' AS path_pattern, '运营歌曲分页（含草稿与自听作品）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/song/{id}' AS path_pattern, '运营歌曲详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/{id}/comment/page' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/song/{id}/comment/page' AS path_pattern, '歌曲评论分页（仅可见评论，顶级评论携带回复）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/tag/list' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'GET' AS http_method, '/music/v1/tag/list' AS path_pattern, '查询全部标签（用户侧筛选也复用该接口）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/album' AS path_pattern, '新增专辑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/album/{id}/offline' AS path_pattern, '下架专辑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/album/{id}/publish' AS path_pattern, '上架专辑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/appeal/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/appeal/{id}/approve' AS path_pattern, '申诉通过：版权恢复为有效并保持下架（需运营重新上架）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/appeal/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/appeal/{id}/reject' AS path_pattern, '申诉驳回：歌曲保持版权下架' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/artist' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/artist' AS path_pattern, '新增歌手' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/comment/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/comment/{id}/approve' AS path_pattern, '审核通过（PENDING / HIDDEN → VISIBLE，幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/comment/{id}/hide' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/comment/{id}/hide' AS path_pattern, '隐藏评论（→ HIDDEN，幂等，立即对用户不可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/copyright/agreement/accept' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/copyright/agreement/accept' AS path_pattern, '签署当前协议版本（同一版本重复签署幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/play/progress' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/play/progress' AS path_pattern, '上报播放进度（同一歌曲重复上报幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/play/ticket' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/play/ticket' AS path_pattern, '申请播放票据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/playlist' AS path_pattern, '创建用户歌单，所有者固定为当前用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/official' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/playlist/official' AS path_pattern, '创建官方歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/official/{id}/song' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/playlist/official/{id}/song' AS path_pattern, '向官方歌单加歌（运营维护；重复加入幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/{id}/song' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/playlist/{id}/song' AS path_pattern, '向歌单加歌（仅所有者；重复加入幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song' AS path_pattern, '运营新增歌曲（默认草稿，需显式发布）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/appeal' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/appeal' AS path_pattern, '上传者提交版权下架申诉' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/comment' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/comment' AS path_pattern, '发表评论或回复' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/like' AS path_pattern, '收藏歌曲（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/offline' AS path_pattern, '下架歌曲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/publish' AS path_pattern, '上架歌曲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/takedown' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/song/{id}/takedown' AS path_pattern, '版权下架歌曲：强制下线并拒绝播放' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/tag' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/tag' AS path_pattern, '新增标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/user/song' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'POST' AS http_method, '/music/v1/user/song' AS path_pattern, '用户上传歌曲（需已签署当前版本版权协议，创建即发布）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/album/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/album/{id}' AS path_pattern, '更新专辑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/artist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/artist/{id}' AS path_pattern, '更新歌手' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/official/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/playlist/official/{id}' AS path_pattern, '修改官方歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/official/{id}/sort' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/playlist/official/{id}/sort' AS path_pattern, '重排官方歌单歌曲（运营维护）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/playlist/{id}' AS path_pattern, '修改自己的歌单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/{id}/sort' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/playlist/{id}/sort' AS path_pattern, '重排歌单内歌曲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/song/{id}' AS path_pattern, '运营更新歌曲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/tag/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/tag/{id}' AS path_pattern, '更新标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/user/song/{id}' AS resource_key, 'API' AS resource_type, 'whale-music' AS service_name, 'PUT' AS http_method, '/music/v1/user/song/{id}' AS path_pattern, '用户编辑自己的作品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/activity/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/activity/page' AS path_pattern, '组织生活分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/activity/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/activity/{id}' AS path_pattern, '组织生活详情（含签到明细）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/branch/page' AS path_pattern, '支部分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/term-due' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/branch/term-due' AS path_pattern, '换届到期支部（M-P4，落在看板查看权限下）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/tree' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/branch/tree' AS path_pattern, '支部树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/branch/{id}' AS path_pattern, '支部详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/page' AS path_pattern, '管理列表分页（含全部状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/portal/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/portal/page' AS path_pattern, '党建园地阅读列表（仅已发布且当前用户可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/portal/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/portal/{id}' AS path_pattern, '党建园地阅读详情（仅已发布且当前用户可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/{id}' AS path_pattern, '管理详情（未审内容仅作者与审核人可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}/audits' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/{id}/audits' AS path_pattern, '审核轨迹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}/reads' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/content/{id}/reads' AS path_pattern, '阅读记录（内容作者与审核人可查）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/fee/bill/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/fee/bill/page' AS path_pattern, '党费账单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/fee/rule' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/fee/rule' AS path_pattern, '党费标准列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/member/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/member/page' AS path_pattern, '党员档案分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/member/{id}' AS path_pattern, '党员档案详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/meta' AS path_pattern, '查询党政工会门禁状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/metric/export' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/metric/export' AS path_pattern, '党务数据脱敏导出（CSV，只含聚合数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/metric/overview' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/metric/overview' AS path_pattern, '党务看板总览（无当日快照时实时计算，并标记 live）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/notice/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/notice/page' AS path_pattern, '通知留痕分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/my' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/my' AS path_pattern, '我的报名分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/page' AS path_pattern, '管理端活动分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/portal/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/portal/page' AS path_pattern, '园地活动分页（仅已发布）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/portal/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/portal/{id}' AS path_pattern, '园地活动详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/{id}' AS path_pattern, '管理端活动详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/{id}/signups' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/activity/{id}/signups' AS path_pattern, '活动报名名单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/member/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/member/page' AS path_pattern, '会员台账分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/member/{id}' AS path_pattern, '会员详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/metric/export' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/metric/export' AS path_pattern, '工会数据脱敏导出' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/metric/overview' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/metric/overview' AS path_pattern, '工会看板总览' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/proposal/page' AS path_pattern, '管理端提案分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/portal/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/proposal/portal/page' AS path_pattern, '园地我的提案分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/portal/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/proposal/portal/{id}' AS path_pattern, '园地提案详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/proposal/{id}' AS path_pattern, '管理端提案详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/relief/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/relief/page' AS path_pattern, '申请列表分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/relief/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/relief/{id}' AS path_pattern, '申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/my' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/welfare/my' AS path_pattern, '我的福利分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/page' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/welfare/page' AS path_pattern, '批次分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/welfare/{id}' AS path_pattern, '批次详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/{id}/items' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'GET' AS http_method, '/party/v1/union/welfare/{id}/items' AS path_pattern, '批次明细分页（可按签收状态过滤）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/activity' AS path_pattern, '新建组织生活计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/activity/{id}/archive' AS path_pattern, '归档组织生活（终态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/activity/{id}/complete' AS path_pattern, '标记为已召开' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/signin' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/activity/{id}/signin' AS path_pattern, '整场签到录入' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/branch' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/branch' AS path_pattern, '新建支部' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/branch/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/branch/{id}/status' AS path_pattern, '启用 / 停用支部' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content' AS path_pattern, '新建内容（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content/{id}/approve' AS path_pattern, '审核通过（待审 → 已发布）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content/{id}/offline' AS path_pattern, '下线（已发布 → 已下线，终态，保留阅读数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/read' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content/{id}/read' AS path_pattern, '记录阅读（同一人同一内容只计一次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content/{id}/reject' AS path_pattern, '审核退回（待审 → 草稿），意见必填' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/content/{id}/submit' AS path_pattern, '提交审核（草稿 → 待审）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/generate' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/fee/bill/generate' AS path_pattern, '按月份生成账单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/fee/bill/{id}/pay' AS path_pattern, '登记缴费' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/{id}/waive' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/fee/bill/{id}/waive' AS path_pattern, '标记免缴' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/rule' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/fee/rule' AS path_pattern, '新建党费档位' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/rule/init' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/fee/rule/init' AS path_pattern, '初始化标准档位（幂等，已有档位时直接返回既有配置）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/integration/employee/sync' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/integration/employee/sync' AS path_pattern, '同步 ERP 员工目录（失败保留旧快照）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/member' AS path_pattern, '党员建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member/{id}/promote' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/member/{id}/promote' AS path_pattern, '办理预备党员转正' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member/{id}/transfer' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/member/{id}/transfer' AS path_pattern, '办理组织关系转出' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/metric/refresh' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/metric/refresh' AS path_pattern, '刷新党务快照（全租户 + 每个在册支部），覆盖写当日数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/notice/scan' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/notice/scan' AS path_pattern, '党务提醒扫描（转正 / 党费 / 组织生活 / 换届）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity' AS path_pattern, '新建活动（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/portal/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity/portal/{id}/cancel' AS path_pattern, '取消报名' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/portal/{id}/signup' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity/portal/{id}/signup' AS path_pattern, '报名' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity/{id}/cancel' AS path_pattern, '取消活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity/{id}/close' AS path_pattern, '结束活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/activity/{id}/publish' AS path_pattern, '发布活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/member' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/member' AS path_pattern, '办理入会' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/member/{id}/withdraw' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/member/{id}/withdraw' AS path_pattern, '办理退会' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/metric/refresh' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/metric/refresh' AS path_pattern, '刷新工会快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/notice/scan' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/notice/scan' AS path_pattern, '工会活动通知扫描（每场活动每个会员只通知一次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/proposal' AS path_pattern, '园地提交提案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/feedback' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/proposal/{id}/feedback' AS path_pattern, '反馈' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/file' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/proposal/{id}/file' AS path_pattern, '立案（可同时指定办理人）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/handle' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/proposal/{id}/handle' AS path_pattern, '办理' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/rate' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/proposal/{id}/rate' AS path_pattern, '满意度评价（仅提交人本人）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/relief' AS path_pattern, '新建申请（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/relief/{id}/pay' AS path_pattern, '登记发放（资金动作，仅工会管理员）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/relief/{id}/submit' AS path_pattern, '提交审批；审批不可用时返回草稿与降级提示' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/sync' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/relief/{id}/sync' AS path_pattern, '同步审批结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/welfare' AS path_pattern, '新建批次（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/item/{itemId}/sign' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/welfare/item/{itemId}/sign' AS path_pattern, '签收明细（本人或工会管理员代签）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/welfare/{id}/close' AS path_pattern, '关闭批次（仅已发放）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/{id}/issue' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'POST' AS http_method, '/party/v1/union/welfare/{id}/issue' AS path_pattern, '发放批次；名单为空表示全部在册会员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/activity/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/activity/{id}' AS path_pattern, '编辑组织生活' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/branch/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/branch/{id}' AS path_pattern, '编辑支部' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/content/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/content/{id}' AS path_pattern, '编辑内容；已发布内容编辑后自动退回待审' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/fee/rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/fee/rule/{id}' AS path_pattern, '编辑党费档位' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/member/{id}' AS path_pattern, '编辑党员档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/activity/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/union/activity/{id}' AS path_pattern, '编辑活动（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/union/member/{id}' AS path_pattern, '编辑会员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/relief/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/union/relief/{id}' AS path_pattern, '编辑申请（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/welfare/{id}' AS resource_key, 'API' AS resource_type, 'whale-party' AS service_name, 'PUT' AS http_method, '/party/v1/union/welfare/{id}' AS path_pattern, '编辑批次（仅草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/attachment/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/attachment/{id}' AS path_pattern, '解除工作项附件引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/board/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/board/{id}' AS path_pattern, '删除看板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/board/{id}/column/{columnId}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/board/{id}/column/{columnId}' AS path_pattern, '删除看板列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/comment/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/comment/{id}' AS path_pattern, '删除工作项评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/member/{id}' AS path_pattern, '移除项目成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/project/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/project/{id}' AS path_pattern, '删除项目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/sprint/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/sprint/{id}' AS path_pattern, '删除迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/sprint/{id}/item/{itemId}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/sprint/{id}/item/{itemId}' AS path_pattern, '移出工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/status/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/status/{id}' AS path_pattern, '删除项目状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/transition/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/transition/{id}' AS path_pattern, '删除状态流转' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/work-item/link/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/work-item/link/{id}' AS path_pattern, '删除工作项关联' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/work-item/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'DELETE' AS http_method, '/pm/v1/work-item/{id}' AS path_pattern, '删除工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/board' AS path_pattern, '查询项目看板列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/board/{id}' AS path_pattern, '看板详情（含列配置）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board/{id}/view' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/board/{id}/view' AS path_pattern, '看板执行视图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/page' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/page' AS path_pattern, '分页查询项目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/{id}' AS path_pattern, '项目详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/member' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/{id}/member' AS path_pattern, '查询项目成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/{id}/status' AS path_pattern, '查询项目状态配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/transition' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/{id}/transition' AS path_pattern, '查询项目流转配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{projectId}/activity' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/project/{projectId}/activity' AS path_pattern, '查询项目级动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/burndown' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/report/burndown' AS path_pattern, '迭代燃尽图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/cumulative-flow' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/report/cumulative-flow' AS path_pattern, '累积流图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/velocity' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/report/velocity' AS path_pattern, '迭代速率图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/workload' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/report/workload' AS path_pattern, '成员负载图' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/page' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/sprint/page' AS path_pattern, '分页查询迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/sprint/{id}' AS path_pattern, '迭代详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/{id}/item' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/sprint/{id}/item' AS path_pattern, '查询迭代内工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/page' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/page' AS path_pattern, '分页查询工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/{id}' AS path_pattern, '工作项详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/activity' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/{id}/activity' AS path_pattern, '查询工作项动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/attachment' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/{id}/attachment' AS path_pattern, '查询工作项附件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/comment' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/{id}/comment' AS path_pattern, '查询工作项评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/link' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'GET' AS http_method, '/pm/v1/work-item/{id}/link' AS path_pattern, '查询工作项关联' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/board' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/board' AS path_pattern, '创建看板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/board/{id}/column' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/board/{id}/column' AS path_pattern, '新增看板列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/project' AS path_pattern, '新增项目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/member' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/project/{id}/member' AS path_pattern, '新增项目成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/project/{id}/status' AS path_pattern, '新增项目状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/transition' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/project/{id}/transition' AS path_pattern, '新增状态流转' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/sprint' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/sprint' AS path_pattern, '创建迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/sprint/{id}/item' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/sprint/{id}/item' AS path_pattern, '批量加入工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/work-item' AS path_pattern, '新增工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/approval' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/work-item/{id}/approval' AS path_pattern, '发起工作项审批（可选能力，{@code whale' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/attachment' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/work-item/{id}/attachment' AS path_pattern, '登记工作项附件引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/comment' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/work-item/{id}/comment' AS path_pattern, '新增工作项评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/link' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'POST' AS http_method, '/pm/v1/work-item/{id}/link' AS path_pattern, '新增工作项关联' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/board/{id}' AS path_pattern, '更新看板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}/column/{columnId}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/board/{id}/column/{columnId}' AS path_pattern, '更新看板列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}/drag' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/board/{id}/drag' AS path_pattern, '看板拖拽（校验 WIP 后按状态机流转）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/member/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/member/{id}' AS path_pattern, '变更成员角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/project/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/project/{id}' AS path_pattern, '更新项目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/project/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/project/{id}/status' AS path_pattern, '变更项目状态（进行中 / 已归档）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/sprint/{id}' AS path_pattern, '更新迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/sprint/{id}/close' AS path_pattern, '关闭迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}/start' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/sprint/{id}/start' AS path_pattern, '启动迭代' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/status/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/status/{id}' AS path_pattern, '更新项目状态（状态编码不可修改）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/work-item/{id}' AS path_pattern, '更新工作项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}/rank' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/work-item/{id}/rank' AS path_pattern, '调整工作项排序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}/transition' AS resource_key, 'API' AS resource_type, 'whale-pm' AS service_name, 'PUT' AS http_method, '/pm/v1/work-item/{id}/transition' AS path_pattern, '工作项状态流转' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/collections/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/admin/collections/{id}' AS path_pattern, '删除片单（逻辑删除并物理删除条目）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/collections/{id}/item/{contentId}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/admin/collections/{id}/item/{contentId}' AS path_pattern, '移除片单内电影（不存在时幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/movies/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/admin/movies/{id}' AS path_pattern, '删除电影（内容逻辑删除 + 元数据物理删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/series/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/admin/series/{id}' AS path_pattern, '删除系列（存在已发布集数时拒绝）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/comment/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/comment/{id}' AS path_pattern, '删除本人评论（逻辑删除并扣减评论数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/comment/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/comment/{id}/like' AS path_pattern, '取消点赞评论（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/content/{id}/favorite' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/content/{id}/favorite' AS path_pattern, '取消收藏（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/content/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/content/{id}/like' AS path_pattern, '取消点赞（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/history/{contentId}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/history/{contentId}' AS path_pattern, '删除本人对指定内容的观看记录（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/user/shorts/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/user/shorts/{id}' AS path_pattern, '删除本人短视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/user/videos/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'DELETE' AS http_method, '/video/v1/user/videos/{id}' AS path_pattern, '删除本人视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/stream/{contentId}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/stream/{contentId}' AS path_pattern, '按票据流式播放视频' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/collections/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/collections/page' AS path_pattern, '运营片单分页（含草稿与已下架）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/collections/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/collections/{id}' AS path_pattern, '运营读取单个片单（含全部条目）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/comment/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/comment/page' AS path_pattern, '审核队列分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/content/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/content/page' AS path_pattern, '运营内容分页（含草稿与已下线）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/creator/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/creator/page' AS path_pattern, '创作者分页（昵称 / 状态筛选）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/movies/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/movies/page' AS path_pattern, '运营电影分页（含草稿与已下线）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/movies/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/movies/{id}' AS path_pattern, '运营读取单部电影（供编辑回填）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/series/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/series/page' AS path_pattern, '运营系列分页（含草稿与已下架）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/stat/overview' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/admin/stat/overview' AS path_pattern, '统计概览' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/categories' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/categories' AS path_pattern, '查询启用分类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/collections/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/collections/page' AS path_pattern, '已上架片单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/collections/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/collections/{id}' AS path_pattern, '已上架片单详情（含片单内可见电影）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/collections/{id}/cover' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/collections/{id}/cover' AS path_pattern, '片单封面代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/content/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/content/{id}' AS path_pattern, '内容详情（不可见内容按不存在处理）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/content/{id}/comment/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/content/{id}/comment/page' AS path_pattern, '内容评论分页（仅可见评论，顶级评论携带一级回复）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/content/{id}/cover' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/content/{id}/cover' AS path_pattern, '内容封面代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/creator/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/creator/{id}' AS path_pattern, '查询创作者资料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/creator/{id}/avatar' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/creator/{id}/avatar' AS path_pattern, '创作者头像代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/declaration/current' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/declaration/current' AS path_pattern, '查询当前声明版本与本人签署状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/history' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/history' AS path_pattern, '最近观看分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/home' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/home' AS path_pattern, '首页聚合：最新短视频 / 视频 / 电影 + 分类 + 标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/meta' AS path_pattern, '读取视频服务运行元信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/movies/page' AS path_pattern, '电影分页（仅已发布且可见内容）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/movies/{id}' AS path_pattern, '电影详情（不可见内容按不存在处理）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/{id}/backdrop' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/movies/{id}/backdrop' AS path_pattern, '电影背景图代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/{id}/poster' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/movies/{id}/poster' AS path_pattern, '电影海报代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/favorites' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/my/favorites' AS path_pattern, '我的收藏分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/likes' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/my/likes' AS path_pattern, '我的点赞分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/shorts' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/my/shorts' AS path_pattern, '我的短视频分页（含私密作品）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/videos' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/my/videos' AS path_pattern, '我的视频分页（含私密作品）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/rankings' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/rankings' AS path_pattern, '发现榜单：热门榜与新片榜（可选内容类型）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/search' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/search' AS path_pattern, '站内搜索；关键词为空时返回稳定的空分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/series/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/series/page' AS path_pattern, '已上架系列分页（供视频列表展示系列入口与上传时选择系列）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/series/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/series/{id}' AS path_pattern, '系列详情（含已发布集数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/series/{id}/cover' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/series/{id}/cover' AS path_pattern, '系列封面代理' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/shorts/feed' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/shorts/feed' AS path_pattern, '短视频 feed（键集分页：最新 / 热门 / 分类，返回下一页游标）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/shorts/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/shorts/{id}' AS path_pattern, '短视频详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/tags' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/tags' AS path_pattern, '查询全部标签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/user/shorts/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/user/shorts/{id}' AS path_pattern, '读取本人短视频编辑视图（含内部文件引用，仅上传者可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/user/videos/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/user/videos/{id}' AS path_pattern, '读取本人视频编辑视图（含内部文件引用，仅上传者可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/videos/page' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/videos/page' AS path_pattern, '视频分页（仅已发布且可见内容）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/videos/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'GET' AS http_method, '/video/v1/videos/{id}' AS path_pattern, '视频详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/collections' AS path_pattern, '新增片单草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/item' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/collections/{id}/item' AS path_pattern, '片单加片（重复加片幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/collections/{id}/offline' AS path_pattern, '下架片单（不影响片单内电影状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/collections/{id}/publish' AS path_pattern, '上架片单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/comment/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/comment/{id}/approve' AS path_pattern, '审核通过（PENDING / HIDDEN → VISIBLE，幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/comment/{id}/hide' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/comment/{id}/hide' AS path_pattern, '隐藏评论（→ HIDDEN，幂等，立即对用户不可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/content/{id}/offline' AS path_pattern, '运营下架内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/content/{id}/publish' AS path_pattern, '运营发布内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/takedown' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/content/{id}/takedown' AS path_pattern, '运营版权下架内容（强制下线并阻断播放）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/movies' AS path_pattern, '电影入库（创建内容草稿与元数据）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/movies/{id}/offline' AS path_pattern, '下架电影' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/movies/{id}/publish' AS path_pattern, '发布电影（授权必须仍在有效期）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/takedown' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/movies/{id}/takedown' AS path_pattern, '版权下架电影（强制下线并阻断播放）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/series' AS path_pattern, '新增系列草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/series/{id}/offline' AS path_pattern, '下架系列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/admin/series/{id}/publish' AS path_pattern, '上架系列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/comment/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/comment/{id}/like' AS path_pattern, '点赞评论（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/comment' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/content/{id}/comment' AS path_pattern, '发表评论或回复' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/favorite' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/content/{id}/favorite' AS path_pattern, '收藏内容（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/like' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/content/{id}/like' AS path_pattern, '点赞内容（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/declaration/accept' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/declaration/accept' AS path_pattern, '签署当前声明版本（同一版本重复签署幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/progress' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/play/progress' AS path_pattern, '上报观看进度（同一内容重复上报幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/ticket' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/play/ticket' AS path_pattern, '申请单个内容的播放票据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/tickets' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/play/tickets' AS path_pattern, '批量签发播放票据（feed / 列表预取）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/shorts' AS path_pattern, '创建短视频草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/shorts/{id}/offline' AS path_pattern, '下架本人短视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/shorts/{id}/publish' AS path_pattern, '发布本人短视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/videos' AS path_pattern, '创建视频草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos/{id}/offline' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/videos/{id}/offline' AS path_pattern, '下架本人视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'POST' AS http_method, '/video/v1/user/videos/{id}/publish' AS path_pattern, '发布本人视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/collections/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/admin/collections/{id}' AS path_pattern, '编辑片单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/creator/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/admin/creator/{id}' AS path_pattern, '编辑创作者资料与状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/movies/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/admin/movies/{id}' AS path_pattern, '编辑电影元数据与授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/series/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/admin/series/{id}' AS path_pattern, '编辑系列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/user/shorts/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/user/shorts/{id}' AS path_pattern, '更新本人短视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/user/videos/{id}' AS resource_key, 'API' AS resource_type, 'whale-video' AS service_name, 'PUT' AS http_method, '/video/v1/user/videos/{id}' AS path_pattern, '更新本人视频' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-bi:DELETE:/bi/v1/chart/{id}' AS resource_key, 'sys:bi:chart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/dashboard/{id}' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/dataset/{id}' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/datasource/{id}' AS resource_key, 'sys:bi:datasource:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/extract/{id}' AS resource_key, 'sys:bi:extract:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/folder/{id}' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/open-app/{id}' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/pre-aggregate/{id}' AS resource_key, 'sys:bi:preagg:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/scope-member/{id}' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/share/{id}' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/subscription/{id}' AS resource_key, 'sys:bi:subscription:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:DELETE:/bi/v1/theme/{id}' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/chart/page' AS resource_key, 'sys:bi:chart:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/chart/{id}' AS resource_key, 'sys:bi:chart:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/page' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/published/{code}' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/{id}' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dashboard/{id}/versions' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dataset/page' AS resource_key, 'sys:bi:dataset:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/dataset/{id}' AS resource_key, 'sys:bi:dataset:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/datasource/page' AS resource_key, 'sys:bi:datasource:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/datasource/{id}' AS resource_key, 'sys:bi:datasource:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export' AS resource_key, 'sys:bi:data:export' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export/{id}' AS resource_key, 'sys:bi:data:export' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/export/{id}/download' AS resource_key, 'sys:bi:data:export' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract' AS resource_key, 'sys:bi:extract:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}' AS resource_key, 'sys:bi:extract:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}/checks' AS resource_key, 'sys:bi:extract:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/extract/{id}/runs' AS resource_key, 'sys:bi:extract:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/folder' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/open-app/page' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/open-app/{id}' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/pre-aggregate' AS resource_key, 'sys:bi:preagg:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/pre-aggregate/{id}' AS resource_key, 'sys:bi:preagg:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/page' AS resource_key, 'sys:bi:querylog:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/slow' AS resource_key, 'sys:bi:querylog:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/query-log/summary' AS resource_key, 'sys:bi:querylog:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/scope-member' AS resource_key, 'sys:bi:dataset:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/page' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/{code}/anonymous-link' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/share/{id}' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/subscription' AS resource_key, 'sys:bi:subscription:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/subscription/{id}' AS resource_key, 'sys:bi:subscription:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/options' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/page' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:GET:/bi/v1/theme/{id}' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/chart' AS resource_key, 'sys:bi:chart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/chart/{id}/preview-data' AS resource_key, 'sys:bi:chart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/published/{code}/data' AS resource_key, 'sys:bi:dashboard:list' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/copy' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/publish' AS resource_key, 'sys:bi:dashboard:publish' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dashboard/{id}/rollback' AS resource_key, 'sys:bi:dashboard:publish' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/validate' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/{id}/fields' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/dataset/{id}/preview' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource' AS resource_key, 'sys:bi:datasource:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource/test-connection' AS resource_key, 'sys:bi:datasource:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/datasource/{id}/test-connection' AS resource_key, 'sys:bi:datasource:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/export' AS resource_key, 'sys:bi:data:export' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract' AS resource_key, 'sys:bi:extract:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract/{id}/check' AS resource_key, 'sys:bi:extract:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/extract/{id}/run' AS resource_key, 'sys:bi:extract:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/folder' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/open-app' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/open-app/{id}/rotate-secret' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/pre-aggregate' AS resource_key, 'sys:bi:preagg:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/pre-aggregate/{id}/refresh' AS resource_key, 'sys:bi:preagg:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/scope-member' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/share' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/share/{code}/ticket' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/subscription' AS resource_key, 'sys:bi:subscription:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/subscription/{id}/send' AS resource_key, 'sys:bi:subscription:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:POST:/bi/v1/theme' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/chart/{id}' AS resource_key, 'sys:bi:chart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dashboard/{id}' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dashboard/{id}/save-layout' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/dataset/{id}' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/datasource/{id}' AS resource_key, 'sys:bi:datasource:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/extract/{id}' AS resource_key, 'sys:bi:extract:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/folder/{id}' AS resource_key, 'sys:bi:dashboard:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/open-app/{id}' AS resource_key, 'sys:bi:openapp:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/pre-aggregate/{id}' AS resource_key, 'sys:bi:preagg:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/scope-member/{id}' AS resource_key, 'sys:bi:dataset:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/share/{id}' AS resource_key, 'sys:bi:dashboard:share' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/subscription/{id}' AS resource_key, 'sys:bi:subscription:manage' AS perm_code
        UNION ALL
        SELECT 'whale-bi:PUT:/bi/v1/theme/{id}' AS resource_key, 'sys:bi:theme:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/comment/{id}' AS resource_key, 'sys:doc:comment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}' AS resource_key, 'sys:doc:page:delete' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}/purge' AS resource_key, 'sys:doc:page:delete' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{id}/share/{shareId}' AS resource_key, 'sys:doc:share:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/page/{pageId}/attachment/{attachmentId}' AS resource_key, 'sys:doc:attachment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{id}' AS resource_key, 'sys:doc:space:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{spaceId}/member/{memberId}' AS resource_key, 'sys:doc:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/space/{spaceId}/recycle' AS resource_key, 'sys:doc:page:delete' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/tag/{id}' AS resource_key, 'sys:doc:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:DELETE:/doc/v1/template/{id}' AS resource_key, 'sys:doc:template:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/meta' AS resource_key, 'sys:doc:space:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/by-slug' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/star/page' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/acl' AS resource_key, 'sys:doc:page:acl' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/approval' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/export' AS resource_key, 'sys:doc:export' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{id}/share' AS resource_key, 'sys:doc:share:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/activity' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/attachment' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/attachment/{attachmentId}/content' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/backlink' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/comment' AS resource_key, 'sys:doc:comment:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/comment/unread' AS resource_key, 'sys:doc:comment:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/tag' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/version/page' AS resource_key, 'sys:doc:version:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/page/{pageId}/version/{revision}' AS resource_key, 'sys:doc:version:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/recent' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/search' AS resource_key, 'sys:doc:search' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/my' AS resource_key, 'sys:doc:space:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/page' AS resource_key, 'sys:doc:space:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{id}' AS resource_key, 'sys:doc:space:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{id}/member' AS resource_key, 'sys:doc:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/recycle/page' AS resource_key, 'sys:doc:page:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/tag' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/space/{spaceId}/tree' AS resource_key, 'sys:doc:page:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/template' AS resource_key, 'sys:doc:page:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:GET:/doc/v1/template/{id}' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page' AS resource_key, 'sys:doc:page:add' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/archive' AS resource_key, 'sys:doc:page:archive' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/duplicate' AS resource_key, 'sys:doc:page:add' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/import' AS resource_key, 'sys:doc:import' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/move' AS resource_key, 'sys:doc:page:move' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/publish' AS resource_key, 'sys:doc:page:publish' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/restore' AS resource_key, 'sys:doc:page:archive' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/share' AS resource_key, 'sys:doc:share:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/star' AS resource_key, 'sys:doc:page:read' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/submit-approval' AS resource_key, 'sys:doc:page:publish' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{id}/trash/restore' AS resource_key, 'sys:doc:page:edit' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/attachment' AS resource_key, 'sys:doc:attachment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/comment' AS resource_key, 'sys:doc:comment:add' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/comment/read' AS resource_key, 'sys:doc:comment:list' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/version' AS resource_key, 'sys:doc:page:edit' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/page/{pageId}/version/{revision}/restore' AS resource_key, 'sys:doc:version:restore' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space' AS resource_key, 'sys:doc:space:add' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space/{id}/member' AS resource_key, 'sys:doc:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/space/{spaceId}/tag' AS resource_key, 'sys:doc:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/template' AS resource_key, 'sys:doc:template:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/template/{id}/apply' AS resource_key, 'sys:doc:page:add' AS perm_code
        UNION ALL
        SELECT 'whale-doc:POST:/doc/v1/ws-ticket' AS resource_key, 'sys:doc:page:edit' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/comment/{id}/resolve' AS resource_key, 'sys:doc:comment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}' AS resource_key, 'sys:doc:page:edit' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}/acl' AS resource_key, 'sys:doc:page:acl' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{id}/title' AS resource_key, 'sys:doc:page:edit' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/page/{pageId}/tag' AS resource_key, 'sys:doc:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/space/{id}' AS resource_key, 'sys:doc:space:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/space/{spaceId}/member/{memberId}' AS resource_key, 'sys:doc:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/tag/{id}' AS resource_key, 'sys:doc:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-doc:PUT:/doc/v1/template/{id}' AS resource_key, 'sys:doc:template:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/cert/template/{id}' AS resource_key, 'sys:lms:cert:template' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/chapter/{chapterId}' AS resource_key, 'sys:lms:chapter:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/ware/{wareId}' AS resource_key, 'sys:lms:ware:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/course/{id}' AS resource_key, 'sys:lms:course:delete' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/credit/rule/{id}' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/exam/{id}' AS resource_key, 'sys:lms:exam:delete' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/paper/{id}' AS resource_key, 'sys:lms:paper:delete' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/paper/{id}/question/{questionId}' AS resource_key, 'sys:lms:paper:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/question/{id}' AS resource_key, 'sys:lms:question:delete' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/training/session/{sessionId}' AS resource_key, 'sys:lms:training:session' AS perm_code
        UNION ALL
        SELECT 'whale-lms:DELETE:/lms/v1/training/{id}' AS resource_key, 'sys:lms:training:delete' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/export' AS resource_key, 'sys:lms:analytics:export' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/overview' AS resource_key, 'sys:lms:analytics:view' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/analytics/snapshot/page' AS resource_key, 'sys:lms:analytics:view' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/mine' AS resource_key, 'sys:lms:attempt:submit' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/scores/mine' AS resource_key, 'sys:lms:attempt:submit' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/{attemptId}/paper' AS resource_key, 'sys:lms:attempt:start' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/attempt/{attemptId}/result' AS resource_key, 'sys:lms:attempt:submit' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/cert/template/page' AS resource_key, 'sys:lms:cert:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/cert/template/{id}' AS resource_key, 'sys:lms:cert:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/mine' AS resource_key, 'sys:lms:cert:mine' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/page' AS resource_key, 'sys:lms:cert:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/certificate/{id}' AS resource_key, 'sys:lms:cert:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/course/page' AS resource_key, 'sys:lms:course:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/course/{id}' AS resource_key, 'sys:lms:course:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/mine' AS resource_key, 'sys:lms:cert:mine' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/page' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/rule/page' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/rule/{id}' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/credit/summary' AS resource_key, 'sys:lms:cert:mine' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/exam/page' AS resource_key, 'sys:lms:exam:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/exam/{id}' AS resource_key, 'sys:lms:exam:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/grade/pending' AS resource_key, 'sys:lms:grade:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/grade/{attemptId}' AS resource_key, 'sys:lms:grade:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/member/page' AS resource_key, 'sys:lms:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/member/user/{userId}' AS resource_key, 'sys:lms:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/integration/notify/page' AS resource_key, 'sys:lms:notify:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/learning/my' AS resource_key, 'sys:lms:learning:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/meta' AS resource_key, 'sys:lms:browse' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/paper/page' AS resource_key, 'sys:lms:paper:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/paper/{id}' AS resource_key, 'sys:lms:paper:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/question/page' AS resource_key, 'sys:lms:question:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/question/{id}' AS resource_key, 'sys:lms:question:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/page' AS resource_key, 'sys:lms:training:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}' AS resource_key, 'sys:lms:training:list' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/checkin' AS resource_key, 'sys:lms:training:checkin:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/completion' AS resource_key, 'sys:lms:training:completion' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/training/{id}/hours' AS resource_key, 'sys:lms:training:hours' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/urge/leave-conflicts' AS resource_key, 'sys:lms:urge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:GET:/lms/v1/urge/preview' AS resource_key, 'sys:lms:urge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/analytics/refresh' AS resource_key, 'sys:lms:analytics:refresh' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/attempt/start/{examId}' AS resource_key, 'sys:lms:attempt:start' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/attempt/{attemptId}/submit' AS resource_key, 'sys:lms:attempt:submit' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/cert/template' AS resource_key, 'sys:lms:cert:template' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/certificate/issue' AS resource_key, 'sys:lms:cert:issue' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/certificate/{id}/renew' AS resource_key, 'sys:lms:cert:revoke' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course' AS resource_key, 'sys:lms:course:create' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course/chapter/{chapterId}/ware' AS resource_key, 'sys:lms:ware:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/course/{courseId}/chapter' AS resource_key, 'sys:lms:chapter:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/credit/accrue' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/credit/rule' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/exam' AS resource_key, 'sys:lms:exam:create' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/grade/{attemptId}' AS resource_key, 'sys:lms:grade:submit' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/integration/member/sync' AS resource_key, 'sys:lms:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/learning/enroll/{courseId}' AS resource_key, 'sys:lms:learning:enroll' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/learning/{courseId}/progress' AS resource_key, 'sys:lms:learning:progress' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper' AS resource_key, 'sys:lms:paper:create' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper/{id}/generate' AS resource_key, 'sys:lms:paper:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/paper/{id}/question' AS resource_key, 'sys:lms:paper:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/question' AS resource_key, 'sys:lms:question:create' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training' AS resource_key, 'sys:lms:training:create' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/session/{sessionId}/checkin' AS resource_key, 'sys:lms:training:checkin' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/session/{sessionId}/checkin/supplement' AS resource_key, 'sys:lms:training:checkin:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/{id}/assign' AS resource_key, 'sys:lms:training:assign' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/training/{id}/session' AS resource_key, 'sys:lms:training:session' AS perm_code
        UNION ALL
        SELECT 'whale-lms:POST:/lms/v1/urge/run' AS resource_key, 'sys:lms:urge:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/attempt/{attemptId}/answers' AS resource_key, 'sys:lms:attempt:save' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/cert/template/{id}' AS resource_key, 'sys:lms:cert:template' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/cert/template/{id}/status' AS resource_key, 'sys:lms:cert:template' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/certificate/{id}/revoke' AS resource_key, 'sys:lms:cert:revoke' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/course/{id}' AS resource_key, 'sys:lms:course:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/course/{id}/status' AS resource_key, 'sys:lms:course:status' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/credit/rule/{id}' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/credit/rule/{id}/status' AS resource_key, 'sys:lms:credit:manage' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}' AS resource_key, 'sys:lms:exam:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}/close' AS resource_key, 'sys:lms:exam:publish' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/exam/{id}/publish' AS resource_key, 'sys:lms:exam:publish' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}' AS resource_key, 'sys:lms:paper:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}/archive' AS resource_key, 'sys:lms:paper:publish' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/paper/{id}/publish' AS resource_key, 'sys:lms:paper:publish' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/question/{id}' AS resource_key, 'sys:lms:question:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/question/{id}/status' AS resource_key, 'sys:lms:question:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/training/{id}' AS resource_key, 'sys:lms:training:update' AS perm_code
        UNION ALL
        SELECT 'whale-lms:PUT:/lms/v1/training/{id}/status' AS resource_key, 'sys:lms:training:status' AS perm_code
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/cart/item/{id}' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/category/{id}' AS resource_key, 'sys:mall:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:DELETE:/mall/v1/product/{id}' AS resource_key, 'sys:mall:product:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/activity/page' AS resource_key, 'sys:mall:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/activity/{id}' AS resource_key, 'sys:mall:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/admin/page' AS resource_key, 'sys:mall:aftersale:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/page' AS resource_key, 'sys:mall:aftersale:apply' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/after-sale/{id}' AS resource_key, 'sys:mall:aftersale:apply' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/cart' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/category/tree' AS resource_key, 'sys:mall:category:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/channel/page' AS resource_key, 'sys:mall:channel:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/available' AS resource_key, 'sys:mall:coupon:claim' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/mine' AS resource_key, 'sys:mall:coupon:claim' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/page' AS resource_key, 'sys:mall:coupon:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/coupon/{id}' AS resource_key, 'sys:mall:coupon:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/freight-template/page' AS resource_key, 'sys:mall:freight:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/freight-template/{id}' AS resource_key, 'sys:mall:freight:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/member/page' AS resource_key, 'sys:mall:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/member/{id}' AS resource_key, 'sys:mall:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/meta' AS resource_key, 'sys:mall:browse' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/my' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/page' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/order/{id}' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/product/page' AS resource_key, 'sys:mall:product:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/product/{id}' AS resource_key, 'sys:mall:product:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/report/daily' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/order/{orderNo}' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/page' AS resource_key, 'sys:mall:shipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/shipment/{id}' AS resource_key, 'sys:mall:shipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:GET:/mall/v1/stock/page' AS resource_key, 'sys:mall:stock:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/activity' AS resource_key, 'sys:mall:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/activity/{id}/status' AS resource_key, 'sys:mall:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale' AS resource_key, 'sys:mall:aftersale:apply' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/approve' AS resource_key, 'sys:mall:aftersale:audit' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/cancel' AS resource_key, 'sys:mall:aftersale:apply' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/confirm-return' AS resource_key, 'sys:mall:aftersale:audit' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/exchange-shipment' AS resource_key, 'sys:mall:shipment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/reject' AS resource_key, 'sys:mall:aftersale:audit' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/after-sale/{id}/return-logistics' AS resource_key, 'sys:mall:aftersale:apply' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/cart/item' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/category' AS resource_key, 'sys:mall:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/channel' AS resource_key, 'sys:mall:channel:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon' AS resource_key, 'sys:mall:coupon:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon/{id}/claim' AS resource_key, 'sys:mall:coupon:claim' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/coupon/{id}/status' AS resource_key, 'sys:mall:coupon:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/freight-template' AS resource_key, 'sys:mall:freight:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/freight-template/{id}/status' AS resource_key, 'sys:mall:freight:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/member' AS resource_key, 'sys:mall:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/member/{id}/remove' AS resource_key, 'sys:mall:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/preview' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/cancel' AS resource_key, 'sys:mall:order:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/complete' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/pay' AS resource_key, 'sys:mall:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/order/{id}/refund' AS resource_key, 'sys:mall:order:refund' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/product' AS resource_key, 'sys:mall:product:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment' AS resource_key, 'sys:mall:shipment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment/{id}/cancel' AS resource_key, 'sys:mall:shipment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:POST:/mall/v1/shipment/{id}/delivered' AS resource_key, 'sys:mall:shipment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/cart/item/{id}' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/cart/select' AS resource_key, 'sys:mall:cart:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/category/{id}' AS resource_key, 'sys:mall:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/channel/{id}' AS resource_key, 'sys:mall:channel:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/channel/{id}/status' AS resource_key, 'sys:mall:channel:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/coupon/{id}' AS resource_key, 'sys:mall:coupon:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/freight-template/{id}' AS resource_key, 'sys:mall:freight:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/product/{id}' AS resource_key, 'sys:mall:product:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/product/{id}/status' AS resource_key, 'sys:mall:product:publish' AS perm_code
        UNION ALL
        SELECT 'whale-mall:PUT:/mall/v1/stock/{skuId}' AS resource_key, 'sys:mall:stock:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/album/{id}' AS resource_key, 'sys:music:album:delete' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/artist/{id}' AS resource_key, 'sys:music:artist:delete' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/official/{id}' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/official/{id}/song/{songId}' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/{id}' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/playlist/{id}/song/{songId}' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/song/{id}' AS resource_key, 'sys:music:song:delete' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/song/{id}/like' AS resource_key, 'sys:music:like' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/tag/{id}' AS resource_key, 'sys:music:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:DELETE:/music/v1/user/song/{id}' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/album/page' AS resource_key, 'sys:music:album:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/album/{id}' AS resource_key, 'sys:music:album:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/appeal/page' AS resource_key, 'sys:music:appeal:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/artist/page' AS resource_key, 'sys:music:artist:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/artist/{id}' AS resource_key, 'sys:music:artist:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/chart/hot' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/chart/new' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/comment/page' AS resource_key, 'sys:music:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/copyright/agreement/current' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/home' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/meta' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/my/likes' AS resource_key, 'sys:music:like' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/my/songs' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/play/history' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/official/page' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/page' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/playlist/{id}' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/public/song/page' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/public/song/{id}' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/search' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/page' AS resource_key, 'sys:music:song:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/{id}' AS resource_key, 'sys:music:song:list' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/song/{id}/comment/page' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:GET:/music/v1/tag/list' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album' AS resource_key, 'sys:music:album:add' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album/{id}/offline' AS resource_key, 'sys:music:album:publish' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/album/{id}/publish' AS resource_key, 'sys:music:album:publish' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/appeal/{id}/approve' AS resource_key, 'sys:music:appeal:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/appeal/{id}/reject' AS resource_key, 'sys:music:appeal:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/artist' AS resource_key, 'sys:music:artist:add' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/comment/{id}/approve' AS resource_key, 'sys:music:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/comment/{id}/hide' AS resource_key, 'sys:music:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/copyright/agreement/accept' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/play/progress' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/play/ticket' AS resource_key, 'sys:music:browse' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/official' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/official/{id}/song' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/playlist/{id}/song' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song' AS resource_key, 'sys:music:song:add' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/appeal' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/comment' AS resource_key, 'sys:music:comment:create' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/like' AS resource_key, 'sys:music:like' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/offline' AS resource_key, 'sys:music:song:publish' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/publish' AS resource_key, 'sys:music:song:publish' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/song/{id}/takedown' AS resource_key, 'sys:music:song:publish' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/tag' AS resource_key, 'sys:music:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:POST:/music/v1/user/song' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/album/{id}' AS resource_key, 'sys:music:album:edit' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/artist/{id}' AS resource_key, 'sys:music:artist:edit' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/official/{id}' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/official/{id}/sort' AS resource_key, 'sys:music:playlist:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/{id}' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/playlist/{id}/sort' AS resource_key, 'sys:music:playlist:own' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/song/{id}' AS resource_key, 'sys:music:song:edit' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/tag/{id}' AS resource_key, 'sys:music:tag:manage' AS perm_code
        UNION ALL
        SELECT 'whale-music:PUT:/music/v1/user/song/{id}' AS resource_key, 'sys:music:upload' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/activity/page' AS resource_key, 'sys:party:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/activity/{id}' AS resource_key, 'sys:party:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/page' AS resource_key, 'sys:party:branch:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/term-due' AS resource_key, 'sys:party:metric:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/tree' AS resource_key, 'sys:party:branch:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/branch/{id}' AS resource_key, 'sys:party:branch:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/page' AS resource_key, 'sys:party:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/portal/page' AS resource_key, 'sys:party:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/portal/{id}' AS resource_key, 'sys:party:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}' AS resource_key, 'sys:party:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}/audits' AS resource_key, 'sys:party:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/content/{id}/reads' AS resource_key, 'sys:party:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/fee/bill/page' AS resource_key, 'sys:party:fee:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/fee/rule' AS resource_key, 'sys:party:fee:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/member/page' AS resource_key, 'sys:party:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/member/{id}' AS resource_key, 'sys:party:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/meta' AS resource_key, 'sys:party:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/metric/export' AS resource_key, 'sys:party:metric:export' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/metric/overview' AS resource_key, 'sys:party:metric:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/notice/page' AS resource_key, 'sys:party:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/my' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/page' AS resource_key, 'sys:union:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/portal/page' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/portal/{id}' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/{id}' AS resource_key, 'sys:union:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/activity/{id}/signups' AS resource_key, 'sys:union:activity:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/member/page' AS resource_key, 'sys:union:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/member/{id}' AS resource_key, 'sys:union:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/metric/export' AS resource_key, 'sys:union:metric:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/metric/overview' AS resource_key, 'sys:union:metric:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/page' AS resource_key, 'sys:union:proposal:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/portal/page' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/portal/{id}' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/proposal/{id}' AS resource_key, 'sys:union:proposal:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/relief/page' AS resource_key, 'sys:union:relief:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/relief/{id}' AS resource_key, 'sys:union:relief:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/my' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/page' AS resource_key, 'sys:union:welfare:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/{id}' AS resource_key, 'sys:union:welfare:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:GET:/party/v1/union/welfare/{id}/items' AS resource_key, 'sys:union:welfare:list' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity' AS resource_key, 'sys:party:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/archive' AS resource_key, 'sys:party:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/complete' AS resource_key, 'sys:party:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/activity/{id}/signin' AS resource_key, 'sys:party:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/branch' AS resource_key, 'sys:party:branch:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/branch/{id}/status' AS resource_key, 'sys:party:branch:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content' AS resource_key, 'sys:party:content:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/approve' AS resource_key, 'sys:party:content:audit' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/offline' AS resource_key, 'sys:party:content:audit' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/read' AS resource_key, 'sys:party:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/reject' AS resource_key, 'sys:party:content:audit' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/content/{id}/submit' AS resource_key, 'sys:party:content:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/generate' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/{id}/pay' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/bill/{id}/waive' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/rule' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/fee/rule/init' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/integration/employee/sync' AS resource_key, 'sys:party:metric:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member' AS resource_key, 'sys:party:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member/{id}/promote' AS resource_key, 'sys:party:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/member/{id}/transfer' AS resource_key, 'sys:party:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/metric/refresh' AS resource_key, 'sys:party:metric:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/notice/scan' AS resource_key, 'sys:party:metric:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity' AS resource_key, 'sys:union:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/portal/{id}/cancel' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/portal/{id}/signup' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/cancel' AS resource_key, 'sys:union:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/close' AS resource_key, 'sys:union:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/activity/{id}/publish' AS resource_key, 'sys:union:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/member' AS resource_key, 'sys:union:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/member/{id}/withdraw' AS resource_key, 'sys:union:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/metric/refresh' AS resource_key, 'sys:union:metric:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/notice/scan' AS resource_key, 'sys:union:metric:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/feedback' AS resource_key, 'sys:union:proposal:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/file' AS resource_key, 'sys:union:proposal:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/handle' AS resource_key, 'sys:union:proposal:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/proposal/{id}/rate' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief' AS resource_key, 'sys:union:relief:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/pay' AS resource_key, 'sys:union:relief:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/submit' AS resource_key, 'sys:union:relief:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/relief/{id}/sync' AS resource_key, 'sys:union:relief:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare' AS resource_key, 'sys:union:welfare:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/item/{itemId}/sign' AS resource_key, 'sys:union:browse' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/{id}/close' AS resource_key, 'sys:union:welfare:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:POST:/party/v1/union/welfare/{id}/issue' AS resource_key, 'sys:union:welfare:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/activity/{id}' AS resource_key, 'sys:party:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/branch/{id}' AS resource_key, 'sys:party:branch:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/content/{id}' AS resource_key, 'sys:party:content:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/fee/rule/{id}' AS resource_key, 'sys:party:fee:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/member/{id}' AS resource_key, 'sys:party:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/activity/{id}' AS resource_key, 'sys:union:activity:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/member/{id}' AS resource_key, 'sys:union:member:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/relief/{id}' AS resource_key, 'sys:union:relief:manage' AS perm_code
        UNION ALL
        SELECT 'whale-party:PUT:/party/v1/union/welfare/{id}' AS resource_key, 'sys:union:welfare:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/attachment/{id}' AS resource_key, 'sys:pm:attachment:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/board/{id}' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/board/{id}/column/{columnId}' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/comment/{id}' AS resource_key, 'sys:pm:comment:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/member/{id}' AS resource_key, 'sys:pm:member:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/project/{id}' AS resource_key, 'sys:pm:project:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/sprint/{id}' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/sprint/{id}/item/{itemId}' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/status/{id}' AS resource_key, 'sys:pm:status:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/transition/{id}' AS resource_key, 'sys:pm:transition:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/work-item/link/{id}' AS resource_key, 'sys:pm:link:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:DELETE:/pm/v1/work-item/{id}' AS resource_key, 'sys:pm:item:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board' AS resource_key, 'sys:pm:board:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board/{id}' AS resource_key, 'sys:pm:board:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/board/{id}/view' AS resource_key, 'sys:pm:board:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/page' AS resource_key, 'sys:pm:project:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}' AS resource_key, 'sys:pm:project:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/member' AS resource_key, 'sys:pm:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/status' AS resource_key, 'sys:pm:status:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{id}/transition' AS resource_key, 'sys:pm:transition:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/project/{projectId}/activity' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/burndown' AS resource_key, 'sys:pm:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/cumulative-flow' AS resource_key, 'sys:pm:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/velocity' AS resource_key, 'sys:pm:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/report/workload' AS resource_key, 'sys:pm:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/page' AS resource_key, 'sys:pm:sprint:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/{id}' AS resource_key, 'sys:pm:sprint:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/sprint/{id}/item' AS resource_key, 'sys:pm:sprint:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/page' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/activity' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/attachment' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/comment' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:GET:/pm/v1/work-item/{id}/link' AS resource_key, 'sys:pm:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/board' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/board/{id}/column' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project' AS resource_key, 'sys:pm:project:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/member' AS resource_key, 'sys:pm:member:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/status' AS resource_key, 'sys:pm:status:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/project/{id}/transition' AS resource_key, 'sys:pm:transition:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/sprint' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/sprint/{id}/item' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item' AS resource_key, 'sys:pm:item:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/approval' AS resource_key, 'sys:pm:item:approval' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/attachment' AS resource_key, 'sys:pm:attachment:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/comment' AS resource_key, 'sys:pm:comment:add' AS perm_code
        UNION ALL
        SELECT 'whale-pm:POST:/pm/v1/work-item/{id}/link' AS resource_key, 'sys:pm:link:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}/column/{columnId}' AS resource_key, 'sys:pm:board:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/board/{id}/drag' AS resource_key, 'sys:pm:item:transition' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/member/{id}' AS resource_key, 'sys:pm:member:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/project/{id}' AS resource_key, 'sys:pm:project:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/project/{id}/status' AS resource_key, 'sys:pm:project:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}/close' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/sprint/{id}/start' AS resource_key, 'sys:pm:sprint:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/status/{id}' AS resource_key, 'sys:pm:status:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}' AS resource_key, 'sys:pm:item:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}/rank' AS resource_key, 'sys:pm:item:rank' AS perm_code
        UNION ALL
        SELECT 'whale-pm:PUT:/pm/v1/work-item/{id}/transition' AS resource_key, 'sys:pm:item:transition' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/collections/{id}' AS resource_key, 'sys:video:content:delete' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/collections/{id}/item/{contentId}' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/movies/{id}' AS resource_key, 'sys:video:content:delete' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/admin/series/{id}' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/comment/{id}' AS resource_key, 'sys:video:comment:create' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/comment/{id}/like' AS resource_key, 'sys:video:comment:create' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/content/{id}/favorite' AS resource_key, 'sys:video:favorite' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/content/{id}/like' AS resource_key, 'sys:video:like' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/history/{contentId}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/user/shorts/{id}' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:DELETE:/video/v1/user/videos/{id}' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/collections/page' AS resource_key, 'sys:video:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/collections/{id}' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/comment/page' AS resource_key, 'sys:video:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/content/page' AS resource_key, 'sys:video:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/creator/page' AS resource_key, 'sys:video:creator:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/movies/page' AS resource_key, 'sys:video:content:list' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/movies/{id}' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/series/page' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/admin/stat/overview' AS resource_key, 'sys:video:stat:view' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/categories' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/collections/page' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/collections/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/content/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/content/{id}/comment/page' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/creator/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/declaration/current' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/history' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/home' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/meta' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/page' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/movies/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/favorites' AS resource_key, 'sys:video:favorite' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/likes' AS resource_key, 'sys:video:like' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/shorts' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/my/videos' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/rankings' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/search' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/series/page' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/series/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/shorts/feed' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/shorts/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/tags' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/user/shorts/{id}' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/user/videos/{id}' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/videos/page' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:GET:/video/v1/videos/{id}' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections' AS resource_key, 'sys:video:content:add' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/item' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/offline' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/collections/{id}/publish' AS resource_key, 'sys:video:movie:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/comment/{id}/approve' AS resource_key, 'sys:video:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/comment/{id}/hide' AS resource_key, 'sys:video:comment:audit' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/offline' AS resource_key, 'sys:video:content:offline' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/publish' AS resource_key, 'sys:video:content:publish' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/content/{id}/takedown' AS resource_key, 'sys:video:content:takedown' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies' AS resource_key, 'sys:video:content:add' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/offline' AS resource_key, 'sys:video:content:offline' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/publish' AS resource_key, 'sys:video:content:publish' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/movies/{id}/takedown' AS resource_key, 'sys:video:content:takedown' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series/{id}/offline' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/admin/series/{id}/publish' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/comment/{id}/like' AS resource_key, 'sys:video:comment:create' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/comment' AS resource_key, 'sys:video:comment:create' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/favorite' AS resource_key, 'sys:video:favorite' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/content/{id}/like' AS resource_key, 'sys:video:like' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/declaration/accept' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/progress' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/ticket' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/play/tickets' AS resource_key, 'sys:video:browse' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts/{id}/offline' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/shorts/{id}/publish' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos/{id}/offline' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:POST:/video/v1/user/videos/{id}/publish' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/collections/{id}' AS resource_key, 'sys:video:content:edit' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/creator/{id}' AS resource_key, 'sys:video:creator:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/movies/{id}' AS resource_key, 'sys:video:content:edit' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/admin/series/{id}' AS resource_key, 'sys:video:series:manage' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/user/shorts/{id}' AS resource_key, 'sys:video:upload' AS perm_code
        UNION ALL
        SELECT 'whale-video:PUT:/video/v1/user/videos/{id}' AS resource_key, 'sys:video:upload' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
