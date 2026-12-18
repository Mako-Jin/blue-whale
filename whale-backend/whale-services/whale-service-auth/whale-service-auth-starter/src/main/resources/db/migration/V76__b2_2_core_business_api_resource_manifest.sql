-- =============================================================================
-- 文件        : V76__b2_2_core_business_api_resource_manifest.sql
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
        SELECT 'whale-crm:DELETE:/crm/v1/customer/address/{addressId}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'DELETE' AS http_method, '/crm/v1/customer/address/{addressId}' AS path_pattern, '删除客户地址' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/customer/contact/{contactId}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'DELETE' AS http_method, '/crm/v1/customer/contact/{contactId}' AS path_pattern, '删除联系人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/customer/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'DELETE' AS http_method, '/crm/v1/customer/{id}' AS path_pattern, '逻辑删除客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/kb/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'DELETE' AS http_method, '/crm/v1/kb/{id}' AS path_pattern, '逻辑删除知识引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/sales-target/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'DELETE' AS http_method, '/crm/v1/sales-target/{id}' AS path_pattern, '删除销售目标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/action-plan/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/action-plan/page' AS path_pattern, '分页查询行动项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/action-rule' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/action-rule' AS path_pattern, '查询全部行动规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/collection' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/collection' AS path_pattern, '回款分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/customer' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/customer' AS path_pattern, '客户分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/dashboard' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/dashboard' AS path_pattern, '销售看板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/export/{id}/content' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/export/{id}/content' AS path_pattern, '查询导出任务的文件引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/export/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/export/{id}/download' AS path_pattern, '代理下载导出文件（流式回传，带 Content-Disposition）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/funnel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/funnel' AS path_pattern, '漏斗分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/ranking' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/ranking' AS path_pattern, '销售排行' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/snapshot/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/analytics/snapshot/page' AS path_pattern, '分页查询指标快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ar/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/ar/page' AS path_pattern, '分页查询应收快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/campaign/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/campaign/page' AS path_pattern, '分页查询营销活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/campaign/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/campaign/{id}' AS path_pattern, '查看营销活动详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/collection/page' AS path_pattern, '回款计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/collection/{id}' AS path_pattern, '回款计划详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/{id}/actions' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/collection/{id}/actions' AS path_pattern, '查询催收记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/expiring' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/contract/expiring' AS path_pattern, '到期提醒' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/contract/page' AS path_pattern, '合同台账分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/contract/{id}' AS path_pattern, '合同台账详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/duplicate-check' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/duplicate-check' AS path_pattern, '客户查重' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/export' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/export' AS path_pattern, '导出客户 CSV（M1-9）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/page' AS path_pattern, '客户分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{customerId}/address' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/{customerId}/address' AS path_pattern, '查询客户地址' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{customerId}/contact' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/{customerId}/contact' AS path_pattern, '查询客户联系人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/{id}' AS path_pattern, '客户详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}/360' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/{id}/360' AS path_pattern, '客户 360' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}/profile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/customer/{id}/profile' AS path_pattern, '查询客户画像' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/follow-up/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/follow-up/page' AS path_pattern, '客户跟进分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/forecast/page' AS path_pattern, '预测快照分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/forecast/{id}' AS path_pattern, '预测快照详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/{id}/adjustments' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/forecast/{id}/adjustments' AS path_pattern, '预测调整记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/invoice/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/invoice/page' AS path_pattern, '分页查询开票申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/invoice/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/invoice/{id}' AS path_pattern, '查看开票申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/kb/page' AS path_pattern, '分页查询知识引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/search' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/kb/search' AS path_pattern, '标题 / 标签检索启用中的知识引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/kb/{id}' AS path_pattern, '查看知识引用详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/duplicate-check' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/lead/duplicate-check' AS path_pattern, '线索查重' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/lead/page' AS path_pattern, '线索分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/lead/{id}' AS path_pattern, '线索详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/{id}/activity' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/lead/{id}/activity' AS path_pattern, '线索活动分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/marketing-send/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/marketing-send/page' AS path_pattern, '分页查询触达任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/marketing-send/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/marketing-send/{id}' AS path_pattern, '查看触达任务详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/meta' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/meta' AS path_pattern, '查询 CRM 门禁状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/nurture/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/nurture/page' AS path_pattern, '分页查询培育任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/nurture/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/nurture/{id}' AS path_pattern, '查看培育任务详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/funnel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/opportunity/funnel' AS path_pattern, '销售漏斗' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/opportunity/page' AS path_pattern, '商机分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/opportunity/{id}' AS path_pattern, '商机详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/{id}/history' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/opportunity/{id}/history' AS path_pattern, '商机阶段历史' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/order/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/order/page' AS path_pattern, '分页查询商务订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/order/{id}' AS path_pattern, '查看订单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/partner/page' AS path_pattern, '分页查询渠道伙伴' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/report/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/partner/report/page' AS path_pattern, '分页查询渠道报单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/report/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/partner/report/{id}' AS path_pattern, '查看渠道报单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/partner/{id}' AS path_pattern, '查看渠道伙伴详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/pool/page' AS path_pattern, '公海分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/rule' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/pool/rule' AS path_pattern, '查询公海规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/{id}/owner-logs' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/pool/{id}/owner-logs' AS path_pattern, '查询客户负责人变更历史' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/quote/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/quote/page' AS path_pattern, '报价分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/quote/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/quote/{id}' AS path_pattern, '报价详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/return/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/return/page' AS path_pattern, '分页查询退换货申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/return/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/return/{id}' AS path_pattern, '查看申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/sales-target/page' AS path_pattern, '销售目标分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/sales-target/{id}' AS path_pattern, '销售目标详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}/adjustments' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/sales-target/{id}/adjustments' AS path_pattern, '目标调整记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}/completion' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/sales-target/{id}/completion' AS path_pattern, '销售目标完成情况' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/satisfaction/page' AS path_pattern, '分页查询问卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/stats' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/satisfaction/stats' AS path_pattern, '满意度统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/satisfaction/{id}' AS path_pattern, '查看问卷详情（含答卷）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/service/calendar' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/service/calendar' AS path_pattern, '查询工作日历' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/service/sla' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/service/sla' AS path_pattern, '查询 SLA 策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ticket/page' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/ticket/page' AS path_pattern, '分页查询工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ticket/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'GET' AS http_method, '/crm/v1/ticket/{id}' AS path_pattern, '查看工单详情（含处理时间线）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/analytics/action-plan' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/analytics/action-plan' AS path_pattern, '生成行动计划（规则化，自动关闭已解除的未关闭行动项）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/analytics/snapshot' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/analytics/snapshot' AS path_pattern, '生成昨日指标快照（幂等覆盖，重跑安全）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/commerce-sync/ar/sync' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/commerce-sync/ar/sync' AS path_pattern, '同步当日应收快照（按客户拉取 ERP 未结应收与账龄）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/commerce-sync/contract/reconcile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/commerce-sync/contract/reconcile' AS path_pattern, '定时刷新已有台账客户的合同投影（单客户失败不中断本轮）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/commerce-sync/order/push' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/commerce-sync/order/push' AS path_pattern, '扫描 outbox 下发待推送商务订单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/commerce-sync/order/reconcile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/commerce-sync/order/reconcile' AS path_pattern, '对账 ERP 履约状态' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/customer-pool/recycle' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/customer-pool/recycle' AS path_pattern, '按公海规则回收客户' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/invoice/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/invoice/approval-callback' AS path_pattern, '处理审批结果回调（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/marketing/delivery-callback' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/marketing/delivery-callback' AS path_pattern, '承接渠道送达回执（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/order/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/order/approval-callback' AS path_pattern, '处理审批结果回调（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/quote/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/quote/approval-callback' AS path_pattern, '审批结果回调（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/return-sync/push' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/return-sync/push' AS path_pattern, '扫描 outbox 下发待执行退换货' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/return-sync/reconcile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/return-sync/reconcile' AS path_pattern, '对账执行中 / 失败的退换货 ERP 状态' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/internal/return/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/internal/return/approval-callback' AS path_pattern, '处理审批结果回调（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-plan/generate' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/action-plan/generate' AS path_pattern, '生成行动项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-plan/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/action-plan/{id}/close' AS path_pattern, '手工关闭行动项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-rule/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/action-rule/{id}/close' AS path_pattern, '关闭行动规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/analytics/export' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/analytics/export' AS path_pattern, '创建分析导出' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/analytics/snapshot' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/analytics/snapshot' AS path_pattern, '生成指标快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ar/sync' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ar/sync' AS path_pattern, '手动同步当日应收快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/campaign' AS path_pattern, '新建营销活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/audience/lock' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/campaign/{id}/audience/lock' AS path_pattern, '锁定活动人群快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/audience/preview' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/campaign/{id}/audience/preview' AS path_pattern, '预览活动人群' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/roi' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/campaign/{id}/roi' AS path_pattern, '回填 ROI' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/campaign/{id}/status' AS path_pattern, '变更活动状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/collection/{id}/action' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/collection/{id}/action' AS path_pattern, '追加催收记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/collection/{id}/promise' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/collection/{id}/promise' AS path_pattern, '登记承诺还款' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/contract/sync' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/contract/sync' AS path_pattern, '按客户同步合同投影' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer' AS path_pattern, '新建客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/import/execute' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/import/execute' AS path_pattern, '执行 CSV 导入（M1-9）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/import/preview' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/import/preview' AS path_pattern, 'CSV 导入预检（M1-9）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/merge' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/merge' AS path_pattern, '执行客户合并（M1-4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/merge/preview' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/merge/preview' AS path_pattern, '客户合并预览（M1-4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/{customerId}/address' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/{customerId}/address' AS path_pattern, '新建客户地址' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/{customerId}/contact' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/customer/{customerId}/contact' AS path_pattern, '新建联系人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/follow-up' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/follow-up' AS path_pattern, '新增跟进记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/forecast/generate' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/forecast/generate' AS path_pattern, '生成 / 重算预测快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice' AS path_pattern, '新建开票申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice/{id}/cancel' AS path_pattern, '取消开票申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/issue' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice/{id}/issue' AS path_pattern, '登记开票记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/red-flush' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice/{id}/red-flush' AS path_pattern, '发票红冲' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/send' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice/{id}/send' AS path_pattern, '登记发票寄送' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/invoice/{id}/submit' AS path_pattern, '提交开票审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/kb' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/kb' AS path_pattern, '新建知识引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/kb/{id}/hit' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/kb/{id}/hit' AS path_pattern, '记录引用命中' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/lead' AS path_pattern, '新建线索' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/activity' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/lead/{id}/activity' AS path_pattern, '追加线索活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/lead/{id}/assign' AS path_pattern, '分配线索负责人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/convert' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/lead/{id}/convert' AS path_pattern, '线索转化' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/invalid' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/lead/{id}/invalid' AS path_pattern, '标记线索无效' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/marketing-send' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/marketing-send' AS path_pattern, '创建触达任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/marketing-send/{id}/execute' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/marketing-send/{id}/execute' AS path_pattern, '执行触达任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/nurture' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/nurture' AS path_pattern, '新建培育任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/nurture/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/nurture/{id}/status' AS path_pattern, '变更培育任务状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/opportunity' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/opportunity' AS path_pattern, '新建商机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/opportunity/{id}/stage' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/opportunity/{id}/stage' AS path_pattern, '商机阶段流转' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/order' AS path_pattern, '新建商务订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/reconcile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/order/reconcile' AS path_pattern, '手动触发对账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/order/{id}/cancel' AS path_pattern, '取消订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/order/{id}/retry' AS path_pattern, '重试下发' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/order/{id}/submit' AS path_pattern, '提交审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/partner' AS path_pattern, '新建渠道伙伴' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner/report' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/partner/report' AS path_pattern, '新建渠道报单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner/report/{id}/resolve' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/partner/report/{id}/resolve' AS path_pattern, '裁决冲突报单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/recycle' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/pool/recycle' AS path_pattern, '按规则回收客户到公海' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/pool/{id}/assign' AS path_pattern, '分配客户负责人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/claim' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/pool/{id}/claim' AS path_pattern, '领取公海客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/pool/{id}/release' AS path_pattern, '释放客户到公海' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/quote' AS path_pattern, '新建报价' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote/{id}/revise' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/quote/{id}/revise' AS path_pattern, '改价（生成新版本草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/quote/{id}/submit' AS path_pattern, '提交审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/return' AS path_pattern, '新建退换货申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/return/{id}/cancel' AS path_pattern, '取消申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/reconcile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/return/{id}/reconcile' AS path_pattern, '对账单张申请 ERP 退货状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/return/{id}/retry' AS path_pattern, '手动重试下发 ERP' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/return/{id}/submit' AS path_pattern, '提交审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/sales-target' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/sales-target' AS path_pattern, '新建销售目标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/response' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/satisfaction/response' AS path_pattern, '按一次性令牌提交答卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/send' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/satisfaction/send' AS path_pattern, '按工单生成或重发问卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/{id}/revoke' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/satisfaction/{id}/revoke' AS path_pattern, '作废问卷' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket' AS path_pattern, '新建工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/assign' AS path_pattern, '分派处理人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/cancel' AS path_pattern, '取消工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/close' AS path_pattern, '关闭工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/comment' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/comment' AS path_pattern, '追加备注' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/escalate' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/escalate' AS path_pattern, '升级优先级' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/pause' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/pause' AS path_pattern, '暂停工单（等待客户）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/process' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/process' AS path_pattern, '记录处理进展' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/reopen' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/reopen' AS path_pattern, '重开工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/resolve' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/resolve' AS path_pattern, '标记已解决' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/resume' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'POST' AS http_method, '/crm/v1/ticket/{id}/resume' AS path_pattern, '恢复工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/campaign/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/campaign/{id}' AS path_pattern, '编辑营销活动' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/collection/plan' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/collection/plan' AS path_pattern, '按合同全量保存回款分期' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/contract/{id}/renewal' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/contract/{id}/renewal' AS path_pattern, '标记合同续约' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/address/{addressId}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/address/{addressId}' AS path_pattern, '编辑客户地址' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/contact/{contactId}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/contact/{contactId}' AS path_pattern, '编辑联系人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/{id}' AS path_pattern, '编辑客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/level' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/{id}/level' AS path_pattern, '变更客户等级' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/profile' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/{id}/profile' AS path_pattern, '保存客户画像' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/customer/{id}/status' AS path_pattern, '变更客户状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/forecast/{id}/adjust' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/forecast/{id}/adjust' AS path_pattern, '手工调整预测金额' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/invoice/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/invoice/{id}' AS path_pattern, '编辑草稿开票申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/kb/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/kb/{id}' AS path_pattern, '更新知识引用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/lead/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/lead/{id}' AS path_pattern, '编辑线索' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/lead/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/lead/{id}/status' AS path_pattern, '推进线索状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/nurture/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/nurture/{id}' AS path_pattern, '编辑培育任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/opportunity/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/opportunity/{id}' AS path_pattern, '编辑商机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/order/{id}' AS path_pattern, '编辑草稿订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/partner/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/partner/{id}' AS path_pattern, '编辑渠道伙伴' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/pool/rule' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/pool/rule' AS path_pattern, '保存公海规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/quote/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/quote/{id}' AS path_pattern, '编辑草稿报价' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/return/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/return/{id}' AS path_pattern, '编辑退换货申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/sales-target/{id}' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/sales-target/{id}' AS path_pattern, '调整销售目标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/service/calendar' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/service/calendar' AS path_pattern, '保存工作日历' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/service/sla' AS resource_key, 'API' AS resource_type, 'whale-crm' AS service_name, 'PUT' AS http_method, '/crm/v1/service/sla' AS path_pattern, '保存 SLA 策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'DELETE' AS http_method, '/erp/v1/item/{id}' AS path_pattern, '删除物料（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/mfg/work-centers/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'DELETE' AS http_method, '/erp/v1/mfg/work-centers/{id}' AS path_pattern, '删除工作中心' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'DELETE' AS http_method, '/erp/v1/scm/safety-stock/{id}' AS path_pattern, '删除安全库存配置（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/supplier/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'DELETE' AS http_method, '/erp/v1/supplier/{id}' AS path_pattern, '删除供应商（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/employee/directory' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/employee/directory' AS path_pattern, '分页拉取员工目录' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/finance/receivable/by-customer' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/finance/receivable/by-customer' AS path_pattern, '按客户编码查询未结应收汇总与明细' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/item/by-code' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/item/by-code' AS path_pattern, '按物料编码只读查询（供 PDM 回显 ERP 物料）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/mfg/board' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/mfg/board' AS path_pattern, '生产订单与库存余额的实时数量' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/scm/sales-order/by-crm-order-no' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/scm/sales-order/by-crm-order-no' AS path_pattern, '按 CRM 商务订单号查询履约摘要' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/scm/sales-return/by-crm-return-no' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/scm/sales-return/by-crm-return-no' AS path_pattern, '按 CRM 退换货申请单号查询销售退货单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/internal/stock/by-code' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/internal/stock/by-code' AS path_pattern, '按物料编码聚合库存' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/event/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/alert/event/page' AS path_pattern, '预警事件分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/plan/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/alert/plan/page' AS path_pattern, '预警计划建议分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/rule/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/alert/rule/page' AS path_pattern, '预警规则分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cockpit' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/cockpit' AS path_pattern, '查询驾驶舱指标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cockpit/trend' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/cockpit/trend' AS path_pattern, '驾驶舱月度趋势（近 N 个月收入/成本/利润/订单数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cube' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/cube' AS path_pattern, '多维聚合查询' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/definition/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/definition/page' AS path_pattern, '报表定义分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/export/task/page' AS path_pattern, '分页查询报表异步导出任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/{taskNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/export/task/{taskNo}' AS path_pattern, '查询报表异步导出任务状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/{taskNo}/download' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/export/task/{taskNo}/download' AS path_pattern, '下载报表异步导出文件（成功后经本服务代理流式回传）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/notify/task/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/notify/task/page' AS path_pattern, '分页查询报表计划通知任务（运维查看投递失败/重试中的通知）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/schedule/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/schedule/page' AS path_pattern, '报表计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/{reportNo}/export' AS path_pattern, '导出报表 CSV（权限码控制）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export/pdf' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/{reportNo}/export/pdf' AS path_pattern, '导出报表 PDF（附件流，权限码控制）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export/xlsx' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/bi/report/{reportNo}/export/xlsx' AS path_pattern, '导出报表 Excel（xlsx 附件流，权限码控制）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/aging/payable' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/aging/payable' AS path_pattern, '应付账龄分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/aging/receivable' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/aging/receivable' AS path_pattern, '应收账龄分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/asset/page' AS path_pattern, '资产分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/asset/{id}' AS path_pattern, '资产详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/{id}/depreciations' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/asset/{id}/depreciations' AS path_pattern, '资产折旧记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/budget/execution' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/budget/execution' AS path_pattern, '期间预算执行对比' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/budget/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/budget/page' AS path_pattern, '预算分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/cost/allocation' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/cost/allocation' AS path_pattern, '查询期间成本分摊结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/cost/collection/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/cost/collection/page' AS path_pattern, '成本归集分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/payable/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/payable/page' AS path_pattern, '应付分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/receivable/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/receivable/page' AS path_pattern, '应收分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/account-balance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/report/account-balance' AS path_pattern, '科目余额表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/balance-sheet' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/report/balance-sheet' AS path_pattern, '资产负债表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/income-statement' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/report/income-statement' AS path_pattern, '利润表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/ledger' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/report/ledger' AS path_pattern, '科目明细账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/bank-account/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/treasury/bank-account/page' AS path_pattern, '银行账户分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/cash-flow' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/treasury/cash-flow' AS path_pattern, '期间现金流预测' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/fund-plan/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/treasury/fund-plan/page' AS path_pattern, '资金计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/note/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/treasury/note/page' AS path_pattern, '票据分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/voucher/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/voucher/page' AS path_pattern, '凭证分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/voucher/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/finance/voucher/{id}' AS path_pattern, '凭证详情（含分录）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/attendance/page' AS path_pattern, '考勤汇总分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/punch/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/attendance/punch/page' AS path_pattern, '打卡明细分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/schedule/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/attendance/schedule/page' AS path_pattern, '排班分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/shift/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/attendance/shift/page' AS path_pattern, '班次分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/contract/expiring' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/contract/expiring' AS path_pattern, '到期提醒' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/contract/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/contract/page' AS path_pattern, '合同分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/change/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/employee/change/page' AS path_pattern, '异动单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/employee/page' AS path_pattern, '员工分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/probation' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/employee/probation' AS path_pattern, '试用期跟踪：试用期在指定天数内到期且未转正的在职员工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/{employeeNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/employee/{employeeNo}' AS path_pattern, '员工详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/headcount/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/headcount/page' AS path_pattern, '编制分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/org' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/org' AS path_pattern, '组织列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/org/{code}/history' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/org/{code}/history' AS path_pattern, '组织历史版本（按变更时间倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/annual-settlement/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/annual-settlement/page' AS path_pattern, '年度汇算分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/bonus/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/bonus/page' AS path_pattern, '年终奖分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/deduction/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/deduction/page' AS path_pattern, '专项附加扣除分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/item/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/item/page' AS path_pattern, '薪资项分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/page' AS path_pattern, '薪资批次分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/payslip/my' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/payslip/my' AS path_pattern, '我的工资条（仅本人可见）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/salary-adjust/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/salary-adjust/page' AS path_pattern, '调薪建议分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/{id}' AS path_pattern, '批次详情（含工资条）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/{id}/bank-file' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/payroll/{id}/bank-file' AS path_pattern, '导出银行代发文件（仅已审批批次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/performance/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/performance/page' AS path_pattern, '绩效周期分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/performance/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/performance/{id}' AS path_pattern, '周期详情（含指标与考核结果）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/position/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/position/page' AS path_pattern, '岗位分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/recruit/candidate/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/recruit/candidate/page' AS path_pattern, '候选人分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/recruit/candidate/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/hr/recruit/candidate/{id}' AS path_pattern, '候选人详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/item/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/item/page' AS path_pattern, '分页查询物料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/item/{id}' AS path_pattern, '物料详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/account/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/master-data/account/page' AS path_pattern, '科目分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/customer/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/master-data/customer/page' AS path_pattern, '客户分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/period/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/master-data/period/page' AS path_pattern, '会计期间分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/reference' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/master-data/reference' AS path_pattern, '参考数据（计量单位 / 币种 / 税码）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/warehouse/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/master-data/warehouse/page' AS path_pattern, '仓库分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/crp/load' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/crp/load' AS path_pattern, '查询产能负荷与工序排程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/accuracy' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/forecast/accuracy' AS path_pattern, '预测准确率回算：指定期间最新已发布版本预测数量对比实际发货数量' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/forecast/page' AS path_pattern, '预测分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/forecast/{id}' AS path_pattern, '预测详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mes/reconcile/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mes/reconcile/page' AS path_pattern, '对账分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mes/reconcile/{orderId}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mes/reconcile/{orderId}' AS path_pattern, '对账详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mps/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mps/page' AS path_pattern, '主生产计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mps/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mps/{id}' AS path_pattern, '主生产计划详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/orders/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mrp/orders/page' AS path_pattern, '计划订单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/orders/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mrp/orders/{id}' AS path_pattern, '计划订单详情（含需求追溯）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/runs/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mrp/runs/page' AS path_pattern, '运行记录分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/runs/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/mrp/runs/{id}' AS path_pattern, '运行记录详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/production/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/production/page' AS path_pattern, '生产订单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/production/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/production/{id}' AS path_pattern, '生产订单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/work-centers/all' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/work-centers/all' AS path_pattern, '全部工作中心（下拉用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/work-centers/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/mfg/work-centers/page' AS path_pattern, '工作中心分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/equipment/check/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/equipment/check/page' AS path_pattern, '设备点检分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/equipment/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/equipment/page' AS path_pattern, '设备分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/fmea/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/fmea/page' AS path_pattern, 'FMEA 条目分页，按 RPN 降序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/inspection/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/inspection/page' AS path_pattern, '检验单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/inspection/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/inspection/{id}' AS path_pattern, '检验单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/maintenance/order/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/maintenance/order/page' AS path_pattern, '保养工单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/maintenance/plan/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/maintenance/plan/page' AS path_pattern, '保养计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/loan/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/metrology/loan/page' AS path_pattern, '量具借还分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/plan/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/metrology/plan/page' AS path_pattern, '校准计划分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/record/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/metrology/record/page' AS path_pattern, '校准记录分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/tool/expiring' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/metrology/tool/expiring' AS path_pattern, '校准超期与临期量具' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/tool/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/metrology/tool/page' AS path_pattern, '量具分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/ncr/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/ncr/page' AS path_pattern, '不合格品单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/collect/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/oee/collect/page' AS path_pattern, '分页查询 OEE 采集批次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/line-summary' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/oee/line-summary' AS path_pattern, 'OEE 产线汇总（按产线加权计算分项率与产量合计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/oee/page' AS path_pattern, 'OEE 记录分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/shift-summary' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/oee/shift-summary' AS path_pattern, 'OEE 班次汇总（按班次加权计算分项率与产量合计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/trend' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/oee/trend' AS path_pattern, 'OEE 月度趋势（按月平均各分项率与产量合计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/quality-cost/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/quality-cost/page' AS path_pattern, '质量成本分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spare-part/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/spare-part/page' AS path_pattern, '设备备件分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spc/capability' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/spc/capability' AS path_pattern, '过程能力汇总（按物料 + 质量特性 + 设备/工序分组计算 Cp/Cpk）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spc/sample/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/spc/sample/page' AS path_pattern, 'SPC 样本分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/supplier-quality/performance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/supplier-quality/performance' AS path_pattern, '供应商质量绩效汇总' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/traceability' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/qc/traceability' AS path_pattern, '质量追溯与召回：按批次号聚合检验单与不合格品单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/compare' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/price-list/compare' AS path_pattern, '供应商比价：当前有效采购价与最近成交价' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/price-list/page' AS path_pattern, '价目表分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/resolve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/price-list/resolve' AS path_pattern, '按日期取价' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/trend' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/price-list/trend' AS path_pattern, '物料采购价格趋势' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/price-list/{id}' AS path_pattern, '价目详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-order/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-order/page' AS path_pattern, '采购订单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-order/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-order/{id}' AS path_pattern, '采购订单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-requisition/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-requisition/page' AS path_pattern, '采购申请分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-requisition/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-requisition/{id}' AS path_pattern, '采购申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-return/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-return/page' AS path_pattern, '采购退货分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-return/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/purchase-return/{id}' AS path_pattern, '采购退货详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/idle' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/safety-stock/idle' AS path_pattern, '呆滞分析' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/safety-stock/page' AS path_pattern, '安全库存分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/shortage' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/safety-stock/shortage' AS path_pattern, '缺料预警' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/safety-stock/{id}' AS path_pattern, '安全库存详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/credit-usage' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-order/credit-usage' AS path_pattern, '查询客户信用占用（未结应收 + 在途预占、可用额度）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-order/page' AS path_pattern, '销售订单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-order/{id}' AS path_pattern, '销售订单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-quotation/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-quotation/page' AS path_pattern, '销售报价分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-quotation/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-quotation/{id}' AS path_pattern, '销售报价详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-return/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-return/page' AS path_pattern, '销售退货分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-return/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/sales-return/{id}' AS path_pattern, '销售退货详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/balance/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stock/balance/page' AS path_pattern, '库存余额分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/batch/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stock/batch/page' AS path_pattern, '批次登记分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/batch/{id}/trace' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stock/batch/{id}/trace' AS path_pattern, '批次追溯：入库来源与出库去向' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/movement/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stock/movement/page' AS path_pattern, '库存流水分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stocktake/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stocktake/page' AS path_pattern, '盘点单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stocktake/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/stocktake/{id}' AS path_pattern, '盘点单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/transfer/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/transfer/page' AS path_pattern, '调拨单分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/transfer/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/scm/transfer/{id}' AS path_pattern, '调拨单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/supplier/page' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/supplier/page' AS path_pattern, '分页查询供应商' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/supplier/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'GET' AS http_method, '/erp/v1/supplier/{id}' AS path_pattern, '供应商详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/item/upsert' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/item/upsert' AS path_pattern, '按 PDM 零件编码幂等写入物料' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/oa/payable' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/oa/payable' AS path_pattern, '创建 OA 报销应付单（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/oa/purchase-order/draft' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/oa/purchase-order/draft' AS path_pattern, '创建 OA 采购订单草稿（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/production-order/{erpOrderNo}/completion' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/production-order/{erpOrderNo}/completion' AS path_pattern, 'MES 完工回传' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/production-order/{erpOrderNo}/progress' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/production-order/{erpOrderNo}/progress' AS path_pattern, 'MES 进度回传' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/scm/sales-order' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/scm/sales-order' AS path_pattern, '按 CRM 商务订单号幂等创建销售订单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/scm/sales-order/{docNo}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/scm/sales-order/{docNo}/cancel' AS path_pattern, '按 ERP 订单号取消订单（重复取消幂等，已发货拒绝）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/internal/scm/sales-return' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/internal/scm/sales-return' AS path_pattern, '按 CRM 退换货申请单号幂等创建并过账销售退货' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/evaluate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/evaluate' AS path_pattern, '评估预警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/acknowledge' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/event/{id}/acknowledge' AS path_pattern, '确认预警事件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/event/{id}/assign' AS path_pattern, '指派预警事件负责人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/event/{id}/close' AS path_pattern, '关闭预警事件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/plan' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/event/{id}/plan' AS path_pattern, '由预警事件生成计划建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/plan/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/plan/{id}/cancel' AS path_pattern, '取消计划建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/plan/{id}/confirm' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/plan/{id}/confirm' AS path_pattern, '确认计划建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/rule' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/alert/rule' AS path_pattern, '新增预警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/cockpit/invalidate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/cockpit/invalidate' AS path_pattern, '主动失效指定期间快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/cockpit/refresh' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/cockpit/refresh' AS path_pattern, '刷新驾驶舱快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/definition' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/definition' AS path_pattern, '新增报表定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/export/task/{taskNo}/retry' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/export/task/{taskNo}/retry' AS path_pattern, '重试失败的报表异步导出任务（按原参数创建新任务）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/notify/task/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/notify/task/{id}/retry' AS path_pattern, '人工重投失败的通知任务（重置重试次数后立即尝试一次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/schedule' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/schedule' AS path_pattern, '新增报表计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/schedule/{scheduleNo}/run' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/schedule/{scheduleNo}/run' AS path_pattern, '手动执行一次报表计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/{reportNo}/execute' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/{reportNo}/execute' AS path_pattern, '执行报表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/{reportNo}/export/async' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/bi/report/{reportNo}/export/async' AS path_pattern, '创建报表异步导出任务（大数据量导出：先返回任务，轮询后下载）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/asset' AS path_pattern, '建卡' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset/depreciate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/asset/depreciate' AS path_pattern, '按期间计提折旧' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset/{id}/dispose' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/asset/{id}/dispose' AS path_pattern, '处置资产' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/budget' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/budget' AS path_pattern, '保存预算（同期间 + 科目 + 部门已存在时更新金额）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/cost/allocation/run' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/cost/allocation/run' AS path_pattern, '运行成本分摊' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/cost/collection' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/cost/collection' AS path_pattern, '录入成本归集（同期间同成本中心同类型覆盖金额）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/payable' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/payable' AS path_pattern, '新增应付单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/payable/{id}/settle' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/payable/{id}/settle' AS path_pattern, '应付付款核销' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/receivable' AS path_pattern, '新增应收单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable/{id}/bad-debt' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/receivable/{id}/bad-debt' AS path_pattern, '应收坏账计提' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable/{id}/settle' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/receivable/{id}/settle' AS path_pattern, '应收核销' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/bank-account' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/bank-account' AS path_pattern, '新增银行账户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/bank-account/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/bank-account/{id}/status' AS path_pattern, '变更银行账户状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/fund-plan' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/fund-plan' AS path_pattern, '保存资金计划（同期间 + 账户 + 方向 + 类别已存在时更新金额）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/note' AS path_pattern, '录入票据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/discount' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/note/{id}/discount' AS path_pattern, '贴现' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/endorse' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/note/{id}/endorse' AS path_pattern, '背书转让' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/settle' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/treasury/note/{id}/settle' AS path_pattern, '兑付' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/voucher' AS path_pattern, '创建草稿凭证' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher/{id}/post' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/voucher/{id}/post' AS path_pattern, '记账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher/{id}/reverse' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/finance/voucher/{id}/reverse' AS path_pattern, '红冲（生成反向凭证并标记原凭证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/attendance' AS path_pattern, '保存考勤（按员工 + 期间 upsert）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/punch' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/attendance/punch' AS path_pattern, '登记打卡明细' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/schedule' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/attendance/schedule' AS path_pattern, '保存排班（按员工 + 日期 upsert）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/shift' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/attendance/shift' AS path_pattern, '班次建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/shift/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/attendance/shift/{id}/status' AS path_pattern, '切换班次启停状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/contract' AS path_pattern, '录入劳动合同' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract/{id}/renew' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/contract/{id}/renew' AS path_pattern, '续签劳动合同' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract/{id}/terminate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/contract/{id}/terminate' AS path_pattern, '终止劳动合同' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/employee' AS path_pattern, '新增员工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/change' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/employee/change' AS path_pattern, '新增异动单（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/change/{id}/effective' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/employee/change/{id}/effective' AS path_pattern, '异动生效' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/{employeeNo}/regularize' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/employee/{employeeNo}/regularize' AS path_pattern, '员工转正' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/headcount' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/headcount' AS path_pattern, '建档编制' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/headcount/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/headcount/{id}/status' AS path_pattern, '启停编制' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/org' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/org' AS path_pattern, '新增组织' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/org/{code}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/org/{code}/status' AS path_pattern, '组织启停：停用级联全部下级组织，启用仅恢复当前组织' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll' AS path_pattern, '新建薪资批次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/generate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/annual-settlement/generate' AS path_pattern, '按纳税年度生成年度汇算（汇总已确认工资条，重算综合所得税）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/annual-settlement/{id}/cancel' AS path_pattern, '取消草稿年度汇算' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/{id}/confirm' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/annual-settlement/{id}/confirm' AS path_pattern, '确认年度汇算' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/bonus' AS path_pattern, '年终奖建档（含单独计税）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/generate-from-performance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/bonus/generate-from-performance' AS path_pattern, '按绩效周期结果生成年终奖（基础金额 × 等级系数，重复跳过）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/bonus/{id}/cancel' AS path_pattern, '取消未发放的年终奖' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/bonus/{id}/pay' AS path_pattern, '年终奖发放（生成计提与发放凭证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/deduction' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/deduction' AS path_pattern, '专项附加扣除建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/deduction/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/deduction/{id}/status' AS path_pattern, '专项附加扣除启停' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/item' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/item' AS path_pattern, '薪资项建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/item/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/item/{id}/status' AS path_pattern, '薪资项启停' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/generate-from-performance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/salary-adjust/generate-from-performance' AS path_pattern, '按绩效周期结果生成调薪建议（基本工资 × 等级比例，重复跳过）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/salary-adjust/{id}/cancel' AS path_pattern, '取消草稿调薪建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/{id}/effective' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/salary-adjust/{id}/effective' AS path_pattern, '调薪建议生效（回写员工月基本工资）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/{id}/approve' AS path_pattern, '审批薪资（生成计提凭证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/calculate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/{id}/calculate' AS path_pattern, '计算薪资并生成工资条' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/{id}/cancel' AS path_pattern, '取消批次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/{id}/close' AS path_pattern, '结账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/pay' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/payroll/{id}/pay' AS path_pattern, '发放薪资（生成发放凭证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance' AS path_pattern, '新建绩效周期' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/appraise' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance/{id}/appraise' AS path_pattern, '录入考核结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance/{id}/close' AS path_pattern, '关闭绩效周期' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/compute' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance/{id}/compute' AS path_pattern, '汇总员工绩效总分与等级（360 评估）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/kpi' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance/{id}/kpi' AS path_pattern, '新增绩效指标' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/rater-weights' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/performance/{id}/rater-weights' AS path_pattern, '配置 360 评估人权重' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/position' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/position' AS path_pattern, '建档岗位' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/position/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/position/{id}/status' AS path_pattern, '启停岗位' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/candidate' AS path_pattern, '候选人建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/interview' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/candidate/{id}/interview' AS path_pattern, '登记面试' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/offer' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/candidate/{id}/offer' AS path_pattern, '创建 Offer' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/candidate/{id}/status' AS path_pattern, '推进候选人状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/accept' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/offer/{id}/accept' AS path_pattern, '接受 Offer' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/hire' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/offer/{id}/hire' AS path_pattern, '入职办理' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/offer/{id}/reject' AS path_pattern, '拒绝 Offer' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/send' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/hr/recruit/offer/{id}/send' AS path_pattern, '发送 Offer' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/item' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/item' AS path_pattern, '新增物料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/account' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/master-data/account' AS path_pattern, '新增科目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/customer' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/master-data/customer' AS path_pattern, '新增客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/period/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/master-data/period/{id}/close' AS path_pattern, '关账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/period/{id}/reopen' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/master-data/period/{id}/reopen' AS path_pattern, '反结账（受控操作，单独权限并留审计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/warehouse' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/master-data/warehouse' AS path_pattern, '新增仓库' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/forecast' AS path_pattern, '新增预测批次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/forecast/{id}/cancel' AS path_pattern, '取消预测' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/forecast/{id}/publish' AS path_pattern, '发布预测' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/completion-apply' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mes/reconcile/{orderId}/completion-apply' AS path_pattern, '人工确认 MES 完工入库' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/pull' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mes/reconcile/{orderId}/pull' AS path_pattern, '从 MES 拉取工单进度' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/push' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mes/reconcile/{orderId}/push' AS path_pattern, '重推生产订单到 MES' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mps' AS path_pattern, '新增主生产计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mps/{id}/cancel' AS path_pattern, '取消主生产计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mps/{id}/release' AS path_pattern, '下达主生产计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/orders/{id}/convert/production' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mrp/orders/{id}/convert/production' AS path_pattern, '生产建议转生产订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/orders/{id}/convert/purchase' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mrp/orders/{id}/convert/purchase' AS path_pattern, '采购建议转采购申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/runs' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mrp/runs' AS path_pattern, '执行 MRP 运算（同步）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/runs/{id}/rerun' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/mrp/runs/{id}/rerun' AS path_pattern, '按原输入重跑' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production' AS path_pattern, '新增生产订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/from-sales-order/{salesOrderId}/lines/{lineNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/from-sales-order/{salesOrderId}/lines/{lineNo}' AS path_pattern, '销售订单行转生产订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/cancel' AS path_pattern, '取消生产订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/close' AS path_pattern, '生产订单结案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/complete' AS path_pattern, '完工入库' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/issue' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/issue' AS path_pattern, '生产领料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/material/return' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/material/return' AS path_pattern, '生产退料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/material/scrap' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/material/scrap' AS path_pattern, '生产报废' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/operations/{stepNo}/report' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/operations/{stepNo}/report' AS path_pattern, '工序报工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/release' AS path_pattern, '下达生产订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/routing/sync' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/production/{id}/routing/sync' AS path_pattern, '同步 PDM 工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/work-centers' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/mfg/work-centers' AS path_pattern, '新增工作中心' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/equipment' AS path_pattern, '新增设备档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment/check' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/equipment/check' AS path_pattern, '保存设备点检记录（同设备同日期覆盖同一记录）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment/{equipmentNo}/depreciate' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/equipment/{equipmentNo}/depreciate' AS path_pattern, '设备资产计提折旧（直线法，同一期间只允许一次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/fmea' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/fmea' AS path_pattern, '新增 FMEA 条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/inspection' AS path_pattern, '新增检验单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection/{id}/judge' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/inspection/{id}/judge' AS path_pattern, '判定检验单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection/{id}/record' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/inspection/{id}/record' AS path_pattern, '录入检验项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/maintenance/order' AS path_pattern, '新增保养工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/maintenance/order/{id}/assign' AS path_pattern, '保养工单派工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/maintenance/order/{id}/complete' AS path_pattern, '完成保养工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/plan' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/maintenance/plan' AS path_pattern, '新增保养计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/loan' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/loan' AS path_pattern, '量具借出登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/loan/{id}/return' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/loan/{id}/return' AS path_pattern, '量具归还登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/plan' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/plan' AS path_pattern, '新增校准计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/record' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/record' AS path_pattern, '登记校准记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/tool' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/tool' AS path_pattern, '新增量具' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/tool/freeze-overdue' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/metrology/tool/freeze-overdue' AS path_pattern, '冻结校准已超期的启用量具' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr' AS path_pattern, '手工登记不合格品单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr/{id}/close' AS path_pattern, '关闭不合格品单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-approve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr/{id}/close-approve' AS path_pattern, '审批通过不合格品关闭申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-reject' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr/{id}/close-reject' AS path_pattern, '驳回不合格品关闭申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-request' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr/{id}/close-request' AS path_pattern, '提交不合格品关闭审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/dispose' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/ncr/{id}/dispose' AS path_pattern, '处置不合格品单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/oee/collect' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/oee/collect' AS path_pattern, '批量采集 OEE 数据（MES / SCADA 推送，按批次号幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/oee/record' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/oee/record' AS path_pattern, '记录/回传 OEE 数据（同设备同日期幂等覆盖）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/spare-part' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/spare-part' AS path_pattern, '新增设备备件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/spc/sample' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/qc/spc/sample' AS path_pattern, '批量录入 SPC 样本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/price-list' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/price-list' AS path_pattern, '新增价目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/price-list/{id}/toggle' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/price-list/{id}/toggle' AS path_pattern, '切换价目启停状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-order' AS path_pattern, '新增采购订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-order/{id}/approve' AS path_pattern, '审核采购订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-order/{id}/cancel' AS path_pattern, '取消采购订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/receive' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-order/{id}/receive' AS path_pattern, '采购收货' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-requisition' AS path_pattern, '新增采购申请单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-requisition/{id}/approve' AS path_pattern, '审核采购申请单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-requisition/{id}/cancel' AS path_pattern, '取消采购申请单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/convert' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-requisition/{id}/convert' AS path_pattern, '采购申请转采购订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-return' AS path_pattern, '新增采购退货单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-return/{id}/cancel' AS path_pattern, '取消采购退货单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return/{id}/post' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/purchase-return/{id}/post' AS path_pattern, '采购退货过账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/safety-stock' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/safety-stock' AS path_pattern, '新增安全库存配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-order' AS path_pattern, '新增销售订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-order/{id}/approve' AS path_pattern, '审核销售订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-order/{id}/cancel' AS path_pattern, '取消销售订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/ship' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-order/{id}/ship' AS path_pattern, '销售发货' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-quotation' AS path_pattern, '新增销售报价单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/accept' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-quotation/{id}/accept' AS path_pattern, '客户接受销售报价' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-quotation/{id}/cancel' AS path_pattern, '取消销售报价单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/convert' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-quotation/{id}/convert' AS path_pattern, '销售报价转销售订单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-return' AS path_pattern, '新增销售退货单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-return/{id}/cancel' AS path_pattern, '取消销售退货单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return/{id}/post' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/sales-return/{id}/post' AS path_pattern, '销售退货过账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stock/adjust' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/stock/adjust' AS path_pattern, '库存调整（盘盈/盘亏）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/stocktake' AS path_pattern, '新增盘点单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/stocktake/{id}/cancel' AS path_pattern, '取消盘点单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake/{id}/post' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/stocktake/{id}/post' AS path_pattern, '盘点过账（生成差异流水与凭证）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/transfer' AS path_pattern, '新增调拨单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/transfer/{id}/cancel' AS path_pattern, '取消调拨单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer/{id}/post' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/scm/transfer/{id}/post' AS path_pattern, '调拨过账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/supplier' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'POST' AS http_method, '/erp/v1/supplier' AS path_pattern, '新增供应商' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/alert/rule/{ruleNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/bi/alert/rule/{ruleNo}' AS path_pattern, '编辑预警规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/report/definition/{reportNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/bi/report/definition/{reportNo}' AS path_pattern, '编辑报表定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/report/schedule/{scheduleNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/bi/report/schedule/{scheduleNo}' AS path_pattern, '编辑报表计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/finance/asset/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/finance/asset/{id}' AS path_pattern, '修改资产基础信息' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/employee/{employeeNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/hr/employee/{employeeNo}' AS path_pattern, '编辑员工档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/headcount/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/hr/headcount/{id}' AS path_pattern, '调整计划编制数与备注' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/org/{code}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/hr/org/{code}' AS path_pattern, '编辑组织' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/position/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/hr/position/{id}' AS path_pattern, '调整岗位名称、职级、序列、组织与备注' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/item/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/item/{id}' AS path_pattern, '更新物料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/account/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/master-data/account/{id}' AS path_pattern, '编辑科目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/customer/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/master-data/customer/{id}' AS path_pattern, '编辑客户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/warehouse/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/master-data/warehouse/{id}' AS path_pattern, '编辑仓库' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/mfg/work-centers/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/mfg/work-centers/{id}' AS path_pattern, '编辑工作中心' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/equipment/{equipmentNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/equipment/{equipmentNo}' AS path_pattern, '编辑设备档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/fmea/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/fmea/{id}' AS path_pattern, '编辑 FMEA 条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/maintenance/plan/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/maintenance/plan/{id}' AS path_pattern, '编辑保养计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/metrology/plan/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/metrology/plan/{id}' AS path_pattern, '编辑校准计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/metrology/tool/{toolNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/metrology/tool/{toolNo}' AS path_pattern, '编辑量具' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/spare-part/{spareNo}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/qc/spare-part/{spareNo}' AS path_pattern, '编辑设备备件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/scm/price-list/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/scm/price-list/{id}' AS path_pattern, '更新价目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/scm/safety-stock/{id}' AS path_pattern, '更新安全库存配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/supplier/{id}' AS resource_key, 'API' AS resource_type, 'whale-erp' AS service_name, 'PUT' AS http_method, '/erp/v1/supplier/{id}' AS path_pattern, '更新供应商' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:DELETE:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'DELETE' AS http_method, '/mes/v1/master-data/{kind}/{id}' AS path_pattern, '删除车间主数据（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:DELETE:/mes/v1/work-order/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'DELETE' AS http_method, '/mes/v1/work-order/{id}' AS path_pattern, '删除生产工单（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/internal/work-order/{erpOrderNo}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/internal/work-order/{erpOrderNo}' AS path_pattern, '按 ERP 单号查询工单进度（供 ERP 对账拉取）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/archive/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/archive/page' AS path_pattern, '分页查询归档策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/board/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/board/page' AS path_pattern, '分页查询看板配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/board/{boardCode}/data' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/board/{boardCode}/data' AS path_pattern, '查询看板数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/device/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/device/page' AS path_pattern, '分页查询采集设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/point/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/point/page' AS path_pattern, '分页查询采集点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/sample/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/collect/sample/page' AS path_pattern, '分页查询样本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dashboard' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dashboard' AS path_pattern, '综合看板快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dashboard/export' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dashboard/export' AS path_pattern, '综合看板 CSV 导出（独立权限码控制）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/board' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dispatch/board' AS path_pattern, '生产看板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/schedule/plan/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dispatch/schedule/plan/page' AS path_pattern, '分页查询排程计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/schedule/plan/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dispatch/schedule/plan/{id}' AS path_pattern, '查询排程计划详情（含时段明细）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/task/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/dispatch/task/page' AS path_pattern, '分页查询工序任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/downtime/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/downtime/page' AS path_pattern, '分页查询停机记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/gate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/gate' AS path_pattern, '设备开工门禁' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/maintenance/order/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/maintenance/order/page' AS path_pattern, '分页查询保养工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/maintenance/plan/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/maintenance/plan/page' AS path_pattern, '分页查询保养计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/oee/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/oee/page' AS path_pattern, '分页查询 OEE 快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/page' AS path_pattern, '分页查询设备台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/repair/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/repair/page' AS path_pattern, '分页查询维修工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/movement/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/spare-part/movement/page' AS path_pattern, '分页查询备件流水' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/spare-part/page' AS path_pattern, '分页查询备件主档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/stock/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/spare-part/stock/page' AS path_pattern, '分页查询备件库存' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/status-event/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/status-event/page' AS path_pattern, '分页查询设备状态事件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/equipment/{id}' AS path_pattern, '查询设备详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/material-issue/by-batch' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/execution/material-issue/by-batch' AS path_pattern, '按批次查领用去向（正向追溯：这批料领到了哪几张工单）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/report/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/execution/report/page' AS path_pattern, '分页查询报工记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/wip' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/execution/wip' AS path_pattern, '查询在制品快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/options' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/master-data/{kind}/options' AS path_pattern, '查询启用状态的主数据选项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/master-data/{kind}/page' AS path_pattern, '分页查询车间主数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/master-data/{kind}/{id}' AS path_pattern, '车间主数据详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/board' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/board' AS path_pattern, '质量看板聚合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/disposition/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/disposition/page' AS path_pattern, '分页查询处置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection-plan/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/inspection-plan/page' AS path_pattern, '分页查询检验计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection-plan/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/inspection-plan/{id}' AS path_pattern, '查询检验计划详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/first-article/gate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/inspection/first-article/gate' AS path_pattern, '首件门禁查询' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/task/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/inspection/task/page' AS path_pattern, '分页查询检验任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/task/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/inspection/task/{id}' AS path_pattern, '查询检验任务详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/ncr/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/ncr/page' AS path_pattern, '分页查询 NCR' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/ncr/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/ncr/{id}' AS path_pattern, '查询 NCR 详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/rework/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/rework/page' AS path_pattern, '分页查询返工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/chart' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/spc/chart' AS path_pattern, '查询控制图表点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/rule/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/spc/rule/page' AS path_pattern, '分页查询 SPC 规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/sample/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/quality/spc/sample/page' AS path_pattern, '分页查询 SPC 样本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/barcode/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/barcode/page' AS path_pattern, '分页查询条码' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/barcode/rule/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/barcode/rule/page' AS path_pattern, '分页查询条码规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/batch/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/batch/page' AS path_pattern, '分页查询批次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/movement/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/line-side/movement/page' AS path_pattern, '分页查询线边流水' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/replenish/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/line-side/replenish/page' AS path_pattern, '分页查询补货请求' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/stock/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/line-side/stock/page' AS path_pattern, '分页查询线边库存' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/scan/rule/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/scan/rule/page' AS path_pattern, '分页查询扫码规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/backward' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/trace/backward' AS path_pattern, '反向追溯（上游来料）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/equipment/{equipmentCode}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/trace/equipment/{equipmentCode}' AS path_pattern, '设备维度追溯（按设备所在工位反查报工与批次）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/forward' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/trace/trace/forward' AS path_pattern, '正向追溯（下游成品）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/work-order/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/work-order/page' AS path_pattern, '分页查询生产工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/work-order/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/work-order/{id}' AS path_pattern, '生产工单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/handover/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/handover/page' AS path_pattern, '分页查询交接班' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/performance/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/performance/page' AS path_pattern, '分页查询绩效统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/shift-assignment/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/shift-assignment/page' AS path_pattern, '分页查询排班分配' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/skill/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/skill/page' AS path_pattern, '分页查询技能矩阵' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/team-member/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/team-member/page' AS path_pattern, '分页查询班组成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/work-hour/page' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'GET' AS http_method, '/mes/v1/workforce/work-hour/page' AS path_pattern, '分页查询工时记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/internal/collect/{pointCode}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/internal/collect/{pointCode}' AS path_pattern, '接收网关样本' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/internal/process-route' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/internal/process-route' AS path_pattern, '接收工艺路线下发' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/internal/process-route/withdraw' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/internal/process-route/withdraw' AS path_pattern, '撤回工艺路线' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/internal/work-order' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/internal/work-order' AS path_pattern, '接收 ERP 生产工单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/archive' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/archive' AS path_pattern, '保存归档策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/archive/{id}/run' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/archive/{id}/run' AS path_pattern, '执行归档（重复执行无副作用）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/board' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/board' AS path_pattern, '保存看板配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/device' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/device' AS path_pattern, '保存采集设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/device/{deviceCode}/heartbeat' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/device/{deviceCode}/heartbeat' AS path_pattern, '采集设备心跳' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/point' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/collect/point' AS path_pattern, '保存采集点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dashboard/stream' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dashboard/stream' AS path_pattern, 'SSE 推送订阅（POST + text/event-stream，Bearer 经 Authorization 头鉴权）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/dispatch' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/dispatch' AS path_pattern, '批量派工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/dispatch/{id}/withdraw' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/dispatch/{id}/withdraw' AS path_pattern, '撤回派工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/generate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/schedule/generate' AS path_pattern, '生成排程草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/plan/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/schedule/plan/{id}/cancel' AS path_pattern, '取消排程计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/plan/{id}/lock' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/schedule/plan/{id}/lock' AS path_pattern, '锁定排程计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/work-order/{id}/split' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/dispatch/work-order/{id}/split' AS path_pattern, '拆分工单为工序任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment' AS path_pattern, '保存设备台账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/maintenance/order' AS path_pattern, '生成保养工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/accept' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/maintenance/order/{id}/accept' AS path_pattern, '保养验收' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/maintenance/order/{id}/complete' AS path_pattern, '保养完工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/start' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/maintenance/order/{id}/start' AS path_pattern, '开始保养' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/plan' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/maintenance/plan' AS path_pattern, '保存保养计划' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/oee/snapshot' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/oee/snapshot' AS path_pattern, '计算 OEE 快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/repair' AS path_pattern, '创建维修工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/assign' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/repair/{id}/assign' AS path_pattern, '维修派工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/repair/{id}/close' AS path_pattern, '关闭维修' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/start' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/repair/{id}/start' AS path_pattern, '开始维修' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/verify' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/repair/{id}/verify' AS path_pattern, '维修验证' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/spare-part' AS path_pattern, '保存备件主档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part/stock/in' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/spare-part/stock/in' AS path_pattern, '备件入库' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part/stock/out' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/spare-part/stock/out' AS path_pattern, '备件领用' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/equipment/{id}/status' AS path_pattern, '变更设备状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/exception' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/exception' AS path_pattern, '上报异常' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/exception/{id}/action' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/exception/{id}/action' AS path_pattern, '处理异常' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/material-issue' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/material-issue' AS path_pattern, '登记领料 / 补料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/material-return' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/material-return' AS path_pattern, '登记退料' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/report' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/report' AS path_pattern, '扫码报工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/task/{id}/complete' AS path_pattern, '完工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/pause' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/task/{id}/pause' AS path_pattern, '暂停' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/resume' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/task/{id}/resume' AS path_pattern, '恢复' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/scrap' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/task/{id}/scrap' AS path_pattern, '报废' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/start' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/execution/task/{id}/start' AS path_pattern, '开工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/master-data/{kind}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/master-data/{kind}' AS path_pattern, '新增车间主数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/disposition' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/disposition' AS path_pattern, '创建处置（数量必须等于 NCR 不良数量）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/disposition/{id}/execute' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/disposition/{id}/execute' AS path_pattern, '执行处置（返工处置自动生成返工单）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection-plan' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/inspection-plan' AS path_pattern, '保存检验计划（含检验项）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/inspection/task' AS path_pattern, '创建首件 / IPQC 检验任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task/{id}/judge' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/inspection/task/{id}/judge' AS path_pattern, '判定检验任务（不合格自动生成 NCR）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task/{id}/results' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/inspection/task/{id}/results' AS path_pattern, '录入检验结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/ncr' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/ncr' AS path_pattern, '手工创建 NCR' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/ncr/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/ncr/{id}/close' AS path_pattern, '关闭 NCR（需已完成处置并填写结论）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/rework/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/rework/{id}/complete' AS path_pattern, '返工完工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/rework/{id}/start' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/rework/{id}/start' AS path_pattern, '返工开工' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/spc/rule' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/spc/rule' AS path_pattern, '保存 SPC 规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/spc/sample' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/quality/spc/sample' AS path_pattern, '录入 SPC 样本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/generate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/barcode/generate' AS path_pattern, '批量生成条码' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/rule' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/barcode/rule' AS path_pattern, '保存条码规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/{id}/void' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/barcode/{id}/void' AS path_pattern, '作废条码' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/batch' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/batch' AS path_pattern, '批次建档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/batch/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/batch/{id}/close' AS path_pattern, '封批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/replenish' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/line-side/replenish' AS path_pattern, '叫料补货请求（相同请求号幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/stock/inbound' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/line-side/stock/inbound' AS path_pattern, '线边入库 / 退料退回' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/stock/issue' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/line-side/stock/issue' AS path_pattern, '线边领用扣减' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/scan/rule' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/scan/rule' AS path_pattern, '保存扫码规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/scan/validate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/scan/validate' AS path_pattern, '扫码校验' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/trace/link' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/trace/link' AS path_pattern, '建立批次谱系链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/trace/link/{id}/reverse' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/trace/trace/link/{id}/reverse' AS path_pattern, '冲销批次谱系链接' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/work-order' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/work-order' AS path_pattern, '新增生产工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/handover' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/handover' AS path_pattern, '新建交接班' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/handover/{id}/confirm' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/handover/{id}/confirm' AS path_pattern, '确认交接班' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/performance/aggregate' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/performance/aggregate' AS path_pattern, '按期间汇总绩效统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/performance/lock' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/performance/lock' AS path_pattern, '锁定月度绩效' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/shift-assignment' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/shift-assignment' AS path_pattern, '保存排班分配' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/shift-assignment/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/shift-assignment/{id}/cancel' AS path_pattern, '取消排班分配' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/skill' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/skill' AS path_pattern, '保存技能矩阵记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/team-member' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/team-member' AS path_pattern, '保存班组成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/team-member/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/team-member/{id}/status' AS path_pattern, '启停班组成员' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/work-hour' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/work-hour' AS path_pattern, '登记工时' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/work-hour/{id}/void' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'POST' AS http_method, '/mes/v1/workforce/work-hour/{id}/void' AS path_pattern, '作废工时记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:PUT:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'PUT' AS http_method, '/mes/v1/master-data/{kind}/{id}' AS path_pattern, '更新车间主数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-mes:PUT:/mes/v1/work-order/{id}' AS resource_key, 'API' AS resource_type, 'whale-mes' AS service_name, 'PUT' AS http_method, '/mes/v1/work-order/{id}' AS path_pattern, '更新生产工单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-crm:DELETE:/crm/v1/customer/address/{addressId}' AS resource_key, 'sys:crm:address:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/customer/contact/{contactId}' AS resource_key, 'sys:crm:contact:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/customer/{id}' AS resource_key, 'sys:crm:customer:delete' AS perm_code
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/kb/{id}' AS resource_key, 'sys:crm:kb:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:DELETE:/crm/v1/sales-target/{id}' AS resource_key, 'sys:crm:target:delete' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/action-plan/page' AS resource_key, 'sys:crm:action:plan' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/action-rule' AS resource_key, 'sys:crm:action:plan' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/collection' AS resource_key, 'sys:crm:analytics:collection' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/customer' AS resource_key, 'sys:crm:analytics:customer' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/dashboard' AS resource_key, 'sys:crm:analytics:dashboard' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/export/{id}/content' AS resource_key, 'sys:crm:export' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/export/{id}/download' AS resource_key, 'sys:crm:export' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/funnel' AS resource_key, 'sys:crm:analytics:funnel' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/ranking' AS resource_key, 'sys:crm:analytics:ranking' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/analytics/snapshot/page' AS resource_key, 'sys:crm:analytics:dashboard' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ar/page' AS resource_key, 'sys:crm:ar:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/campaign/page' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/campaign/{id}' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/page' AS resource_key, 'sys:crm:collection:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/{id}' AS resource_key, 'sys:crm:collection:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/collection/{id}/actions' AS resource_key, 'sys:crm:collection:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/expiring' AS resource_key, 'sys:crm:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/page' AS resource_key, 'sys:crm:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/contract/{id}' AS resource_key, 'sys:crm:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/duplicate-check' AS resource_key, 'sys:crm:customer:duplicate' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/export' AS resource_key, 'sys:crm:customer:export' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/page' AS resource_key, 'sys:crm:customer:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{customerId}/address' AS resource_key, 'sys:crm:address:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{customerId}/contact' AS resource_key, 'sys:crm:contact:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}' AS resource_key, 'sys:crm:customer:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}/360' AS resource_key, 'sys:crm:customer:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/customer/{id}/profile' AS resource_key, 'sys:crm:profile:view' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/follow-up/page' AS resource_key, 'sys:crm:follow-up:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/page' AS resource_key, 'sys:crm:forecast:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/{id}' AS resource_key, 'sys:crm:forecast:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/forecast/{id}/adjustments' AS resource_key, 'sys:crm:forecast:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/invoice/page' AS resource_key, 'sys:crm:invoice:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/invoice/{id}' AS resource_key, 'sys:crm:invoice:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/page' AS resource_key, 'sys:crm:kb:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/search' AS resource_key, 'sys:crm:kb:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/kb/{id}' AS resource_key, 'sys:crm:kb:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/duplicate-check' AS resource_key, 'sys:crm:lead:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/page' AS resource_key, 'sys:crm:lead:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/{id}' AS resource_key, 'sys:crm:lead:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/lead/{id}/activity' AS resource_key, 'sys:crm:lead:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/marketing-send/page' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/marketing-send/{id}' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/meta' AS resource_key, 'sys:crm:browse' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/nurture/page' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/nurture/{id}' AS resource_key, 'sys:crm:campaign:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/funnel' AS resource_key, 'sys:crm:opportunity:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/page' AS resource_key, 'sys:crm:opportunity:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/{id}' AS resource_key, 'sys:crm:opportunity:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/opportunity/{id}/history' AS resource_key, 'sys:crm:opportunity:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/order/page' AS resource_key, 'sys:crm:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/order/{id}' AS resource_key, 'sys:crm:order:detail' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/page' AS resource_key, 'sys:crm:partner:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/report/page' AS resource_key, 'sys:crm:partner:report' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/report/{id}' AS resource_key, 'sys:crm:partner:report' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/partner/{id}' AS resource_key, 'sys:crm:partner:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/page' AS resource_key, 'sys:crm:pool:view' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/rule' AS resource_key, 'sys:crm:pool:rule' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/pool/{id}/owner-logs' AS resource_key, 'sys:crm:pool:view' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/quote/page' AS resource_key, 'sys:crm:quote:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/quote/{id}' AS resource_key, 'sys:crm:quote:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/return/page' AS resource_key, 'sys:crm:return:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/return/{id}' AS resource_key, 'sys:crm:return:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/page' AS resource_key, 'sys:crm:target:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}' AS resource_key, 'sys:crm:target:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}/adjustments' AS resource_key, 'sys:crm:target:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/sales-target/{id}/completion' AS resource_key, 'sys:crm:target:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/page' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/stats' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/satisfaction/{id}' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/service/calendar' AS resource_key, 'sys:crm:service:sla:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/service/sla' AS resource_key, 'sys:crm:service:sla:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ticket/page' AS resource_key, 'sys:crm:ticket:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:GET:/crm/v1/ticket/{id}' AS resource_key, 'sys:crm:ticket:list' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-plan/generate' AS resource_key, 'sys:crm:action:plan' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-plan/{id}/close' AS resource_key, 'sys:crm:action:plan' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/action-rule/{id}/close' AS resource_key, 'sys:crm:action:plan' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/analytics/export' AS resource_key, 'sys:crm:export' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/analytics/snapshot' AS resource_key, 'sys:crm:analytics:dashboard' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ar/sync' AS resource_key, 'sys:crm:ar:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign' AS resource_key, 'sys:crm:campaign:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/audience/lock' AS resource_key, 'sys:crm:campaign:audience' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/audience/preview' AS resource_key, 'sys:crm:campaign:audience' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/roi' AS resource_key, 'sys:crm:campaign:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/campaign/{id}/status' AS resource_key, 'sys:crm:campaign:status' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/collection/{id}/action' AS resource_key, 'sys:crm:collection:action' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/collection/{id}/promise' AS resource_key, 'sys:crm:collection:action' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/contract/sync' AS resource_key, 'sys:crm:contract:sync' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer' AS resource_key, 'sys:crm:customer:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/import/execute' AS resource_key, 'sys:crm:customer:import' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/import/preview' AS resource_key, 'sys:crm:customer:import' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/merge' AS resource_key, 'sys:crm:customer:merge' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/merge/preview' AS resource_key, 'sys:crm:customer:merge' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/{customerId}/address' AS resource_key, 'sys:crm:address:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/customer/{customerId}/contact' AS resource_key, 'sys:crm:contact:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/follow-up' AS resource_key, 'sys:crm:follow-up:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/forecast/generate' AS resource_key, 'sys:crm:forecast:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice' AS resource_key, 'sys:crm:invoice:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/cancel' AS resource_key, 'sys:crm:invoice:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/issue' AS resource_key, 'sys:crm:invoice:issue' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/red-flush' AS resource_key, 'sys:crm:invoice:red-flush' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/send' AS resource_key, 'sys:crm:invoice:send' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/invoice/{id}/submit' AS resource_key, 'sys:crm:invoice:submit' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/kb' AS resource_key, 'sys:crm:kb:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/kb/{id}/hit' AS resource_key, 'sys:crm:kb:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead' AS resource_key, 'sys:crm:lead:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/activity' AS resource_key, 'sys:crm:lead:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/assign' AS resource_key, 'sys:crm:lead:assign' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/convert' AS resource_key, 'sys:crm:lead:convert' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/lead/{id}/invalid' AS resource_key, 'sys:crm:lead:invalid' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/marketing-send' AS resource_key, 'sys:crm:marketing:send' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/marketing-send/{id}/execute' AS resource_key, 'sys:crm:marketing:send' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/nurture' AS resource_key, 'sys:crm:nurture:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/nurture/{id}/status' AS resource_key, 'sys:crm:nurture:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/opportunity' AS resource_key, 'sys:crm:opportunity:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/opportunity/{id}/stage' AS resource_key, 'sys:crm:opportunity:stage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order' AS resource_key, 'sys:crm:order:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/reconcile' AS resource_key, 'sys:crm:order:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/cancel' AS resource_key, 'sys:crm:order:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/retry' AS resource_key, 'sys:crm:order:retry' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/order/{id}/submit' AS resource_key, 'sys:crm:order:submit' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner' AS resource_key, 'sys:crm:partner:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner/report' AS resource_key, 'sys:crm:partner:report' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/partner/report/{id}/resolve' AS resource_key, 'sys:crm:partner:report' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/recycle' AS resource_key, 'sys:crm:pool:recycle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/assign' AS resource_key, 'sys:crm:pool:assign' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/claim' AS resource_key, 'sys:crm:pool:claim' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/pool/{id}/release' AS resource_key, 'sys:crm:pool:release' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote' AS resource_key, 'sys:crm:quote:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote/{id}/revise' AS resource_key, 'sys:crm:quote:revise' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/quote/{id}/submit' AS resource_key, 'sys:crm:quote:submit' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/cancel' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/reconcile' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/retry' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/return/{id}/submit' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/sales-target' AS resource_key, 'sys:crm:target:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/response' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/send' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/satisfaction/{id}/revoke' AS resource_key, 'sys:crm:survey:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket' AS resource_key, 'sys:crm:ticket:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/assign' AS resource_key, 'sys:crm:ticket:assign' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/cancel' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/close' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/comment' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/escalate' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/pause' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/process' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/reopen' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/resolve' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:POST:/crm/v1/ticket/{id}/resume' AS resource_key, 'sys:crm:ticket:handle' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/campaign/{id}' AS resource_key, 'sys:crm:campaign:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/collection/plan' AS resource_key, 'sys:crm:collection:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/contract/{id}/renewal' AS resource_key, 'sys:crm:contract:renewal' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/address/{addressId}' AS resource_key, 'sys:crm:address:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/contact/{contactId}' AS resource_key, 'sys:crm:contact:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}' AS resource_key, 'sys:crm:customer:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/level' AS resource_key, 'sys:crm:customer:level' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/profile' AS resource_key, 'sys:crm:profile:save' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/customer/{id}/status' AS resource_key, 'sys:crm:customer:status' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/forecast/{id}/adjust' AS resource_key, 'sys:crm:forecast:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/invoice/{id}' AS resource_key, 'sys:crm:invoice:create' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/kb/{id}' AS resource_key, 'sys:crm:kb:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/lead/{id}' AS resource_key, 'sys:crm:lead:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/lead/{id}/status' AS resource_key, 'sys:crm:lead:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/nurture/{id}' AS resource_key, 'sys:crm:nurture:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/opportunity/{id}' AS resource_key, 'sys:crm:opportunity:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/order/{id}' AS resource_key, 'sys:crm:order:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/partner/{id}' AS resource_key, 'sys:crm:partner:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/pool/rule' AS resource_key, 'sys:crm:pool:rule' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/quote/{id}' AS resource_key, 'sys:crm:quote:update' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/return/{id}' AS resource_key, 'sys:crm:return:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/sales-target/{id}' AS resource_key, 'sys:crm:target:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/service/calendar' AS resource_key, 'sys:crm:service:sla:manage' AS perm_code
        UNION ALL
        SELECT 'whale-crm:PUT:/crm/v1/service/sla' AS resource_key, 'sys:crm:service:sla:manage' AS perm_code
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/item/{id}' AS resource_key, 'sys:erp:item:delete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/mfg/work-centers/{id}' AS resource_key, 'sys:erp:mfg:workcenter:delete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'sys:erp:safety-stock:delete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:DELETE:/erp/v1/supplier/{id}' AS resource_key, 'sys:erp:supplier:delete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/event/page' AS resource_key, 'sys:erp:bi:alert:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/plan/page' AS resource_key, 'sys:erp:bi:alert:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/alert/rule/page' AS resource_key, 'sys:erp:bi:alert:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cockpit' AS resource_key, 'sys:erp:bi:cockpit:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cockpit/trend' AS resource_key, 'sys:erp:bi:cockpit:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/cube' AS resource_key, 'sys:erp:bi:cube:query' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/definition/page' AS resource_key, 'sys:erp:bi:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/page' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/{taskNo}' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/export/task/{taskNo}/download' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/notify/task/page' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/schedule/page' AS resource_key, 'sys:erp:bi:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export/pdf' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/bi/report/{reportNo}/export/xlsx' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/aging/payable' AS resource_key, 'sys:erp:aging:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/aging/receivable' AS resource_key, 'sys:erp:aging:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/page' AS resource_key, 'sys:erp:asset:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/{id}' AS resource_key, 'sys:erp:asset:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/asset/{id}/depreciations' AS resource_key, 'sys:erp:asset:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/budget/execution' AS resource_key, 'sys:erp:budget:execution' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/budget/page' AS resource_key, 'sys:erp:budget:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/cost/allocation' AS resource_key, 'sys:erp:cost:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/cost/collection/page' AS resource_key, 'sys:erp:cost:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/payable/page' AS resource_key, 'sys:erp:payable:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/receivable/page' AS resource_key, 'sys:erp:receivable:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/account-balance' AS resource_key, 'sys:erp:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/balance-sheet' AS resource_key, 'sys:erp:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/income-statement' AS resource_key, 'sys:erp:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/report/ledger' AS resource_key, 'sys:erp:report:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/bank-account/page' AS resource_key, 'sys:erp:treasury:bank:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/cash-flow' AS resource_key, 'sys:erp:treasury:cash-flow' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/fund-plan/page' AS resource_key, 'sys:erp:treasury:plan:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/treasury/note/page' AS resource_key, 'sys:erp:treasury:note:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/voucher/page' AS resource_key, 'sys:erp:voucher:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/finance/voucher/{id}' AS resource_key, 'sys:erp:voucher:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/page' AS resource_key, 'sys:erp:hr:attendance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/punch/page' AS resource_key, 'sys:erp:hr:attendance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/schedule/page' AS resource_key, 'sys:erp:hr:shift:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/attendance/shift/page' AS resource_key, 'sys:erp:hr:shift:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/contract/expiring' AS resource_key, 'sys:erp:hr:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/contract/page' AS resource_key, 'sys:erp:hr:contract:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/change/page' AS resource_key, 'sys:erp:hr:employee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/page' AS resource_key, 'sys:erp:hr:employee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/probation' AS resource_key, 'sys:erp:hr:employee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/employee/{employeeNo}' AS resource_key, 'sys:erp:hr:employee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/headcount/page' AS resource_key, 'sys:erp:hr:headcount:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/org' AS resource_key, 'sys:erp:hr:org:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/org/{code}/history' AS resource_key, 'sys:erp:hr:org:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/annual-settlement/page' AS resource_key, 'sys:erp:hr:payroll:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/bonus/page' AS resource_key, 'sys:erp:hr:bonus:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/deduction/page' AS resource_key, 'sys:erp:hr:payroll:deduction:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/item/page' AS resource_key, 'sys:erp:hr:payroll:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/page' AS resource_key, 'sys:erp:hr:payroll:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/payslip/my' AS resource_key, 'sys:erp:hr:payslip:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/salary-adjust/page' AS resource_key, 'sys:erp:hr:employee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/{id}' AS resource_key, 'sys:erp:hr:payroll:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/payroll/{id}/bank-file' AS resource_key, 'sys:erp:hr:payroll:bank:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/performance/page' AS resource_key, 'sys:erp:hr:performance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/performance/{id}' AS resource_key, 'sys:erp:hr:performance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/position/page' AS resource_key, 'sys:erp:hr:position:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/recruit/candidate/page' AS resource_key, 'sys:erp:hr:recruit:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/hr/recruit/candidate/{id}' AS resource_key, 'sys:erp:hr:recruit:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/item/page' AS resource_key, 'sys:erp:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/item/{id}' AS resource_key, 'sys:erp:item:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/account/page' AS resource_key, 'sys:erp:account:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/customer/page' AS resource_key, 'sys:erp:customer:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/period/page' AS resource_key, 'sys:erp:period:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/reference' AS resource_key, 'sys:erp:reference:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/master-data/warehouse/page' AS resource_key, 'sys:erp:warehouse:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/crp/load' AS resource_key, 'sys:erp:mfg:crp:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/accuracy' AS resource_key, 'sys:erp:forecast:accuracy' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/page' AS resource_key, 'sys:erp:forecast:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/forecast/{id}' AS resource_key, 'sys:erp:forecast:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mes/reconcile/page' AS resource_key, 'sys:erp:mes:reconcile:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mes/reconcile/{orderId}' AS resource_key, 'sys:erp:mes:reconcile:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mps/page' AS resource_key, 'sys:erp:mps:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mps/{id}' AS resource_key, 'sys:erp:mps:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/orders/page' AS resource_key, 'sys:erp:mrp:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/orders/{id}' AS resource_key, 'sys:erp:mrp:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/runs/page' AS resource_key, 'sys:erp:mrp:run:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/mrp/runs/{id}' AS resource_key, 'sys:erp:mrp:run:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/production/page' AS resource_key, 'sys:erp:production:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/production/{id}' AS resource_key, 'sys:erp:production:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/work-centers/all' AS resource_key, 'sys:erp:mfg:workcenter:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/mfg/work-centers/page' AS resource_key, 'sys:erp:mfg:workcenter:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/equipment/check/page' AS resource_key, 'sys:erp:qc:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/equipment/page' AS resource_key, 'sys:erp:qc:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/fmea/page' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/inspection/page' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/inspection/{id}' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/maintenance/order/page' AS resource_key, 'sys:erp:qc:maintenance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/maintenance/plan/page' AS resource_key, 'sys:erp:qc:maintenance:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/loan/page' AS resource_key, 'sys:erp:qc:metrology:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/plan/page' AS resource_key, 'sys:erp:qc:metrology:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/record/page' AS resource_key, 'sys:erp:qc:metrology:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/tool/expiring' AS resource_key, 'sys:erp:qc:metrology:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/metrology/tool/page' AS resource_key, 'sys:erp:qc:metrology:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/ncr/page' AS resource_key, 'sys:erp:qc:ncr:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/collect/page' AS resource_key, 'sys:erp:qc:oee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/line-summary' AS resource_key, 'sys:erp:qc:oee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/page' AS resource_key, 'sys:erp:qc:oee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/shift-summary' AS resource_key, 'sys:erp:qc:oee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/oee/trend' AS resource_key, 'sys:erp:qc:oee:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/quality-cost/page' AS resource_key, 'sys:erp:qc:quality-cost:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spare-part/page' AS resource_key, 'sys:erp:qc:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spc/capability' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/spc/sample/page' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/supplier-quality/performance' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/qc/traceability' AS resource_key, 'sys:erp:qc:inspection:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/compare' AS resource_key, 'sys:erp:price-compare:compare' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/page' AS resource_key, 'sys:erp:price-list:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/resolve' AS resource_key, 'sys:erp:price-list:resolve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/trend' AS resource_key, 'sys:erp:price-compare:trend' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/price-list/{id}' AS resource_key, 'sys:erp:price-list:detail' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-order/page' AS resource_key, 'sys:erp:purchase:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-order/{id}' AS resource_key, 'sys:erp:purchase:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-requisition/page' AS resource_key, 'sys:erp:purchase-requisition:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-requisition/{id}' AS resource_key, 'sys:erp:purchase-requisition:detail' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-return/page' AS resource_key, 'sys:erp:purchase-return:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/purchase-return/{id}' AS resource_key, 'sys:erp:purchase-return:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/idle' AS resource_key, 'sys:erp:safety-stock:analysis' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/page' AS resource_key, 'sys:erp:safety-stock:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/shortage' AS resource_key, 'sys:erp:safety-stock:analysis' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'sys:erp:safety-stock:detail' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/credit-usage' AS resource_key, 'sys:erp:credit-usage:view' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/page' AS resource_key, 'sys:erp:sales:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-order/{id}' AS resource_key, 'sys:erp:sales:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-quotation/page' AS resource_key, 'sys:erp:sales-quotation:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-quotation/{id}' AS resource_key, 'sys:erp:sales-quotation:detail' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-return/page' AS resource_key, 'sys:erp:sales-return:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/sales-return/{id}' AS resource_key, 'sys:erp:sales-return:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/balance/page' AS resource_key, 'sys:erp:stock:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/batch/page' AS resource_key, 'sys:erp:stock:batch:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/batch/{id}/trace' AS resource_key, 'sys:erp:stock:batch:trace' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stock/movement/page' AS resource_key, 'sys:erp:stock:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stocktake/page' AS resource_key, 'sys:erp:stocktake:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/stocktake/{id}' AS resource_key, 'sys:erp:stocktake:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/transfer/page' AS resource_key, 'sys:erp:transfer:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/scm/transfer/{id}' AS resource_key, 'sys:erp:transfer:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/supplier/page' AS resource_key, 'sys:erp:supplier:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:GET:/erp/v1/supplier/{id}' AS resource_key, 'sys:erp:supplier:list' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/evaluate' AS resource_key, 'sys:erp:bi:alert:evaluate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/acknowledge' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/assign' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/close' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/event/{id}/plan' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/plan/{id}/cancel' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/plan/{id}/confirm' AS resource_key, 'sys:erp:bi:alert:handle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/alert/rule' AS resource_key, 'sys:erp:bi:alert:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/cockpit/invalidate' AS resource_key, 'sys:erp:bi:cockpit:refresh' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/cockpit/refresh' AS resource_key, 'sys:erp:bi:cockpit:refresh' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/definition' AS resource_key, 'sys:erp:bi:report:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/export/task/{taskNo}/retry' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/notify/task/{id}/retry' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/schedule' AS resource_key, 'sys:erp:bi:report:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/schedule/{scheduleNo}/run' AS resource_key, 'sys:erp:bi:report:run' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/{reportNo}/execute' AS resource_key, 'sys:erp:bi:report:execute' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/bi/report/{reportNo}/export/async' AS resource_key, 'sys:erp:bi:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset' AS resource_key, 'sys:erp:asset:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset/depreciate' AS resource_key, 'sys:erp:asset:depreciate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/asset/{id}/dispose' AS resource_key, 'sys:erp:asset:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/budget' AS resource_key, 'sys:erp:budget:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/cost/allocation/run' AS resource_key, 'sys:erp:cost:allocate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/cost/collection' AS resource_key, 'sys:erp:cost:collect' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/payable' AS resource_key, 'sys:erp:payable:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/payable/{id}/settle' AS resource_key, 'sys:erp:payable:settle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable' AS resource_key, 'sys:erp:receivable:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable/{id}/bad-debt' AS resource_key, 'sys:erp:receivable:bad-debt' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/receivable/{id}/settle' AS resource_key, 'sys:erp:receivable:settle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/bank-account' AS resource_key, 'sys:erp:treasury:bank:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/bank-account/{id}/status' AS resource_key, 'sys:erp:treasury:bank:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/fund-plan' AS resource_key, 'sys:erp:treasury:plan:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note' AS resource_key, 'sys:erp:treasury:note:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/discount' AS resource_key, 'sys:erp:treasury:note:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/endorse' AS resource_key, 'sys:erp:treasury:note:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/treasury/note/{id}/settle' AS resource_key, 'sys:erp:treasury:note:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher' AS resource_key, 'sys:erp:voucher:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher/{id}/post' AS resource_key, 'sys:erp:voucher:post' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/finance/voucher/{id}/reverse' AS resource_key, 'sys:erp:voucher:reverse' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance' AS resource_key, 'sys:erp:hr:attendance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/punch' AS resource_key, 'sys:erp:hr:attendance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/schedule' AS resource_key, 'sys:erp:hr:shift:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/shift' AS resource_key, 'sys:erp:hr:shift:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/attendance/shift/{id}/status' AS resource_key, 'sys:erp:hr:shift:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract' AS resource_key, 'sys:erp:hr:contract:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract/{id}/renew' AS resource_key, 'sys:erp:hr:contract:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/contract/{id}/terminate' AS resource_key, 'sys:erp:hr:contract:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee' AS resource_key, 'sys:erp:hr:employee:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/change' AS resource_key, 'sys:erp:hr:employee:change' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/change/{id}/effective' AS resource_key, 'sys:erp:hr:employee:change' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/employee/{employeeNo}/regularize' AS resource_key, 'sys:erp:hr:employee:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/headcount' AS resource_key, 'sys:erp:hr:headcount:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/headcount/{id}/status' AS resource_key, 'sys:erp:hr:headcount:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/org' AS resource_key, 'sys:erp:hr:org:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/org/{code}/status' AS resource_key, 'sys:erp:hr:org:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll' AS resource_key, 'sys:erp:hr:payroll:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/generate' AS resource_key, 'sys:erp:hr:payroll:calculate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/{id}/cancel' AS resource_key, 'sys:erp:hr:payroll:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/annual-settlement/{id}/confirm' AS resource_key, 'sys:erp:hr:payroll:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus' AS resource_key, 'sys:erp:hr:bonus:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/generate-from-performance' AS resource_key, 'sys:erp:hr:bonus:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/{id}/cancel' AS resource_key, 'sys:erp:hr:bonus:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/bonus/{id}/pay' AS resource_key, 'sys:erp:hr:bonus:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/deduction' AS resource_key, 'sys:erp:hr:payroll:deduction:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/deduction/{id}/status' AS resource_key, 'sys:erp:hr:payroll:deduction:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/item' AS resource_key, 'sys:erp:hr:payroll:item:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/item/{id}/status' AS resource_key, 'sys:erp:hr:payroll:item:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/generate-from-performance' AS resource_key, 'sys:erp:hr:employee:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/{id}/cancel' AS resource_key, 'sys:erp:hr:employee:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/salary-adjust/{id}/effective' AS resource_key, 'sys:erp:hr:employee:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/approve' AS resource_key, 'sys:erp:hr:payroll:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/calculate' AS resource_key, 'sys:erp:hr:payroll:calculate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/cancel' AS resource_key, 'sys:erp:hr:payroll:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/close' AS resource_key, 'sys:erp:hr:payroll:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/payroll/{id}/pay' AS resource_key, 'sys:erp:hr:payroll:pay' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance' AS resource_key, 'sys:erp:hr:performance:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/appraise' AS resource_key, 'sys:erp:hr:performance:appraise' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/close' AS resource_key, 'sys:erp:hr:performance:close' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/compute' AS resource_key, 'sys:erp:hr:performance:compute' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/kpi' AS resource_key, 'sys:erp:hr:performance:appraise' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/performance/{id}/rater-weights' AS resource_key, 'sys:erp:hr:performance:appraise' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/position' AS resource_key, 'sys:erp:hr:position:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/position/{id}/status' AS resource_key, 'sys:erp:hr:position:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/interview' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/offer' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/candidate/{id}/status' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/accept' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/hire' AS resource_key, 'sys:erp:hr:recruit:hire' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/reject' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/hr/recruit/offer/{id}/send' AS resource_key, 'sys:erp:hr:recruit:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/item' AS resource_key, 'sys:erp:item:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/account' AS resource_key, 'sys:erp:account:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/customer' AS resource_key, 'sys:erp:customer:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/period/{id}/close' AS resource_key, 'sys:erp:period:close' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/period/{id}/reopen' AS resource_key, 'sys:erp:period:reopen' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/master-data/warehouse' AS resource_key, 'sys:erp:warehouse:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast' AS resource_key, 'sys:erp:forecast:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast/{id}/cancel' AS resource_key, 'sys:erp:forecast:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/forecast/{id}/publish' AS resource_key, 'sys:erp:forecast:publish' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/completion-apply' AS resource_key, 'sys:erp:mes:complete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/pull' AS resource_key, 'sys:erp:mes:pull' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mes/reconcile/{orderId}/push' AS resource_key, 'sys:erp:mes:push' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps' AS resource_key, 'sys:erp:mps:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps/{id}/cancel' AS resource_key, 'sys:erp:mps:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mps/{id}/release' AS resource_key, 'sys:erp:mps:release' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/orders/{id}/convert/production' AS resource_key, 'sys:erp:mrp:order:convert' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/orders/{id}/convert/purchase' AS resource_key, 'sys:erp:mrp:order:convert' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/runs' AS resource_key, 'sys:erp:mrp:run' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/mrp/runs/{id}/rerun' AS resource_key, 'sys:erp:mrp:run' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production' AS resource_key, 'sys:erp:production:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/from-sales-order/{salesOrderId}/lines/{lineNo}' AS resource_key, 'sys:erp:production:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/cancel' AS resource_key, 'sys:erp:production:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/close' AS resource_key, 'sys:erp:production:close' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/complete' AS resource_key, 'sys:erp:production:complete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/issue' AS resource_key, 'sys:erp:production:issue' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/material/return' AS resource_key, 'sys:erp:production:return' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/material/scrap' AS resource_key, 'sys:erp:production:scrap' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/operations/{stepNo}/report' AS resource_key, 'sys:erp:production:operation:report' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/release' AS resource_key, 'sys:erp:production:release' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/production/{id}/routing/sync' AS resource_key, 'sys:erp:production:operation:sync' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/mfg/work-centers' AS resource_key, 'sys:erp:mfg:workcenter:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment' AS resource_key, 'sys:erp:qc:equipment:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment/check' AS resource_key, 'sys:erp:qc:equipment:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/equipment/{equipmentNo}/depreciate' AS resource_key, 'sys:erp:qc:equipment:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/fmea' AS resource_key, 'sys:erp:qc:inspection:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection' AS resource_key, 'sys:erp:qc:inspection:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection/{id}/judge' AS resource_key, 'sys:erp:qc:inspection:judge' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/inspection/{id}/record' AS resource_key, 'sys:erp:qc:inspection:record' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order' AS resource_key, 'sys:erp:qc:maintenance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order/{id}/assign' AS resource_key, 'sys:erp:qc:maintenance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/order/{id}/complete' AS resource_key, 'sys:erp:qc:maintenance:complete' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/maintenance/plan' AS resource_key, 'sys:erp:qc:maintenance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/loan' AS resource_key, 'sys:erp:qc:metrology:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/loan/{id}/return' AS resource_key, 'sys:erp:qc:metrology:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/plan' AS resource_key, 'sys:erp:qc:metrology:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/record' AS resource_key, 'sys:erp:qc:metrology:calibrate' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/tool' AS resource_key, 'sys:erp:qc:metrology:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/metrology/tool/freeze-overdue' AS resource_key, 'sys:erp:qc:metrology:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr' AS resource_key, 'sys:erp:qc:ncr:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close' AS resource_key, 'sys:erp:qc:ncr:close' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-approve' AS resource_key, 'sys:erp:qc:ncr:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-reject' AS resource_key, 'sys:erp:qc:ncr:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/close-request' AS resource_key, 'sys:erp:qc:ncr:close' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/ncr/{id}/dispose' AS resource_key, 'sys:erp:qc:ncr:dispose' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/oee/collect' AS resource_key, 'sys:erp:qc:oee:record' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/oee/record' AS resource_key, 'sys:erp:qc:oee:record' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/spare-part' AS resource_key, 'sys:erp:qc:equipment:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/qc/spc/sample' AS resource_key, 'sys:erp:qc:inspection:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/price-list' AS resource_key, 'sys:erp:price-list:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/price-list/{id}/toggle' AS resource_key, 'sys:erp:price-list:toggle' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order' AS resource_key, 'sys:erp:purchase:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/approve' AS resource_key, 'sys:erp:purchase:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/cancel' AS resource_key, 'sys:erp:purchase:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-order/{id}/receive' AS resource_key, 'sys:erp:purchase:receive' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition' AS resource_key, 'sys:erp:purchase-requisition:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/approve' AS resource_key, 'sys:erp:purchase-requisition:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/cancel' AS resource_key, 'sys:erp:purchase-requisition:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-requisition/{id}/convert' AS resource_key, 'sys:erp:purchase-requisition:convert' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return' AS resource_key, 'sys:erp:purchase-return:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return/{id}/cancel' AS resource_key, 'sys:erp:purchase-return:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/purchase-return/{id}/post' AS resource_key, 'sys:erp:purchase-return:post' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/safety-stock' AS resource_key, 'sys:erp:safety-stock:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order' AS resource_key, 'sys:erp:sales:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/approve' AS resource_key, 'sys:erp:sales:approve' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/cancel' AS resource_key, 'sys:erp:sales:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-order/{id}/ship' AS resource_key, 'sys:erp:sales:ship' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation' AS resource_key, 'sys:erp:sales-quotation:create' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/accept' AS resource_key, 'sys:erp:sales-quotation:accept' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/cancel' AS resource_key, 'sys:erp:sales-quotation:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-quotation/{id}/convert' AS resource_key, 'sys:erp:sales-quotation:convert' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return' AS resource_key, 'sys:erp:sales-return:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return/{id}/cancel' AS resource_key, 'sys:erp:sales-return:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/sales-return/{id}/post' AS resource_key, 'sys:erp:sales-return:post' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stock/adjust' AS resource_key, 'sys:erp:stock:adjust' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake' AS resource_key, 'sys:erp:stocktake:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake/{id}/cancel' AS resource_key, 'sys:erp:stocktake:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/stocktake/{id}/post' AS resource_key, 'sys:erp:stocktake:post' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer' AS resource_key, 'sys:erp:transfer:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer/{id}/cancel' AS resource_key, 'sys:erp:transfer:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/scm/transfer/{id}/post' AS resource_key, 'sys:erp:transfer:post' AS perm_code
        UNION ALL
        SELECT 'whale-erp:POST:/erp/v1/supplier' AS resource_key, 'sys:erp:supplier:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/alert/rule/{ruleNo}' AS resource_key, 'sys:erp:bi:alert:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/report/definition/{reportNo}' AS resource_key, 'sys:erp:bi:report:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/bi/report/schedule/{scheduleNo}' AS resource_key, 'sys:erp:bi:report:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/finance/asset/{id}' AS resource_key, 'sys:erp:asset:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/employee/{employeeNo}' AS resource_key, 'sys:erp:hr:employee:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/headcount/{id}' AS resource_key, 'sys:erp:hr:headcount:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/org/{code}' AS resource_key, 'sys:erp:hr:org:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/hr/position/{id}' AS resource_key, 'sys:erp:hr:position:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/item/{id}' AS resource_key, 'sys:erp:item:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/account/{id}' AS resource_key, 'sys:erp:account:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/customer/{id}' AS resource_key, 'sys:erp:customer:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/master-data/warehouse/{id}' AS resource_key, 'sys:erp:warehouse:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/mfg/work-centers/{id}' AS resource_key, 'sys:erp:mfg:workcenter:edit' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/equipment/{equipmentNo}' AS resource_key, 'sys:erp:qc:equipment:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/fmea/{id}' AS resource_key, 'sys:erp:qc:inspection:add' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/maintenance/plan/{id}' AS resource_key, 'sys:erp:qc:maintenance:save' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/metrology/plan/{id}' AS resource_key, 'sys:erp:qc:metrology:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/metrology/tool/{toolNo}' AS resource_key, 'sys:erp:qc:metrology:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/qc/spare-part/{spareNo}' AS resource_key, 'sys:erp:qc:equipment:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/scm/price-list/{id}' AS resource_key, 'sys:erp:price-list:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/scm/safety-stock/{id}' AS resource_key, 'sys:erp:safety-stock:update' AS perm_code
        UNION ALL
        SELECT 'whale-erp:PUT:/erp/v1/supplier/{id}' AS resource_key, 'sys:erp:supplier:edit' AS perm_code
        UNION ALL
        SELECT 'whale-mes:DELETE:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'sys:mes:master:delete' AS perm_code
        UNION ALL
        SELECT 'whale-mes:DELETE:/mes/v1/work-order/{id}' AS resource_key, 'sys:mes:workorder:delete' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/archive/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/board/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/board/{boardCode}/data' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/device/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/point/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/collect/sample/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dashboard' AS resource_key, 'sys:mes:dashboard:view' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dashboard/export' AS resource_key, 'sys:mes:dashboard:export' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/board' AS resource_key, 'sys:mes:board:view' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/schedule/plan/page' AS resource_key, 'sys:mes:scheduling:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/schedule/plan/{id}' AS resource_key, 'sys:mes:scheduling:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/dispatch/task/page' AS resource_key, 'sys:mes:dispatch:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/downtime/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/gate' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/maintenance/order/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/maintenance/plan/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/oee/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/repair/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/movement/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/spare-part/stock/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/status-event/page' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/equipment/{id}' AS resource_key, 'sys:mes:equipment:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/material-issue/by-batch' AS resource_key, 'sys:mes:execution:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/report/page' AS resource_key, 'sys:mes:execution:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/execution/wip' AS resource_key, 'sys:mes:execution:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/options' AS resource_key, 'sys:mes:master:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/page' AS resource_key, 'sys:mes:master:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'sys:mes:master:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/board' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/disposition/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection-plan/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection-plan/{id}' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/first-article/gate' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/task/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/inspection/task/{id}' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/ncr/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/ncr/{id}' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/rework/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/chart' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/rule/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/quality/spc/sample/page' AS resource_key, 'sys:mes:quality:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/barcode/page' AS resource_key, 'sys:mes:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/barcode/rule/page' AS resource_key, 'sys:mes:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/batch/page' AS resource_key, 'sys:mes:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/movement/page' AS resource_key, 'sys:mes:trace:line-side' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/replenish/page' AS resource_key, 'sys:mes:trace:replenish' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/line-side/stock/page' AS resource_key, 'sys:mes:trace:line-side' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/scan/rule/page' AS resource_key, 'sys:mes:trace:scan' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/backward' AS resource_key, 'sys:mes:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/equipment/{equipmentCode}' AS resource_key, 'sys:mes:trace:equipment' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/trace/trace/forward' AS resource_key, 'sys:mes:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/work-order/page' AS resource_key, 'sys:mes:workorder:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/work-order/{id}' AS resource_key, 'sys:mes:workorder:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/handover/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/performance/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/shift-assignment/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/skill/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/team-member/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:GET:/mes/v1/workforce/work-hour/page' AS resource_key, 'sys:mes:workforce:list' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/archive' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/archive/{id}/run' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/board' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/device' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/device/{deviceCode}/heartbeat' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/collect/point' AS resource_key, 'sys:mes:collect:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dashboard/stream' AS resource_key, 'sys:mes:dashboard:view' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/dispatch' AS resource_key, 'sys:mes:dispatch:add' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/dispatch/{id}/withdraw' AS resource_key, 'sys:mes:dispatch:withdraw' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/generate' AS resource_key, 'sys:mes:scheduling:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/plan/{id}/cancel' AS resource_key, 'sys:mes:scheduling:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/schedule/plan/{id}/lock' AS resource_key, 'sys:mes:scheduling:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/dispatch/work-order/{id}/split' AS resource_key, 'sys:mes:dispatch:split' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment' AS resource_key, 'sys:mes:equipment:manage' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order' AS resource_key, 'sys:mes:equipment:maintenance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/accept' AS resource_key, 'sys:mes:equipment:maintenance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/complete' AS resource_key, 'sys:mes:equipment:maintenance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/order/{id}/start' AS resource_key, 'sys:mes:equipment:maintenance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/maintenance/plan' AS resource_key, 'sys:mes:equipment:maintenance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/oee/snapshot' AS resource_key, 'sys:mes:equipment:oee' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair' AS resource_key, 'sys:mes:equipment:repair' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/assign' AS resource_key, 'sys:mes:equipment:repair' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/close' AS resource_key, 'sys:mes:equipment:repair' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/start' AS resource_key, 'sys:mes:equipment:repair' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/repair/{id}/verify' AS resource_key, 'sys:mes:equipment:repair' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part' AS resource_key, 'sys:mes:equipment:spare-part' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part/stock/in' AS resource_key, 'sys:mes:equipment:spare-part' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/spare-part/stock/out' AS resource_key, 'sys:mes:equipment:spare-part' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/equipment/{id}/status' AS resource_key, 'sys:mes:equipment:status' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/exception' AS resource_key, 'sys:mes:execution:exception' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/exception/{id}/action' AS resource_key, 'sys:mes:execution:exception' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/material-issue' AS resource_key, 'sys:mes:execution:material' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/material-return' AS resource_key, 'sys:mes:execution:material' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/report' AS resource_key, 'sys:mes:execution:report' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/complete' AS resource_key, 'sys:mes:execution:action' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/pause' AS resource_key, 'sys:mes:execution:action' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/resume' AS resource_key, 'sys:mes:execution:action' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/scrap' AS resource_key, 'sys:mes:execution:action' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/execution/task/{id}/start' AS resource_key, 'sys:mes:execution:action' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/master-data/{kind}' AS resource_key, 'sys:mes:master:add' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/disposition' AS resource_key, 'sys:mes:quality:disposition' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/disposition/{id}/execute' AS resource_key, 'sys:mes:quality:disposition' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection-plan' AS resource_key, 'sys:mes:quality:plan' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task' AS resource_key, 'sys:mes:quality:inspection' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task/{id}/judge' AS resource_key, 'sys:mes:quality:inspection' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/inspection/task/{id}/results' AS resource_key, 'sys:mes:quality:inspection' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/ncr' AS resource_key, 'sys:mes:quality:ncr' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/ncr/{id}/close' AS resource_key, 'sys:mes:quality:ncr' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/rework/{id}/complete' AS resource_key, 'sys:mes:quality:rework' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/rework/{id}/start' AS resource_key, 'sys:mes:quality:rework' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/spc/rule' AS resource_key, 'sys:mes:quality:spc' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/quality/spc/sample' AS resource_key, 'sys:mes:quality:spc' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/generate' AS resource_key, 'sys:mes:trace:barcode' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/rule' AS resource_key, 'sys:mes:trace:barcode' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/barcode/{id}/void' AS resource_key, 'sys:mes:trace:barcode' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/batch' AS resource_key, 'sys:mes:trace:batch' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/batch/{id}/close' AS resource_key, 'sys:mes:trace:batch' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/replenish' AS resource_key, 'sys:mes:trace:replenish' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/stock/inbound' AS resource_key, 'sys:mes:trace:line-side' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/line-side/stock/issue' AS resource_key, 'sys:mes:trace:line-side' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/scan/rule' AS resource_key, 'sys:mes:trace:scan' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/scan/validate' AS resource_key, 'sys:mes:trace:scan' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/trace/link' AS resource_key, 'sys:mes:trace:batch' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/trace/trace/link/{id}/reverse' AS resource_key, 'sys:mes:trace:reverse' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/work-order' AS resource_key, 'sys:mes:workorder:add' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/handover' AS resource_key, 'sys:mes:workforce:handover' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/handover/{id}/confirm' AS resource_key, 'sys:mes:workforce:handover' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/performance/aggregate' AS resource_key, 'sys:mes:workforce:performance' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/performance/lock' AS resource_key, 'sys:mes:workforce:lock' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/shift-assignment' AS resource_key, 'sys:mes:workforce:shift' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/shift-assignment/{id}/cancel' AS resource_key, 'sys:mes:workforce:shift' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/skill' AS resource_key, 'sys:mes:workforce:skill' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/team-member' AS resource_key, 'sys:mes:workforce:team' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/team-member/{id}/status' AS resource_key, 'sys:mes:workforce:team' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/work-hour' AS resource_key, 'sys:mes:workforce:work-hour' AS perm_code
        UNION ALL
        SELECT 'whale-mes:POST:/mes/v1/workforce/work-hour/{id}/void' AS resource_key, 'sys:mes:workforce:work-hour' AS perm_code
        UNION ALL
        SELECT 'whale-mes:PUT:/mes/v1/master-data/{kind}/{id}' AS resource_key, 'sys:mes:master:edit' AS perm_code
        UNION ALL
        SELECT 'whale-mes:PUT:/mes/v1/work-order/{id}' AS resource_key, 'sys:mes:workorder:edit' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
