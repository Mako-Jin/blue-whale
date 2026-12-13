-- 权限种子覆盖补齐：代码里 @RequirePermission 引用、但 Flyway 迁移从未登记的权限码。
-- 由 scripts/security/gen-perm-seeds.py --emit 生成；名称取控制器注释首句，
-- 路径/方法取类级 @RequestMapping + 方法映射（`{version}` 已按 version 属性渲染）。
--
-- 权限编号 : 执行期取号（MAX(id) + ROW_NUMBER()），不占用固定号段，声明仅供参考 2430+
-- 为此前各环境已用号段不一致（仓库 SQL 2423 / 开发库 2479），硬编码号段必撞主键；
-- 而「撞号即整条跳过」的双守卫写法会让权限静默缺失（CRM 7 项前科，见 crm-module-panorama.md:531）。
--
-- 幂等：按 perm_code 判重，重复执行零写入；授权一律按 perm_code 而非 id。

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,
       base.max_id + seed.rn, 1
FROM (
    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,
           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn
    FROM (
        SELECT 'sys:agent:chat' AS perm_code, '提问（SSE 流式）' AS perm_name, '/agent/v1/agent/v1,/agent/v1/chat,/agent/v1/tools/agent/v1/tools' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:agent:index:rebuild' AS perm_code, '触发全量重建（异步）' AS perm_name, '/agent/v1/index/rebuild' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:agent:knowledge:list' AS perm_code, '分页查询文件采集台账' AS perm_name, '/agent/v1/knowledge/doc/page,/agent/v1/knowledge/files/page,/agent/v1/knowledge/stats' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:agent:knowledge:manage' AS perm_code, '重建单个文件的索引' AS perm_name, '/agent/v1/knowledge/doc/rebuild,/agent/v1/knowledge/doc/sync,/agent/v1/knowledge/files/{fileId}/enabled,/agent/v1/knowledge/files/{fileId}/reindex,/agent/v1/knowledge/rebuild,/agent/v1/knowledge/doc/{pageId}/reindex,/agent/v1/knowledge/doc/{pageId}/enabled' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:agent:search' AS perm_code, '查询结构化事实' AS perm_name, '/agent/v1/facts,/agent/v1/search' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:ai:data:read' AS perm_code, '智能体只读数据工具接口（{@code /agent/tools/data-query}，L1）' AS perm_name, '/agent/v1/tools/agent/v1/tools' AS path, NULL AS method
        UNION ALL
        SELECT 'sys:alert:record:list' AS perm_code, '查询告警相关枚举' AS perm_name, '/alert/v1/meta/enums,/alert/v1/record,/alert/v1/record/page,/alert/v1/record/stats' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:alert:rule:add' AS perm_code, '新增告警规则' AS perm_name, '/alert/v1/rule' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:alert:rule:delete' AS perm_code, '删除告警规则（逻辑删除）' AS perm_name, '/alert/v1/rule/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:alert:rule:edit' AS perm_code, '更新告警规则' AS perm_name, '/alert/v1/rule/{id},/alert/v1/rule/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:alert:rule:list' AS perm_code, '分页查询告警规则' AS perm_name, '/alert/v1/rule/page,/alert/v1/rule/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:category:list' AS perm_code, '查询门类树' AS perm_name, '/archive/v1/category/tree' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:category:manage' AS perm_code, '新增门类' AS perm_name, '/archive/v1/category,/archive/v1/category/{id},/archive/v1/category/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:archive:item:archive' AS perm_code, '确认归档：分配档号并置为已归档' AS perm_name, '/archive/v1/item/{id}/confirm' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:archive:item:destroy' AS perm_code, '销毁登记：已归档条目置为已销毁' AS perm_name, '/archive/v1/item/{id}/destroy' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:archive:item:download' AS perm_code, '下载档案文件（经档案权限校验后由文件服务内网流式代理读取）' AS perm_name, '/archive/v1/item/{id}/files/{fileId}/download,/archive/v1/item/{id}/files/{fileId}/preview' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:item:edit' AS perm_code, '整理待整理条目' AS perm_name, '/archive/v1/item/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:archive:item:list' AS perm_code, '分页查询档案条目' AS perm_name, '/archive/v1/item/page,/archive/v1/stats,/archive/v1/sync/status' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:item:read' AS perm_code, '查询条目详情' AS perm_name, '/archive/v1/item/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:rule:list' AS perm_code, '分页查询归档规则' AS perm_name, '/archive/v1/rule/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:archive:rule:manage' AS perm_code, '新增归档规则' AS perm_name, '/archive/v1/rule,/archive/v1/rule/{id},/archive/v1/rule/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:archive:sync:run' AS perm_code, '手动触发一轮档案同步' AS perm_name, '/archive/v1/sync/run' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:audit:log:list' AS perm_code, '分页条件查询：支持用户 / 模块 / 操作类型 / 结果 / 时间范围 / traceId' AS perm_name, '/audit/v1/log,/audit/v1/log,/audit/v1/log/page,/audit/v1/log/{id},/audit/v1/log/trace/{traceId},/audit/v1/log/export,/audit/v1/log/export/{taskId},/audit/v1/log/frontend/page,/audit/v1/log/behavior/page,/audit/v1/log/api/page,/audit/v1/log/outbound/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:config:add' AS perm_code, '创建配置项' AS perm_name, '/config/item' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:config:delete' AS perm_code, '删除配置项（逻辑删除，落 DELETE 历史）' AS perm_name, '/config/item/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:config:edit' AS perm_code, '更新配置项（值变更版本号 +1）' AS perm_name, '/config/item/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:config:list' AS perm_code, '分页查询配置项' AS perm_name, '/config/item/page,/config/item/{id},/config/item/{id}/history' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:config:rollback' AS perm_code, '回滚配置值到目标版本（产生新版本）' AS perm_name, '/config/item/{id}/rollback' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:add' AS perm_code, '新建合同（草稿）' AS perm_name, '/contract/v1' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:archive' AS perm_code, '归档合同（仅 EFFECTIVE）' AS perm_name, '/contract/v1/{id}/archive' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:delete' AS perm_code, '删除合同（仅 DRAFT，逻辑删除）' AS perm_name, '/contract/v1/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:contract:edit' AS perm_code, '更新合同（仅 DRAFT）' AS perm_name, '/contract/v1/{id},/contract/v1/{id}/versions' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:contract:effective' AS perm_code, '合同生效（仅 SIGNED）' AS perm_name, '/contract/v1/{id}/effective' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:evidence:read' AS perm_code, '查询证据链' AS perm_name, '/contract/v1/{id}/evidence,/contract/v1/{id}/verify' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:contract:list' AS perm_code, '分页查询合同' AS perm_name, '/contract/v1/page,/contract/v1/{id},/contract/v1/{id}/versions,/contract/v1/{id}/sign/tasks' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:contract:seal:add' AS perm_code, '新建印章' AS perm_name, '/contract/v1/seal,/contract/v1/seal/upload-image' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:seal:delete' AS perm_code, '删除印章' AS perm_name, '/contract/v1/seal/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:contract:seal:download' AS perm_code, '导出印章原图' AS perm_name, '/contract/v1/seal/{id}/download' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:contract:seal:edit' AS perm_code, '更新印章' AS perm_name, '/contract/v1/seal/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:contract:seal:grant' AS perm_code, '新增用章授权' AS perm_name, '/contract/v1/seal/{id}/grant' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:seal:list' AS perm_code, '分页查询印章' AS perm_name, '/contract/v1/seal/page,/contract/v1/seal/{id}/grants,/contract/v1/seal/{id}/preview' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:contract:sign:execute' AS perm_code, '当前用户待签署任务' AS perm_name, '/contract/v1/sign-task/{id}/refuse,/contract/v1/sign-task/{id}/sign,/contract/v1/sign/pending' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:contract:sign:start' AS perm_code, '发起签署' AS perm_name, '/contract/v1/{id}/sign/start' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:sign:void' AS perm_code, '作废合同（保留签署证据）' AS perm_name, '/contract/v1/{id}/void' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:submit' AS perm_code, '提交审批（启动流程实例）' AS perm_name, '/contract/v1/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:terminate' AS perm_code, '终止合同' AS perm_name, '/contract/v1/{id}/terminate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:contract:withdraw' AS perm_code, '撤回审批（仅 APPROVING）' AS perm_name, '/contract/v1/{id}/withdraw' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:crm:browse' AS perm_code, '查询 CRM 门禁状态' AS perm_name, '/crm/v1/meta' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:dept:add' AS perm_code, '创建部门' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:dept:delete' AS perm_code, '删除部门' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:dept:edit' AS perm_code, '更新部门' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:dept:list' AS perm_code, '部门树：parentId=0 为根，按 sort 升序' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:doc:attachment:manage' AS perm_code, '上传附件' AS perm_name, '/doc/v1/page/{pageId}/attachment,/doc/v1/page/{pageId}/attachment/{attachmentId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:comment:add' AS perm_code, '新增评论或回复' AS perm_name, '/doc/v1/page/{pageId}/comment' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:comment:list' AS perm_code, '查询页面评论' AS perm_name, '/doc/v1/page/{pageId}/comment,/doc/v1/page/{pageId}/comment/unread,/doc/v1/page/{pageId}/comment/read' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:comment:manage' AS perm_code, '解决或重新打开评论' AS perm_name, '/doc/v1/comment/{id},/doc/v1/comment/{id}/resolve' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:doc:export' AS perm_code, '导出页面正文' AS perm_name, '/doc/v1/page/{id}/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:import' AS perm_code, '导入 Markdown / HTML 覆盖页面正文' AS perm_name, '/doc/v1/page/{id}/import' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:member:list' AS perm_code, '查询空间成员' AS perm_name, '/doc/v1/space/{id}/member' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:member:manage' AS perm_code, '批量添加成员' AS perm_name, '/doc/v1/space/{id}/member,/doc/v1/space/{spaceId}/member/{memberId},/doc/v1/space/{spaceId}/member/{memberId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:acl' AS perm_code, '查询页面授权' AS perm_name, '/doc/v1/page/{id}/acl' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:page:add' AS perm_code, '新建页面' AS perm_name, '/doc/v1/page,/doc/v1/page/{id}/duplicate,/doc/v1/template/{id}/apply' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:archive' AS perm_code, '归档页面' AS perm_name, '/doc/v1/page/{id}/archive,/doc/v1/page/{id}/restore' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:delete' AS perm_code, '删除页面' AS perm_name, '/doc/v1/page/{id},/doc/v1/page/{id}/purge,/doc/v1/space/{spaceId}/recycle' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:doc:page:edit' AS perm_code, '签发一次性协作 WS ticket' AS perm_name, '/doc/v1/page/{id},/doc/v1/ws-ticket,/doc/v1/page/{id}/title,/doc/v1/page/{id}/trash/restore,/doc/v1/page/{pageId}/version' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:list' AS perm_code, '查询空间页面树' AS perm_name, '/doc/v1/space/{spaceId}/recycle/page,/doc/v1/space/{spaceId}/tree,/doc/v1/template' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:page:move' AS perm_code, '移动页面' AS perm_name, '/doc/v1/page/{id}/move' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:publish' AS perm_code, '发布页面' AS perm_name, '/doc/v1/page/{id}/publish,/doc/v1/page/{id}/submit-approval' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:page:read' AS perm_code, '查询页面附件' AS perm_name, '/doc/v1/page/by-slug,/doc/v1/page/{id},/doc/v1/page/{pageId}/attachment,/doc/v1/page/{pageId}/attachment/{attachmentId}/content,/doc/v1/page/{id}/approval,/doc/v1/page/{pageId}/activity,/doc/v1/page/{pageId}/backlink,/doc/v1/recent,/doc/v1/page/{id}/star,/doc/v1/page/star/page,/doc/v1/space/{spaceId}/tag,/doc/v1/page/{pageId}/tag,/doc/v1/template/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:search' AS perm_code, '搜索已发布页面' AS perm_name, '/doc/v1/search' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:share:manage' AS perm_code, '查询页面分享记录' AS perm_name, '/doc/v1/page/{id}/share,/doc/v1/page/{id}/share/{shareId}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:space:add' AS perm_code, '创建空间' AS perm_name, '/doc/v1/space' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:space:list' AS perm_code, '读取文档服务运行元信息' AS perm_name, '/doc/v1/meta,/doc/v1/space/page,/doc/v1/space/my,/doc/v1/space/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:space:manage' AS perm_code, '更新空间信息' AS perm_name, '/doc/v1/space/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:doc:tag:manage' AS perm_code, '创建空间标签' AS perm_name, '/doc/v1/page/{pageId}/tag,/doc/v1/space/{spaceId}/tag,/doc/v1/tag/{id},/doc/v1/tag/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:template:manage' AS perm_code, '新建模板' AS perm_name, '/doc/v1/template,/doc/v1/template/{id},/doc/v1/template/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:doc:version:list' AS perm_code, '分页查询版本历史' AS perm_name, '/doc/v1/page/{pageId}/version/page,/doc/v1/page/{pageId}/version/{revision}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:doc:version:restore' AS perm_code, '恢复历史版本' AS perm_name, '/doc/v1/page/{pageId}/version/{revision}/restore' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:account:add' AS perm_code, '新增科目' AS perm_name, '/erp/v1/master-data/account' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:account:edit' AS perm_code, '编辑科目' AS perm_name, '/erp/v1/master-data/account/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:account:list' AS perm_code, '科目分页' AS perm_name, '/erp/v1/master-data/account/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:aging:view' AS perm_code, '应收账龄分析' AS perm_name, '/erp/v1/finance/aging/payable,/erp/v1/finance/aging/receivable' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:asset:add' AS perm_code, '建卡' AS perm_name, '/erp/v1/finance/asset' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:asset:depreciate' AS perm_code, '按期间计提折旧' AS perm_name, '/erp/v1/finance/asset/depreciate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:asset:dispose' AS perm_code, '处置资产' AS perm_name, '/erp/v1/finance/asset/{id}/dispose' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:asset:edit' AS perm_code, '修改资产基础信息' AS perm_name, '/erp/v1/finance/asset/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:asset:list' AS perm_code, '资产分页' AS perm_name, '/erp/v1/finance/asset/page,/erp/v1/finance/asset/{id},/erp/v1/finance/asset/{id}/depreciations' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:alert:evaluate' AS perm_code, '评估预警规则' AS perm_name, '/erp/v1/bi/alert/evaluate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:alert:handle' AS perm_code, '指派预警事件负责人' AS perm_name, '/erp/v1/bi/alert/event/{id}/acknowledge,/erp/v1/bi/alert/event/{id}/assign,/erp/v1/bi/alert/event/{id}/close,/erp/v1/bi/alert/event/{id}/plan,/erp/v1/bi/alert/plan/{id}/confirm,/erp/v1/bi/alert/plan/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:alert:list' AS perm_code, '预警规则分页' AS perm_name, '/erp/v1/bi/alert/event/page,/erp/v1/bi/alert/rule/page,/erp/v1/bi/alert/plan/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:alert:save' AS perm_code, '新增预警规则' AS perm_name, '/erp/v1/bi/alert/rule,/erp/v1/bi/alert/rule/{ruleNo}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:cockpit:list' AS perm_code, '查询驾驶舱指标' AS perm_name, '/erp/v1/bi/cockpit,/erp/v1/bi/cockpit/trend' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:cockpit:refresh' AS perm_code, '刷新驾驶舱快照' AS perm_name, '/erp/v1/bi/cockpit/invalidate,/erp/v1/bi/cockpit/refresh' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:cube:query' AS perm_code, '多维聚合查询' AS perm_name, '/erp/v1/bi/cube' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:report:execute' AS perm_code, '执行报表' AS perm_name, '/erp/v1/bi/report/{reportNo}/execute' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:report:export' AS perm_code, '导出报表 CSV（权限码控制）' AS perm_name, '/erp/v1/bi/report/export/task/page,/erp/v1/bi/report/export/task/{taskNo},/erp/v1/bi/report/{reportNo}/export,/erp/v1/bi/report/{reportNo}/export/xlsx,/erp/v1/bi/report/{reportNo}/export/pdf,/erp/v1/bi/report/{reportNo}/export/async,/erp/v1/bi/report/export/task/{taskNo}/retry,/erp/v1/bi/report/export/task/{taskNo}/download,/erp/v1/bi/report/notify/task/page,/erp/v1/bi/report/notify/task/{id}/retry' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:report:list' AS perm_code, '报表定义分页' AS perm_name, '/erp/v1/bi/report/definition/page,/erp/v1/bi/report/schedule/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:bi:report:run' AS perm_code, '手动执行一次报表计划' AS perm_name, '/erp/v1/bi/report/schedule/{scheduleNo}/run' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:bi:report:save' AS perm_code, '新增报表定义' AS perm_name, '/erp/v1/bi/report/definition,/erp/v1/bi/report/definition/{reportNo},/erp/v1/bi/report/schedule,/erp/v1/bi/report/schedule/{scheduleNo}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:budget:edit' AS perm_code, '保存预算（同期间 + 科目 + 部门已存在时更新金额）' AS perm_name, '/erp/v1/finance/budget' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:budget:execution' AS perm_code, '期间预算执行对比' AS perm_name, '/erp/v1/finance/budget/execution' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:budget:list' AS perm_code, '预算分页' AS perm_name, '/erp/v1/finance/budget/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:cost:allocate' AS perm_code, '运行成本分摊' AS perm_name, '/erp/v1/finance/cost/allocation/run' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:cost:collect' AS perm_code, '录入成本归集（同期间同成本中心同类型覆盖金额）' AS perm_name, '/erp/v1/finance/cost/collection' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:cost:list' AS perm_code, '成本归集分页' AS perm_name, '/erp/v1/finance/cost/allocation,/erp/v1/finance/cost/collection/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:credit-usage:view' AS perm_code, '查询客户信用占用（未结应收 + 在途预占、可用额度）' AS perm_name, '/erp/v1/scm/sales-order/credit-usage' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:customer:add' AS perm_code, '新增客户' AS perm_name, '/erp/v1/master-data/customer' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:customer:edit' AS perm_code, '编辑客户' AS perm_name, '/erp/v1/master-data/customer/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:customer:list' AS perm_code, '客户分页' AS perm_name, '/erp/v1/master-data/customer/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:forecast:accuracy' AS perm_code, '预测准确率回算：指定期间最新已发布版本预测数量对比实际发货数量' AS perm_name, '/erp/v1/mfg/forecast/accuracy' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:forecast:add' AS perm_code, '新增预测批次' AS perm_name, '/erp/v1/mfg/forecast' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:forecast:cancel' AS perm_code, '取消预测' AS perm_name, '/erp/v1/mfg/forecast/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:forecast:list' AS perm_code, '预测分页' AS perm_name, '/erp/v1/mfg/forecast/page,/erp/v1/mfg/forecast/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:forecast:publish' AS perm_code, '发布预测' AS perm_name, '/erp/v1/mfg/forecast/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:attendance:list' AS perm_code, '考勤汇总分页' AS perm_name, '/erp/v1/hr/attendance/page,/erp/v1/hr/attendance/punch/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:attendance:save' AS perm_code, '保存考勤（按员工 + 期间 upsert）' AS perm_name, '/erp/v1/hr/attendance,/erp/v1/hr/attendance/punch' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:bonus:edit' AS perm_code, '年终奖建档（含单独计税）' AS perm_name, '/erp/v1/hr/payroll/bonus,/erp/v1/hr/payroll/bonus/{id}/pay,/erp/v1/hr/payroll/bonus/{id}/cancel,/erp/v1/hr/payroll/bonus/generate-from-performance' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:bonus:list' AS perm_code, '年终奖分页' AS perm_name, '/erp/v1/hr/payroll/bonus/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:contract:edit' AS perm_code, '录入劳动合同' AS perm_name, '/erp/v1/hr/contract,/erp/v1/hr/contract/{id}/renew,/erp/v1/hr/contract/{id}/terminate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:contract:list' AS perm_code, '合同分页' AS perm_name, '/erp/v1/hr/contract/expiring,/erp/v1/hr/contract/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:employee:add' AS perm_code, '新增员工' AS perm_name, '/erp/v1/hr/employee' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:employee:change' AS perm_code, '新增异动单（草稿）' AS perm_name, '/erp/v1/hr/employee/change,/erp/v1/hr/employee/change/{id}/effective' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:employee:list' AS perm_code, '员工分页' AS perm_name, '/erp/v1/hr/employee/change/page,/erp/v1/hr/employee/page,/erp/v1/hr/employee/{employeeNo},/erp/v1/hr/employee/probation,/erp/v1/hr/payroll/salary-adjust/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:employee:update' AS perm_code, '编辑员工档案' AS perm_name, '/erp/v1/hr/employee/{employeeNo},/erp/v1/hr/employee/{employeeNo}/regularize,/erp/v1/hr/payroll/salary-adjust/generate-from-performance,/erp/v1/hr/payroll/salary-adjust/{id}/effective,/erp/v1/hr/payroll/salary-adjust/{id}/cancel' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:hr:headcount:edit' AS perm_code, '建档编制' AS perm_name, '/erp/v1/hr/headcount,/erp/v1/hr/headcount/{id},/erp/v1/hr/headcount/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:headcount:list' AS perm_code, '编制分页' AS perm_name, '/erp/v1/hr/headcount/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:org:add' AS perm_code, '新增组织' AS perm_name, '/erp/v1/hr/org' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:org:list' AS perm_code, '组织列表' AS perm_name, '/erp/v1/hr/org,/erp/v1/hr/org/{code}/history' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:org:update' AS perm_code, '编辑组织' AS perm_name, '/erp/v1/hr/org/{code},/erp/v1/hr/org/{code}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:approve' AS perm_code, '审批薪资（生成计提凭证）' AS perm_name, '/erp/v1/hr/payroll/annual-settlement/{id}/confirm,/erp/v1/hr/payroll/{id}/approve,/erp/v1/hr/payroll/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:bank:export' AS perm_code, '导出银行代发文件（仅已审批批次）' AS perm_name, '/erp/v1/hr/payroll/{id}/bank-file' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:calculate' AS perm_code, '计算薪资并生成工资条' AS perm_name, '/erp/v1/hr/payroll/annual-settlement/generate,/erp/v1/hr/payroll/{id}/calculate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:create' AS perm_code, '新建薪资批次' AS perm_name, '/erp/v1/hr/payroll,/erp/v1/hr/payroll/{id}/cancel,/erp/v1/hr/payroll/annual-settlement/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:deduction:edit' AS perm_code, '专项附加扣除建档' AS perm_name, '/erp/v1/hr/payroll/deduction,/erp/v1/hr/payroll/deduction/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:deduction:list' AS perm_code, '专项附加扣除分页' AS perm_name, '/erp/v1/hr/payroll/deduction/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:item:edit' AS perm_code, '薪资项建档' AS perm_name, '/erp/v1/hr/payroll/item,/erp/v1/hr/payroll/item/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:item:list' AS perm_code, '薪资项分页' AS perm_name, '/erp/v1/hr/payroll/item/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:list' AS perm_code, '薪资批次分页' AS perm_name, '/erp/v1/hr/payroll/annual-settlement/page,/erp/v1/hr/payroll/page,/erp/v1/hr/payroll/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payroll:pay' AS perm_code, '发放薪资（生成发放凭证）' AS perm_name, '/erp/v1/hr/payroll/{id}/pay' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:payslip:list' AS perm_code, '我的工资条（仅本人可见）' AS perm_name, '/erp/v1/hr/payroll/payslip/my' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:performance:appraise' AS perm_code, '新增绩效指标' AS perm_name, '/erp/v1/hr/performance/{id}/appraise,/erp/v1/hr/performance/{id}/kpi,/erp/v1/hr/performance/{id}/rater-weights' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:performance:close' AS perm_code, '关闭绩效周期' AS perm_name, '/erp/v1/hr/performance/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:performance:compute' AS perm_code, '汇总员工绩效总分与等级（360 评估）' AS perm_name, '/erp/v1/hr/performance/{id}/compute' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:performance:create' AS perm_code, '新建绩效周期' AS perm_name, '/erp/v1/hr/performance' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:performance:list' AS perm_code, '绩效周期分页' AS perm_name, '/erp/v1/hr/performance/page,/erp/v1/hr/performance/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:position:edit' AS perm_code, '建档岗位' AS perm_name, '/erp/v1/hr/position,/erp/v1/hr/position/{id},/erp/v1/hr/position/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:position:list' AS perm_code, '岗位分页' AS perm_name, '/erp/v1/hr/position/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:recruit:edit' AS perm_code, '候选人建档' AS perm_name, '/erp/v1/hr/recruit/candidate,/erp/v1/hr/recruit/candidate/{id}/status,/erp/v1/hr/recruit/candidate/{id}/interview,/erp/v1/hr/recruit/candidate/{id}/offer,/erp/v1/hr/recruit/offer/{id}/send,/erp/v1/hr/recruit/offer/{id}/accept,/erp/v1/hr/recruit/offer/{id}/reject' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:recruit:hire' AS perm_code, '入职办理' AS perm_name, '/erp/v1/hr/recruit/offer/{id}/hire' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:recruit:list' AS perm_code, '候选人分页' AS perm_name, '/erp/v1/hr/recruit/candidate/page,/erp/v1/hr/recruit/candidate/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:hr:shift:edit' AS perm_code, '班次建档' AS perm_name, '/erp/v1/hr/attendance/schedule,/erp/v1/hr/attendance/shift,/erp/v1/hr/attendance/shift/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:hr:shift:list' AS perm_code, '班次分页' AS perm_name, '/erp/v1/hr/attendance/schedule/page,/erp/v1/hr/attendance/shift/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:item:add' AS perm_code, '新增物料' AS perm_name, '/erp/v1/item' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:item:delete' AS perm_code, '删除物料（逻辑删除）' AS perm_name, '/erp/v1/item/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:erp:item:edit' AS perm_code, '更新物料' AS perm_name, '/erp/v1/item/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:item:list' AS perm_code, '分页查询物料' AS perm_name, '/erp/v1/item/page,/erp/v1/item/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mes:complete' AS perm_code, '人工确认 MES 完工入库' AS perm_name, '/erp/v1/mfg/mes/reconcile/{orderId}/completion-apply' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mes:pull' AS perm_code, '从 MES 拉取工单进度' AS perm_name, '/erp/v1/mfg/mes/reconcile/{orderId}/pull' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mes:push' AS perm_code, '重推生产订单到 MES' AS perm_name, '/erp/v1/mfg/mes/reconcile/{orderId}/push' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mes:reconcile:list' AS perm_code, '对账分页' AS perm_name, '/erp/v1/mfg/mes/reconcile/page,/erp/v1/mfg/mes/reconcile/{orderId}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mfg:crp:view' AS perm_code, '查询产能负荷与工序排程' AS perm_name, '/erp/v1/mfg/crp/load' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mfg:workcenter:add' AS perm_code, '新增工作中心' AS perm_name, '/erp/v1/mfg/work-centers' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mfg:workcenter:delete' AS perm_code, '删除工作中心' AS perm_name, '/erp/v1/mfg/work-centers/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:erp:mfg:workcenter:edit' AS perm_code, '编辑工作中心' AS perm_name, '/erp/v1/mfg/work-centers/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:mfg:workcenter:list' AS perm_code, '工作中心分页' AS perm_name, '/erp/v1/mfg/work-centers/all,/erp/v1/mfg/work-centers/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mps:add' AS perm_code, '新增主生产计划' AS perm_name, '/erp/v1/mfg/mps' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mps:cancel' AS perm_code, '取消主生产计划' AS perm_name, '/erp/v1/mfg/mps/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mps:list' AS perm_code, '主生产计划分页' AS perm_name, '/erp/v1/mfg/mps/page,/erp/v1/mfg/mps/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mps:release' AS perm_code, '下达主生产计划' AS perm_name, '/erp/v1/mfg/mps/{id}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mrp:order:convert' AS perm_code, '采购建议转采购申请' AS perm_name, '/erp/v1/mfg/mrp/orders/{id}/convert/production,/erp/v1/mfg/mrp/orders/{id}/convert/purchase' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mrp:order:list' AS perm_code, '计划订单分页' AS perm_name, '/erp/v1/mfg/mrp/orders/page,/erp/v1/mfg/mrp/orders/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:mrp:run' AS perm_code, '执行 MRP 运算（同步）' AS perm_name, '/erp/v1/mfg/mrp/runs,/erp/v1/mfg/mrp/runs/{id}/rerun' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:mrp:run:list' AS perm_code, '运行记录分页' AS perm_name, '/erp/v1/mfg/mrp/runs/page,/erp/v1/mfg/mrp/runs/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:payable:add' AS perm_code, '新增应付单' AS perm_name, '/erp/v1/finance/payable' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:payable:list' AS perm_code, '应付分页' AS perm_name, '/erp/v1/finance/payable/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:payable:settle' AS perm_code, '应付付款核销' AS perm_name, '/erp/v1/finance/payable/{id}/settle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:period:close' AS perm_code, '关账' AS perm_name, '/erp/v1/master-data/period/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:period:list' AS perm_code, '会计期间分页' AS perm_name, '/erp/v1/master-data/period/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:period:reopen' AS perm_code, '反结账（受控操作，单独权限并留审计）' AS perm_name, '/erp/v1/master-data/period/{id}/reopen' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:price-compare:compare' AS perm_code, '供应商比价：当前有效采购价与最近成交价' AS perm_name, '/erp/v1/scm/price-list/compare' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:price-compare:trend' AS perm_code, '物料采购价格趋势' AS perm_name, '/erp/v1/scm/price-list/trend' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:create' AS perm_code, '新增价目' AS perm_name, '/erp/v1/scm/price-list' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:detail' AS perm_code, '价目详情' AS perm_name, '/erp/v1/scm/price-list/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:list' AS perm_code, '价目表分页' AS perm_name, '/erp/v1/scm/price-list/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:resolve' AS perm_code, '按日期取价' AS perm_name, '/erp/v1/scm/price-list/resolve' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:toggle' AS perm_code, '切换价目启停状态' AS perm_name, '/erp/v1/scm/price-list/{id}/toggle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:price-list:update' AS perm_code, '更新价目' AS perm_name, '/erp/v1/scm/price-list/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:production:add' AS perm_code, '新增生产订单' AS perm_name, '/erp/v1/mfg/production,/erp/v1/mfg/production/from-sales-order/{salesOrderId}/lines/{lineNo}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:cancel' AS perm_code, '取消生产订单' AS perm_name, '/erp/v1/mfg/production/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:close' AS perm_code, '生产订单结案' AS perm_name, '/erp/v1/mfg/production/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:complete' AS perm_code, '完工入库' AS perm_name, '/erp/v1/mfg/production/{id}/complete' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:issue' AS perm_code, '生产领料' AS perm_name, '/erp/v1/mfg/production/{id}/issue' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:list' AS perm_code, '生产订单分页' AS perm_name, '/erp/v1/mfg/production/page,/erp/v1/mfg/production/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:production:operation:report' AS perm_code, '工序报工' AS perm_name, '/erp/v1/mfg/production/{id}/operations/{stepNo}/report' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:operation:sync' AS perm_code, '同步 PDM 工艺路线' AS perm_name, '/erp/v1/mfg/production/{id}/routing/sync' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:release' AS perm_code, '下达生产订单' AS perm_name, '/erp/v1/mfg/production/{id}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:return' AS perm_code, '生产退料' AS perm_name, '/erp/v1/mfg/production/{id}/material/return' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:production:scrap' AS perm_code, '生产报废' AS perm_name, '/erp/v1/mfg/production/{id}/material/scrap' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:approve' AS perm_code, '审核采购申请单' AS perm_name, '/erp/v1/scm/purchase-requisition/{id}/approve' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:cancel' AS perm_code, '取消采购申请单' AS perm_name, '/erp/v1/scm/purchase-requisition/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:convert' AS perm_code, '采购申请转采购订单' AS perm_name, '/erp/v1/scm/purchase-requisition/{id}/convert' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:create' AS perm_code, '新增采购申请单' AS perm_name, '/erp/v1/scm/purchase-requisition' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:detail' AS perm_code, '采购申请详情' AS perm_name, '/erp/v1/scm/purchase-requisition/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-requisition:list' AS perm_code, '采购申请分页' AS perm_name, '/erp/v1/scm/purchase-requisition/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-return:add' AS perm_code, '新增采购退货单' AS perm_name, '/erp/v1/scm/purchase-return' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-return:cancel' AS perm_code, '取消采购退货单' AS perm_name, '/erp/v1/scm/purchase-return/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-return:list' AS perm_code, '采购退货分页' AS perm_name, '/erp/v1/scm/purchase-return/page,/erp/v1/scm/purchase-return/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:purchase-return:post' AS perm_code, '采购退货过账' AS perm_name, '/erp/v1/scm/purchase-return/{id}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase:add' AS perm_code, '新增采购订单' AS perm_name, '/erp/v1/scm/purchase-order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase:approve' AS perm_code, '审核采购订单' AS perm_name, '/erp/v1/scm/purchase-order/{id}/approve' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase:cancel' AS perm_code, '取消采购订单' AS perm_name, '/erp/v1/scm/purchase-order/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:purchase:list' AS perm_code, '采购订单分页' AS perm_name, '/erp/v1/scm/purchase-order/page,/erp/v1/scm/purchase-order/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:purchase:receive' AS perm_code, '采购收货' AS perm_name, '/erp/v1/scm/purchase-order/{id}/receive' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:equipment:add' AS perm_code, '新增设备档案' AS perm_name, '/erp/v1/qc/equipment,/erp/v1/qc/spare-part,/erp/v1/qc/equipment/check' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:equipment:list' AS perm_code, '设备分页' AS perm_name, '/erp/v1/qc/equipment/check/page,/erp/v1/qc/equipment/page,/erp/v1/qc/spare-part/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:equipment:update' AS perm_code, '编辑设备档案' AS perm_name, '/erp/v1/qc/equipment/{equipmentNo},/erp/v1/qc/equipment/{equipmentNo}/depreciate,/erp/v1/qc/spare-part/{spareNo}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:qc:inspection:add' AS perm_code, '新增 FMEA 条目' AS perm_name, '/erp/v1/qc/fmea,/erp/v1/qc/fmea/{id},/erp/v1/qc/inspection,/erp/v1/qc/spc/sample' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:inspection:judge' AS perm_code, '判定检验单' AS perm_name, '/erp/v1/qc/inspection/{id}/judge' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:inspection:list' AS perm_code, 'FMEA 条目分页，按 RPN 降序' AS perm_name, '/erp/v1/qc/fmea/page,/erp/v1/qc/inspection/page,/erp/v1/qc/supplier-quality/performance,/erp/v1/qc/inspection/{id},/erp/v1/qc/traceability,/erp/v1/qc/spc/sample/page,/erp/v1/qc/spc/capability' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:inspection:record' AS perm_code, '录入检验项' AS perm_name, '/erp/v1/qc/inspection/{id}/record' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:maintenance:complete' AS perm_code, '完成保养工单' AS perm_name, '/erp/v1/qc/maintenance/order/{id}/complete' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:maintenance:list' AS perm_code, '保养计划分页' AS perm_name, '/erp/v1/qc/maintenance/order/page,/erp/v1/qc/maintenance/plan/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:maintenance:save' AS perm_code, '新增保养计划' AS perm_name, '/erp/v1/qc/maintenance/order,/erp/v1/qc/maintenance/plan,/erp/v1/qc/maintenance/plan/{id},/erp/v1/qc/maintenance/order/{id}/assign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:metrology:add' AS perm_code, '新增量具' AS perm_name, '/erp/v1/qc/metrology/loan,/erp/v1/qc/metrology/plan,/erp/v1/qc/metrology/tool' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:metrology:calibrate' AS perm_code, '登记校准记录' AS perm_name, '/erp/v1/qc/metrology/record' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:metrology:list' AS perm_code, '量具分页' AS perm_name, '/erp/v1/qc/metrology/loan/page,/erp/v1/qc/metrology/plan/page,/erp/v1/qc/metrology/tool/expiring,/erp/v1/qc/metrology/tool/page,/erp/v1/qc/metrology/record/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:metrology:update' AS perm_code, '冻结校准已超期的启用量具' AS perm_name, '/erp/v1/qc/metrology/loan/{id}/return,/erp/v1/qc/metrology/plan/{id},/erp/v1/qc/metrology/tool/freeze-overdue,/erp/v1/qc/metrology/tool/{toolNo}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:ncr:close' AS perm_code, '关闭不合格品单' AS perm_name, '/erp/v1/qc/ncr/{id}/close,/erp/v1/qc/ncr/{id}/close-request' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:ncr:dispose' AS perm_code, '手工登记不合格品单' AS perm_name, '/erp/v1/qc/ncr,/erp/v1/qc/ncr/{id}/dispose,/erp/v1/qc/ncr/{id}/close-approve,/erp/v1/qc/ncr/{id}/close-reject' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:ncr:list' AS perm_code, '不合格品单分页' AS perm_name, '/erp/v1/qc/ncr/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:oee:list' AS perm_code, 'OEE 记录分页' AS perm_name, '/erp/v1/qc/oee/collect/page,/erp/v1/qc/oee/page,/erp/v1/qc/oee/trend,/erp/v1/qc/oee/shift-summary,/erp/v1/qc/oee/line-summary' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:qc:oee:record' AS perm_code, '记录/回传 OEE 数据（同设备同日期幂等覆盖）' AS perm_name, '/erp/v1/qc/oee/collect,/erp/v1/qc/oee/record' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:qc:quality-cost:list' AS perm_code, '质量成本分页' AS perm_name, '/erp/v1/qc/quality-cost/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:receivable:add' AS perm_code, '新增应收单' AS perm_name, '/erp/v1/finance/receivable' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:receivable:bad-debt' AS perm_code, '应收坏账计提' AS perm_name, '/erp/v1/finance/receivable/{id}/bad-debt' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:receivable:list' AS perm_code, '应收分页' AS perm_name, '/erp/v1/finance/receivable/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:receivable:settle' AS perm_code, '应收核销' AS perm_name, '/erp/v1/finance/receivable/{id}/settle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:reference:list' AS perm_code, '参考数据（计量单位 / 币种 / 税码）' AS perm_name, '/erp/v1/master-data/reference' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:report:view' AS perm_code, '科目明细账' AS perm_name, '/erp/v1/finance/report/account-balance,/erp/v1/finance/report/ledger,/erp/v1/finance/report/balance-sheet,/erp/v1/finance/report/income-statement' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:analysis' AS perm_code, '缺料预警' AS perm_name, '/erp/v1/scm/safety-stock/idle,/erp/v1/scm/safety-stock/shortage' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:create' AS perm_code, '新增安全库存配置' AS perm_name, '/erp/v1/scm/safety-stock' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:delete' AS perm_code, '删除安全库存配置（逻辑删除）' AS perm_name, '/erp/v1/scm/safety-stock/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:detail' AS perm_code, '安全库存详情' AS perm_name, '/erp/v1/scm/safety-stock/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:list' AS perm_code, '安全库存分页' AS perm_name, '/erp/v1/scm/safety-stock/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:safety-stock:update' AS perm_code, '更新安全库存配置' AS perm_name, '/erp/v1/scm/safety-stock/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:accept' AS perm_code, '客户接受销售报价' AS perm_name, '/erp/v1/scm/sales-quotation/{id}/accept' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:cancel' AS perm_code, '取消销售报价单' AS perm_name, '/erp/v1/scm/sales-quotation/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:convert' AS perm_code, '销售报价转销售订单' AS perm_name, '/erp/v1/scm/sales-quotation/{id}/convert' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:create' AS perm_code, '新增销售报价单' AS perm_name, '/erp/v1/scm/sales-quotation' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:detail' AS perm_code, '销售报价详情' AS perm_name, '/erp/v1/scm/sales-quotation/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:sales-quotation:list' AS perm_code, '销售报价分页' AS perm_name, '/erp/v1/scm/sales-quotation/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:sales-return:add' AS perm_code, '新增销售退货单' AS perm_name, '/erp/v1/scm/sales-return' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-return:cancel' AS perm_code, '取消销售退货单' AS perm_name, '/erp/v1/scm/sales-return/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales-return:list' AS perm_code, '销售退货分页' AS perm_name, '/erp/v1/scm/sales-return/page,/erp/v1/scm/sales-return/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:sales-return:post' AS perm_code, '销售退货过账' AS perm_name, '/erp/v1/scm/sales-return/{id}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales:add' AS perm_code, '新增销售订单' AS perm_name, '/erp/v1/scm/sales-order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales:approve' AS perm_code, '审核销售订单' AS perm_name, '/erp/v1/scm/sales-order/{id}/approve' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales:cancel' AS perm_code, '取消销售订单' AS perm_name, '/erp/v1/scm/sales-order/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:sales:list' AS perm_code, '销售订单分页' AS perm_name, '/erp/v1/scm/sales-order/page,/erp/v1/scm/sales-order/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:sales:ship' AS perm_code, '销售发货' AS perm_name, '/erp/v1/scm/sales-order/{id}/ship' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:stock:adjust' AS perm_code, '库存调整（盘盈/盘亏）' AS perm_name, '/erp/v1/scm/stock/adjust' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:stock:batch:list' AS perm_code, '批次登记分页' AS perm_name, '/erp/v1/scm/stock/batch/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:stock:batch:trace' AS perm_code, '批次追溯：入库来源与出库去向' AS perm_name, '/erp/v1/scm/stock/batch/{id}/trace' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:stock:list' AS perm_code, '库存余额分页' AS perm_name, '/erp/v1/scm/stock/balance/page,/erp/v1/scm/stock/movement/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:stocktake:add' AS perm_code, '新增盘点单' AS perm_name, '/erp/v1/scm/stocktake' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:stocktake:cancel' AS perm_code, '取消盘点单' AS perm_name, '/erp/v1/scm/stocktake/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:stocktake:list' AS perm_code, '盘点单分页' AS perm_name, '/erp/v1/scm/stocktake/page,/erp/v1/scm/stocktake/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:stocktake:post' AS perm_code, '盘点过账（生成差异流水与凭证）' AS perm_name, '/erp/v1/scm/stocktake/{id}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:supplier:add' AS perm_code, '新增供应商' AS perm_name, '/erp/v1/supplier' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:supplier:delete' AS perm_code, '删除供应商（逻辑删除）' AS perm_name, '/erp/v1/supplier/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:erp:supplier:edit' AS perm_code, '更新供应商' AS perm_name, '/erp/v1/supplier/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:supplier:list' AS perm_code, '分页查询供应商' AS perm_name, '/erp/v1/supplier/page,/erp/v1/supplier/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:transfer:add' AS perm_code, '新增调拨单' AS perm_name, '/erp/v1/scm/transfer' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:transfer:cancel' AS perm_code, '取消调拨单' AS perm_name, '/erp/v1/scm/transfer/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:transfer:list' AS perm_code, '调拨单分页' AS perm_name, '/erp/v1/scm/transfer/page,/erp/v1/scm/transfer/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:transfer:post' AS perm_code, '调拨过账' AS perm_name, '/erp/v1/scm/transfer/{id}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:bank:edit' AS perm_code, '新增银行账户' AS perm_name, '/erp/v1/finance/treasury/bank-account,/erp/v1/finance/treasury/bank-account/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:bank:list' AS perm_code, '银行账户分页' AS perm_name, '/erp/v1/finance/treasury/bank-account/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:cash-flow' AS perm_code, '期间现金流预测' AS perm_name, '/erp/v1/finance/treasury/cash-flow' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:note:edit' AS perm_code, '录入票据' AS perm_name, '/erp/v1/finance/treasury/note,/erp/v1/finance/treasury/note/{id}/endorse,/erp/v1/finance/treasury/note/{id}/discount,/erp/v1/finance/treasury/note/{id}/settle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:note:list' AS perm_code, '票据分页' AS perm_name, '/erp/v1/finance/treasury/note/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:plan:edit' AS perm_code, '保存资金计划（同期间 + 账户 + 方向 + 类别已存在时更新金额）' AS perm_name, '/erp/v1/finance/treasury/fund-plan' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:treasury:plan:list' AS perm_code, '资金计划分页' AS perm_name, '/erp/v1/finance/treasury/fund-plan/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:voucher:add' AS perm_code, '创建草稿凭证' AS perm_name, '/erp/v1/finance/voucher' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:voucher:list' AS perm_code, '凭证分页' AS perm_name, '/erp/v1/finance/voucher/page,/erp/v1/finance/voucher/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:erp:voucher:post' AS perm_code, '记账' AS perm_name, '/erp/v1/finance/voucher/{id}/post' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:voucher:reverse' AS perm_code, '红冲（生成反向凭证并标记原凭证）' AS perm_name, '/erp/v1/finance/voucher/{id}/reverse' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:warehouse:add' AS perm_code, '新增仓库' AS perm_name, '/erp/v1/master-data/warehouse' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:erp:warehouse:edit' AS perm_code, '编辑仓库' AS perm_name, '/erp/v1/master-data/warehouse/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:erp:warehouse:list' AS perm_code, '仓库分页' AS perm_name, '/erp/v1/master-data/warehouse/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:file:delete' AS perm_code, 'sys:file:delete' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:file:download' AS perm_code, 'sys:file:download' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:file:list' AS perm_code, 'sys:file:list' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:file:manage' AS perm_code, 'sys:file:manage' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:file:upload' AS perm_code, 'sys:file:upload' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:form:add' AS perm_code, '新增表单定义' AS perm_name, '/form/v1/definition,/form/v1/definition/{id}/copy' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:form:data:delete' AS perm_code, '删除表单数据（主表与物理表逻辑删除）' AS perm_name, '/form/v1/data/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:form:data:edit' AS perm_code, '修改表单数据（审批环节改表单，主表与物理表同步）' AS perm_name, '/form/v1/data/{id},/form/v1/data/{id}/approval' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:form:data:submit' AS perm_code, '提交表单数据' AS perm_name, '/form/v1/data' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:form:delete' AS perm_code, '删除表单定义（逻辑删除）' AS perm_name, '/form/v1/definition/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:form:edit' AS perm_code, '更新表单定义' AS perm_name, '/form/v1/definition/{id},/form/v1/definition/{id}/rollback/{targetVersion}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:form:list' AS perm_code, '表单定义详情' AS perm_name, '/form/v1/definition/page,/form/v1/definition/{id},/form/v1/definition/{id}/tables,/form/v1/definition/{id}/versions' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:form:publish' AS perm_code, '发布表单定义：解析 schema 建物理表并登记版本映射' AS perm_name, '/form/v1/definition/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:form:table:add' AS perm_code, '新增表定义（含列集合）' AS perm_name, '/form/v1/table-definition' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:form:table:delete' AS perm_code, '删除表定义（逻辑删除表与其列）' AS perm_name, '/form/v1/table-definition/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:form:table:edit' AS perm_code, '更新表定义（整体替换列集合）' AS perm_name, '/form/v1/table-definition/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:form:table:list' AS perm_code, '表定义详情（含列）' AS perm_name, '/form/v1/table-definition/page,/form/v1/table-definition/{id},/form/v1/table-definition/{id}/tables,/form/v1/table-definition/tables/{registryId}/drift' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:form:table:publish' AS perm_code, '发布表定义：由列元数据建物理表并登记版本映射' AS perm_name, '/form/v1/table-definition/{id}/publish,/form/v1/table-definition/{id}/tables/{registryId}/archive,/form/v1/table-definition/{id}/tables/{registryId}/archive' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:i18n:add' AS perm_code, '新增消息' AS perm_name, '/${whale.i18n.admin.path:/i18n/local/message}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:i18n:delete' AS perm_code, '删除消息（逻辑删除）' AS perm_name, '/${whale.i18n.admin.path:/i18n/local/message}/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:i18n:edit' AS perm_code, '更新消息' AS perm_name, '/${whale.i18n.admin.path:/i18n/local/message}/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:i18n:list' AS perm_code, '分页查询国际化消息' AS perm_name, '/${whale.i18n.admin.path:/i18n/local/message}/page,/${whale.i18n.admin.path:/i18n/local/message}/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:im:chat' AS perm_code, '智能体运行接口（{@code /im/agent-runs}）：确认写操作与查看工具轨迹' AS perm_name, '/im/v1/agent-runs/im/v1/agent-runs,/im/v1/conversations/im/v1/conversations,/im/v1/im/v1' AS path, NULL AS method
        UNION ALL
        SELECT 'sys:job:add' AS perm_code, '新增任务 */' AS perm_name, '/job/v1/info,/job/v1/info/import' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:job:delete' AS perm_code, '删除任务 */' AS perm_name, '/job/v1/info/batch-delete,/job/v1/info/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:job:edit' AS perm_code, '更新任务 */' AS perm_name, '/job/v1/info/batch-status,/job/v1/info/{id},/job/v1/info/{id}/status,/job/v1/info/{id}/dependencies' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:job:list' AS perm_code, '分页查询定时任务 */' AS perm_name, '/job/v1/graph,/job/v1/info/export,/job/v1/info/page,/job/v1/info/{id},/job/v1/info/export/download,/job/v1/info/{id}/dependencies,/job/v1/graph/validate' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:job:log:list' AS perm_code, '分页查询任务执行日志 */' AS perm_name, '/job/v1/alert/page,/job/v1/log/page,/job/v1/log/stats,/job/v1/log/{id}/detail' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:job:run' AS perm_code, '立即执行一次 */' AS perm_name, '/job/v1/info/{id}/run' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:lms:browse' AS perm_code, '查询 LMS 门禁状态' AS perm_name, '/lms/v1/meta' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:login:history:export' AS perm_code, '导出登录历史为 CSV（UTF-8 带 BOM 便于 Excel 直开' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:login:history:list' AS perm_code, '分页查询登录历史（按事件时间降序）' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:mail:account:add' AS perm_code, '绑定邮箱账号' AS perm_name, '/mail/v1/account' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mail:account:edit' AS perm_code, '更新邮箱账号' AS perm_name, '/mail/v1/account/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:mail:account:list' AS perm_code, '当前用户的默认邮箱账号' AS perm_name, '/mail/v1/account/current,/mail/v1/account/list' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mail:account:remove' AS perm_code, '解绑邮箱账号' AS perm_name, '/mail/v1/account/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:mail:message:edit' AS perm_code, '标记已读/未读' AS perm_name, '/mail/v1/message/{id}/flagged,/mail/v1/message/{id}/seen' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:mail:message:list' AS perm_code, '下载附件' AS perm_name, '/mail/v1/attachment/{id}/download,/mail/v1/delivery/report/page,/mail/v1/draft/page,/mail/v1/folder/list,/mail/v1/message/page,/mail/v1/message/unread,/mail/v1/message/{id},/mail/v1/rule/list,/mail/v1/search/status' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mail:message:remove' AS perm_code, '移入回收站' AS perm_name, '/mail/v1/message/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:mail:message:send' AS perm_code, '保存草稿' AS perm_name, '/mail/v1/draft,/mail/v1/draft/{id},/mail/v1/draft/{id},/mail/v1/send' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mail:rule:manage' AS perm_code, '新建或更新规则' AS perm_name, '/mail/v1/rule/apply,/mail/v1/rule/enabled,/mail/v1/rule/save,/mail/v1/rule/remove' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mail:sync' AS perm_code, '立即探测服务器文件夹并与本地对齐' AS perm_name, '/mail/v1/folder/refresh,/mail/v1/search/reindex,/mail/v1/sync/{accountId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:map:fence:manage' AS perm_code, '保存围栏（按 id 是否为空决定新建或覆盖）' AS perm_name, '/map/v1/fence,/map/v1/fence/{id}/remove' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:map:fence:query' AS perm_code, '分页查询围栏' AS perm_name, '/map/v1/fence/match,/map/v1/fence/page,/map/v1/fence/{id},/map/v1/fence/{id}/contains' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:map:location:manage' AS perm_code, '打点（幂等覆盖）' AS perm_name, '/map/v1/location/{bizType}/{bizId},/map/v1/location/{bizType}/{bizId}/remove' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:map:location:query' AS perm_code, '查询打点' AS perm_name, '/map/v1/location/nearby,/map/v1/location/{bizType}/{bizId}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:menu:add' AS perm_code, '创建菜单' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:menu:delete' AS perm_code, '删除菜单' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:menu:edit' AS perm_code, '更新菜单' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:menu:list' AS perm_code, '菜单树：parentId=0 为根，按 sort 升序' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:mes:board:view' AS perm_code, '生产看板' AS perm_name, '/mes/v1/dispatch/board' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:collect:manage' AS perm_code, '保存采集设备' AS perm_name, '/mes/v1/collect/archive,/mes/v1/collect/board,/mes/v1/collect/device,/mes/v1/collect/device/{deviceCode}/heartbeat,/mes/v1/collect/point,/mes/v1/collect/archive/{id}/run' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:dashboard:export' AS perm_code, '综合看板 CSV 导出（独立权限码控制）' AS perm_name, '/mes/v1/dashboard/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:dashboard:view' AS perm_code, '综合看板快照' AS perm_name, '/mes/v1/dashboard,/mes/v1/dashboard/stream' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:dispatch:add' AS perm_code, '批量派工' AS perm_name, '/mes/v1/dispatch/dispatch' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:dispatch:list' AS perm_code, '分页查询工序任务' AS perm_name, '/mes/v1/dispatch/task/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:dispatch:split' AS perm_code, '拆分工单为工序任务' AS perm_name, '/mes/v1/dispatch/work-order/{id}/split' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:dispatch:withdraw' AS perm_code, '撤回派工单' AS perm_name, '/mes/v1/dispatch/dispatch/{id}/withdraw' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:list' AS perm_code, '分页查询采集设备' AS perm_name, '/mes/v1/collect/archive/page,/mes/v1/collect/board/page,/mes/v1/collect/device/page,/mes/v1/collect/point/page,/mes/v1/collect/sample/page,/mes/v1/collect/board/{boardCode}/data,/mes/v1/equipment/page,/mes/v1/equipment/{id},/mes/v1/equipment/gate,/mes/v1/equipment/status-event/page,/mes/v1/equipment/downtime/page,/mes/v1/equipment/maintenance/plan/page,/mes/v1/equipment/maintenance/order/page,/mes/v1/equipment/repair/page,/mes/v1/equipment/spare-part/page,/mes/v1/equipment/spare-part/stock/page,/mes/v1/equipment/spare-part/movement/page,/mes/v1/equipment/oee/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:maintenance' AS perm_code, '保存保养计划' AS perm_name, '/mes/v1/equipment/maintenance/order,/mes/v1/equipment/maintenance/plan,/mes/v1/equipment/maintenance/order/{id}/start,/mes/v1/equipment/maintenance/order/{id}/complete,/mes/v1/equipment/maintenance/order/{id}/accept' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:manage' AS perm_code, '保存设备台账' AS perm_name, '/mes/v1/equipment' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:oee' AS perm_code, '计算 OEE 快照' AS perm_name, '/mes/v1/equipment/oee/snapshot' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:repair' AS perm_code, '创建维修工单' AS perm_name, '/mes/v1/equipment/repair,/mes/v1/equipment/repair/{id}/assign,/mes/v1/equipment/repair/{id}/start,/mes/v1/equipment/repair/{id}/verify,/mes/v1/equipment/repair/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:spare-part' AS perm_code, '保存备件主档' AS perm_name, '/mes/v1/equipment/spare-part,/mes/v1/equipment/spare-part/stock/in,/mes/v1/equipment/spare-part/stock/out' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:equipment:status' AS perm_code, '变更设备状态' AS perm_name, '/mes/v1/equipment/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:execution:action' AS perm_code, '开工' AS perm_name, '/mes/v1/execution/task/{id}/complete,/mes/v1/execution/task/{id}/pause,/mes/v1/execution/task/{id}/start,/mes/v1/execution/task/{id}/resume,/mes/v1/execution/task/{id}/scrap' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:execution:exception' AS perm_code, '上报异常' AS perm_name, '/mes/v1/execution/exception,/mes/v1/execution/exception/{id}/action' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:execution:list' AS perm_code, '分页查询报工记录' AS perm_name, '/mes/v1/execution/material-issue/by-batch,/mes/v1/execution/report/page,/mes/v1/execution/wip' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:execution:material' AS perm_code, '登记领料 / 补料' AS perm_name, '/mes/v1/execution/material-issue,/mes/v1/execution/material-return' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:execution:report' AS perm_code, '扫码报工' AS perm_name, '/mes/v1/execution/report' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:master:add' AS perm_code, '新增车间主数据' AS perm_name, '/mes/v1/master-data/{kind}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:master:delete' AS perm_code, '删除车间主数据（逻辑删除）' AS perm_name, '/mes/v1/master-data/{kind}/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:mes:master:edit' AS perm_code, '更新车间主数据' AS perm_name, '/mes/v1/master-data/{kind}/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:mes:master:list' AS perm_code, '分页查询车间主数据' AS perm_name, '/mes/v1/master-data/{kind}/options,/mes/v1/master-data/{kind}/page,/mes/v1/master-data/{kind}/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:quality:disposition' AS perm_code, '创建处置（数量必须等于 NCR 不良数量）' AS perm_name, '/mes/v1/quality/disposition,/mes/v1/quality/disposition/{id}/execute' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:quality:inspection' AS perm_code, '创建首件 / IPQC 检验任务' AS perm_name, '/mes/v1/quality/inspection/task,/mes/v1/quality/inspection/task/{id}/results,/mes/v1/quality/inspection/task/{id}/judge' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:quality:list' AS perm_code, '分页查询处置' AS perm_name, '/mes/v1/quality/board,/mes/v1/quality/disposition/page,/mes/v1/quality/inspection/task/page,/mes/v1/quality/inspection/task/{id},/mes/v1/quality/inspection/first-article/gate,/mes/v1/quality/inspection-plan/page,/mes/v1/quality/inspection-plan/{id},/mes/v1/quality/ncr/page,/mes/v1/quality/ncr/{id},/mes/v1/quality/rework/page,/mes/v1/quality/spc/rule/page,/mes/v1/quality/spc/sample/page,/mes/v1/quality/spc/chart' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:quality:ncr' AS perm_code, '手工创建 NCR' AS perm_name, '/mes/v1/quality/ncr,/mes/v1/quality/ncr/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:quality:plan' AS perm_code, '保存检验计划（含检验项）' AS perm_name, '/mes/v1/quality/inspection-plan' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:quality:rework' AS perm_code, '返工开工' AS perm_name, '/mes/v1/quality/rework/{id}/complete,/mes/v1/quality/rework/{id}/start' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:quality:spc' AS perm_code, '保存 SPC 规则' AS perm_name, '/mes/v1/quality/spc/rule,/mes/v1/quality/spc/sample' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:scheduling:list' AS perm_code, '分页查询排程计划' AS perm_name, '/mes/v1/dispatch/schedule/plan/page,/mes/v1/dispatch/schedule/plan/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:scheduling:manage' AS perm_code, '生成排程草稿' AS perm_name, '/mes/v1/dispatch/schedule/generate,/mes/v1/dispatch/schedule/plan/{id}/lock,/mes/v1/dispatch/schedule/plan/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:trace:barcode' AS perm_code, '批量生成条码' AS perm_name, '/mes/v1/trace/barcode/generate,/mes/v1/trace/barcode/{id}/void,/mes/v1/trace/barcode/rule' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:trace:batch' AS perm_code, '批次建档' AS perm_name, '/mes/v1/trace/batch,/mes/v1/trace/batch/{id}/close,/mes/v1/trace/trace/link' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:trace:equipment' AS perm_code, '设备维度追溯（按设备所在工位反查报工与批次）' AS perm_name, '/mes/v1/trace/trace/equipment/{equipmentCode}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:trace:line-side' AS perm_code, '分页查询线边库存' AS perm_name, '/mes/v1/trace/line-side/movement/page,/mes/v1/trace/line-side/stock/inbound,/mes/v1/trace/line-side/stock/page,/mes/v1/trace/line-side/stock/issue' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:trace:list' AS perm_code, '分页查询条码' AS perm_name, '/mes/v1/trace/barcode/page,/mes/v1/trace/barcode/rule/page,/mes/v1/trace/batch/page,/mes/v1/trace/trace/forward,/mes/v1/trace/trace/backward' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:mes:trace:replenish' AS perm_code, '叫料补货请求（相同请求号幂等）' AS perm_name, '/mes/v1/trace/line-side/replenish,/mes/v1/trace/line-side/replenish/page' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:trace:reverse' AS perm_code, '冲销批次谱系链接' AS perm_name, '/mes/v1/trace/trace/link/{id}/reverse' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:trace:scan' AS perm_code, '扫码校验' AS perm_name, '/mes/v1/trace/scan/rule,/mes/v1/trace/scan/validate,/mes/v1/trace/scan/rule/page' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workorder:add' AS perm_code, '新增生产工单' AS perm_name, '/mes/v1/work-order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:mes:workorder:delete' AS perm_code, '删除生产工单（逻辑删除）' AS perm_name, '/mes/v1/work-order/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:mes:workorder:edit' AS perm_code, '更新生产工单' AS perm_name, '/mes/v1/work-order/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:mes:workorder:list' AS perm_code, '分页查询生产工单' AS perm_name, '/mes/v1/work-order/page,/mes/v1/work-order/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:message:announce:delete' AS perm_code, '删除公告（逻辑删除）' AS perm_name, '/message/v1/announce/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:message:announce:list' AS perm_code, '分页查询公告' AS perm_name, '/message/v1/announce/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:message:announce:publish' AS perm_code, '发布一条系统公告' AS perm_name, '/message/v1/announce' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:message:announce:revoke' AS perm_code, '撤回公告' AS perm_name, '/message/v1/announce/{id}/revoke' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:message:record:list' AS perm_code, '投递看板：按时间窗聚合成功率、失败 TopN 与未匹配回执数' AS perm_name, '/message/v1/record/dashboard,/message/v1/record/page,/message/v1/record/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:message:record:retry' AS perm_code, '重试消息中失败的投递' AS perm_name, '/message/v1/record/{id}/retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:message:template:add' AS perm_code, '新增模板' AS perm_name, '/message/v1/template' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:message:template:delete' AS perm_code, '删除模板（逻辑删除）' AS perm_name, '/message/v1/template/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:message:template:edit' AS perm_code, '更新模板' AS perm_name, '/message/v1/template/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:message:template:list' AS perm_code, '分页查询模板' AS perm_name, '/message/v1/template/page,/message/v1/template/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:monitor:list' AS perm_code, '查询全部已注册服务的聚合概览（服务名 + 实例数 + 健康实例数）' AS perm_name, '/monitor/v1/service,/monitor/v1/service/list,/monitor/v1/service/{serviceName}/instances' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:album:add' AS perm_code, '新增专辑' AS perm_name, '/music/v1/album' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:album:delete' AS perm_code, '逻辑删除专辑' AS perm_name, '/music/v1/album/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:music:album:edit' AS perm_code, '更新专辑' AS perm_name, '/music/v1/album/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:music:album:list' AS perm_code, '专辑分页' AS perm_name, '/music/v1/album/page,/music/v1/album/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:album:publish' AS perm_code, '上架专辑' AS perm_name, '/music/v1/album/{id}/offline,/music/v1/album/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:appeal:audit' AS perm_code, '申诉复核分页' AS perm_name, '/music/v1/appeal/page,/music/v1/appeal/{id}/approve,/music/v1/appeal/{id}/reject' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:artist:add' AS perm_code, '新增歌手' AS perm_name, '/music/v1/artist' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:artist:delete' AS perm_code, '逻辑删除歌手' AS perm_name, '/music/v1/artist/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:music:artist:edit' AS perm_code, '更新歌手' AS perm_name, '/music/v1/artist/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:music:artist:list' AS perm_code, '歌手分页' AS perm_name, '/music/v1/artist/page,/music/v1/artist/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:browse' AS perm_code, '查询全部标签（用户侧筛选也复用该接口）' AS perm_name, '/music/v1/chart/hot,/music/v1/home,/music/v1/song/{id}/comment/page,/music/v1/tag/list,/music/v1/chart/new,/music/v1/search,/music/v1/meta,/music/v1/play/ticket,/music/v1/play/progress,/music/v1/play/history,/music/v1/public/song/page,/music/v1/public/song/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:comment:audit' AS perm_code, '审核队列分页' AS perm_name, '/music/v1/comment/page,/music/v1/comment/{id}/approve,/music/v1/comment/{id}/hide' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:comment:create' AS perm_code, '发表评论或回复' AS perm_name, '/music/v1/song/{id}/comment' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:like' AS perm_code, '收藏歌曲（幂等）' AS perm_name, '/music/v1/my/likes,/music/v1/song/{id}/like' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:playlist:manage' AS perm_code, '创建官方歌单' AS perm_name, '/music/v1/playlist/official,/music/v1/playlist/official/{id},/music/v1/playlist/official/{id},/music/v1/playlist/official/page,/music/v1/playlist/official/{id}/song,/music/v1/playlist/official/{id}/song/{songId},/music/v1/playlist/official/{id}/sort' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:playlist:own' AS perm_code, '创建用户歌单，所有者固定为当前用户' AS perm_name, '/music/v1/playlist,/music/v1/playlist/{id},/music/v1/playlist/{id},/music/v1/playlist/page,/music/v1/playlist/{id},/music/v1/playlist/{id}/song,/music/v1/playlist/{id}/song/{songId},/music/v1/playlist/{id}/sort' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:song:add' AS perm_code, '运营新增歌曲（默认草稿，需显式发布）' AS perm_name, '/music/v1/song' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:song:delete' AS perm_code, '逻辑删除歌曲' AS perm_name, '/music/v1/song/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:music:song:edit' AS perm_code, '运营更新歌曲' AS perm_name, '/music/v1/song/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:music:song:list' AS perm_code, '运营歌曲分页（含草稿与自听作品）' AS perm_name, '/music/v1/song/page,/music/v1/song/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:music:song:publish' AS perm_code, '上架歌曲' AS perm_name, '/music/v1/song/{id}/offline,/music/v1/song/{id}/publish,/music/v1/song/{id}/takedown' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:tag:manage' AS perm_code, '新增标签' AS perm_name, '/music/v1/tag,/music/v1/tag/{id},/music/v1/tag/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:music:upload' AS perm_code, '查询当前协议版本与本人签署状态' AS perm_name, '/music/v1/copyright/agreement/accept,/music/v1/copyright/agreement/current,/music/v1/song/{id}/appeal,/music/v1/user/song,/music/v1/user/song/{id},/music/v1/user/song/{id},/music/v1/my/songs' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:action' AS perm_code, '同意任务' AS perm_name, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/add-sign,/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/approve,/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/reject,/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/transfer,/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/rollback' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:cancel' AS perm_code, '撤销实例' AS perm_name, '/oa/v1/approval/center/instance/{workflowInstanceId}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:config:edit' AS perm_code, '新增审批配置' AS perm_name, '/oa/v1/approval/config,/oa/v1/approval/config/{id},/oa/v1/approval/config/{id}/enabled' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:config:list' AS perm_code, '分页查询审批配置' AS perm_name, '/oa/v1/approval/config/page,/oa/v1/approval/config/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:delegate' AS perm_code, '分页查询本人代理规则' AS perm_name, '/oa/v1/approval/delegate,/oa/v1/approval/delegate/page,/oa/v1/approval/delegate/{id},/oa/v1/approval/delegate/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:list' AS perm_code, '我发起的审批分页' AS perm_name, '/oa/v1/approval/center/approved/page,/oa/v1/approval/center/initiated/page,/oa/v1/approval/center/pending/page,/oa/v1/approval/center/cc/page,/oa/v1/approval/center/cc/{ccId}/read,/oa/v1/approval/instance/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:monitor' AS perm_code, '流程实例分页' AS perm_name, '/oa/v1/approval/monitor/instance/{workflowInstanceId},/oa/v1/approval/monitor/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:register' AS perm_code, '登记审批实例（业务单据提交后调用，幂等）' AS perm_name, '/oa/v1/approval/instance,/oa/v1/approval/instance/{id}/workflow' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:result' AS perm_code, '同步审批结果（幂等）' AS perm_name, '/oa/v1/approval/instance/{id}/result' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:approval:rule:edit' AS perm_code, '保存审批人规则（存在则更新）' AS perm_name, '/oa/v1/approval/route-rule,/oa/v1/approval/route-rule/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:rule:list' AS perm_code, '查询业务类型下的审批人规则' AS perm_name, '/oa/v1/approval/route-rule/list' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:approval:urge' AS perm_code, '催办实例' AS perm_name, '/oa/v1/approval/center/instance/{workflowInstanceId}/urge' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:approval:view' AS perm_code, '审批详情' AS perm_name, '/oa/v1/approval/center/instance/{workflowInstanceId},/oa/v1/approval/instance/{id},/oa/v1/approval/instance/by-business' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:config:add' AS perm_code, '新增考勤组' AS perm_name, '/oa/v1/attendance/devices,/oa/v1/attendance/groups,/oa/v1/attendance/shifts,/oa/v1/attendance/rules,/oa/v1/attendance/locations' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:config:delete' AS perm_code, '删除考勤组' AS perm_name, '/oa/v1/attendance/devices/{id},/oa/v1/attendance/groups/{id},/oa/v1/attendance/shifts/{id},/oa/v1/attendance/rules/{id},/oa/v1/attendance/locations/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:config:edit' AS perm_code, '更新考勤组' AS perm_name, '/oa/v1/attendance/devices/{id},/oa/v1/attendance/groups/{id},/oa/v1/attendance/shifts/{id},/oa/v1/attendance/rules/{id},/oa/v1/attendance/locations/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:config:list' AS perm_code, '查询全部考勤组' AS perm_name, '/oa/v1/attendance/corrections/page,/oa/v1/attendance/devices,/oa/v1/attendance/groups,/oa/v1/attendance/shifts,/oa/v1/attendance/rules,/oa/v1/attendance/locations,/oa/v1/attendance/exceptions/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:correction:edit' AS perm_code, '提交补卡申请' AS perm_name, '/oa/v1/attendance/corrections' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:daily:list' AS perm_code, '分页查询考勤日报' AS perm_name, '/oa/v1/attendance/daily/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:daily:recalculate' AS perm_code, '按日期区间重算考勤日报' AS perm_name, '/oa/v1/attendance/daily/recalculate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:exception:handle' AS perm_code, '处理考勤异常（确认或豁免）' AS perm_name, '/oa/v1/attendance/corrections/{id}/status,/oa/v1/attendance/exceptions/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:record:add' AS perm_code, '员工打卡' AS perm_name, '/oa/v1/attendance/records' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:attendance:record:list' AS perm_code, '分页查询打卡记录' AS perm_name, '/oa/v1/attendance/records/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:calendar:list' AS perm_code, '分页查询当前用户可见日程' AS perm_name, '/oa/v1/calendar/page,/oa/v1/calendar/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:calendar:manage' AS perm_code, '新建日程' AS perm_name, '/oa/v1/calendar,/oa/v1/calendar/{id},/oa/v1/calendar/{id},/oa/v1/calendar/{id}/shares' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:calendar:reminder' AS perm_code, '查询当前用户即将提醒的日程' AS perm_name, '/oa/v1/calendar/reminders' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:culture:add' AS perm_code, '新建文化动态' AS perm_name, '/oa/v1/culture/events,/oa/v1/culture/events/{id},/oa/v1/culture/events/{id},/oa/v1/culture/events/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:culture:list' AS perm_code, '文化动态分页' AS perm_name, '/oa/v1/culture/birthdays,/oa/v1/culture/events/page,/oa/v1/culture/events/{id},/oa/v1/culture/wishes/page,/oa/v1/culture/wishes' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:directory:view' AS perm_code, '分页查询通讯录用户' AS perm_name, '/oa/v1/directory/depts,/oa/v1/directory/users' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:document:add' AS perm_code, '收文登记' AS perm_name, '/oa/v1/document/incoming,/oa/v1/document/outgoing' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:archive' AS perm_code, '重试归档' AS perm_name, '/oa/v1/document/archive/refs/{id}/retry,/oa/v1/document/incoming/{id}/archive,/oa/v1/document/outgoing/{id}/archive' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:audit' AS perm_code, '审核' AS perm_name, '/oa/v1/document/outgoing/{id}/audit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:delete' AS perm_code, '删除登记' AS perm_name, '/oa/v1/document/incoming/{id},/oa/v1/document/outgoing/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:document:download' AS perm_code, '下载公文附件' AS perm_name, '/oa/v1/document/attachments/{docType}/{docId}/{attachmentId}/download' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:document:edit' AS perm_code, '编辑登记' AS perm_name, '/oa/v1/document/incoming/{id},/oa/v1/document/outgoing/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:document:incoming' AS perm_code, '批阅' AS perm_name, '/oa/v1/document/incoming/{id}/complete,/oa/v1/document/incoming/{id}/forward,/oa/v1/document/incoming/{id}/review' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:list' AS perm_code, '分页查询归档映射' AS perm_name, '/oa/v1/document/archive/refs/page,/oa/v1/document/incoming/page,/oa/v1/document/incoming/{id},/oa/v1/document/no-rules,/oa/v1/document/outgoing/page,/oa/v1/document/outgoing/{id},/oa/v1/document/templates/all' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:document:no-rule' AS perm_code, '新增文号规则' AS perm_name, '/oa/v1/document/no-rules,/oa/v1/document/no-rules/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:sign' AS perm_code, '签发' AS perm_name, '/oa/v1/document/outgoing/{id}/issue,/oa/v1/document/outgoing/{id}/sign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:submit' AS perm_code, '提交审核' AS perm_name, '/oa/v1/document/outgoing/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:document:template' AS perm_code, '分页查询模板' AS perm_name, '/oa/v1/document/templates,/oa/v1/document/templates/page,/oa/v1/document/templates/{id},/oa/v1/document/templates/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:drive:download' AS perm_code, '下载文件' AS perm_name, '/oa/v1/drive/files/{id}/download' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:drive:list' AS perm_code, '查询目录下的可见文件夹' AS perm_name, '/oa/v1/drive/files,/oa/v1/drive/folders,/oa/v1/drive/folders/{id}/acls,/oa/v1/drive/quota' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:drive:manage' AS perm_code, '新建文件夹' AS perm_name, '/oa/v1/drive/files,/oa/v1/drive/folders,/oa/v1/drive/folders/{id},/oa/v1/drive/folders/{id},/oa/v1/drive/folders/{id}/acls,/oa/v1/drive/files/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:expense:add' AS perm_code, '新建报销单' AS perm_name, '/oa/v1/expense' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:expense:category:edit' AS perm_code, '新增或更新费用类别' AS perm_name, '/oa/v1/expense/category,/oa/v1/expense/category/{id},/oa/v1/expense/category/standards,/oa/v1/expense/category/standards/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:expense:category:list' AS perm_code, '查询全部费用类别' AS perm_name, '/oa/v1/expense/category,/oa/v1/expense/category/{categoryId}/standards' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:expense:delete' AS perm_code, '删除报销单（仅待审批）' AS perm_name, '/oa/v1/expense/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:expense:edit' AS perm_code, '更新报销单' AS perm_name, '/oa/v1/expense/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:expense:list' AS perm_code, '分页查询报销单' AS perm_name, '/oa/v1/expense/page,/oa/v1/expense/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:expense:push' AS perm_code, '手工重试推送 ERP 应付单' AS perm_name, '/oa/v1/expense/{id}/push-retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:expense:submit' AS perm_code, '提交报销单（幂等登记审批实例）' AS perm_name, '/oa/v1/expense/{id}/status,/oa/v1/expense/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:hr:balance:edit' AS perm_code, '初始化某用户某年度额度（幂等）' AS perm_name, '/oa/v1/hr/leave-balance/init,/oa/v1/hr/leave-balance/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:hr:balance:list' AS perm_code, '分页查询假期额度' AS perm_name, '/oa/v1/hr/leave-balance/my,/oa/v1/hr/leave-balance/page,/oa/v1/hr/leave-balance/{id}/logs' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:hr:calendar:edit' AS perm_code, '保存某天工作日历（按日期幂等 upsert）' AS perm_name, '/oa/v1/hr/calendar/{date}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:hr:calendar:list' AS perm_code, '分页查询工作日历（支持年月或日期区间）' AS perm_name, '/oa/v1/hr/calendar/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:hr:change:list' AS perm_code, '分页查询人员异动单' AS perm_name, '/oa/v1/hr/change/page,/oa/v1/hr/change/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:hr:change:manage' AS perm_code, '新建人员异动单' AS perm_name, '/oa/v1/hr/change,/oa/v1/hr/change/{id},/oa/v1/hr/change/{id}/submit,/oa/v1/hr/change/{id}/execute,/oa/v1/hr/change/{id}/tasks/{taskId}/done' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:hr:leave-type:edit' AS perm_code, '新增假期类型' AS perm_name, '/oa/v1/hr/leave-type,/oa/v1/hr/leave-type/{id},/oa/v1/hr/leave-type/{id}/toggle' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:hr:leave-type:list' AS perm_code, '分页查询假期类型' AS perm_name, '/oa/v1/hr/leave-type/enabled,/oa/v1/hr/leave-type/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:hr:profile:edit' AS perm_code, '保存员工档案（按用户ID 幂等 upsert）' AS perm_name, '/oa/v1/hr/profile,/oa/v1/hr/profile/{userId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:hr:profile:list' AS perm_code, '分页查询员工档案' AS perm_name, '/oa/v1/hr/profile/page,/oa/v1/hr/profile/{userId}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:leave:add' AS perm_code, '新增请假申请' AS perm_name, '/oa/v1/leave' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:leave:delete' AS perm_code, '删除请假申请（逻辑删除）' AS perm_name, '/oa/v1/leave/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:leave:edit' AS perm_code, '更新请假申请' AS perm_name, '/oa/v1/leave/{id},/oa/v1/leave/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:leave:list' AS perm_code, '分页查询请假申请' AS perm_name, '/oa/v1/leave/page,/oa/v1/leave/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:meeting:list' AS perm_code, '分页查询会议' AS perm_name, '/oa/v1/meeting/page,/oa/v1/meeting/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:meeting:manage' AS perm_code, '创建会议' AS perm_name, '/oa/v1/meeting,/oa/v1/meeting/{id},/oa/v1/meeting/{id}/status,/oa/v1/meeting/{id}/participants/{userId}/status,/oa/v1/meeting/{id}/minute' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:meeting:room:list' AS perm_code, '分页查询会议室' AS perm_name, '/oa/v1/meeting/rooms/all,/oa/v1/meeting/rooms/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:meeting:room:manage' AS perm_code, '新增会议室' AS perm_name, '/oa/v1/meeting/rooms,/oa/v1/meeting/rooms/{id},/oa/v1/meeting/rooms/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:notice:list' AS perm_code, '分页查询公告' AS perm_name, '/oa/v1/notice/my/page,/oa/v1/notice/page,/oa/v1/notice/{id},/oa/v1/notice/{id}/read' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:notice:manage' AS perm_code, '查询公告接收人候选，供发布时选择接收人' AS perm_name, '/oa/v1/notice,/oa/v1/notice/recipients,/oa/v1/notice/{id},/oa/v1/notice/{id}/publish,/oa/v1/notice/{id}/withdraw' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:notice:stats' AS perm_code, '查询公告阅读统计，详情中携带接收人与已读数据' AS perm_name, '/oa/v1/notice/{id}/stats' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:overtime:add' AS perm_code, '新增加班申请' AS perm_name, '/oa/v1/overtime' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:overtime:delete' AS perm_code, '删除加班申请（逻辑删除）' AS perm_name, '/oa/v1/overtime/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:overtime:edit' AS perm_code, '更新加班申请' AS perm_name, '/oa/v1/overtime/{id},/oa/v1/overtime/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:overtime:list' AS perm_code, '分页查询加班申请' AS perm_name, '/oa/v1/overtime/page,/oa/v1/overtime/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:poll:add' AS perm_code, '新建投票' AS perm_name, '/oa/v1/poll,/oa/v1/poll/{id},/oa/v1/poll/{id},/oa/v1/poll/{id}/publish,/oa/v1/poll/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:poll:list' AS perm_code, '投票分页' AS perm_name, '/oa/v1/poll/page,/oa/v1/poll/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:poll:vote' AS perm_code, '投票' AS perm_name, '/oa/v1/poll/{id}/vote' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:purchase:add' AS perm_code, '创建采购申请' AS perm_name, '/oa/v1/purchase' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:purchase:delete' AS perm_code, '删除采购申请' AS perm_name, '/oa/v1/purchase/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:purchase:edit' AS perm_code, '更新采购申请' AS perm_name, '/oa/v1/purchase/{id},/oa/v1/purchase/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:purchase:list' AS perm_code, '分页查询采购申请' AS perm_name, '/oa/v1/purchase/page,/oa/v1/purchase/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:purchase:push' AS perm_code, '重试推送采购申请至 ERP' AS perm_name, '/oa/v1/purchase/{id}/push-retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:report:export' AS perm_code, '导出报表 CSV' AS perm_name, '/oa/v1/report/{code}/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:report:list' AS perm_code, '报表目录' AS perm_name, '/oa/v1/report/catalog,/oa/v1/report/{code},/oa/v1/report/snapshots/page,/oa/v1/report/snapshots/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:report:manage' AS perm_code, '生成月度报表快照' AS perm_name, '/oa/v1/report/{code}/snapshot' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:seal:add' AS perm_code, '创建用章申请' AS perm_name, '/oa/v1/seal' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:seal:delete' AS perm_code, '删除用章申请' AS perm_name, '/oa/v1/seal/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:seal:edit' AS perm_code, '更新用章申请' AS perm_name, '/oa/v1/seal/{id},/oa/v1/seal/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:seal:list' AS perm_code, '分页查询用章申请' AS perm_name, '/oa/v1/seal/available-seals,/oa/v1/seal/page,/oa/v1/seal/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:seal:register' AS perm_code, '用印登记' AS perm_name, '/oa/v1/seal/{id}/register' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:suggestion:add' AS perm_code, '提交建议' AS perm_name, '/oa/v1/suggestion' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:suggestion:list' AS perm_code, '建议分页（{@code mine=true} 仅看自己）' AS perm_name, '/oa/v1/suggestion/page,/oa/v1/suggestion/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:suggestion:reply' AS perm_code, '回复建议' AS perm_name, '/oa/v1/suggestion/{id}/close,/oa/v1/suggestion/{id}/reply' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:task:comment' AS perm_code, '新增任务评论，评论人取自当前登录用户' AS perm_name, '/oa/v1/task/{id}/comments,/oa/v1/task/{id}/comments/{commentId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:task:list' AS perm_code, '分页查询任务，{@code mine} 为 true 时仅查询当前登录用户负责的任务' AS perm_name, '/oa/v1/task/page,/oa/v1/task/{id},/oa/v1/task/{id}/comments' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:task:manage' AS perm_code, '创建任务，创建人取自当前登录用户' AS perm_name, '/oa/v1/task,/oa/v1/task/{id},/oa/v1/task/{id},/oa/v1/task/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:trip:add' AS perm_code, '新增出差申请' AS perm_name, '/oa/v1/trip' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:trip:delete' AS perm_code, '删除出差申请（逻辑删除）' AS perm_name, '/oa/v1/trip/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:trip:edit' AS perm_code, '更新出差申请' AS perm_name, '/oa/v1/trip/{id},/oa/v1/trip/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:trip:list' AS perm_code, '分页查询出差申请' AS perm_name, '/oa/v1/trip/page,/oa/v1/trip/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:trip:report' AS perm_code, '提交出差报告' AS perm_name, '/oa/v1/trip/{id}/report' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:add' AS perm_code, '创建车辆' AS perm_name, '/oa/v1/vehicle,/oa/v1/vehicle/drivers' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:booking:add' AS perm_code, '创建用车申请' AS perm_name, '/oa/v1/vehicle/bookings' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:booking:edit' AS perm_code, '更新用车申请' AS perm_name, '/oa/v1/vehicle/bookings/{id},/oa/v1/vehicle/bookings/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:delete' AS perm_code, '删除车辆' AS perm_name, '/oa/v1/vehicle/drivers/{id},/oa/v1/vehicle/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:dispatch' AS perm_code, '派车调度' AS perm_name, '/oa/v1/vehicle/bookings/{id}/dispatch' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:edit' AS perm_code, '更新车辆' AS perm_name, '/oa/v1/vehicle/drivers/{id},/oa/v1/vehicle/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:list' AS perm_code, '分页查询车辆' AS perm_name, '/oa/v1/vehicle/bookings/page,/oa/v1/vehicle/drivers/page,/oa/v1/vehicle/page,/oa/v1/vehicle/{id},/oa/v1/vehicle/bookings/{id},/oa/v1/vehicle/bookings/{id}/usage' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:oa:vehicle:return' AS perm_code, '归还车辆并登记回车' AS perm_name, '/oa/v1/vehicle/bookings/{id}/return' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:oa:workbench:view' AS perm_code, '汇总工作台数据' AS perm_name, '/oa/v1/workbench/summary' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pay:add' AS perm_code, '创建支付单' AS perm_name, '/pay/v1/order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pay:cancel' AS perm_code, '取消支付单（CREATED → CANCELLED）' AS perm_name, '/pay/v1/order/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pay:list' AS perm_code, '渠道能力矩阵' AS perm_name, '/pay/v1/channel/capabilities,/pay/v1/order/page,/pay/v1/order/{id:\\\\d+},/pay/v1/order/{id}/transactions,/pay/v1/refund/page,/pay/v1/refund/{id},/pay/v1/notify/page,/pay/v1/notify/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pay:pay' AS perm_code, '支付支付单（CREATED → PAYING → PAID）' AS perm_name, '/pay/v1/order/{id}/pay' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pay:reconcile' AS perm_code, '支付单对账：比对本地状态与渠道状态' AS perm_name, '/pay/v1/order/{id}/reconcile,/pay/v1/reconcile/batch/page,/pay/v1/reconcile/diff/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pay:refund' AS perm_code, '退款支付单（PAID → REFUNDED，当前为全额退款）' AS perm_name, '/pay/v1/order/{id}/refund,/pay/v1/order/{id}/refund/partial' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:add' AS perm_code, '从 EBOM 派生 PBOM/MBOM' AS perm_name, '/pdm/v1/bom,/pdm/v1/bom/{id}/derive' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:delete' AS perm_code, '删除草稿 BOM' AS perm_name, '/pdm/v1/bom/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:edit' AS perm_code, '新增 BOM 行' AS perm_name, '/pdm/v1/bom/{id}/lines,/pdm/v1/bom/{id}/lines/{lineId},/pdm/v1/bom/{id}/lines/{lineId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:export' AS perm_code, '导出 BOM Excel' AS perm_name, '/pdm/v1/bom/{id}/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:list' AS perm_code, '分页查询 BOM' AS perm_name, '/pdm/v1/bom/diff,/pdm/v1/bom/page,/pdm/v1/bom/{id},/pdm/v1/bom/{bomNo}/releases,/pdm/v1/bom/diff/tasks,/pdm/v1/bom/diff/tasks/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:bom:release' AS perm_code, '发布 BOM（重复发布返回既有快照）' AS perm_name, '/pdm/v1/bom/{id}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:add' AS perm_code, '新建变更申请' AS perm_name, '/pdm/v1/change/request' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:approve' AS perm_code, '审批通过' AS perm_name, '/pdm/v1/change/request/{id}/approve,/pdm/v1/change/request/{id}/reject' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:delete' AS perm_code, '删除草稿变更申请' AS perm_name, '/pdm/v1/change/request/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:change:edit' AS perm_code, '修改草稿变更申请' AS perm_name, '/pdm/v1/change/request/{id},/pdm/v1/change/request/{id}/close' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:change:list' AS perm_code, '分页查询变更申请' AS perm_name, '/pdm/v1/change/request/page,/pdm/v1/change/request/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:add' AS perm_code, '创建变更通知' AS perm_name, '/pdm/v1/change/notice' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:edit' AS perm_code, '修改草稿变更通知' AS perm_name, '/pdm/v1/change/notice/{id},/pdm/v1/change/notice/{id}/close,/pdm/v1/change/notice/{id}/cancel' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:effective' AS perm_code, '生效（旧版本置作废）' AS perm_name, '/pdm/v1/change/notice/{id}/effective' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:list' AS perm_code, '分页查询变更通知' AS perm_name, '/pdm/v1/change/notice/page,/pdm/v1/change/notice/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:log' AS perm_code, '通知投递日志' AS perm_name, '/pdm/v1/change/notice/{id}/notify-logs' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:change:notice:notify' AS perm_code, '发送通知' AS perm_name, '/pdm/v1/change/notice/{id}/notify,/pdm/v1/change/notice/{id}/retry-notify' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:add' AS perm_code, '从已通过 ECR 新建变更单' AS perm_name, '/pdm/v1/change/order' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:approve' AS perm_code, '审批通过' AS perm_name, '/pdm/v1/change/order/{id}/approve,/pdm/v1/change/order/{id}/reject' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:delete' AS perm_code, '删除草稿变更单' AS perm_name, '/pdm/v1/change/order/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:edit' AS perm_code, '修改变更单' AS perm_name, '/pdm/v1/change/order/{id},/pdm/v1/change/order/{id}/assess,/pdm/v1/change/order/{id}/tasks,/pdm/v1/change/order/{id}/tasks/{taskId},/pdm/v1/change/order/{id}/tasks/{taskId},/pdm/v1/change/order/{id}/cancel,/pdm/v1/change/order/{id}/close' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:execute' AS perm_code, '执行变更单' AS perm_name, '/pdm/v1/change/order/{id}/complete,/pdm/v1/change/order/{id}/execute,/pdm/v1/change/order/{id}/tasks/{taskId}/complete' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:list' AS perm_code, '分页查询变更单' AS perm_name, '/pdm/v1/change/order/page,/pdm/v1/change/order/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:change:order:submit' AS perm_code, '提交审批' AS perm_name, '/pdm/v1/change/order/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:submit' AS perm_code, '提交变更申请' AS perm_name, '/pdm/v1/change/request/{id}/submit' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:change:trace:list' AS perm_code, '分页查询追溯' AS perm_name, '/pdm/v1/change/trace/page,/pdm/v1/change/trace/timeline' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:deliverable:add' AS perm_code, '归档项目交付物' AS perm_name, '/pdm/v1/collab/deliverable' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:deliverable:delete' AS perm_code, '取消归档' AS perm_name, '/pdm/v1/collab/deliverable/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:deliverable:list' AS perm_code, '分页查询交付物' AS perm_name, '/pdm/v1/collab/deliverable/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:preview:create' AS perm_code, '创建（或复用）预览任务' AS perm_name, '/pdm/v1/collab/preview/{documentId}/versions/{versionId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:preview:list' AS perm_code, '分页查询预览任务' AS perm_name, '/pdm/v1/collab/preview/page,/pdm/v1/collab/preview/{jobId}/content' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:preview:retry' AS perm_code, '重试预览任务' AS perm_name, '/pdm/v1/collab/preview/{jobId}/retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:review:add' AS perm_code, '新建评审' AS perm_name, '/pdm/v1/collab/review' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:review:close' AS perm_code, '关闭评审并写入结论' AS perm_name, '/pdm/v1/collab/review/{id}/close' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:review:edit' AS perm_code, '更新草稿评审' AS perm_name, '/pdm/v1/collab/review/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:collab:review:list' AS perm_code, '分页查询评审' AS perm_name, '/pdm/v1/collab/review/page,/pdm/v1/collab/review/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:acl:list' AS perm_code, '查询 ACL 规则' AS perm_name, '/pdm/v1/acl' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:acl:manage' AS perm_code, '新增 ACL 规则' AS perm_name, '/pdm/v1/acl,/pdm/v1/acl/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:add' AS perm_code, '新建文档' AS perm_name, '/pdm/v1/document' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:checkout' AS perm_code, '检出文档' AS perm_name, '/pdm/v1/document/{id}/checkout' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:delete' AS perm_code, '删除文档' AS perm_name, '/pdm/v1/document/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:download' AS perm_code, '申请下载票据（短时有效，绑定用户/文档/版本）' AS perm_name, '/pdm/v1/document/{id}/versions/{versionId}/content,/pdm/v1/document/{id}/versions/{versionId}/download-ticket' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:edit' AS perm_code, '更新文档元数据' AS perm_name, '/pdm/v1/document/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:export' AS perm_code, '导出文档列表' AS perm_name, '/pdm/v1/document/export' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:list' AS perm_code, '分页查询文档' AS perm_name, '/pdm/v1/document/page,/pdm/v1/document/{id},/pdm/v1/document/{id}/versions,/pdm/v1/folder/tree,/pdm/v1/folder/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:release' AS perm_code, '发布草稿版本' AS perm_name, '/pdm/v1/document/{id}/versions/{versionId}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:rollback' AS perm_code, '以历史版本回滚生成新草稿' AS perm_name, '/pdm/v1/document/{id}/versions/{versionId}/rollback' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:doc:version' AS perm_code, '上传新草稿版本' AS perm_name, '/pdm/v1/document/{id}/checkin,/pdm/v1/document/{id}/versions' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:folder:manage' AS perm_code, '新建目录' AS perm_name, '/pdm/v1/folder,/pdm/v1/folder/{id},/pdm/v1/folder/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:cad:checkin' AS perm_code, 'CAD 检入文档新版本' AS perm_name, '/pdm/v1/integration/cad/checkin' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:cad:import' AS perm_code, '导入 CAD 装配 EBOM 草稿' AS perm_name, '/pdm/v1/integration/cad/ebom-import' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:erp:sync' AS perm_code, '推送零件到 ERP' AS perm_name, '/pdm/v1/integration/erp/part/{partId}/sync' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:oa:compensate' AS perm_code, 'OA 状态补偿' AS perm_name, '/pdm/v1/integration/reconcile/oa/{bizType}/{bizId}/compensate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:reconcile:bom' AS perm_code, '对账 BOM' AS perm_name, '/pdm/v1/integration/reconcile/bom/run,/pdm/v1/integration/reconcile/route/run,/pdm/v1/integration/reconcile/oa/run,/pdm/v1/integration/reconcile/bom/{bomNo}/versions/{versionNo}/notify,/pdm/v1/integration/reconcile/route/{routeId}/repush' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:int:reconcile:list' AS perm_code, '分页查询对账结果' AS perm_name, '/pdm/v1/integration/reconcile/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:int:sync:list' AS perm_code, '分页查询同步日志' AS perm_name, '/pdm/v1/integration/sync/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:int:sync:retry' AS perm_code, '重试同步' AS perm_name, '/pdm/v1/integration/sync/{id}/retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:part:add' AS perm_code, '新增零件' AS perm_name, '/pdm/v1/part' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:part:category:manage' AS perm_code, '新增分类' AS perm_name, '/pdm/v1/part/category,/pdm/v1/part/category/{id},/pdm/v1/part/category/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:part:dedup:list' AS perm_code, '零件去重候选' AS perm_name, '/pdm/v1/part/dedup/candidates' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:part:delete' AS perm_code, '删除零件（逻辑删除，被 BOM 引用时拒绝）' AS perm_name, '/pdm/v1/part/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:part:edit' AS perm_code, '更新零件' AS perm_name, '/pdm/v1/part/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:part:list' AS perm_code, '分类树' AS perm_name, '/pdm/v1/part/category/tree,/pdm/v1/part/category/{id},/pdm/v1/part/page,/pdm/v1/part/{id},/pdm/v1/part/{id}/where-used,/pdm/v1/part/{id}/erp-stock' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:part:merge' AS perm_code, '人工合并零件（改写草稿 BOM 引用并停用源件）' AS perm_name, '/pdm/v1/part/merge' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:process:add' AS perm_code, '新建工艺路线版本' AS perm_name, '/pdm/v1/process/route' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:process:delete' AS perm_code, '删除草稿工艺路线' AS perm_name, '/pdm/v1/process/route/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:process:edit' AS perm_code, '更新草稿工艺路线' AS perm_name, '/pdm/v1/process/route/{id},/pdm/v1/process/route/{id}/steps,/pdm/v1/process/route/{id}/steps/{stepId},/pdm/v1/process/route/{id}/steps/{stepId},/pdm/v1/process/route/{id}/toolings,/pdm/v1/process/route/{id}/toolings/{toolingId},/pdm/v1/process/route/{id}/sop,/pdm/v1/process/route/{id}/sop/{sopId}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:process:list' AS perm_code, '分页查询工艺路线' AS perm_name, '/pdm/v1/process/route/page,/pdm/v1/process/route/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pdm:process:publish' AS perm_code, '重试 MES 下发' AS perm_name, '/pdm/v1/process/route/{id}/publish/retry' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:process:release' AS perm_code, '发布工艺路线并下发 MES' AS perm_name, '/pdm/v1/process/route/{id}/release' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:process:withdraw' AS perm_code, '撤回工艺路线' AS perm_name, '/pdm/v1/process/route/{id}/withdraw' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:product:add' AS perm_code, '新增产品' AS perm_name, '/pdm/v1/product' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pdm:product:delete' AS perm_code, '删除产品（逻辑删除）' AS perm_name, '/pdm/v1/product/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pdm:product:edit' AS perm_code, '更新产品' AS perm_name, '/pdm/v1/product/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pdm:product:list' AS perm_code, '分页查询产品' AS perm_name, '/pdm/v1/product/page,/pdm/v1/product/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:permission:add' AS perm_code, '创建权限点' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:permission:delete' AS perm_code, '删除权限点' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:permission:edit' AS perm_code, '更新权限点' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:permission:list' AS perm_code, '分页查询权限点' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:pm:attachment:edit' AS perm_code, '登记工作项附件引用' AS perm_name, '/pm/v1/attachment/{id},/pm/v1/work-item/{id}/attachment' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:board:manage' AS perm_code, '创建看板' AS perm_name, '/pm/v1/board,/pm/v1/board/{id},/pm/v1/board/{id},/pm/v1/board/{id}/column,/pm/v1/board/{id}/column/{columnId},/pm/v1/board/{id}/column/{columnId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:board:view' AS perm_code, '查询项目看板列表' AS perm_name, '/pm/v1/board,/pm/v1/board/{id},/pm/v1/board/{id}/view' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:comment:add' AS perm_code, '新增工作项评论' AS perm_name, '/pm/v1/work-item/{id}/comment' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:comment:delete' AS perm_code, '删除工作项评论' AS perm_name, '/pm/v1/comment/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:item:add' AS perm_code, '新增工作项' AS perm_name, '/pm/v1/work-item' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:item:approval' AS perm_code, '发起工作项审批（可选能力，{@code whale' AS perm_name, '/pm/v1/work-item/{id}/approval' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:item:delete' AS perm_code, '删除工作项' AS perm_name, '/pm/v1/work-item/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:item:edit' AS perm_code, '更新工作项' AS perm_name, '/pm/v1/work-item/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:item:list' AS perm_code, '分页查询工作项' AS perm_name, '/pm/v1/project/{projectId}/activity,/pm/v1/work-item/page,/pm/v1/work-item/{id},/pm/v1/work-item/{id}/activity,/pm/v1/work-item/{id}/comment,/pm/v1/work-item/{id}/attachment,/pm/v1/work-item/{id}/link' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:item:rank' AS perm_code, '调整工作项排序' AS perm_name, '/pm/v1/work-item/{id}/rank' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:item:transition' AS perm_code, '看板拖拽（校验 WIP 后按状态机流转）' AS perm_name, '/pm/v1/board/{id}/drag,/pm/v1/work-item/{id}/transition' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:link:edit' AS perm_code, '新增工作项关联' AS perm_name, '/pm/v1/work-item/link/{id},/pm/v1/work-item/{id}/link' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:member:add' AS perm_code, '新增项目成员' AS perm_name, '/pm/v1/project/{id}/member' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:member:delete' AS perm_code, '移除项目成员' AS perm_name, '/pm/v1/member/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:member:edit' AS perm_code, '变更成员角色' AS perm_name, '/pm/v1/member/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:member:list' AS perm_code, '查询项目成员' AS perm_name, '/pm/v1/project/{id}/member' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:project:add' AS perm_code, '新增项目' AS perm_name, '/pm/v1/project' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:project:delete' AS perm_code, '删除项目' AS perm_name, '/pm/v1/project/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:project:edit' AS perm_code, '更新项目' AS perm_name, '/pm/v1/project/{id},/pm/v1/project/{id}/status' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:project:list' AS perm_code, '分页查询项目' AS perm_name, '/pm/v1/project/page,/pm/v1/project/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:sprint:list' AS perm_code, '分页查询迭代' AS perm_name, '/pm/v1/sprint/page,/pm/v1/sprint/{id},/pm/v1/sprint/{id}/item' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:sprint:manage' AS perm_code, '创建迭代' AS perm_name, '/pm/v1/sprint,/pm/v1/sprint/{id},/pm/v1/sprint/{id},/pm/v1/sprint/{id}/start,/pm/v1/sprint/{id}/close,/pm/v1/sprint/{id}/item,/pm/v1/sprint/{id}/item/{itemId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:status:add' AS perm_code, '新增项目状态' AS perm_name, '/pm/v1/project/{id}/status' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:status:delete' AS perm_code, '删除项目状态' AS perm_name, '/pm/v1/status/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:status:edit' AS perm_code, '更新项目状态（状态编码不可修改）' AS perm_name, '/pm/v1/status/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:pm:status:list' AS perm_code, '查询项目状态配置' AS perm_name, '/pm/v1/project/{id}/status' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:pm:transition:add' AS perm_code, '新增状态流转' AS perm_name, '/pm/v1/project/{id}/transition' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:pm:transition:delete' AS perm_code, '删除状态流转' AS perm_name, '/pm/v1/transition/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:pm:transition:list' AS perm_code, '查询项目流转配置' AS perm_name, '/pm/v1/project/{id}/transition' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:role:add' AS perm_code, '创建角色' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:role:assign' AS perm_code, '全量覆盖分配权限：授权变更属敏感操作，必留痕' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:role:delete' AS perm_code, '删除角色' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:role:edit' AS perm_code, '更新角色' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:role:list' AS perm_code, '分页查询角色' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:scene:add' AS perm_code, '新建场景（草稿）' AS perm_name, '/scene/v1' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:scene:binding:manage' AS perm_code, '设置节点入口绑定（一个节点一个入口，重复调用即覆盖）' AS perm_name, '/scene/v1/node/{nodeId}/binding' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:scene:edit' AS perm_code, '编辑场景' AS perm_name, '/scene/v1/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:scene:list' AS perm_code, '场景分页' AS perm_name, '/scene/v1/page,/scene/v1/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:scene:node:manage' AS perm_code, '新增节点' AS perm_name, '/scene/v1/node/{nodeId},/scene/v1/{id}/node,/scene/v1/{id}/node/{nodeId}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:scene:offline' AS perm_code, '下线场景' AS perm_name, '/scene/v1/{id}/offline' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:scene:publish' AS perm_code, '发布场景（校验节点树与入口后生成布局快照）' AS perm_name, '/scene/v1/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:scene:visibility:manage' AS perm_code, '替换场景可见性规则（DENY 优先）' AS perm_name, '/scene/v1/{id}/visibility' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:tenant:member:assign' AS perm_code, '全量覆盖成员在当前租户内的角色：授权变更属敏感操作，必留痕' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:tenant:member:list' AS perm_code, '查询当前租户成员（Wave 5' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:add' AS perm_code, '创建用户：参数含密码，落库前由脱敏器置为掩码' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:assign' AS perm_code, '全量覆盖分配角色：授权变更属敏感操作，必留痕' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:delete' AS perm_code, '删除用户' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:edit' AS perm_code, '更新用户：参数可能含密码，落库前由脱敏器置为掩码' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:list' AS perm_code, '分页查询用户' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:resetpwd' AS perm_code, '重置用户密码：系统生成一次性随机临时口令并返回（REQ-SEC-023）' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:user:status' AS perm_code, '启停用户：变更账号状态属敏感操作，必留痕' AS perm_name, NULL AS path, NULL AS method
        UNION ALL
        SELECT 'sys:video:browse' AS perm_code, '查询启用分类' AS perm_name, '/video/v1/categories,/video/v1/tags,/video/v1/creator/{id},/video/v1/collections/page,/video/v1/collections/{id},/video/v1/content/{id}/comment/page,/video/v1/content/{id},/video/v1/videos/page,/video/v1/shorts/feed,/video/v1/shorts/{id},/video/v1/videos/{id},/video/v1/home,/video/v1/search,/video/v1/rankings,/video/v1/meta,/video/v1/movies/page,/video/v1/movies/{id},/video/v1/play/ticket,/video/v1/play/tickets,/video/v1/play/progress,/video/v1/history,/video/v1/history/{contentId},/video/v1/series/page,/video/v1/series/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:comment:audit' AS perm_code, '审核队列分页' AS perm_name, '/video/v1/admin/comment/page,/video/v1/admin/comment/{id}/approve,/video/v1/admin/comment/{id}/hide' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:comment:create' AS perm_code, '发表评论或回复' AS perm_name, '/video/v1/comment/{id},/video/v1/content/{id}/comment,/video/v1/comment/{id}/like,/video/v1/comment/{id}/like' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:content:add' AS perm_code, '新增片单草稿' AS perm_name, '/video/v1/admin/collections,/video/v1/admin/movies' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:content:delete' AS perm_code, '删除片单（逻辑删除并物理删除条目）' AS perm_name, '/video/v1/admin/collections/{id},/video/v1/admin/movies/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:video:content:edit' AS perm_code, '编辑片单' AS perm_name, '/video/v1/admin/collections/{id},/video/v1/admin/movies/{id}' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:video:content:list' AS perm_code, '运营片单分页（含草稿与已下架）' AS perm_name, '/video/v1/admin/collections/page,/video/v1/admin/content/page,/video/v1/admin/movies/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:content:offline' AS perm_code, '运营下架内容' AS perm_name, '/video/v1/admin/content/{id}/offline,/video/v1/admin/movies/{id}/offline' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:content:publish' AS perm_code, '运营发布内容' AS perm_name, '/video/v1/admin/content/{id}/publish,/video/v1/admin/movies/{id}/publish' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:content:takedown' AS perm_code, '运营版权下架内容（强制下线并阻断播放）' AS perm_name, '/video/v1/admin/content/{id}/takedown,/video/v1/admin/movies/{id}/takedown' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:creator:manage' AS perm_code, '创作者分页（昵称 / 状态筛选）' AS perm_name, '/video/v1/admin/creator/page,/video/v1/admin/creator/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:favorite' AS perm_code, '收藏内容（幂等）' AS perm_name, '/video/v1/content/{id}/favorite,/video/v1/my/favorites' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:like' AS perm_code, '点赞内容（幂等）' AS perm_name, '/video/v1/content/{id}/like,/video/v1/my/likes' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:video:movie:manage' AS perm_code, '运营读取单个片单（含全部条目）' AS perm_name, '/video/v1/admin/collections/{id},/video/v1/admin/collections/{id}/publish,/video/v1/admin/collections/{id}/offline,/video/v1/admin/collections/{id}/item,/video/v1/admin/collections/{id}/item/{contentId},/video/v1/admin/movies/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:series:manage' AS perm_code, '运营系列分页（含草稿与已下架）' AS perm_name, '/video/v1/admin/series,/video/v1/admin/series/page,/video/v1/admin/series/{id},/video/v1/admin/series/{id},/video/v1/admin/series/{id}/publish,/video/v1/admin/series/{id}/offline' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:stat:view' AS perm_code, '统计概览' AS perm_name, '/video/v1/admin/stat/overview' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:video:upload' AS perm_code, '创建短视频草稿' AS perm_name, '/video/v1/declaration/accept,/video/v1/declaration/current,/video/v1/my/shorts,/video/v1/user/shorts,/video/v1/user/videos,/video/v1/user/shorts/{id},/video/v1/user/videos/{id},/video/v1/user/shorts/{id},/video/v1/user/videos/{id},/video/v1/user/shorts/{id}/publish,/video/v1/user/shorts/{id}/offline,/video/v1/user/videos/{id}/publish,/video/v1/user/videos/{id}/offline,/video/v1/my/videos,/video/v1/user/shorts/{id},/video/v1/user/videos/{id}' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:add' AS perm_code, '新增流程定义' AS perm_name, '/workflow/v1/definition' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:definition:bpmnimport' AS perm_code, '导入 BPMN XML 并建流程定义' AS perm_name, '/workflow/v1/model/definition/bpmn' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:definition:validate' AS perm_code, '校验流程定义（JSON 或 BPMN XML），内容非法返回 {@code valid=false} 而非异常' AS perm_name, '/workflow/v1/model/definition/simulate,/workflow/v1/model/definition/validate' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:delete' AS perm_code, '删除流程定义（逻辑删除）' AS perm_name, '/workflow/v1/definition/{id}' AS path, 'DELETE' AS method
        UNION ALL
        SELECT 'sys:workflow:edit' AS perm_code, '更新流程定义' AS perm_name, '/workflow/v1/definition/{id},/workflow/v1/definition/{id}/publish,/workflow/v1/definition/{id}/migrate' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:workflow:instance:cancel' AS perm_code, '撤销流程实例（仅发起人本人可撤销）' AS perm_name, '/workflow/v1/instance/{id}/cancel' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:instance:list' AS perm_code, '流程实例详情（含该实例任务列表）' AS perm_name, '/workflow/v1/instance/page,/workflow/v1/instance/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:workflow:instance:start' AS perm_code, '发起流程实例' AS perm_name, '/workflow/v1/instance' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:list' AS perm_code, '导出流程定义为 BPMN XML（二进制直出，不走 {@code Result} 信封）' AS perm_name, '/workflow/v1/definition/page,/workflow/v1/definition/{id},/workflow/v1/model/definition/{id}/bpmn,/workflow/v1/definition/{id}/versions' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:workflow:task:addsign' AS perm_code, '加签：为当前节点追加同级审批人，追加人全部同意后节点才完成' AS perm_name, '/workflow/v1/task/{id}/add-sign' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:task:approve' AS perm_code, '同意任务（推进下一节点；末节点同意则实例通过）' AS perm_name, '/workflow/v1/task/{id}/approve,/workflow/v1/task/{id}/reject,/workflow/v1/task/{id}/reject-options' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:task:delegate' AS perm_code, '委派任务（处理后需委派人 {@code resolve} 确认）' AS perm_name, '/workflow/v1/task/{id}/delegate,/workflow/v1/task/{id}/resolve' AS path, 'PUT' AS method
        UNION ALL
        SELECT 'sys:workflow:task:list' AS perm_code, '分页查询待办任务' AS perm_name, '/workflow/v1/task/page' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:workflow:task:rollback' AS perm_code, '回退到指定审批节点（取消当前待办并重建目标节点待办）' AS perm_name, '/workflow/v1/task/{id}/rollback' AS path, 'POST' AS method
        UNION ALL
        SELECT 'sys:workflow:task:transfer' AS perm_code, '转办任务（责任人变更，原审批人记录到 {@code owner_id}）' AS perm_name, '/workflow/v1/task/{id}/transfer' AS path, 'PUT' AS method
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM (SELECT id FROM sys_permission) AS t) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);
