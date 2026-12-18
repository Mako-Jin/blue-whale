-- =============================================================================
-- 文件        : V75__b2_1_domain_api_resource_manifest.sql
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
        SELECT 'whale-oa:DELETE:/oa/v1/approval/delegate/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/approval/delegate/{id}' AS path_pattern, '删除代理规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/approval/route-rule/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/approval/route-rule/{id}' AS path_pattern, '删除审批人规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/devices/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/attendance/devices/{id}' AS path_pattern, '删除打卡设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/groups/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/attendance/groups/{id}' AS path_pattern, '删除考勤组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/locations/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/attendance/locations/{id}' AS path_pattern, '删除打卡地点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/attendance/rules/{id}' AS path_pattern, '删除考勤规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/shifts/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/attendance/shifts/{id}' AS path_pattern, '删除班次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/calendar/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/calendar/{id}' AS path_pattern, '删除日程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/culture/events/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/culture/events/{id}' AS path_pattern, '删除文化动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/incoming/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/document/incoming/{id}' AS path_pattern, '删除登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/outgoing/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/document/outgoing/{id}' AS path_pattern, '删除草稿/驳回单据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/templates/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/document/templates/{id}' AS path_pattern, '删除模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/drive/files/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/drive/files/{id}' AS path_pattern, '删除文件登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/drive/folders/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/drive/folders/{id}' AS path_pattern, '删除文件夹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/category/standards/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/expense/category/standards/{id}' AS path_pattern, '删除费用标准' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/expense/category/{id}' AS path_pattern, '删除费用类别' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/expense/{id}' AS path_pattern, '删除报销单（仅待审批）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/hr/profile/{userId}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/hr/profile/{userId}' AS path_pattern, '删除员工档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/leave/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/leave/{id}' AS path_pattern, '删除请假申请（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/meeting/rooms/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/meeting/rooms/{id}' AS path_pattern, '删除会议室' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/overtime/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/overtime/{id}' AS path_pattern, '删除加班申请（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/poll/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/poll/{id}' AS path_pattern, '删除投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/purchase/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/purchase/{id}' AS path_pattern, '删除采购申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/seal/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/seal/{id}' AS path_pattern, '删除用章申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/task/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/task/{id}' AS path_pattern, '删除任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/task/{id}/comments/{commentId}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/task/{id}/comments/{commentId}' AS path_pattern, '删除任务评论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/trip/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/trip/{id}' AS path_pattern, '删除出差申请（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/vehicle/bookings/{id}' AS path_pattern, '删除用车申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/drivers/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/vehicle/drivers/{id}' AS path_pattern, '删除司机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'DELETE' AS http_method, '/oa/v1/vehicle/{id}' AS path_pattern, '删除车辆' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/internal/leave/approved' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/internal/leave/approved' AS path_pattern, '查询指定人员在区间内已批准的请假' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/approved/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/center/approved/page' AS path_pattern, '我已审批分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/cc/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/center/cc/page' AS path_pattern, '抄送我的分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/initiated/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/center/initiated/page' AS path_pattern, '我发起的审批分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/instance/{workflowInstanceId}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}' AS path_pattern, '审批详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/pending/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/center/pending/page' AS path_pattern, '待我审批分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/config/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/config/page' AS path_pattern, '分页查询审批配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/config/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/config/{id}' AS path_pattern, '查询审批配置详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/delegate/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/delegate/page' AS path_pattern, '分页查询本人代理规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/by-business' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/instance/by-business' AS path_pattern, '按业务单据查询审批实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/instance/page' AS path_pattern, '分页查询审批实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/instance/{id}' AS path_pattern, '查询审批实例详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/monitor/instance/{workflowInstanceId}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/monitor/instance/{workflowInstanceId}' AS path_pattern, '流程实例详情（只读）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/monitor/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/monitor/page' AS path_pattern, '流程实例分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/route-rule/list' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/approval/route-rule/list' AS path_pattern, '查询业务类型下的审批人规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/corrections/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/corrections/page' AS path_pattern, '分页查询补卡申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/daily/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/daily/page' AS path_pattern, '分页查询考勤日报' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/devices' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/devices' AS path_pattern, '查询全部打卡设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/exceptions/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/exceptions/page' AS path_pattern, '分页查询考勤异常' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/groups' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/groups' AS path_pattern, '查询全部考勤组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/locations' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/locations' AS path_pattern, '查询全部打卡地点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/records/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/records/page' AS path_pattern, '分页查询打卡记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/rules' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/rules' AS path_pattern, '查询全部考勤规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/shifts' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/attendance/shifts' AS path_pattern, '查询全部班次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/calendar/page' AS path_pattern, '分页查询当前用户可见日程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/reminders' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/calendar/reminders' AS path_pattern, '查询当前用户即将提醒的日程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/calendar/{id}' AS path_pattern, '日程详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/birthdays' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/culture/birthdays' AS path_pattern, '今日生日 / 入职周年' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/events/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/culture/events/page' AS path_pattern, '文化动态分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/events/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/culture/events/{id}' AS path_pattern, '文化动态详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/wishes/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/culture/wishes/page' AS path_pattern, '祝福分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/directory/depts' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/directory/depts' AS path_pattern, '查询组织架构树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/directory/users' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/directory/users' AS path_pattern, '分页查询通讯录用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/archive/refs/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/archive/refs/page' AS path_pattern, '分页查询归档映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/attachments/{docType}/{docId}/{attachmentId}/download' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/attachments/{docType}/{docId}/{attachmentId}/download' AS path_pattern, '下载公文附件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/incoming/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/incoming/page' AS path_pattern, '分页查询收文' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/incoming/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/incoming/{id}' AS path_pattern, '收文详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/no-rules' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/no-rules' AS path_pattern, '查询全部文号规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/outgoing/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/outgoing/page' AS path_pattern, '分页查询发文' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/outgoing/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/outgoing/{id}' AS path_pattern, '发文详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/templates/all' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/templates/all' AS path_pattern, '查询全部模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/templates/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/document/templates/page' AS path_pattern, '分页查询模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/files' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/drive/files' AS path_pattern, '分页查询文件夹内文件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/files/{id}/download' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/drive/files/{id}/download' AS path_pattern, '下载文件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/folders' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/drive/folders' AS path_pattern, '查询目录下的可见文件夹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/folders/{id}/acls' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/drive/folders/{id}/acls' AS path_pattern, '查询文件夹授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/quota' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/drive/quota' AS path_pattern, '查询当前用户网盘配额' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/category' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/expense/category' AS path_pattern, '查询全部费用类别' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/category/{categoryId}/standards' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/expense/category/{categoryId}/standards' AS path_pattern, '查询指定类别的费用标准' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/expense/page' AS path_pattern, '分页查询报销单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/expense/{id}' AS path_pattern, '报销单详情（含明细与发票）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/calendar/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/calendar/page' AS path_pattern, '分页查询工作日历（支持年月或日期区间）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/change/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/change/page' AS path_pattern, '分页查询人员异动单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/change/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/change/{id}' AS path_pattern, '查询异动单详情（含离职清单任务）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/my' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/leave-balance/my' AS path_pattern, '查询当前用户某年度额度' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/leave-balance/page' AS path_pattern, '分页查询假期额度' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/{id}/logs' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/leave-balance/{id}/logs' AS path_pattern, '分页查询额度流水' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-type/enabled' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/leave-type/enabled' AS path_pattern, '查询全部启用假期类型' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-type/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/leave-type/page' AS path_pattern, '分页查询假期类型' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/profile/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/profile/page' AS path_pattern, '分页查询员工档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/profile/{userId}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/hr/profile/{userId}' AS path_pattern, '按用户ID查询档案' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/leave/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/leave/page' AS path_pattern, '分页查询请假申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/leave/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/leave/{id}' AS path_pattern, '请假申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/meeting/page' AS path_pattern, '分页查询会议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/rooms/all' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/meeting/rooms/all' AS path_pattern, '查询会议室列表，未指定状态时默认仅返回启用状态的会议室' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/rooms/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/meeting/rooms/page' AS path_pattern, '分页查询会议室' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/meeting/{id}' AS path_pattern, '查询会议详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/my/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/notice/my/page' AS path_pattern, '分页查询当前登录用户的公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/notice/page' AS path_pattern, '分页查询公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/recipients' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/notice/recipients' AS path_pattern, '查询公告接收人候选，供发布时选择接收人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/notice/{id}' AS path_pattern, '查询公告详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/{id}/stats' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/notice/{id}/stats' AS path_pattern, '查询公告阅读统计，详情中携带接收人与已读数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/overtime/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/overtime/page' AS path_pattern, '分页查询加班申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/overtime/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/overtime/{id}' AS path_pattern, '加班申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/poll/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/poll/page' AS path_pattern, '投票分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/poll/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/poll/{id}' AS path_pattern, '投票详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/purchase/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/purchase/page' AS path_pattern, '分页查询采购申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/purchase/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/purchase/{id}' AS path_pattern, '查询采购申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/catalog' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/report/catalog' AS path_pattern, '报表目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/snapshots/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/report/snapshots/page' AS path_pattern, '快照分页' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/snapshots/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/report/snapshots/{id}' AS path_pattern, '读取快照内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/{code}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/report/{code}' AS path_pattern, '运行报表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/{code}/export' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/report/{code}/export' AS path_pattern, '导出报表 CSV' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/available-seals' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/seal/available-seals' AS path_pattern, '查询用户可用印章' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/seal/page' AS path_pattern, '分页查询用章申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/seal/{id}' AS path_pattern, '查询用章申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/suggestion/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/suggestion/page' AS path_pattern, '建议分页（{@code mine=true} 仅看自己）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/suggestion/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/suggestion/{id}' AS path_pattern, '建议详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/task/page' AS path_pattern, '分页查询任务，{@code mine} 为 true 时仅查询当前登录用户负责的任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/task/{id}' AS path_pattern, '查询任务详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/{id}/comments' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/task/{id}/comments' AS path_pattern, '查询任务评论列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/trip/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/trip/page' AS path_pattern, '分页查询出差申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/trip/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/trip/{id}' AS path_pattern, '出差申请详情（含行程与预支）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/bookings/page' AS path_pattern, '分页查询用车申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/bookings/{id}' AS path_pattern, '查询用车申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/{id}/usage' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/bookings/{id}/usage' AS path_pattern, '查询用车使用记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/drivers/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/drivers/page' AS path_pattern, '分页查询司机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/page' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/page' AS path_pattern, '分页查询车辆' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/vehicle/{id}' AS path_pattern, '查询车辆详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/workbench/summary' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'GET' AS http_method, '/oa/v1/workbench/summary' AS path_pattern, '汇总工作台数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/cc/{ccId}/read' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/cc/{ccId}/read' AS path_pattern, '标记抄送已读' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/cancel' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/cancel' AS path_pattern, '撤销实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/add-sign' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/add-sign' AS path_pattern, '加签' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/approve' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/approve' AS path_pattern, '同意任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/reject' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/reject' AS path_pattern, '驳回任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/rollback' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/rollback' AS path_pattern, '退回任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/transfer' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/transfer' AS path_pattern, '转办任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/urge' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/center/instance/{workflowInstanceId}/urge' AS path_pattern, '催办实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/config' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/config' AS path_pattern, '新增审批配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/delegate' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/delegate' AS path_pattern, '新建代理规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/instance' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/instance' AS path_pattern, '登记审批实例（业务单据提交后调用，幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/route-rule' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/approval/route-rule' AS path_pattern, '保存审批人规则（存在则更新）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/corrections' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/corrections' AS path_pattern, '提交补卡申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/daily/recalculate' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/daily/recalculate' AS path_pattern, '按日期区间重算考勤日报' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/devices' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/devices' AS path_pattern, '新增打卡设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/groups' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/groups' AS path_pattern, '新增考勤组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/locations' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/locations' AS path_pattern, '新增打卡地点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/records' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/records' AS path_pattern, '员工打卡' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/rules' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/rules' AS path_pattern, '新增考勤规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/shifts' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/attendance/shifts' AS path_pattern, '新增班次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/calendar' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/calendar' AS path_pattern, '新建日程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/culture/events' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/culture/events' AS path_pattern, '新建文化动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/culture/wishes' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/culture/wishes' AS path_pattern, '送祝福（轻社交动作，复用列表权限）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/archive/refs/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/archive/refs/{id}/retry' AS path_pattern, '重试归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/incoming' AS path_pattern, '收文登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/incoming/{id}/archive' AS path_pattern, '归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/incoming/{id}/complete' AS path_pattern, '办结' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/forward' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/incoming/{id}/forward' AS path_pattern, '转发' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/review' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/incoming/{id}/review' AS path_pattern, '批阅' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/no-rules' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/no-rules' AS path_pattern, '新增文号规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing' AS path_pattern, '拟稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/archive' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing/{id}/archive' AS path_pattern, '归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/audit' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing/{id}/audit' AS path_pattern, '审核' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/issue' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing/{id}/issue' AS path_pattern, '下发' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/sign' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing/{id}/sign' AS path_pattern, '签发' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/outgoing/{id}/submit' AS path_pattern, '提交审核' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/templates' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/document/templates' AS path_pattern, '新增模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/drive/files' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/drive/files' AS path_pattern, '登记已上传文件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/drive/folders' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/drive/folders' AS path_pattern, '新建文件夹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/expense' AS path_pattern, '新建报销单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/category' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/expense/category' AS path_pattern, '新增或更新费用类别' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/category/standards' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/expense/category/standards' AS path_pattern, '新增或更新费用标准' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/{id}/push-retry' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/expense/{id}/push-retry' AS path_pattern, '手工重试推送 ERP 应付单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/expense/{id}/submit' AS path_pattern, '提交报销单（幂等登记审批实例）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/change' AS path_pattern, '新建人员异动单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change/{id}/execute' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/change/{id}/execute' AS path_pattern, '手工执行审批通过的人员异动（四眼校验）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/change/{id}/submit' AS path_pattern, '提交审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/leave-balance/init' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/leave-balance/init' AS path_pattern, '初始化某用户某年度额度（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/leave-type' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/leave-type' AS path_pattern, '新增假期类型' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/profile' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/hr/profile' AS path_pattern, '保存员工档案（按用户ID 幂等 upsert）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/leave' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/leave' AS path_pattern, '新增请假申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/meeting' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/meeting' AS path_pattern, '创建会议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/meeting/rooms' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/meeting/rooms' AS path_pattern, '新增会议室' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/notice' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/notice' AS path_pattern, '新建公告（草稿）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/overtime' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/overtime' AS path_pattern, '新增加班申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/poll' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/poll' AS path_pattern, '新建投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/poll/{id}/vote' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/poll/{id}/vote' AS path_pattern, '投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/purchase' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/purchase' AS path_pattern, '创建采购申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/purchase/{id}/push-retry' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/purchase/{id}/push-retry' AS path_pattern, '重试推送采购申请至 ERP' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/report/{code}/snapshot' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/report/{code}/snapshot' AS path_pattern, '生成月度报表快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/seal' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/seal' AS path_pattern, '创建用章申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/seal/{id}/register' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/seal/{id}/register' AS path_pattern, '用印登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/suggestion' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/suggestion' AS path_pattern, '提交建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/suggestion/{id}/reply' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/suggestion/{id}/reply' AS path_pattern, '回复建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/task' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/task' AS path_pattern, '创建任务，创建人取自当前登录用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/task/{id}/comments' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/task/{id}/comments' AS path_pattern, '新增任务评论，评论人取自当前登录用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/trip' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/trip' AS path_pattern, '新增出差申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/trip/{id}/report' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/trip/{id}/report' AS path_pattern, '提交出差报告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/vehicle' AS path_pattern, '创建车辆' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/vehicle/bookings' AS path_pattern, '创建用车申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings/{id}/dispatch' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/vehicle/bookings/{id}/dispatch' AS path_pattern, '派车调度' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings/{id}/return' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/vehicle/bookings/{id}/return' AS path_pattern, '归还车辆并登记回车' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/drivers' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'POST' AS http_method, '/oa/v1/vehicle/drivers' AS path_pattern, '创建司机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/config/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/approval/config/{id}' AS path_pattern, '更新审批配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/config/{id}/enabled' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/approval/config/{id}/enabled' AS path_pattern, '启用 / 停用审批配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/delegate/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/approval/delegate/{id}' AS path_pattern, '修改代理规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/instance/{id}/result' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/approval/instance/{id}/result' AS path_pattern, '同步审批结果（幂等）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/instance/{id}/workflow' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/approval/instance/{id}/workflow' AS path_pattern, '绑定 Workflow 流程实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/corrections/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/corrections/{id}/status' AS path_pattern, '审批 / 撤销补卡申请（管理员）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/devices/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/devices/{id}' AS path_pattern, '更新打卡设备' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/exceptions/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/exceptions/{id}/status' AS path_pattern, '处理考勤异常（确认或豁免）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/groups/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/groups/{id}' AS path_pattern, '更新考勤组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/locations/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/locations/{id}' AS path_pattern, '更新打卡地点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/rules/{id}' AS path_pattern, '更新考勤规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/shifts/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/attendance/shifts/{id}' AS path_pattern, '更新班次' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/calendar/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/calendar/{id}' AS path_pattern, '编辑日程' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/calendar/{id}/shares' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/calendar/{id}/shares' AS path_pattern, '替换日程共享名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/culture/events/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/culture/events/{id}' AS path_pattern, '编辑文化动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/culture/events/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/culture/events/{id}/publish' AS path_pattern, '发布文化动态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/incoming/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/document/incoming/{id}' AS path_pattern, '编辑登记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/no-rules/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/document/no-rules/{id}' AS path_pattern, '更新文号规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/outgoing/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/document/outgoing/{id}' AS path_pattern, '编辑草稿/驳回单据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/templates/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/document/templates/{id}' AS path_pattern, '更新模板' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/drive/folders/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/drive/folders/{id}' AS path_pattern, '修改文件夹' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/drive/folders/{id}/acls' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/drive/folders/{id}/acls' AS path_pattern, '整体替换文件夹授权' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/expense/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/expense/{id}' AS path_pattern, '更新报销单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/expense/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/expense/{id}/status' AS path_pattern, '审批 / 撤销报销单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/calendar/{date}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/calendar/{date}' AS path_pattern, '保存某天工作日历（按日期幂等 upsert）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/change/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/change/{id}' AS path_pattern, '编辑草稿/驳回/执行失败的异动单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/change/{id}/tasks/{taskId}/done' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/change/{id}/tasks/{taskId}/done' AS path_pattern, '完成离职清单任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-balance/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/leave-balance/{id}' AS path_pattern, '调整假期额度总额度' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-type/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/leave-type/{id}' AS path_pattern, '更新假期类型' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-type/{id}/toggle' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/hr/leave-type/{id}/toggle' AS path_pattern, '启用 / 停用假期类型' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/leave/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/leave/{id}' AS path_pattern, '更新请假申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/leave/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/leave/{id}/status' AS path_pattern, '审批 / 撤销请假申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/rooms/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/meeting/rooms/{id}' AS path_pattern, '编辑会议室' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/meeting/{id}' AS path_pattern, '编辑会议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/minute' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/meeting/{id}/minute' AS path_pattern, '保存会议纪要，并整体替换会议行动项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/participants/{userId}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/meeting/{id}/participants/{userId}/status' AS path_pattern, '登记参会人状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/meeting/{id}/status' AS path_pattern, '变更会议状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/notice/{id}' AS path_pattern, '编辑公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/notice/{id}/publish' AS path_pattern, '发布公告，以当前登录用户作为发布人' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/read' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/notice/{id}/read' AS path_pattern, '将公告标记为当前登录用户已读' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/withdraw' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/notice/{id}/withdraw' AS path_pattern, '撤回公告' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/overtime/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/overtime/{id}' AS path_pattern, '更新加班申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/overtime/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/overtime/{id}/status' AS path_pattern, '审批 / 撤销加班申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/poll/{id}' AS path_pattern, '编辑投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/poll/{id}/close' AS path_pattern, '关闭投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/poll/{id}/publish' AS path_pattern, '发布投票' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/purchase/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/purchase/{id}' AS path_pattern, '更新采购申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/purchase/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/purchase/{id}/status' AS path_pattern, '变更采购申请状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/seal/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/seal/{id}' AS path_pattern, '更新用章申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/seal/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/seal/{id}/status' AS path_pattern, '变更用章申请状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/suggestion/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/suggestion/{id}/close' AS path_pattern, '关闭建议' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/task/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/task/{id}' AS path_pattern, '编辑任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/task/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/task/{id}/status' AS path_pattern, '变更任务状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/trip/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/trip/{id}' AS path_pattern, '更新出差申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/trip/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/trip/{id}/status' AS path_pattern, '审批 / 撤销出差申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/vehicle/bookings/{id}' AS path_pattern, '更新用车申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/bookings/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/vehicle/bookings/{id}/status' AS path_pattern, '变更用车申请状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/drivers/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/vehicle/drivers/{id}' AS path_pattern, '更新司机' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/{id}' AS resource_key, 'API' AS resource_type, 'whale-oa' AS service_name, 'PUT' AS http_method, '/oa/v1/vehicle/{id}' AS path_pattern, '更新车辆' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/acl/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/acl/{id}' AS path_pattern, '删除 ACL 规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/bom/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/bom/{id}' AS path_pattern, '删除草稿 BOM' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/bom/{id}/lines/{lineId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/bom/{id}/lines/{lineId}' AS path_pattern, '删除 BOM 行' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/notice/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/change/notice/{id}' AS path_pattern, '删除草稿变更通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/change/order/{id}' AS path_pattern, '删除草稿变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/order/{id}/tasks/{taskId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/change/order/{id}/tasks/{taskId}' AS path_pattern, '删除变更任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/request/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/change/request/{id}' AS path_pattern, '删除草稿变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/collab/deliverable/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/collab/deliverable/{id}' AS path_pattern, '取消归档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/collab/review/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/collab/review/{id}' AS path_pattern, '删除草稿评审' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/document/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/document/{id}' AS path_pattern, '删除文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/folder/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/folder/{id}' AS path_pattern, '删除目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/part/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/part/category/{id}' AS path_pattern, '删除分类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/part/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/part/{id}' AS path_pattern, '删除零件（逻辑删除，被 BOM 引用时拒绝）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/process/route/{id}' AS path_pattern, '删除草稿工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/sop/{sopId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/process/route/{id}/sop/{sopId}' AS path_pattern, '删除工序 SOP' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/steps/{stepId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/process/route/{id}/steps/{stepId}' AS path_pattern, '删除工序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/toolings/{toolingId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/process/route/{id}/toolings/{toolingId}' AS path_pattern, '删除工装' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'DELETE' AS http_method, '/pdm/v1/product/{id}' AS path_pattern, '删除产品（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/internal/bom/{bomNo}/versions/{versionNo}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/internal/bom/{bomNo}/versions/{versionNo}' AS path_pattern, '读取已发布 BOM 快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/internal/document/{documentId}/versions/{versionNo}/content' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/internal/document/{documentId}/versions/{versionNo}/content' AS path_pattern, '读取已发布文档版本内容' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/internal/process/routes/by-part/{partCode}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/internal/process/routes/by-part/{partCode}' AS path_pattern, '读取零件最新已发布路线快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/internal/process/routes/{routeNo}/versions/{versionNo}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/internal/process/routes/{routeNo}/versions/{versionNo}' AS path_pattern, '按编号 + 版本读取已发布路线快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/acl' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/acl' AS path_pattern, '查询 ACL 规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/diff' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/diff' AS path_pattern, '对比两个 BOM（同一产品）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/diff/tasks/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/diff/tasks/{id}' AS path_pattern, '查询 BOM 异步对比任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/page' AS path_pattern, '分页查询 BOM' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{bomNo}/releases' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/{bomNo}/releases' AS path_pattern, '查询 BOM 发布记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/{id}' AS path_pattern, 'BOM 详情（头 + 行 + 树）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{id}/export' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/bom/{id}/export' AS path_pattern, '导出 BOM Excel' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/notice/page' AS path_pattern, '分页查询变更通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/notice/{id}' AS path_pattern, '变更通知详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/{id}/notify-logs' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/notice/{id}/notify-logs' AS path_pattern, '通知投递日志' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/order/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/order/page' AS path_pattern, '分页查询变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/order/{id}' AS path_pattern, '变更单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/request/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/request/page' AS path_pattern, '分页查询变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/request/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/request/{id}' AS path_pattern, '变更申请详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/trace/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/trace/page' AS path_pattern, '分页查询追溯' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/trace/timeline' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/change/trace/timeline' AS path_pattern, '按对象查询时间线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/deliverable/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/collab/deliverable/page' AS path_pattern, '分页查询交付物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/preview/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/collab/preview/page' AS path_pattern, '分页查询预览任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/preview/{jobId}/content' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/collab/preview/{jobId}/content' AS path_pattern, '读取预览内容' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/review/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/collab/review/page' AS path_pattern, '分页查询评审' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/review/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/collab/review/{id}' AS path_pattern, '查询评审详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/export' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/document/export' AS path_pattern, '导出文档列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/document/page' AS path_pattern, '分页查询文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/document/{id}' AS path_pattern, '查询文档详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/document/{id}/versions' AS path_pattern, '查询文档版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}/versions/{versionId}/content' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/document/{id}/versions/{versionId}/content' AS path_pattern, '下载指定版本（需先申请下载票据）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/folder/tree' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/folder/tree' AS path_pattern, '查询目录树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/folder/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/folder/{id}' AS path_pattern, '查询目录详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/integration/reconcile/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/integration/reconcile/page' AS path_pattern, '分页查询对账结果' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/integration/sync/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/integration/sync/page' AS path_pattern, '分页查询同步日志' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/category/tree' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/category/tree' AS path_pattern, '分类树' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/category/{id}' AS path_pattern, '分类详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/dedup/candidates' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/dedup/candidates' AS path_pattern, '零件去重候选' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/page' AS path_pattern, '分页查询零件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/{id}' AS path_pattern, '零件详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}/erp-stock' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/{id}/erp-stock' AS path_pattern, '零件对应的 ERP 物料与库存（ERP 不可用时降级返回）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}/where-used' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/part/{id}/where-used' AS path_pattern, '零件使用处（where-used）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/process/route/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/process/route/page' AS path_pattern, '分页查询工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/process/route/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/process/route/{id}' AS path_pattern, '查询工艺路线详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/product/page' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/product/page' AS path_pattern, '分页查询产品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'GET' AS http_method, '/pdm/v1/product/{id}' AS path_pattern, '产品详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/internal/change/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/internal/change/approval-callback' AS path_pattern, '审批状态回调' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/bom' AS path_pattern, '新建 BOM 版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/diff/tasks' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/bom/diff/tasks' AS path_pattern, '创建 BOM 异步对比任务（不限行数）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/derive' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/bom/{id}/derive' AS path_pattern, '从 EBOM 派生 PBOM/MBOM' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/lines' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/bom/{id}/lines' AS path_pattern, '新增 BOM 行' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/bom/{id}/release' AS path_pattern, '发布 BOM（重复发布返回既有快照）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice' AS path_pattern, '创建变更通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice/{id}/cancel' AS path_pattern, '取消草稿通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice/{id}/close' AS path_pattern, '关闭已生效通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/effective' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice/{id}/effective' AS path_pattern, '生效（旧版本置作废）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/notify' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice/{id}/notify' AS path_pattern, '发送通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/retry-notify' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/notice/{id}/retry-notify' AS path_pattern, '重试失败的投递' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order' AS path_pattern, '从已通过 ECR 新建变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/approve' AS path_pattern, '审批通过' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/assess' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/assess' AS path_pattern, '影响评估' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/cancel' AS path_pattern, '取消变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/close' AS path_pattern, '关闭变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/complete' AS path_pattern, '完成变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/execute' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/execute' AS path_pattern, '执行变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/reject' AS path_pattern, '审批驳回' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/submit' AS path_pattern, '提交审批' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/tasks' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/tasks' AS path_pattern, '新增变更任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/tasks/{taskId}/complete' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/order/{id}/tasks/{taskId}/complete' AS path_pattern, '完成任务并登记结果版本号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/request' AS path_pattern, '新建变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/request/{id}/approve' AS path_pattern, '审批通过' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/request/{id}/close' AS path_pattern, '关闭变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/request/{id}/reject' AS path_pattern, '审批驳回' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/submit' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/change/request/{id}/submit' AS path_pattern, '提交变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/deliverable' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/collab/deliverable' AS path_pattern, '归档项目交付物' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/preview/{documentId}/versions/{versionId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/collab/preview/{documentId}/versions/{versionId}' AS path_pattern, '创建（或复用）预览任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/preview/{jobId}/retry' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/collab/preview/{jobId}/retry' AS path_pattern, '重试预览任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/review' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/collab/review' AS path_pattern, '新建评审' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/review/{id}/close' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/collab/review/{id}/close' AS path_pattern, '关闭评审并写入结论' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document' AS path_pattern, '新建文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/checkin' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/checkin' AS path_pattern, '检入文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/checkout' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/checkout' AS path_pattern, '检出文档' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/versions' AS path_pattern, '上传新草稿版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/download-ticket' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/versions/{versionId}/download-ticket' AS path_pattern, '申请下载票据（短时有效，绑定用户/文档/版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/release' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/versions/{versionId}/release' AS path_pattern, '发布草稿版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/rollback' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/document/{id}/versions/{versionId}/rollback' AS path_pattern, '以历史版本回滚生成新草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/folder' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/folder' AS path_pattern, '新建目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/cad/checkin' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/cad/checkin' AS path_pattern, 'CAD 检入文档新版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/cad/ebom-import' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/cad/ebom-import' AS path_pattern, '导入 CAD 装配 EBOM 草稿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/erp/part/{partId}/sync' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/erp/part/{partId}/sync' AS path_pattern, '推送零件到 ERP' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/bom/run' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/bom/run' AS path_pattern, '对账 BOM' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/bom/{bomNo}/versions/{versionNo}/notify' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/bom/{bomNo}/versions/{versionNo}/notify' AS path_pattern, '重新通知 ERP 拉取 BOM 快照' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/oa/run' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/oa/run' AS path_pattern, '对账 OA 审批状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/oa/{bizType}/{bizId}/compensate' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/oa/{bizType}/{bizId}/compensate' AS path_pattern, 'OA 状态补偿' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/route/run' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/route/run' AS path_pattern, '对账 MES 工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/route/{routeId}/repush' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/reconcile/route/{routeId}/repush' AS path_pattern, '重推 MES 工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/sync/{id}/retry' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/integration/sync/{id}/retry' AS path_pattern, '重试同步' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/part' AS path_pattern, '新增零件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part/category' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/part/category' AS path_pattern, '新增分类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part/merge' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/part/merge' AS path_pattern, '人工合并零件（改写草稿 BOM 引用并停用源件）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route' AS path_pattern, '新建工艺路线版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/publish/retry' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/publish/retry' AS path_pattern, '重试 MES 下发' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/release' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/release' AS path_pattern, '发布工艺路线并下发 MES' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/sop' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/sop' AS path_pattern, '保存工序 SOP' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/steps' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/steps' AS path_pattern, '新增工序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/toolings' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/toolings' AS path_pattern, '新增工装' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/withdraw' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/process/route/{id}/withdraw' AS path_pattern, '撤回工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/product' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'POST' AS http_method, '/pdm/v1/product' AS path_pattern, '新增产品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/acl' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/acl' AS path_pattern, '新增 ACL 规则' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/bom/{id}/lines/{lineId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/bom/{id}/lines/{lineId}' AS path_pattern, '更新 BOM 行' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/notice/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/change/notice/{id}' AS path_pattern, '修改草稿变更通知' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/order/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/change/order/{id}' AS path_pattern, '修改变更单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/order/{id}/tasks/{taskId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/change/order/{id}/tasks/{taskId}' AS path_pattern, '修改变更任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/request/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/change/request/{id}' AS path_pattern, '修改草稿变更申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/collab/review/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/collab/review/{id}' AS path_pattern, '更新草稿评审' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/document/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/document/{id}' AS path_pattern, '更新文档元数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/folder/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/folder/{id}' AS path_pattern, '更新目录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/part/category/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/part/category/{id}' AS path_pattern, '更新分类' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/part/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/part/{id}' AS path_pattern, '更新零件' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/process/route/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/process/route/{id}' AS path_pattern, '更新草稿工艺路线' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/process/route/{id}/steps/{stepId}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/process/route/{id}/steps/{stepId}' AS path_pattern, '更新工序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/product/{id}' AS resource_key, 'API' AS resource_type, 'whale-pdm' AS service_name, 'PUT' AS http_method, '/pdm/v1/product/{id}' AS path_pattern, '更新产品' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/data/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'DELETE' AS http_method, '/form/v1/data/{id}' AS path_pattern, '删除表单数据（主表与物理表逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'DELETE' AS http_method, '/form/v1/definition/{id}' AS path_pattern, '删除表单定义（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/table-definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'DELETE' AS http_method, '/form/v1/table-definition/{id}' AS path_pattern, '删除表定义（逻辑删除表与其列）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/table-definition/{id}/tables/{registryId}/archive' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'DELETE' AS http_method, '/form/v1/table-definition/{id}/tables/{registryId}/archive' AS path_pattern, '取消物理表归档标记' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/attachment-refs' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/attachment-refs' AS path_pattern, '按附件ID反查引用该附件的表单数据（附件引用索引，单次最多 200 条）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/export' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/export' AS path_pattern, '导出表单数据（CSV / XLSX 文件下载，不包 {@code Result} 信封）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/import/template' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/import/template' AS path_pattern, '下载批量导入模板（CSV，表头为可导入字段的显示名）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/page' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/page' AS path_pattern, '分页查询表单数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/reconcile/diffs' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/reconcile/diffs' AS path_pattern, '分页查询对账差异记录' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/{id}' AS path_pattern, '表单数据详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/{id}/history' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/data/{id}/history' AS path_pattern, '表单数据变更历史（按变更时间倒序，最多 200 条；删除后仍可追溯）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/page' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/definition/page' AS path_pattern, '分页查询表单定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/definition/{id}' AS path_pattern, '表单定义详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}/tables' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/definition/{id}/tables' AS path_pattern, '查询表单定义已发布的物理表登记列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/definition/{id}/versions' AS path_pattern, '查询表单定义的版本快照列表（按版本号降序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/internal/data/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/internal/data/{id}' AS path_pattern, '表单归档详情：表单数据（含结构化字段）+ 字段定义' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/page' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/table-definition/page' AS path_pattern, '分页查询表定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/tables/{registryId}/drift' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/table-definition/tables/{registryId}/drift' AS path_pattern, '物理表结构漂移检测：比对列元数据/发布快照与 information_schema 实际列' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/table-definition/{id}' AS path_pattern, '表定义详情（含列）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/{id}/tables' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'GET' AS http_method, '/form/v1/table-definition/{id}/tables' AS path_pattern, '查询表定义已发布的物理表登记列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/data' AS path_pattern, '提交表单数据' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/import' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/data/import' AS path_pattern, '批量导入表单数据（CSV，首行表头匹配字段显示名或字段编码）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/reconcile/diffs/{id}/repair' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/data/reconcile/diffs/{id}/repair' AS path_pattern, '人工修复一条对账差异（幂等：仅处理待处理状态）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/reconcile/run' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/data/reconcile/run' AS path_pattern, '手动触发当前租户的主从数据对账' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/{id}/approval' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/data/{id}/approval' AS path_pattern, '发起审批：登记外部工作流实例ID 并把业务状态置为审批中（审批中不可修改/删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/definition' AS path_pattern, '新增表单定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/copy' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/definition/{id}/copy' AS path_pattern, '复制表单定义（含字段配置与选项）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/definition/{id}/publish' AS path_pattern, '发布表单定义：解析 schema 建物理表并登记版本映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/rollback/{targetVersion}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/definition/{id}/rollback/{targetVersion}' AS path_pattern, '回滚表单定义到指定版本（回滚本身产生新版本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/internal/data/approval-callback' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/internal/data/approval-callback' AS path_pattern, '审批结果回调：工作流实例结束后推进表单业务状态（通过 → 3，驳回 → 4）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/table-definition' AS path_pattern, '新增表定义（含列集合）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/table-definition/{id}/publish' AS path_pattern, '发布表定义：由列元数据建物理表并登记版本映射' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition/{id}/tables/{registryId}/archive' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'POST' AS http_method, '/form/v1/table-definition/{id}/tables/{registryId}/archive' AS path_pattern, '标记旧版本物理表为已归档（仅运维标记，不导出数据、不删除物理表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/data/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'PUT' AS http_method, '/form/v1/data/{id}' AS path_pattern, '修改表单数据（审批环节改表单，主表与物理表同步）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'PUT' AS http_method, '/form/v1/definition/{id}' AS path_pattern, '更新表单定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/table-definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-form' AS service_name, 'PUT' AS http_method, '/form/v1/table-definition/{id}' AS path_pattern, '更新表定义（整体替换列集合）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:DELETE:/workflow/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'DELETE' AS http_method, '/workflow/v1/definition/{id}' AS path_pattern, '删除流程定义（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:DELETE:/workflow/v1/internal/delegate/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'DELETE' AS http_method, '/workflow/v1/internal/delegate/{id}' AS path_pattern, '删除代理规则' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/definition/page' AS path_pattern, '分页查询流程定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/definition/{id}' AS path_pattern, '流程定义详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/{id}/versions' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/definition/{id}/versions' AS path_pattern, '流程定义版本快照列表（版本号倒序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/instance/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/instance/page' AS path_pattern, '分页查询流程实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/instance/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/instance/{id}' AS path_pattern, '流程实例详情（含该实例任务列表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/cc/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/cc/page' AS path_pattern, '分页查询抄送记录' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/cc/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/cc/{id}' AS path_pattern, '按主键查询抄送记录' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/delegate/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/delegate/page' AS path_pattern, '分页查询代理规则' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/instance/approved' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/instance/approved' AS path_pattern, '按办结时间游标分页查询已通过实例' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/instance/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/instance/page' AS path_pattern, '分页查询实例（支持「我发起」：{@code initiator} 精确匹配）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/instance/status' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/instance/status' AS path_pattern, '批量查询实例状态摘要（最多 100 个）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/instance/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/instance/{id}' AS path_pattern, '查询实例详情（含任务轨迹）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/instance/{id}/detail' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/instance/{id}/detail' AS path_pattern, '查询实例归档详情（实例 + 定义快照 + 任务轨迹）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/task/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/task/page' AS path_pattern, '分页查询任务（支持「待我审批」「我已审批」视角）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/internal/task/urge/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/internal/task/urge/page' AS path_pattern, '分页查询催办记录' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/model/definition/{id}/bpmn' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/model/definition/{id}/bpmn' AS path_pattern, '导出流程定义为 BPMN XML（二进制直出，不走 {@code Result} 信封）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/task/page' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/task/page' AS path_pattern, '分页查询待办任务' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/task/{id}/reject-options' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'GET' AS http_method, '/workflow/v1/task/{id}/reject-options' AS path_pattern, '查询当前任务可用的驳回（退回）选项' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/definition' AS path_pattern, '新增流程定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition/{id}/migrate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/definition/{id}/migrate' AS path_pattern, '把运行中实例迁移到目标版本' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition/{id}/publish' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/definition/{id}/publish' AS path_pattern, '发布指定版本：切换定义表内容，新实例按该版本发起' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/instance' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/instance' AS path_pattern, '发起流程实例' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/instance/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/instance/{id}/cancel' AS path_pattern, '撤销流程实例（仅发起人本人可撤销）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/cc/{id}/read' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/cc/{id}/read' AS path_pattern, '标记抄送已读（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/definition/ensure' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/definition/ensure' AS path_pattern, '按流程编码幂等 ensure（重复调用不重复建定义）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/delegate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/delegate' AS path_pattern, '新建代理规则' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/instance/start' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/instance/start' AS path_pattern, '内网按流程编码发起实例' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/instance/{id}/cancel' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/instance/{id}/cancel' AS path_pattern, '撤销运行中的实例' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{id}/add-sign' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{id}/add-sign' AS path_pattern, '加签' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{id}/approve' AS path_pattern, '同意任务' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{id}/complete' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{id}/complete' AS path_pattern, '内网完成任务（幂等）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{id}/reject' AS path_pattern, '驳回任务' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{id}/rollback' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{id}/rollback' AS path_pattern, '回退到指定审批节点' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/internal/task/{instanceId}/urge' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/internal/task/{instanceId}/urge' AS path_pattern, '催办流程实例（1 小时内同人仅允许一次）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/bpmn' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/model/definition/bpmn' AS path_pattern, '导入 BPMN XML 并建流程定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/simulate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/model/definition/simulate' AS path_pattern, '按真实条件求值模拟流程走向（复用校验权限点，不新增权限码）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/validate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/model/definition/validate' AS path_pattern, '校验流程定义（JSON 或 BPMN XML），内容非法返回 {@code valid=false} 而非异常' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/add-sign' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/task/{id}/add-sign' AS path_pattern, '加签：为当前节点追加同级审批人，追加人全部同意后节点才完成' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/approve' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/task/{id}/approve' AS path_pattern, '同意任务（推进下一节点；末节点同意则实例通过）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/reject' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/task/{id}/reject' AS path_pattern, '驳回任务（退回语义）：按目标退回发起人或上游审批节点，实例保持运行中' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/rollback' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'POST' AS http_method, '/workflow/v1/task/{id}/rollback' AS path_pattern, '回退到指定审批节点（取消当前待办并重建目标节点待办）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/definition/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/definition/{id}' AS path_pattern, '更新流程定义' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/internal/delegate/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/internal/delegate/{id}' AS path_pattern, '更新代理规则' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/internal/task/{id}/delegate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/internal/task/{id}/delegate' AS path_pattern, '委派任务' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/internal/task/{id}/resolve' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/internal/task/{id}/resolve' AS path_pattern, '完成委派' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/internal/task/{id}/transfer' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/internal/task/{id}/transfer' AS path_pattern, '转办任务' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/delegate' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/task/{id}/delegate' AS path_pattern, '委派任务（处理后需委派人 {@code resolve} 确认）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/resolve' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/task/{id}/resolve' AS path_pattern, '完成委派（被委派人处理后交回委派人确认）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/transfer' AS resource_key, 'API' AS resource_type, 'whale-service-workflow' AS service_name, 'PUT' AS http_method, '/workflow/v1/task/{id}/transfer' AS path_pattern, '转办任务（责任人变更，原审批人记录到 {@code owner_id}）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-oa:DELETE:/oa/v1/approval/delegate/{id}' AS resource_key, 'sys:oa:approval:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/approval/route-rule/{id}' AS resource_key, 'sys:oa:approval:rule:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/devices/{id}' AS resource_key, 'sys:oa:attendance:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/groups/{id}' AS resource_key, 'sys:oa:attendance:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/locations/{id}' AS resource_key, 'sys:oa:attendance:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/rules/{id}' AS resource_key, 'sys:oa:attendance:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/attendance/shifts/{id}' AS resource_key, 'sys:oa:attendance:config:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/calendar/{id}' AS resource_key, 'sys:oa:calendar:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/culture/events/{id}' AS resource_key, 'sys:oa:culture:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/incoming/{id}' AS resource_key, 'sys:oa:document:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/outgoing/{id}' AS resource_key, 'sys:oa:document:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/document/templates/{id}' AS resource_key, 'sys:oa:document:template' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/drive/files/{id}' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/drive/folders/{id}' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/category/standards/{id}' AS resource_key, 'sys:oa:expense:category:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/category/{id}' AS resource_key, 'sys:oa:expense:category:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/expense/{id}' AS resource_key, 'sys:oa:expense:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/hr/profile/{userId}' AS resource_key, 'sys:oa:hr:profile:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/leave/{id}' AS resource_key, 'sys:oa:leave:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/meeting/rooms/{id}' AS resource_key, 'sys:oa:meeting:room:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/overtime/{id}' AS resource_key, 'sys:oa:overtime:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/poll/{id}' AS resource_key, 'sys:oa:poll:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/purchase/{id}' AS resource_key, 'sys:oa:purchase:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/seal/{id}' AS resource_key, 'sys:oa:seal:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/task/{id}' AS resource_key, 'sys:oa:task:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/task/{id}/comments/{commentId}' AS resource_key, 'sys:oa:task:comment' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/trip/{id}' AS resource_key, 'sys:oa:trip:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'sys:oa:vehicle:booking:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/drivers/{id}' AS resource_key, 'sys:oa:vehicle:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:DELETE:/oa/v1/vehicle/{id}' AS resource_key, 'sys:oa:vehicle:delete' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/approved/page' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/cc/page' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/initiated/page' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/instance/{workflowInstanceId}' AS resource_key, 'sys:oa:approval:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/center/pending/page' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/config/page' AS resource_key, 'sys:oa:approval:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/config/{id}' AS resource_key, 'sys:oa:approval:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/delegate/page' AS resource_key, 'sys:oa:approval:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/by-business' AS resource_key, 'sys:oa:approval:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/page' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/instance/{id}' AS resource_key, 'sys:oa:approval:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/monitor/instance/{workflowInstanceId}' AS resource_key, 'sys:oa:approval:monitor' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/monitor/page' AS resource_key, 'sys:oa:approval:monitor' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/approval/route-rule/list' AS resource_key, 'sys:oa:approval:rule:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/corrections/page' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/daily/page' AS resource_key, 'sys:oa:attendance:daily:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/devices' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/exceptions/page' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/groups' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/locations' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/records/page' AS resource_key, 'sys:oa:attendance:record:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/rules' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/attendance/shifts' AS resource_key, 'sys:oa:attendance:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/page' AS resource_key, 'sys:oa:calendar:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/reminders' AS resource_key, 'sys:oa:calendar:reminder' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/calendar/{id}' AS resource_key, 'sys:oa:calendar:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/birthdays' AS resource_key, 'sys:oa:culture:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/events/page' AS resource_key, 'sys:oa:culture:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/events/{id}' AS resource_key, 'sys:oa:culture:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/culture/wishes/page' AS resource_key, 'sys:oa:culture:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/directory/depts' AS resource_key, 'sys:oa:directory:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/directory/users' AS resource_key, 'sys:oa:directory:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/archive/refs/page' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/attachments/{docType}/{docId}/{attachmentId}/download' AS resource_key, 'sys:oa:document:download' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/incoming/page' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/incoming/{id}' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/no-rules' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/outgoing/page' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/outgoing/{id}' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/templates/all' AS resource_key, 'sys:oa:document:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/document/templates/page' AS resource_key, 'sys:oa:document:template' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/files' AS resource_key, 'sys:oa:drive:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/files/{id}/download' AS resource_key, 'sys:oa:drive:download' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/folders' AS resource_key, 'sys:oa:drive:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/folders/{id}/acls' AS resource_key, 'sys:oa:drive:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/drive/quota' AS resource_key, 'sys:oa:drive:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/category' AS resource_key, 'sys:oa:expense:category:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/category/{categoryId}/standards' AS resource_key, 'sys:oa:expense:category:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/page' AS resource_key, 'sys:oa:expense:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/expense/{id}' AS resource_key, 'sys:oa:expense:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/calendar/page' AS resource_key, 'sys:oa:hr:calendar:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/change/page' AS resource_key, 'sys:oa:hr:change:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/change/{id}' AS resource_key, 'sys:oa:hr:change:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/my' AS resource_key, 'sys:oa:hr:balance:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/page' AS resource_key, 'sys:oa:hr:balance:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-balance/{id}/logs' AS resource_key, 'sys:oa:hr:balance:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-type/enabled' AS resource_key, 'sys:oa:hr:leave-type:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/leave-type/page' AS resource_key, 'sys:oa:hr:leave-type:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/profile/page' AS resource_key, 'sys:oa:hr:profile:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/hr/profile/{userId}' AS resource_key, 'sys:oa:hr:profile:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/leave/page' AS resource_key, 'sys:oa:leave:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/leave/{id}' AS resource_key, 'sys:oa:leave:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/page' AS resource_key, 'sys:oa:meeting:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/rooms/all' AS resource_key, 'sys:oa:meeting:room:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/rooms/page' AS resource_key, 'sys:oa:meeting:room:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/meeting/{id}' AS resource_key, 'sys:oa:meeting:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/my/page' AS resource_key, 'sys:oa:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/page' AS resource_key, 'sys:oa:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/recipients' AS resource_key, 'sys:oa:notice:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/{id}' AS resource_key, 'sys:oa:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/notice/{id}/stats' AS resource_key, 'sys:oa:notice:stats' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/overtime/page' AS resource_key, 'sys:oa:overtime:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/overtime/{id}' AS resource_key, 'sys:oa:overtime:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/poll/page' AS resource_key, 'sys:oa:poll:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/poll/{id}' AS resource_key, 'sys:oa:poll:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/purchase/page' AS resource_key, 'sys:oa:purchase:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/purchase/{id}' AS resource_key, 'sys:oa:purchase:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/catalog' AS resource_key, 'sys:oa:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/snapshots/page' AS resource_key, 'sys:oa:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/snapshots/{id}' AS resource_key, 'sys:oa:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/{code}' AS resource_key, 'sys:oa:report:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/report/{code}/export' AS resource_key, 'sys:oa:report:export' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/available-seals' AS resource_key, 'sys:oa:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/page' AS resource_key, 'sys:oa:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/seal/{id}' AS resource_key, 'sys:oa:seal:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/suggestion/page' AS resource_key, 'sys:oa:suggestion:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/suggestion/{id}' AS resource_key, 'sys:oa:suggestion:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/page' AS resource_key, 'sys:oa:task:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/{id}' AS resource_key, 'sys:oa:task:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/task/{id}/comments' AS resource_key, 'sys:oa:task:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/trip/page' AS resource_key, 'sys:oa:trip:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/trip/{id}' AS resource_key, 'sys:oa:trip:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/page' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/bookings/{id}/usage' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/drivers/page' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/page' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/vehicle/{id}' AS resource_key, 'sys:oa:vehicle:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:GET:/oa/v1/workbench/summary' AS resource_key, 'sys:oa:workbench:view' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/cc/{ccId}/read' AS resource_key, 'sys:oa:approval:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/cancel' AS resource_key, 'sys:oa:approval:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/add-sign' AS resource_key, 'sys:oa:approval:action' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/approve' AS resource_key, 'sys:oa:approval:action' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/reject' AS resource_key, 'sys:oa:approval:action' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/rollback' AS resource_key, 'sys:oa:approval:action' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/task/{taskId}/transfer' AS resource_key, 'sys:oa:approval:action' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/center/instance/{workflowInstanceId}/urge' AS resource_key, 'sys:oa:approval:urge' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/config' AS resource_key, 'sys:oa:approval:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/delegate' AS resource_key, 'sys:oa:approval:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/instance' AS resource_key, 'sys:oa:approval:register' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/approval/route-rule' AS resource_key, 'sys:oa:approval:rule:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/corrections' AS resource_key, 'sys:oa:attendance:correction:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/daily/recalculate' AS resource_key, 'sys:oa:attendance:daily:recalculate' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/devices' AS resource_key, 'sys:oa:attendance:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/groups' AS resource_key, 'sys:oa:attendance:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/locations' AS resource_key, 'sys:oa:attendance:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/records' AS resource_key, 'sys:oa:attendance:record:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/rules' AS resource_key, 'sys:oa:attendance:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/attendance/shifts' AS resource_key, 'sys:oa:attendance:config:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/calendar' AS resource_key, 'sys:oa:calendar:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/culture/events' AS resource_key, 'sys:oa:culture:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/culture/wishes' AS resource_key, 'sys:oa:culture:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/archive/refs/{id}/retry' AS resource_key, 'sys:oa:document:archive' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming' AS resource_key, 'sys:oa:document:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/archive' AS resource_key, 'sys:oa:document:archive' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/complete' AS resource_key, 'sys:oa:document:incoming' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/forward' AS resource_key, 'sys:oa:document:incoming' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/incoming/{id}/review' AS resource_key, 'sys:oa:document:incoming' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/no-rules' AS resource_key, 'sys:oa:document:no-rule' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing' AS resource_key, 'sys:oa:document:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/archive' AS resource_key, 'sys:oa:document:archive' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/audit' AS resource_key, 'sys:oa:document:audit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/issue' AS resource_key, 'sys:oa:document:sign' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/sign' AS resource_key, 'sys:oa:document:sign' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/outgoing/{id}/submit' AS resource_key, 'sys:oa:document:submit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/document/templates' AS resource_key, 'sys:oa:document:template' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/drive/files' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/drive/folders' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense' AS resource_key, 'sys:oa:expense:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/category' AS resource_key, 'sys:oa:expense:category:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/category/standards' AS resource_key, 'sys:oa:expense:category:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/{id}/push-retry' AS resource_key, 'sys:oa:expense:push' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/expense/{id}/submit' AS resource_key, 'sys:oa:expense:submit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change' AS resource_key, 'sys:oa:hr:change:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change/{id}/execute' AS resource_key, 'sys:oa:hr:change:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/change/{id}/submit' AS resource_key, 'sys:oa:hr:change:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/leave-balance/init' AS resource_key, 'sys:oa:hr:balance:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/leave-type' AS resource_key, 'sys:oa:hr:leave-type:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/hr/profile' AS resource_key, 'sys:oa:hr:profile:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/leave' AS resource_key, 'sys:oa:leave:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/meeting' AS resource_key, 'sys:oa:meeting:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/meeting/rooms' AS resource_key, 'sys:oa:meeting:room:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/notice' AS resource_key, 'sys:oa:notice:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/overtime' AS resource_key, 'sys:oa:overtime:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/poll' AS resource_key, 'sys:oa:poll:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/poll/{id}/vote' AS resource_key, 'sys:oa:poll:vote' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/purchase' AS resource_key, 'sys:oa:purchase:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/purchase/{id}/push-retry' AS resource_key, 'sys:oa:purchase:push' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/report/{code}/snapshot' AS resource_key, 'sys:oa:report:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/seal' AS resource_key, 'sys:oa:seal:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/seal/{id}/register' AS resource_key, 'sys:oa:seal:register' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/suggestion' AS resource_key, 'sys:oa:suggestion:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/suggestion/{id}/reply' AS resource_key, 'sys:oa:suggestion:reply' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/task' AS resource_key, 'sys:oa:task:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/task/{id}/comments' AS resource_key, 'sys:oa:task:comment' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/trip' AS resource_key, 'sys:oa:trip:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/trip/{id}/report' AS resource_key, 'sys:oa:trip:report' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle' AS resource_key, 'sys:oa:vehicle:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings' AS resource_key, 'sys:oa:vehicle:booking:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings/{id}/dispatch' AS resource_key, 'sys:oa:vehicle:dispatch' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/bookings/{id}/return' AS resource_key, 'sys:oa:vehicle:return' AS perm_code
        UNION ALL
        SELECT 'whale-oa:POST:/oa/v1/vehicle/drivers' AS resource_key, 'sys:oa:vehicle:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/config/{id}' AS resource_key, 'sys:oa:approval:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/config/{id}/enabled' AS resource_key, 'sys:oa:approval:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/delegate/{id}' AS resource_key, 'sys:oa:approval:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/instance/{id}/result' AS resource_key, 'sys:oa:approval:result' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/approval/instance/{id}/workflow' AS resource_key, 'sys:oa:approval:register' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/corrections/{id}/status' AS resource_key, 'sys:oa:attendance:exception:handle' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/devices/{id}' AS resource_key, 'sys:oa:attendance:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/exceptions/{id}/status' AS resource_key, 'sys:oa:attendance:exception:handle' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/groups/{id}' AS resource_key, 'sys:oa:attendance:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/locations/{id}' AS resource_key, 'sys:oa:attendance:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/rules/{id}' AS resource_key, 'sys:oa:attendance:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/attendance/shifts/{id}' AS resource_key, 'sys:oa:attendance:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/calendar/{id}' AS resource_key, 'sys:oa:calendar:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/calendar/{id}/shares' AS resource_key, 'sys:oa:calendar:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/culture/events/{id}' AS resource_key, 'sys:oa:culture:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/culture/events/{id}/publish' AS resource_key, 'sys:oa:culture:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/incoming/{id}' AS resource_key, 'sys:oa:document:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/no-rules/{id}' AS resource_key, 'sys:oa:document:no-rule' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/outgoing/{id}' AS resource_key, 'sys:oa:document:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/document/templates/{id}' AS resource_key, 'sys:oa:document:template' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/drive/folders/{id}' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/drive/folders/{id}/acls' AS resource_key, 'sys:oa:drive:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/expense/{id}' AS resource_key, 'sys:oa:expense:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/expense/{id}/status' AS resource_key, 'sys:oa:expense:submit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/calendar/{date}' AS resource_key, 'sys:oa:hr:calendar:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/change/{id}' AS resource_key, 'sys:oa:hr:change:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/change/{id}/tasks/{taskId}/done' AS resource_key, 'sys:oa:hr:change:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-balance/{id}' AS resource_key, 'sys:oa:hr:balance:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-type/{id}' AS resource_key, 'sys:oa:hr:leave-type:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/hr/leave-type/{id}/toggle' AS resource_key, 'sys:oa:hr:leave-type:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/leave/{id}' AS resource_key, 'sys:oa:leave:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/leave/{id}/status' AS resource_key, 'sys:oa:leave:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/rooms/{id}' AS resource_key, 'sys:oa:meeting:room:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}' AS resource_key, 'sys:oa:meeting:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/minute' AS resource_key, 'sys:oa:meeting:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/participants/{userId}/status' AS resource_key, 'sys:oa:meeting:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/meeting/{id}/status' AS resource_key, 'sys:oa:meeting:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}' AS resource_key, 'sys:oa:notice:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/publish' AS resource_key, 'sys:oa:notice:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/read' AS resource_key, 'sys:oa:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/notice/{id}/withdraw' AS resource_key, 'sys:oa:notice:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/overtime/{id}' AS resource_key, 'sys:oa:overtime:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/overtime/{id}/status' AS resource_key, 'sys:oa:overtime:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}' AS resource_key, 'sys:oa:poll:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}/close' AS resource_key, 'sys:oa:poll:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/poll/{id}/publish' AS resource_key, 'sys:oa:poll:add' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/purchase/{id}' AS resource_key, 'sys:oa:purchase:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/purchase/{id}/status' AS resource_key, 'sys:oa:purchase:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/seal/{id}' AS resource_key, 'sys:oa:seal:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/seal/{id}/status' AS resource_key, 'sys:oa:seal:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/suggestion/{id}/close' AS resource_key, 'sys:oa:suggestion:reply' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/task/{id}' AS resource_key, 'sys:oa:task:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/task/{id}/status' AS resource_key, 'sys:oa:task:manage' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/trip/{id}' AS resource_key, 'sys:oa:trip:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/trip/{id}/status' AS resource_key, 'sys:oa:trip:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/bookings/{id}' AS resource_key, 'sys:oa:vehicle:booking:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/bookings/{id}/status' AS resource_key, 'sys:oa:vehicle:booking:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/drivers/{id}' AS resource_key, 'sys:oa:vehicle:edit' AS perm_code
        UNION ALL
        SELECT 'whale-oa:PUT:/oa/v1/vehicle/{id}' AS resource_key, 'sys:oa:vehicle:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/acl/{id}' AS resource_key, 'sys:pdm:doc:acl:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/bom/{id}' AS resource_key, 'sys:pdm:bom:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/bom/{id}/lines/{lineId}' AS resource_key, 'sys:pdm:bom:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/notice/{id}' AS resource_key, 'sys:pdm:change:notice:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/order/{id}' AS resource_key, 'sys:pdm:change:order:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/order/{id}/tasks/{taskId}' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/change/request/{id}' AS resource_key, 'sys:pdm:change:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/collab/deliverable/{id}' AS resource_key, 'sys:pdm:collab:deliverable:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/collab/review/{id}' AS resource_key, 'sys:pdm:collab:review:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/document/{id}' AS resource_key, 'sys:pdm:doc:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/folder/{id}' AS resource_key, 'sys:pdm:folder:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/part/category/{id}' AS resource_key, 'sys:pdm:part:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/part/{id}' AS resource_key, 'sys:pdm:part:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}' AS resource_key, 'sys:pdm:process:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/sop/{sopId}' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/steps/{stepId}' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/process/route/{id}/toolings/{toolingId}' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:DELETE:/pdm/v1/product/{id}' AS resource_key, 'sys:pdm:product:delete' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/acl' AS resource_key, 'sys:pdm:doc:acl:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/diff' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/diff/tasks/{id}' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/page' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{bomNo}/releases' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{id}' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/bom/{id}/export' AS resource_key, 'sys:pdm:bom:export' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/page' AS resource_key, 'sys:pdm:change:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/{id}' AS resource_key, 'sys:pdm:change:notice:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/notice/{id}/notify-logs' AS resource_key, 'sys:pdm:change:notice:log' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/order/page' AS resource_key, 'sys:pdm:change:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/order/{id}' AS resource_key, 'sys:pdm:change:order:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/request/page' AS resource_key, 'sys:pdm:change:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/request/{id}' AS resource_key, 'sys:pdm:change:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/trace/page' AS resource_key, 'sys:pdm:change:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/change/trace/timeline' AS resource_key, 'sys:pdm:change:trace:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/deliverable/page' AS resource_key, 'sys:pdm:collab:deliverable:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/preview/page' AS resource_key, 'sys:pdm:collab:preview:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/preview/{jobId}/content' AS resource_key, 'sys:pdm:collab:preview:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/review/page' AS resource_key, 'sys:pdm:collab:review:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/collab/review/{id}' AS resource_key, 'sys:pdm:collab:review:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/export' AS resource_key, 'sys:pdm:doc:export' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/page' AS resource_key, 'sys:pdm:doc:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}' AS resource_key, 'sys:pdm:doc:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}/versions' AS resource_key, 'sys:pdm:doc:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/document/{id}/versions/{versionId}/content' AS resource_key, 'sys:pdm:doc:download' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/folder/tree' AS resource_key, 'sys:pdm:doc:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/folder/{id}' AS resource_key, 'sys:pdm:doc:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/integration/reconcile/page' AS resource_key, 'sys:pdm:int:reconcile:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/integration/sync/page' AS resource_key, 'sys:pdm:int:sync:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/category/tree' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/category/{id}' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/dedup/candidates' AS resource_key, 'sys:pdm:part:dedup:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/page' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}/erp-stock' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/part/{id}/where-used' AS resource_key, 'sys:pdm:part:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/process/route/page' AS resource_key, 'sys:pdm:process:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/process/route/{id}' AS resource_key, 'sys:pdm:process:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/product/page' AS resource_key, 'sys:pdm:product:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:GET:/pdm/v1/product/{id}' AS resource_key, 'sys:pdm:product:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom' AS resource_key, 'sys:pdm:bom:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/diff/tasks' AS resource_key, 'sys:pdm:bom:list' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/derive' AS resource_key, 'sys:pdm:bom:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/lines' AS resource_key, 'sys:pdm:bom:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/bom/{id}/release' AS resource_key, 'sys:pdm:bom:release' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice' AS resource_key, 'sys:pdm:change:notice:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/cancel' AS resource_key, 'sys:pdm:change:notice:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/close' AS resource_key, 'sys:pdm:change:notice:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/effective' AS resource_key, 'sys:pdm:change:notice:effective' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/notify' AS resource_key, 'sys:pdm:change:notice:notify' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/notice/{id}/retry-notify' AS resource_key, 'sys:pdm:change:notice:notify' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order' AS resource_key, 'sys:pdm:change:order:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/approve' AS resource_key, 'sys:pdm:change:order:approve' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/assess' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/cancel' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/close' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/complete' AS resource_key, 'sys:pdm:change:order:execute' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/execute' AS resource_key, 'sys:pdm:change:order:execute' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/reject' AS resource_key, 'sys:pdm:change:order:approve' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/submit' AS resource_key, 'sys:pdm:change:order:submit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/tasks' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/order/{id}/tasks/{taskId}/complete' AS resource_key, 'sys:pdm:change:order:execute' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request' AS resource_key, 'sys:pdm:change:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/approve' AS resource_key, 'sys:pdm:change:approve' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/close' AS resource_key, 'sys:pdm:change:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/reject' AS resource_key, 'sys:pdm:change:approve' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/change/request/{id}/submit' AS resource_key, 'sys:pdm:change:submit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/deliverable' AS resource_key, 'sys:pdm:collab:deliverable:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/preview/{documentId}/versions/{versionId}' AS resource_key, 'sys:pdm:collab:preview:create' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/preview/{jobId}/retry' AS resource_key, 'sys:pdm:collab:preview:retry' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/review' AS resource_key, 'sys:pdm:collab:review:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/collab/review/{id}/close' AS resource_key, 'sys:pdm:collab:review:close' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document' AS resource_key, 'sys:pdm:doc:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/checkin' AS resource_key, 'sys:pdm:doc:version' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/checkout' AS resource_key, 'sys:pdm:doc:checkout' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions' AS resource_key, 'sys:pdm:doc:version' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/download-ticket' AS resource_key, 'sys:pdm:doc:download' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/release' AS resource_key, 'sys:pdm:doc:release' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/document/{id}/versions/{versionId}/rollback' AS resource_key, 'sys:pdm:doc:rollback' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/folder' AS resource_key, 'sys:pdm:folder:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/cad/checkin' AS resource_key, 'sys:pdm:int:cad:checkin' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/cad/ebom-import' AS resource_key, 'sys:pdm:int:cad:import' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/erp/part/{partId}/sync' AS resource_key, 'sys:pdm:int:erp:sync' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/bom/run' AS resource_key, 'sys:pdm:int:reconcile:bom' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/bom/{bomNo}/versions/{versionNo}/notify' AS resource_key, 'sys:pdm:int:reconcile:bom' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/oa/run' AS resource_key, 'sys:pdm:int:reconcile:bom' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/oa/{bizType}/{bizId}/compensate' AS resource_key, 'sys:pdm:int:oa:compensate' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/route/run' AS resource_key, 'sys:pdm:int:reconcile:bom' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/reconcile/route/{routeId}/repush' AS resource_key, 'sys:pdm:int:reconcile:bom' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/integration/sync/{id}/retry' AS resource_key, 'sys:pdm:int:sync:retry' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part' AS resource_key, 'sys:pdm:part:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part/category' AS resource_key, 'sys:pdm:part:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/part/merge' AS resource_key, 'sys:pdm:part:merge' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route' AS resource_key, 'sys:pdm:process:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/publish/retry' AS resource_key, 'sys:pdm:process:publish' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/release' AS resource_key, 'sys:pdm:process:release' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/sop' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/steps' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/toolings' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/process/route/{id}/withdraw' AS resource_key, 'sys:pdm:process:withdraw' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:POST:/pdm/v1/product' AS resource_key, 'sys:pdm:product:add' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/acl' AS resource_key, 'sys:pdm:doc:acl:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/bom/{id}/lines/{lineId}' AS resource_key, 'sys:pdm:bom:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/notice/{id}' AS resource_key, 'sys:pdm:change:notice:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/order/{id}' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/order/{id}/tasks/{taskId}' AS resource_key, 'sys:pdm:change:order:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/change/request/{id}' AS resource_key, 'sys:pdm:change:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/collab/review/{id}' AS resource_key, 'sys:pdm:collab:review:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/document/{id}' AS resource_key, 'sys:pdm:doc:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/folder/{id}' AS resource_key, 'sys:pdm:folder:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/part/category/{id}' AS resource_key, 'sys:pdm:part:category:manage' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/part/{id}' AS resource_key, 'sys:pdm:part:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/process/route/{id}' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/process/route/{id}/steps/{stepId}' AS resource_key, 'sys:pdm:process:edit' AS perm_code
        UNION ALL
        SELECT 'whale-pdm:PUT:/pdm/v1/product/{id}' AS resource_key, 'sys:pdm:product:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/data/{id}' AS resource_key, 'sys:form:data:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/definition/{id}' AS resource_key, 'sys:form:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/table-definition/{id}' AS resource_key, 'sys:form:table:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:DELETE:/form/v1/table-definition/{id}/tables/{registryId}/archive' AS resource_key, 'sys:form:table:publish' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/attachment-refs' AS resource_key, 'sys:form:data:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/export' AS resource_key, 'sys:form:data:export' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/import/template' AS resource_key, 'sys:form:data:import' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/page' AS resource_key, 'sys:form:data:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/reconcile/diffs' AS resource_key, 'sys:form:data:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/{id}' AS resource_key, 'sys:form:data:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/data/{id}/history' AS resource_key, 'sys:form:data:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/page' AS resource_key, 'sys:form:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}' AS resource_key, 'sys:form:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}/tables' AS resource_key, 'sys:form:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/definition/{id}/versions' AS resource_key, 'sys:form:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/page' AS resource_key, 'sys:form:table:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/tables/{registryId}/drift' AS resource_key, 'sys:form:table:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/{id}' AS resource_key, 'sys:form:table:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:GET:/form/v1/table-definition/{id}/tables' AS resource_key, 'sys:form:table:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data' AS resource_key, 'sys:form:data:submit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/import' AS resource_key, 'sys:form:data:import' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/reconcile/diffs/{id}/repair' AS resource_key, 'sys:form:data:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/reconcile/run' AS resource_key, 'sys:form:data:reconcile' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/data/{id}/approval' AS resource_key, 'sys:form:data:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition' AS resource_key, 'sys:form:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/copy' AS resource_key, 'sys:form:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/publish' AS resource_key, 'sys:form:publish' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/definition/{id}/rollback/{targetVersion}' AS resource_key, 'sys:form:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition' AS resource_key, 'sys:form:table:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition/{id}/publish' AS resource_key, 'sys:form:table:publish' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:POST:/form/v1/table-definition/{id}/tables/{registryId}/archive' AS resource_key, 'sys:form:table:publish' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/data/{id}' AS resource_key, 'sys:form:data:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/definition/{id}' AS resource_key, 'sys:form:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-form:PUT:/form/v1/table-definition/{id}' AS resource_key, 'sys:form:table:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:DELETE:/workflow/v1/definition/{id}' AS resource_key, 'sys:workflow:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/page' AS resource_key, 'sys:workflow:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/{id}' AS resource_key, 'sys:workflow:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/definition/{id}/versions' AS resource_key, 'sys:workflow:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/instance/page' AS resource_key, 'sys:workflow:instance:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/instance/{id}' AS resource_key, 'sys:workflow:instance:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/model/definition/{id}/bpmn' AS resource_key, 'sys:workflow:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/task/page' AS resource_key, 'sys:workflow:task:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:GET:/workflow/v1/task/{id}/reject-options' AS resource_key, 'sys:workflow:task:approve' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition' AS resource_key, 'sys:workflow:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition/{id}/migrate' AS resource_key, 'sys:workflow:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/definition/{id}/publish' AS resource_key, 'sys:workflow:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/instance' AS resource_key, 'sys:workflow:instance:start' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/instance/{id}/cancel' AS resource_key, 'sys:workflow:instance:cancel' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/bpmn' AS resource_key, 'sys:workflow:definition:bpmnimport' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/simulate' AS resource_key, 'sys:workflow:definition:validate' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/model/definition/validate' AS resource_key, 'sys:workflow:definition:validate' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/add-sign' AS resource_key, 'sys:workflow:task:addsign' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/approve' AS resource_key, 'sys:workflow:task:approve' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/reject' AS resource_key, 'sys:workflow:task:approve' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:POST:/workflow/v1/task/{id}/rollback' AS resource_key, 'sys:workflow:task:rollback' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/definition/{id}' AS resource_key, 'sys:workflow:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/delegate' AS resource_key, 'sys:workflow:task:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/resolve' AS resource_key, 'sys:workflow:task:delegate' AS perm_code
        UNION ALL
        SELECT 'whale-service-workflow:PUT:/workflow/v1/task/{id}/transfer' AS resource_key, 'sys:workflow:task:transfer' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
