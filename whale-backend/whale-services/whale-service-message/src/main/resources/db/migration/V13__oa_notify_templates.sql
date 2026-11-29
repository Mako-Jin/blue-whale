-- ---------------------------------------------------------------------
-- V13 OA 通知模板（6 个场景 × 中英各一份）
--
-- 背景：2026-11-29 起 oa 实跑，直调 /message/v1/internal/send 带
-- OA_APPROVAL_TODO/RESULT/CC/URGE 与 OA_TRIP_REPORT_REMINDER，五个一律回
-- 「消息模板不存在: xxx（语言 zh-CN）」。库里只有 V12 的 lms/party 与
-- SYSTEM_NOTICE / MALL_ORDER_PAID。
--
-- 为什么这次不再用 5.86 那种手工脚本：
-- `migration-5.86-oa-m0-notify.sql` 与 `migration-5.86-oa-m1b-trip-reminder.sql`
-- 都放在 db/ 根目录（不在 db/migration/ 下），Flyway 不认，也没有任何部署流程读它们。
-- 更隐蔽的是 `MessageFlywayMigrationScriptTest` 只断言「脚本里有没有这个模板码」，
-- 所以测试一直绿、库里一直空 —— 有测试、没人执行。本迁移接管这两个脚本的内容，
-- 原脚本保留（测试仍断言其内容），并在头部标注已由本迁移接管。
--
-- 与 V12 的差别：lms/party 发送时自带 title + content（请求优先于模板），
-- 所以 V12 的正文不写占位符；OA 反过来 —— ApprovalNotificationAppServiceImpl
-- 只传模板变量（applicant/title/nodeName/result/comment/urger/businessUrl 等），
-- 标题与正文完全由模板渲染，因此这里必须保留 ${} 占位符，且键名与
-- ApprovalNotificationAppServiceImpl.send(...) 的 payload 逐一对齐。
--
-- 语言：V10 起模板按 locale 取（显式 > 用户 ui.locale > zh-CN，缺译文回落中文），
-- 故每个场景中英各一条。
-- ---------------------------------------------------------------------

-- 1. OA_APPROVAL_TODO 审批待办
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000241, 1, 'OA_APPROVAL_TODO', '审批待办', 'zh-CN',
       '${applicant}提交的${title}待您审批',
       '申请人：${applicant}\n审批事项：${title}\n当前节点：${nodeName}\n处理入口：${businessUrl}', 1,
       'M0-6 种子（V13 接管）：OA 审批待办通知'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000241
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_TODO' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000242, 1, 'OA_APPROVAL_TODO', 'Approval pending', 'en-US',
       '${title} submitted by ${applicant} awaits your approval',
       'Applicant: ${applicant}\nItem: ${title}\nCurrent node: ${nodeName}\nOpen: ${businessUrl}', 1,
       'OA approval todo notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000242
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_TODO' AND locale = 'en-US'));

-- 2. OA_APPROVAL_RESULT 审批结果
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000243, 1, 'OA_APPROVAL_RESULT', '审批结果', 'zh-CN',
       '您的${title}已${result}',
       '审批事项：${title}\n审批结果：${result}\n审批意见：${comment}\n查看详情：${businessUrl}', 1,
       'M0-6 种子（V13 接管）：OA 审批结果通知'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000243
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_RESULT' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000244, 1, 'OA_APPROVAL_RESULT', 'Approval result', 'en-US',
       'Your ${title} has been ${result}',
       'Item: ${title}\nResult: ${result}\nComment: ${comment}\nDetails: ${businessUrl}', 1,
       'OA approval result notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000244
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_RESULT' AND locale = 'en-US'));

-- 3. OA_APPROVAL_CC 审批抄送
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000245, 1, 'OA_APPROVAL_CC', '审批抄送', 'zh-CN',
       '${applicant}的${title}已抄送给您',
       '申请人：${applicant}\n审批事项：${title}\n查看详情：${businessUrl}', 1,
       'M0-6 种子（V13 接管）：OA 审批抄送通知'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000245
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_CC' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000246, 1, 'OA_APPROVAL_CC', 'Approval CC', 'en-US',
       'You have been CC''d on ${title} from ${applicant}',
       'Applicant: ${applicant}\nItem: ${title}\nDetails: ${businessUrl}', 1,
       'OA approval CC notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000246
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_CC' AND locale = 'en-US'));

-- 4. OA_APPROVAL_URGE 审批催办
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000247, 1, 'OA_APPROVAL_URGE', '审批催办', 'zh-CN',
       '您有一条待审批被催办：${title}',
       '审批事项：${title}\n催办人：${urger}\n催办说明：${comment}\n处理入口：${businessUrl}', 1,
       'M0-6 种子（V13 接管）：OA 审批催办通知'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000247
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_URGE' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000248, 1, 'OA_APPROVAL_URGE', 'Approval reminder', 'en-US',
       'You have a pending approval that was urged: ${title}',
       'Item: ${title}\nUrged by: ${urger}\nMessage: ${comment}\nOpen: ${businessUrl}', 1,
       'OA approval urge notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000248
                     OR (tenant_id = 1 AND template_code = 'OA_APPROVAL_URGE' AND locale = 'en-US'));

-- 5. OA_LEAVE_BALANCE 假期额度提醒
--    注：当前主代码未引用该编码（5.86 手工脚本里就有，为保持既有种子语义一并接管）。
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000249, 1, 'OA_LEAVE_BALANCE', '假期额度提醒', 'zh-CN',
       '假期额度提醒：${leaveType}',
       '假期类型：${leaveType}\n当前额度：${balance}\n变动说明：${action}', 1,
       'M0-6 种子（V13 接管）：OA 假期额度提醒'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000249
                     OR (tenant_id = 1 AND template_code = 'OA_LEAVE_BALANCE' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000250, 1, 'OA_LEAVE_BALANCE', 'Leave balance', 'en-US',
       'Leave balance update: ${leaveType}',
       'Leave type: ${leaveType}\nCurrent balance: ${balance}\nChange: ${action}', 1,
       'OA leave balance notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000250
                     OR (tenant_id = 1 AND template_code = 'OA_LEAVE_BALANCE' AND locale = 'en-US'));

-- 6. OA_TRIP_REPORT_REMINDER 出差报告未交提醒
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000251, 1, 'OA_TRIP_REPORT_REMINDER', '出差报告未交提醒', 'zh-CN',
       '${destination}出差报告提交提醒',
       '申请人：${applicant}\n出差目的地：${destination}\n出差结束日期：${endDate}\n报告状态：待提交\n提交入口：${businessUrl}', 1,
       'M1B-2b 种子（V13 接管）：OA 出差报告未交提醒'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000251
                     OR (tenant_id = 1 AND template_code = 'OA_TRIP_REPORT_REMINDER' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000252, 1, 'OA_TRIP_REPORT_REMINDER', 'Trip report reminder', 'en-US',
       'Trip report reminder for ${destination}',
       'Applicant: ${applicant}\nDestination: ${destination}\nTrip end date: ${endDate}\nReport status: not submitted\nSubmit at: ${businessUrl}', 1,
       'OA trip report reminder (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000252
                     OR (tenant_id = 1 AND template_code = 'OA_TRIP_REPORT_REMINDER' AND locale = 'en-US'));
