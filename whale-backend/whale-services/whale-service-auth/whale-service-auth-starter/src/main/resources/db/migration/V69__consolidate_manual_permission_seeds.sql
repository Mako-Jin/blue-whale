-- =============================================================================
-- 文件        : V69__consolidate_manual_permission_seeds.sql
-- 说明        : 收编此前只存在于手工脚本（db/migration-5.x-*.sql）的权限种子进 Flyway
--
-- 背景：
--   `gen-perm-seeds.py` 旧版正则只认 `@RequirePermission("字面量")`，扫不到 220 处
--   常量引用（CrmPermissions / LmsPermissions / PartyPermissions / ForumPermissions /
--   MallPermissions / MesWorkforce 本地常量等），导致 198 个权限码只在手工脚本里；
--   私有化交付「先迁移后起服」时手工脚本不会执行，这些接口对所有人 403（超管也不行）。
--   扫描器升级为语法级后本迁移补齐缺口（权限码全集 1020）。
--
-- 权限编号 : 执行期取号（MAX(id) + ROW_NUMBER()），不硬编码，避免各环境号段不一致撞主键。
-- 幂等     : 按 perm_code 判重，重复执行零写入；授权一律按 perm_code。
-- 列宽     : V1 的 sys_permission.method 为 VARCHAR(16)，本脚本「多方法逗号拼接」最长 20 字符
--            （如 DELETE,GET,POST,PUT）；先放宽到 64，避免空库全量迁移在此 Data too long 中断。
-- =============================================================================

ALTER TABLE sys_permission MODIFY COLUMN method VARCHAR(64) DEFAULT NULL
    COMMENT 'HTTP 方法：GET / POST / PUT / DELETE / ALL（多方法逗号分隔）';

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,
       base.max_id + seed.rn, 1
FROM (
    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,
           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn
    FROM (
        SELECT 'sys:crm:action:plan' AS perm_code, '分页查询行动项' AS perm_name, '/crm/v1/action-plan/generate,/crm/v1/action-plan/page,/crm/v1/action-plan/{id}/close,/crm/v1/action-rule,/crm/v1/action-rule/{id}/close' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:address:list' AS perm_code, '查询客户地址' AS perm_name, '/crm/v1/customer/{customerId}/address' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:address:manage' AS perm_code, '新建客户地址' AS perm_name, '/crm/v1/customer/address/{addressId},/crm/v1/customer/{customerId}/address' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:analytics:collection' AS perm_code, '回款分析' AS perm_name, '/crm/v1/analytics/collection' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:analytics:customer' AS perm_code, '客户分析' AS perm_name, '/crm/v1/analytics/customer' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:analytics:dashboard' AS perm_code, '销售看板' AS perm_name, '/crm/v1/analytics/dashboard,/crm/v1/analytics/snapshot,/crm/v1/analytics/snapshot/page' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:analytics:funnel' AS perm_code, '漏斗分析' AS perm_name, '/crm/v1/analytics/funnel' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:analytics:ranking' AS perm_code, '销售排行' AS perm_name, '/crm/v1/analytics/ranking' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:ar:reconcile' AS perm_code, '分页查询应收快照' AS perm_name, '/crm/v1/ar/page,/crm/v1/ar/sync' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:campaign:audience' AS perm_code, '预览活动人群' AS perm_name, '/crm/v1/campaign/{id}/audience/lock,/crm/v1/campaign/{id}/audience/preview' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:campaign:list' AS perm_code, '分页查询营销活动' AS perm_name, '/crm/v1/campaign/page,/crm/v1/campaign/{id},/crm/v1/marketing-send/page,/crm/v1/marketing-send/{id},/crm/v1/nurture/page,/crm/v1/nurture/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:campaign:manage' AS perm_code, '新建营销活动' AS perm_name, '/crm/v1/campaign,/crm/v1/campaign/{id},/crm/v1/campaign/{id}/roi' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:campaign:status' AS perm_code, '变更活动状态' AS perm_name, '/crm/v1/campaign/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:collection:action' AS perm_code, '登记承诺还款' AS perm_name, '/crm/v1/collection/{id}/action,/crm/v1/collection/{id}/promise' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:collection:list' AS perm_code, '回款计划分页' AS perm_name, '/crm/v1/collection/page,/crm/v1/collection/{id},/crm/v1/collection/{id}/actions' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:collection:manage' AS perm_code, '按合同全量保存回款分期' AS perm_name, '/crm/v1/collection/plan' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:contact:list' AS perm_code, '查询客户联系人' AS perm_name, '/crm/v1/customer/{customerId}/contact' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:contact:manage' AS perm_code, '新建联系人' AS perm_name, '/crm/v1/customer/contact/{contactId},/crm/v1/customer/{customerId}/contact' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:contract:list' AS perm_code, '合同台账分页' AS perm_name, '/crm/v1/contract/expiring,/crm/v1/contract/page,/crm/v1/contract/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:contract:renewal' AS perm_code, '标记合同续约' AS perm_name, '/crm/v1/contract/{id}/renewal' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:contract:sync' AS perm_code, '按客户同步合同投影' AS perm_name, '/crm/v1/contract/sync' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:customer:create' AS perm_code, '新建客户' AS perm_name, '/crm/v1/customer' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:customer:delete' AS perm_code, '逻辑删除客户' AS perm_name, '/crm/v1/customer/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:crm:customer:duplicate' AS perm_code, '客户查重' AS perm_name, '/crm/v1/customer/duplicate-check' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:customer:export' AS perm_code, '导出客户 CSV（M1-9）' AS perm_name, '/crm/v1/customer/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:customer:import' AS perm_code, 'CSV 导入预检（M1-9）' AS perm_name, '/crm/v1/customer/import/execute,/crm/v1/customer/import/preview' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:customer:level' AS perm_code, '变更客户等级' AS perm_name, '/crm/v1/customer/{id}/level' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:customer:list' AS perm_code, '客户分页' AS perm_name, '/crm/v1/customer/page,/crm/v1/customer/{id},/crm/v1/customer/{id}/360' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:customer:merge' AS perm_code, '客户合并预览（M1-4）' AS perm_name, '/crm/v1/customer/merge,/crm/v1/customer/merge/preview' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:customer:status' AS perm_code, '变更客户状态' AS perm_name, '/crm/v1/customer/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:customer:update' AS perm_code, '编辑客户' AS perm_name, '/crm/v1/customer/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:export' AS perm_code, '创建分析导出' AS perm_name, '/crm/v1/analytics/export,/crm/v1/analytics/export/{id}/content,/crm/v1/analytics/export/{id}/download' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:follow-up:create' AS perm_code, '新增跟进记录' AS perm_name, '/crm/v1/follow-up' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:follow-up:list' AS perm_code, '客户跟进分页' AS perm_name, '/crm/v1/follow-up/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:forecast:list' AS perm_code, '预测快照分页' AS perm_name, '/crm/v1/forecast/page,/crm/v1/forecast/{id},/crm/v1/forecast/{id}/adjustments' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:forecast:manage' AS perm_code, '生成 / 重算预测快照' AS perm_name, '/crm/v1/forecast/generate,/crm/v1/forecast/{id}/adjust' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:create' AS perm_code, '新建开票申请' AS perm_name, '/crm/v1/invoice,/crm/v1/invoice/{id},/crm/v1/invoice/{id}/cancel' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:issue' AS perm_code, '登记开票记录' AS perm_name, '/crm/v1/invoice/{id}/issue' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:list' AS perm_code, '分页查询开票申请' AS perm_name, '/crm/v1/invoice/page,/crm/v1/invoice/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:red-flush' AS perm_code, '发票红冲' AS perm_name, '/crm/v1/invoice/{id}/red-flush' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:send' AS perm_code, '登记发票寄送' AS perm_name, '/crm/v1/invoice/{id}/send' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:invoice:submit' AS perm_code, '提交开票审批' AS perm_name, '/crm/v1/invoice/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:kb:list' AS perm_code, '分页查询知识引用' AS perm_name, '/crm/v1/kb/page,/crm/v1/kb/search,/crm/v1/kb/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:kb:manage' AS perm_code, '新建知识引用' AS perm_name, '/crm/v1/kb,/crm/v1/kb/{id},/crm/v1/kb/{id}/hit' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:lead:assign' AS perm_code, '分配线索负责人' AS perm_name, '/crm/v1/lead/{id}/assign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:lead:convert' AS perm_code, '线索转化' AS perm_name, '/crm/v1/lead/{id}/convert' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:lead:create' AS perm_code, '线索查重' AS perm_name, '/crm/v1/lead,/crm/v1/lead/duplicate-check' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:lead:invalid' AS perm_code, '标记线索无效' AS perm_name, '/crm/v1/lead/{id}/invalid' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:lead:list' AS perm_code, '线索分页' AS perm_name, '/crm/v1/lead/page,/crm/v1/lead/{id},/crm/v1/lead/{id}/activity' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:lead:update' AS perm_code, '编辑线索' AS perm_name, '/crm/v1/lead/{id},/crm/v1/lead/{id}/activity,/crm/v1/lead/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:marketing:send' AS perm_code, '创建触达任务' AS perm_name, '/crm/v1/marketing-send,/crm/v1/marketing-send/{id}/execute' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:nurture:manage' AS perm_code, '新建培育任务' AS perm_name, '/crm/v1/nurture,/crm/v1/nurture/{id},/crm/v1/nurture/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:opportunity:create' AS perm_code, '新建商机' AS perm_name, '/crm/v1/opportunity' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:opportunity:list' AS perm_code, '商机分页' AS perm_name, '/crm/v1/opportunity/funnel,/crm/v1/opportunity/page,/crm/v1/opportunity/{id},/crm/v1/opportunity/{id}/history' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:opportunity:stage' AS perm_code, '商机阶段流转' AS perm_name, '/crm/v1/opportunity/{id}/stage' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:opportunity:update' AS perm_code, '编辑商机' AS perm_name, '/crm/v1/opportunity/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:order:cancel' AS perm_code, '取消订单' AS perm_name, '/crm/v1/order/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:order:create' AS perm_code, '新建商务订单' AS perm_name, '/crm/v1/order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:order:detail' AS perm_code, '查看订单详情' AS perm_name, '/crm/v1/order/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:order:list' AS perm_code, '分页查询商务订单' AS perm_name, '/crm/v1/order/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:order:reconcile' AS perm_code, '手动触发对账' AS perm_name, '/crm/v1/order/reconcile' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:order:retry' AS perm_code, '重试下发' AS perm_name, '/crm/v1/order/{id}/retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:order:submit' AS perm_code, '提交审批' AS perm_name, '/crm/v1/order/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:order:update' AS perm_code, '编辑草稿订单' AS perm_name, '/crm/v1/order/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:partner:manage' AS perm_code, '分页查询渠道伙伴' AS perm_name, '/crm/v1/partner,/crm/v1/partner/page,/crm/v1/partner/{id}' AS path, 'GET,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:partner:report' AS perm_code, '分页查询渠道报单' AS perm_name, '/crm/v1/partner/report,/crm/v1/partner/report/page,/crm/v1/partner/report/{id},/crm/v1/partner/report/{id}/resolve' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:pool:assign' AS perm_code, '分配客户负责人' AS perm_name, '/crm/v1/pool/{id}/assign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:pool:claim' AS perm_code, '领取公海客户' AS perm_name, '/crm/v1/pool/{id}/claim' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:pool:recycle' AS perm_code, '按规则回收客户到公海' AS perm_name, '/crm/v1/pool/recycle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:pool:release' AS perm_code, '释放客户到公海' AS perm_name, '/crm/v1/pool/{id}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:pool:rule' AS perm_code, '查询公海规则' AS perm_name, '/crm/v1/pool/rule' AS path, 'GET,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:pool:view' AS perm_code, '公海分页' AS perm_name, '/crm/v1/pool/page,/crm/v1/pool/{id}/owner-logs' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:profile:save' AS perm_code, '保存客户画像' AS perm_name, '/crm/v1/customer/{id}/profile' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:profile:view' AS perm_code, '查询客户画像' AS perm_name, '/crm/v1/customer/{id}/profile' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:quote:create' AS perm_code, '新建报价' AS perm_name, '/crm/v1/quote' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:quote:list' AS perm_code, '报价分页' AS perm_name, '/crm/v1/quote/page,/crm/v1/quote/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:quote:revise' AS perm_code, '改价（生成新版本草稿）' AS perm_name, '/crm/v1/quote/{id}/revise' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:quote:submit' AS perm_code, '提交审批' AS perm_name, '/crm/v1/quote/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:quote:update' AS perm_code, '编辑草稿报价' AS perm_name, '/crm/v1/quote/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:crm:return:list' AS perm_code, '分页查询退换货申请' AS perm_name, '/crm/v1/return/page,/crm/v1/return/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:return:manage' AS perm_code, '新建退换货申请' AS perm_name, '/crm/v1/return,/crm/v1/return/{id},/crm/v1/return/{id}/cancel,/crm/v1/return/{id}/reconcile,/crm/v1/return/{id}/retry,/crm/v1/return/{id}/submit' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:service:sla:manage' AS perm_code, '查询 SLA 策略' AS perm_name, '/crm/v1/service/calendar,/crm/v1/service/sla' AS path, 'GET,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:survey:manage' AS perm_code, '分页查询问卷' AS perm_name, '/crm/v1/satisfaction/page,/crm/v1/satisfaction/response,/crm/v1/satisfaction/send,/crm/v1/satisfaction/stats,/crm/v1/satisfaction/{id},/crm/v1/satisfaction/{id}/revoke' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:crm:target:delete' AS perm_code, '删除销售目标' AS perm_name, '/crm/v1/sales-target/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:crm:target:list' AS perm_code, '销售目标分页' AS perm_name, '/crm/v1/sales-target/page,/crm/v1/sales-target/{id},/crm/v1/sales-target/{id}/adjustments,/crm/v1/sales-target/{id}/completion' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:crm:target:manage' AS perm_code, '新建销售目标' AS perm_name, '/crm/v1/sales-target,/crm/v1/sales-target/{id}' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:crm:ticket:assign' AS perm_code, '分派处理人' AS perm_name, '/crm/v1/ticket/{id}/assign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:ticket:create' AS perm_code, '新建工单' AS perm_name, '/crm/v1/ticket' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:ticket:handle' AS perm_code, '记录处理进展' AS perm_name, '/crm/v1/ticket/{id}/cancel,/crm/v1/ticket/{id}/close,/crm/v1/ticket/{id}/comment,/crm/v1/ticket/{id}/escalate,/crm/v1/ticket/{id}/pause,/crm/v1/ticket/{id}/process,/crm/v1/ticket/{id}/reopen,/crm/v1/ticket/{id}/resolve,/crm/v1/ticket/{id}/resume' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:ticket:list' AS perm_code, '分页查询工单' AS perm_name, '/crm/v1/ticket/page,/crm/v1/ticket/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:forum:browse' AS perm_code, '提交申诉' AS perm_name, '/forum/v1/appeal,/forum/v1/appeal/material/{fileId}/preview,/forum/v1/board/page,/forum/v1/exp/me,/forum/v1/follow/{targetType}/{targetId},/forum/v1/hot,/forum/v1/meta,/forum/v1/my/appeals,/forum/v1/my/collections,/forum/v1/my/feed,/forum/v1/my/follows,/forum/v1/my/posts,/forum/v1/my/threads,/forum/v1/profile/me,/forum/v1/profile/{userId},/forum/v1/report,/forum/v1/search,/forum/v1/search/status,/forum/v1/tag/list,/forum/v1/thread/page,/forum/v1/thread/{id},/forum/v1/thread/{id}/reactions/my,/forum/v1/thread/{threadId}/post/page' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:forum:hot:refresh' AS perm_code, '手工刷新热榜快照（运维补跑 / 定时任务未到时）' AS perm_name, '/forum/v1/hot/refresh' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:forum:manage:audit' AS perm_code, '待审队列' AS perm_name, '/forum/v1/admin/audit/page,/forum/v1/admin/audit/pass,/forum/v1/admin/audit/reject' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:forum:manage:board' AS perm_code, '新建版块' AS perm_name, '/forum/v1/admin/notify/flush,/forum/v1/admin/sensitive,/forum/v1/admin/sensitive/page,/forum/v1/admin/sensitive/reload,/forum/v1/admin/sensitive/{id},/forum/v1/board,/forum/v1/board/{id}' AS path, 'DELETE,GET,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:forum:manage:dispose' AS perm_code, '管理端申诉工单列表' AS perm_name, '/forum/v1/admin/appeal/page,/forum/v1/admin/appeal/{id}/handle,/forum/v1/admin/post/{id}/remove,/forum/v1/admin/report/page,/forum/v1/admin/report/{id}/handle,/forum/v1/admin/thread/{id}/essence,/forum/v1/admin/thread/{id}/remove,/forum/v1/admin/thread/{id}/unessence,/forum/v1/admin/user/{id}/ban,/forum/v1/admin/user/{id}/release' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:forum:manage:ops' AS perm_code, '计数对账（默认只报告不修，需显式 {@code fix=true} 才写回）' AS perm_name, '/forum/v1/admin/count/reconcile,/forum/v1/search/reindex' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:forum:post:add' AS perm_code, '回帖（楼层号由服务端分配）' AS perm_name, '/forum/v1/thread/{threadId}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:forum:reaction:use' AS perm_code, '关注作者 / 版块' AS perm_name, '/forum/v1/follow/{targetType}/{targetId},/forum/v1/reaction/thread/{id}' AS path, 'DELETE,PUT' AS method
        UNION ALL
        SELECT 'sys:forum:thread:add' AS perm_code, '发帖' AS perm_name, '/forum/v1/thread' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:forum:thread:edit' AS perm_code, '编辑帖子（审核版块内自动退回待审）' AS perm_name, '/forum/v1/thread/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:forum:thread:remove' AS perm_code, '删除帖子（软删）' AS perm_name, '/forum/v1/thread/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:analytics:export' AS perm_code, '导出近 N 天快照为 CSV（聚合口径，不含个人信息）' AS perm_name, '/lms/v1/analytics/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:analytics:refresh' AS perm_code, '刷新并落库某统计日的全院快照（同日重跑覆盖）' AS perm_name, '/lms/v1/analytics/refresh' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:analytics:view' AS perm_code, '看板总览' AS perm_name, '/lms/v1/analytics/overview,/lms/v1/analytics/snapshot/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:attempt:save' AS perm_code, '保存答案（可整卷或增量提交）' AS perm_name, '/lms/v1/attempt/{attemptId}/answers' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:attempt:start' AS perm_code, '开始作答（存在未交卷记录时复用）' AS perm_name, '/lms/v1/attempt/start/{examId},/lms/v1/attempt/{attemptId}/paper' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:lms:attempt:submit' AS perm_code, '交卷' AS perm_name, '/lms/v1/attempt/mine,/lms/v1/attempt/scores/mine,/lms/v1/attempt/{attemptId}/result,/lms/v1/attempt/{attemptId}/submit' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:lms:cert:issue' AS perm_code, '发证' AS perm_name, '/lms/v1/certificate/issue' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:cert:list' AS perm_code, '证书分页（管理端）' AS perm_name, '/lms/v1/cert/template/page,/lms/v1/cert/template/{id},/lms/v1/certificate/page,/lms/v1/certificate/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:cert:mine' AS perm_code, '我的证书' AS perm_name, '/lms/v1/certificate/mine,/lms/v1/credit/mine,/lms/v1/credit/summary' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:cert:revoke' AS perm_code, '撤销证书' AS perm_name, '/lms/v1/certificate/{id}/renew,/lms/v1/certificate/{id}/revoke' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:lms:cert:template' AS perm_code, '新建模板' AS perm_name, '/lms/v1/cert/template,/lms/v1/cert/template/{id},/lms/v1/cert/template/{id}/status' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:lms:chapter:manage' AS perm_code, '新增章节' AS perm_name, '/lms/v1/course/chapter/{chapterId},/lms/v1/course/{courseId}/chapter' AS path, 'DELETE,POST' AS method
        UNION ALL
        SELECT 'sys:lms:course:create' AS perm_code, '新建课程' AS perm_name, '/lms/v1/course' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:course:delete' AS perm_code, '逻辑删除课程（发布态不可删）' AS perm_name, '/lms/v1/course/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:course:list' AS perm_code, '课程分页' AS perm_name, '/lms/v1/course/page,/lms/v1/course/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:course:status' AS perm_code, '课程发布 / 归档' AS perm_name, '/lms/v1/course/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:course:update' AS perm_code, '编辑课程（发布态不可编辑）' AS perm_name, '/lms/v1/course/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:credit:manage' AS perm_code, '记账（同一业务事件幂等）' AS perm_name, '/lms/v1/credit/accrue,/lms/v1/credit/page,/lms/v1/credit/rule,/lms/v1/credit/rule/page,/lms/v1/credit/rule/{id},/lms/v1/credit/rule/{id}/status' AS path, 'DELETE,GET,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:lms:exam:create' AS perm_code, '新建考试' AS perm_name, '/lms/v1/exam' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:exam:delete' AS perm_code, '删除考试（仅草稿）' AS perm_name, '/lms/v1/exam/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:exam:list' AS perm_code, '考试分页' AS perm_name, '/lms/v1/exam/page,/lms/v1/exam/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:exam:publish' AS perm_code, '发布考试' AS perm_name, '/lms/v1/exam/{id}/close,/lms/v1/exam/{id}/publish' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:exam:update' AS perm_code, '编辑考试（仅草稿）' AS perm_name, '/lms/v1/exam/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:grade:list' AS perm_code, '待判队列分页' AS perm_name, '/lms/v1/grade/pending,/lms/v1/grade/{attemptId}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:grade:submit' AS perm_code, '提交判分' AS perm_name, '/lms/v1/grade/{attemptId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:learning:enroll' AS perm_code, '报名课程（幂等）' AS perm_name, '/lms/v1/learning/enroll/{courseId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:learning:list' AS perm_code, '我的学习分页' AS perm_name, '/lms/v1/learning/my' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:learning:progress' AS perm_code, '上报章节学习进度（只增不减）' AS perm_name, '/lms/v1/learning/{courseId}/progress' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:member:manage' AS perm_code, '触发员工目录全量同步' AS perm_name, '/lms/v1/integration/member/page,/lms/v1/integration/member/sync,/lms/v1/integration/member/user/{userId}' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:lms:notify:list' AS perm_code, '通知投递日志分页' AS perm_name, '/lms/v1/integration/notify/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:paper:create' AS perm_code, '新建试卷' AS perm_name, '/lms/v1/paper' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:paper:delete' AS perm_code, '删除试卷（仅草稿）' AS perm_name, '/lms/v1/paper/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:paper:list' AS perm_code, '试卷分页' AS perm_name, '/lms/v1/paper/page,/lms/v1/paper/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:paper:publish' AS perm_code, '发布试卷' AS perm_name, '/lms/v1/paper/{id}/archive,/lms/v1/paper/{id}/publish' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:paper:update' AS perm_code, '编辑试卷（仅草稿）' AS perm_name, '/lms/v1/paper/{id},/lms/v1/paper/{id}/generate,/lms/v1/paper/{id}/question,/lms/v1/paper/{id}/question/{questionId}' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:lms:question:create' AS perm_code, '新建题目' AS perm_name, '/lms/v1/question' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:question:delete' AS perm_code, '删除题目' AS perm_name, '/lms/v1/question/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:question:list' AS perm_code, '题目分页' AS perm_name, '/lms/v1/question/page,/lms/v1/question/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:question:update' AS perm_code, '编辑题目' AS perm_name, '/lms/v1/question/{id},/lms/v1/question/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:training:assign' AS perm_code, '批量必修分配（幂等）' AS perm_name, '/lms/v1/training/{id}/assign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:training:checkin' AS perm_code, '自助签到（学员本人）' AS perm_name, '/lms/v1/training/session/{sessionId}/checkin' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:training:checkin:manage' AS perm_code, '补签（管理员，需留原因）' AS perm_name, '/lms/v1/training/session/{sessionId}/checkin/supplement,/lms/v1/training/{id}/checkin' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:lms:training:completion' AS perm_code, '完成认定（按签到与课程进度实时计算，不落库快照）' AS perm_name, '/lms/v1/training/{id}/completion' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:training:create' AS perm_code, '新建培训班' AS perm_name, '/lms/v1/training' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:training:delete' AS perm_code, '逻辑删除培训班（仅草稿）' AS perm_name, '/lms/v1/training/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:lms:training:hours' AS perm_code, '讲师课时台账' AS perm_name, '/lms/v1/training/{id}/hours' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:training:list' AS perm_code, '培训班分页' AS perm_name, '/lms/v1/training/page,/lms/v1/training/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:lms:training:session' AS perm_code, '新增场次（仅草稿）' AS perm_name, '/lms/v1/training/session/{sessionId},/lms/v1/training/{id}/session' AS path, 'DELETE,POST' AS method
        UNION ALL
        SELECT 'sys:lms:training:status' AS perm_code, '发布 / 结课' AS perm_name, '/lms/v1/training/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:training:update' AS perm_code, '编辑培训班（仅草稿）' AS perm_name, '/lms/v1/training/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:lms:urge:manage' AS perm_code, '手动执行一轮催办（可按天补跑）' AS perm_name, '/lms/v1/urge/leave-conflicts,/lms/v1/urge/preview,/lms/v1/urge/run' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:lms:ware:manage' AS perm_code, '新增课件' AS perm_name, '/lms/v1/course/chapter/{chapterId}/ware,/lms/v1/course/ware/{wareId}' AS path, 'DELETE,POST' AS method
        UNION ALL
        SELECT 'sys:mall:aftersale:apply' AS perm_code, '申请售后' AS perm_name, '/mall/v1/after-sale,/mall/v1/after-sale/page,/mall/v1/after-sale/{id},/mall/v1/after-sale/{id}/cancel,/mall/v1/after-sale/{id}/return-logistics' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:mall:cart:manage' AS perm_code, '查看购物车' AS perm_name, '/mall/v1/cart,/mall/v1/cart/item,/mall/v1/cart/item/{id},/mall/v1/cart/select,/mall/v1/order,/mall/v1/order/preview' AS path, 'DELETE,GET,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mall:category:manage' AS perm_code, '新建类目' AS perm_name, '/mall/v1/category,/mall/v1/category/{id}' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mall:channel:manage' AS perm_code, '新建渠道' AS perm_name, '/mall/v1/channel,/mall/v1/channel/{id},/mall/v1/channel/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mall:coupon:manage' AS perm_code, '新建券模板' AS perm_name, '/mall/v1/coupon,/mall/v1/coupon/{id},/mall/v1/coupon/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mall:freight:manage' AS perm_code, '新建运费模板' AS perm_name, '/mall/v1/freight-template,/mall/v1/freight-template/{id},/mall/v1/freight-template/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mall:product:manage' AS perm_code, '新建商品（草稿）' AS perm_name, '/mall/v1/product,/mall/v1/product/{id}' AS path, 'DELETE,POST,PUT' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:handover' AS perm_code, '新建交接班' AS perm_name, '/mes/v1/workforce/handover,/mes/v1/workforce/handover/{id}/confirm' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:list' AS perm_code, '分页查询班组成员' AS perm_name, '/mes/v1/workforce/handover/page,/mes/v1/workforce/performance/page,/mes/v1/workforce/shift-assignment/page,/mes/v1/workforce/skill/page,/mes/v1/workforce/team-member/page,/mes/v1/workforce/work-hour/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:lock' AS perm_code, '锁定月度绩效' AS perm_name, '/mes/v1/workforce/performance/lock' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:performance' AS perm_code, '按期间汇总绩效统计' AS perm_name, '/mes/v1/workforce/performance/aggregate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:shift' AS perm_code, '保存排班分配' AS perm_name, '/mes/v1/workforce/shift-assignment,/mes/v1/workforce/shift-assignment/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:skill' AS perm_code, '保存技能矩阵记录' AS perm_name, '/mes/v1/workforce/skill' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:team' AS perm_code, '保存班组成员' AS perm_name, '/mes/v1/workforce/team-member,/mes/v1/workforce/team-member/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workforce:work-hour' AS perm_code, '登记工时' AS perm_name, '/mes/v1/workforce/work-hour,/mes/v1/workforce/work-hour/{id}/void' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:party:activity:list' AS perm_code, '组织生活分页' AS perm_name, '/party/v1/activity/page,/party/v1/activity/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:activity:manage' AS perm_code, '新建组织生活计划' AS perm_name, '/party/v1/activity,/party/v1/activity/{id},/party/v1/activity/{id}/archive,/party/v1/activity/{id}/complete,/party/v1/activity/{id}/signin' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:party:branch:list' AS perm_code, '支部分页' AS perm_name, '/party/v1/branch/page,/party/v1/branch/tree,/party/v1/branch/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:branch:manage' AS perm_code, '新建支部' AS perm_name, '/party/v1/branch,/party/v1/branch/{id},/party/v1/branch/{id}/status' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:party:browse' AS perm_code, '党建园地阅读列表（仅已发布且当前用户可见）' AS perm_name, '/party/v1/content/portal/page,/party/v1/content/portal/{id},/party/v1/content/{id}/read,/party/v1/meta' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:party:content:audit' AS perm_code, '审核通过（待审 → 已发布）' AS perm_name, '/party/v1/content/{id}/approve,/party/v1/content/{id}/offline,/party/v1/content/{id}/reject' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:party:content:list' AS perm_code, '管理列表分页（含全部状态）' AS perm_name, '/party/v1/content/page,/party/v1/content/{id},/party/v1/content/{id}/audits,/party/v1/content/{id}/reads' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:content:manage' AS perm_code, '新建内容（草稿）' AS perm_name, '/party/v1/content,/party/v1/content/{id},/party/v1/content/{id}/submit' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:party:fee:list' AS perm_code, '党费标准列表' AS perm_name, '/party/v1/fee/bill/page,/party/v1/fee/rule' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:fee:manage' AS perm_code, '新建党费档位' AS perm_name, '/party/v1/fee/bill/generate,/party/v1/fee/bill/{id}/pay,/party/v1/fee/bill/{id}/waive,/party/v1/fee/rule,/party/v1/fee/rule/init,/party/v1/fee/rule/{id}' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:party:member:list' AS perm_code, '党员档案分页' AS perm_name, '/party/v1/member/page,/party/v1/member/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:member:manage' AS perm_code, '党员建档' AS perm_name, '/party/v1/member,/party/v1/member/{id},/party/v1/member/{id}/promote,/party/v1/member/{id}/transfer' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:party:metric:export' AS perm_code, '党务数据脱敏导出（CSV，只含聚合数）' AS perm_name, '/party/v1/metric/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:metric:list' AS perm_code, '换届到期支部（M-P4，落在看板查看权限下）' AS perm_name, '/party/v1/branch/term-due,/party/v1/metric/overview' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:party:metric:manage' AS perm_code, '同步 ERP 员工目录（失败保留旧快照）' AS perm_name, '/party/v1/integration/employee/sync,/party/v1/metric/refresh,/party/v1/notice/scan' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:party:notice:list' AS perm_code, '通知留痕分页' AS perm_name, '/party/v1/notice/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:report:view' AS perm_code, '迭代燃尽图' AS perm_name, '/pm/v1/report/burndown,/pm/v1/report/cumulative-flow,/pm/v1/report/velocity,/pm/v1/report/workload' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:activity:list' AS perm_code, '管理端活动分页' AS perm_name, '/party/v1/union/activity/page,/party/v1/union/activity/{id},/party/v1/union/activity/{id}/signups' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:activity:manage' AS perm_code, '新建活动（草稿）' AS perm_name, '/party/v1/union/activity,/party/v1/union/activity/{id},/party/v1/union/activity/{id}/cancel,/party/v1/union/activity/{id}/close,/party/v1/union/activity/{id}/publish' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:union:browse' AS perm_code, '园地活动分页（仅已发布）' AS perm_name, '/party/v1/union/activity/my,/party/v1/union/activity/portal/page,/party/v1/union/activity/portal/{id},/party/v1/union/activity/portal/{id}/cancel,/party/v1/union/activity/portal/{id}/signup,/party/v1/union/proposal,/party/v1/union/proposal/portal/page,/party/v1/union/proposal/portal/{id},/party/v1/union/proposal/{id}/rate,/party/v1/union/welfare/item/{itemId}/sign,/party/v1/union/welfare/my' AS path, 'GET,POST' AS method
        UNION ALL
        SELECT 'sys:union:member:list' AS perm_code, '会员台账分页' AS perm_name, '/party/v1/union/member/page,/party/v1/union/member/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:member:manage' AS perm_code, '办理入会' AS perm_name, '/party/v1/union/member,/party/v1/union/member/{id},/party/v1/union/member/{id}/withdraw' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:union:metric:list' AS perm_code, '工会看板总览' AS perm_name, '/party/v1/union/metric/export,/party/v1/union/metric/overview' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:metric:manage' AS perm_code, '刷新工会快照' AS perm_name, '/party/v1/union/metric/refresh,/party/v1/union/notice/scan' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:union:proposal:list' AS perm_code, '管理端提案分页' AS perm_name, '/party/v1/union/proposal/page,/party/v1/union/proposal/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:proposal:manage' AS perm_code, '立案（可同时指定办理人）' AS perm_name, '/party/v1/union/proposal/{id}/feedback,/party/v1/union/proposal/{id}/file,/party/v1/union/proposal/{id}/handle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:union:relief:list' AS perm_code, '申请列表分页' AS perm_name, '/party/v1/union/relief/page,/party/v1/union/relief/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:relief:manage' AS perm_code, '新建申请（草稿）' AS perm_name, '/party/v1/union/relief,/party/v1/union/relief/{id},/party/v1/union/relief/{id}/pay,/party/v1/union/relief/{id}/submit,/party/v1/union/relief/{id}/sync' AS path, 'POST,PUT' AS method
        UNION ALL
        SELECT 'sys:union:welfare:list' AS perm_code, '批次分页' AS perm_name, '/party/v1/union/welfare/page,/party/v1/union/welfare/{id},/party/v1/union/welfare/{id}/items' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:union:welfare:manage' AS perm_code, '新建批次（草稿）' AS perm_name, '/party/v1/union/welfare,/party/v1/union/welfare/{id},/party/v1/union/welfare/{id}/close,/party/v1/union/welfare/{id}/issue' AS path, 'POST,PUT' AS method
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM (SELECT id FROM sys_permission) AS t) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);
