-- ---------------------------------------------------------------------
-- V12 LMS / PARTY 通知模板（10 个场景 × 中英各一份）
--
-- 背景：2026-11-29 实机跑 lms 报名链路时发现「服务名修好了、模板却没有」——
-- lms 成功请求到 /message/v1/internal/send，但 message 侧回
-- 「消息模板不存在: LMS_ENROLL（语言 zh-CN）」，每条通知都落 FAILED。
-- MessageSendServiceImpl 对 templateCode 是**必填**（templateLookup.require），
-- 而 lr_notify_log 里只留 WARN、主流程不回滚，所以这个缺口从没被冒烟抓到。
--
-- 对账结果：库里只有 SYSTEM_NOTICE / MALL_ORDER_PAID 四条，
-- lms 的 4 个场景（NotifyScene）与 party 的 6 个场景（含工会）**一个都没有**。
--
-- 为什么用 Flyway 而不是像 5.86 那样放一个手工脚本：`migration-5.86-oa-m0-notify.sql`
-- 这类脚本要求人工执行，本机库里 OA 的 6 条模板至今都没有（同一个坑）。
-- 迁移会在服务启动时自动应用，不依赖记忆。
--
-- 文案口径：lms / party 发送时都显式带 title + content（请求优先于模板），
-- 模板正文只是「调用方没有自带文案」时的兜底，因此不写占位符，
-- 避免 payload 缺键时把 ${xxx} 原样发给用户。
--
-- 语言：V10 起模板按 locale 取（显式 > 用户 ui.locale > zh-CN，缺译文回落中文），
-- 故每个场景中英各一条。
-- ---------------------------------------------------------------------

-- 1. LMS_ENROLL 报名成功通知
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000301, 1, 'LMS_ENROLL', '报名成功通知', 'zh-CN',
       '报名成功通知', '您已成功报名课程，请登录平台在「我的学习」中查看。', 1,
       'LMS 报名成功通知（lms NotifyScene.ENROLL）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000301
                     OR (tenant_id = 1 AND template_code = 'LMS_ENROLL' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000302, 1, 'LMS_ENROLL', 'Enrollment confirmed', 'en-US',
       'Enrollment confirmed', 'You have enrolled successfully. Open My Learning on the platform to start.', 1,
       'LMS enrollment notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000302
                     OR (tenant_id = 1 AND template_code = 'LMS_ENROLL' AND locale = 'en-US'));

-- 2. LMS_CLASS_START 开班提醒
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000303, 1, 'LMS_CLASS_START', '开班提醒', 'zh-CN',
       '开班提醒', '您报名的培训班即将开班，请按通知时间参加。', 1,
       'LMS 开班提醒（lms NotifyScene.CLASS_START）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000303
                     OR (tenant_id = 1 AND template_code = 'LMS_CLASS_START' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000304, 1, 'LMS_CLASS_START', 'Class starting soon', 'en-US',
       'Class starting soon', 'Your training class is about to start. Please attend as scheduled.', 1,
       'LMS class start reminder (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000304
                     OR (tenant_id = 1 AND template_code = 'LMS_CLASS_START' AND locale = 'en-US'));

-- 3. LMS_URGE 学习催办
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000305, 1, 'LMS_URGE', '学习催办', 'zh-CN',
       '学习催办', '您有课程学习进度滞后，请及时完成学习。', 1,
       'LMS 学习催办（lms NotifyScene.URGE）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000305
                     OR (tenant_id = 1 AND template_code = 'LMS_URGE' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000306, 1, 'LMS_URGE', 'Learning reminder', 'en-US',
       'Learning reminder', 'Your learning progress is behind schedule. Please complete it soon.', 1,
       'LMS learning urge notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000306
                     OR (tenant_id = 1 AND template_code = 'LMS_URGE' AND locale = 'en-US'));

-- 4. LMS_CERT_ISSUE 证书发放通知
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000307, 1, 'LMS_CERT_ISSUE', '证书发放通知', 'zh-CN',
       '证书发放通知', '您的证书已发放，可在平台查看并下载。', 1,
       'LMS 证书发放（lms NotifyScene.CERT_ISSUE）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000307
                     OR (tenant_id = 1 AND template_code = 'LMS_CERT_ISSUE' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000308, 1, 'LMS_CERT_ISSUE', 'Certificate issued', 'en-US',
       'Certificate issued', 'Your certificate has been issued. View and download it on the platform.', 1,
       'LMS certificate issue notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000308
                     OR (tenant_id = 1 AND template_code = 'LMS_CERT_ISSUE' AND locale = 'en-US'));

-- 5. PARTY_PROBATION 预备党员转正提醒
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000309, 1, 'PARTY_PROBATION', '预备党员转正提醒', 'zh-CN',
       '预备党员转正提醒', '您的预备期即将届满，请及时提交转正申请。', 1,
       'party 预备期转正提醒（party NotifyScene.PARTY_PROBATION）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000309
                     OR (tenant_id = 1 AND template_code = 'PARTY_PROBATION' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000310, 1, 'PARTY_PROBATION', 'Probation period ending', 'en-US',
       'Probation period ending', 'Your probation period is ending. Please submit the conversion application in time.', 1,
       'Party probation reminder (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000310
                     OR (tenant_id = 1 AND template_code = 'PARTY_PROBATION' AND locale = 'en-US'));

-- 6. PARTY_FEE 党费缴纳提醒
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000311, 1, 'PARTY_FEE', '党费缴纳提醒', 'zh-CN',
       '党费缴纳提醒', '请及时缴纳本季度党费。', 1,
       'party 党费提醒（party NotifyScene.PARTY_FEE）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000311
                     OR (tenant_id = 1 AND template_code = 'PARTY_FEE' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000312, 1, 'PARTY_FEE', 'Party dues reminder', 'en-US',
       'Party dues reminder', 'Please pay your party dues for this quarter on time.', 1,
       'Party dues reminder (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000312
                     OR (tenant_id = 1 AND template_code = 'PARTY_FEE' AND locale = 'en-US'));

-- 7. PARTY_ACTIVITY 组织生活通知
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000313, 1, 'PARTY_ACTIVITY', '组织生活通知', 'zh-CN',
       '组织生活通知', '支部组织生活安排已发布，请按时参加。', 1,
       'party 组织生活通知（party NotifyScene.PARTY_ACTIVITY）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000313
                     OR (tenant_id = 1 AND template_code = 'PARTY_ACTIVITY' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000314, 1, 'PARTY_ACTIVITY', 'Party branch activity', 'en-US',
       'Party branch activity', 'The branch activity schedule has been published. Please attend on time.', 1,
       'Party branch activity notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000314
                     OR (tenant_id = 1 AND template_code = 'PARTY_ACTIVITY' AND locale = 'en-US'));

-- 8. PARTY_BRANCH_TERM 支部换届提醒
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000315, 1, 'PARTY_BRANCH_TERM', '支部换届提醒', 'zh-CN',
       '支部换届提醒', '支部换届工作已启动，请关注后续安排。', 1,
       'party 支部换届提醒（party NotifyScene.PARTY_BRANCH_TERM）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000315
                     OR (tenant_id = 1 AND template_code = 'PARTY_BRANCH_TERM' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000316, 1, 'PARTY_BRANCH_TERM', 'Branch re-election', 'en-US',
       'Branch re-election', 'The branch re-election process has started. Please follow the upcoming arrangements.', 1,
       'Party branch term reminder (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000316
                     OR (tenant_id = 1 AND template_code = 'PARTY_BRANCH_TERM' AND locale = 'en-US'));

-- 9. UNION_ACTIVITY 工会活动通知
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000317, 1, 'UNION_ACTIVITY', '工会活动通知', 'zh-CN',
       '工会活动通知', '工会活动已发布，欢迎报名参加。', 1,
       'party 工会活动通知（party NotifyScene.UNION_ACTIVITY）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000317
                     OR (tenant_id = 1 AND template_code = 'UNION_ACTIVITY' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000318, 1, 'UNION_ACTIVITY', 'Union activity', 'en-US',
       'Union activity', 'A union activity has been published. You are welcome to sign up.', 1,
       'Union activity notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000318
                     OR (tenant_id = 1 AND template_code = 'UNION_ACTIVITY' AND locale = 'en-US'));

-- 10. UNION_PROPOSAL_FEEDBACK 提案反馈通知
INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000319, 1, 'UNION_PROPOSAL_FEEDBACK', '提案反馈通知', 'zh-CN',
       '提案反馈通知', '您的提案已有反馈，请登录平台查看。', 1,
       'party 工会提案反馈（party NotifyScene.UNION_PROPOSAL_FEEDBACK）'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000319
                     OR (tenant_id = 1 AND template_code = 'UNION_PROPOSAL_FEEDBACK' AND locale = 'zh-CN'));

INSERT IGNORE INTO msg_template (id, tenant_id, template_code, template_name, locale,
                                 title_template, content_template, status, remark)
SELECT 900000000000000320, 1, 'UNION_PROPOSAL_FEEDBACK', 'Proposal feedback', 'en-US',
       'Proposal feedback', 'Your proposal has received feedback. Please check it on the platform.', 1,
       'Union proposal feedback notice (en)'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM msg_template
                  WHERE id = 900000000000000320
                     OR (tenant_id = 1 AND template_code = 'UNION_PROPOSAL_FEEDBACK' AND locale = 'en-US'));
