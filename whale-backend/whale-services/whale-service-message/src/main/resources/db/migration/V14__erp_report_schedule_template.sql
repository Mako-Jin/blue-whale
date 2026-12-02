-- ---------------------------------------------------------------------
-- V14 ERP 报表计划执行通知模板（ERP_REPORT_SCHEDULE_RUN）
--
-- 背景：ERP 报表计划已有本地调度器（§16.16），但执行后不推送任何通知；
-- 2026-12-02 接入 whale-message 后，计划按渠道 INTERNAL/EMAIL/MESSAGE 发送。
--
-- 发送方：whale-erp 的 ReportNotificationClient，在计划执行（手动或调度）
-- 事务提交后调用 POST /message/v1/internal/send；幂等键为
-- erp-report-schedule:<scheduleNo>:<yyyyMMddHHmmss>。
--
-- 变量：${scheduleNo} 计划编号；${scheduleName} 计划名称；
--       ${reportNo} 报表编号；${reportName} 报表名称；${runTime} 执行时间
-- 语法：TemplateRenderer 的 ${key}，由请求 payload 提供；未知占位符原样保留。
--
-- 语言：站内信按接收者语言渲染（V10 口径：显式 > 用户 ui.locale > zh-CN），
-- 因此必须中英各一份，缺英文时回落中文。
-- ---------------------------------------------------------------------
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000261, 1, 'ERP_REPORT_SCHEDULE_RUN', '报表计划已执行', 'zh-CN',
       '报表计划已执行：${scheduleName}',
       '计划编号：${scheduleNo}
报表：${reportName}（${reportNo}）
执行时间：${runTime}
请登录 ERP 报表中心查看结果。', 1,
       'ERP 报表计划执行通知：变量 scheduleNo / scheduleName / reportNo / reportName / runTime'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000261
                     OR (tenant_id = 1 AND template_code = 'ERP_REPORT_SCHEDULE_RUN' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000262, 1, 'ERP_REPORT_SCHEDULE_RUN', 'Report schedule executed', 'en-US',
       'Report schedule executed: ${scheduleName}',
       'Schedule: ${scheduleNo}
Report: ${reportName} (${reportNo})
Executed at: ${runTime}
Open the ERP report center to view the result.', 1,
       'ERP report schedule notification (en): vars scheduleNo / scheduleName / reportNo / reportName / runTime'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000262
                     OR (tenant_id = 1 AND template_code = 'ERP_REPORT_SCHEDULE_RUN' AND locale = 'en-US'));
