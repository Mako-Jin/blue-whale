-- =====================================================================
-- BlueWhale ERP - V66 报表计划通知任务拼音检索列（M6：通知运维检索增强）
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.24
-- 规则     : 1) 一次性 ALTER 新增 3 列（Flyway 保证只执行一次）；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 列内容 = 无声调全拼（空格分隔）+ 首字母串，供拼音/首字母 LIKE 检索；
--            4) 存量任务该列为 NULL，需重新生成或由后续回填脚本补齐。
-- =====================================================================

ALTER TABLE erp_bi_report_notify_task
    ADD COLUMN schedule_name_pinyin VARCHAR(1000) DEFAULT NULL COMMENT '计划名称检索串（全拼+首字母）' AFTER schedule_name,
    ADD COLUMN report_name_pinyin   VARCHAR(1000) DEFAULT NULL COMMENT '报表名称检索串（全拼+首字母）' AFTER report_name,
    ADD COLUMN recipients_pinyin    VARCHAR(1000) DEFAULT NULL COMMENT '接收人检索串（全拼+首字母）' AFTER recipients;

-- =====================================================================
-- 完成。校验建议：
--   SHOW COLUMNS FROM erp_bi_report_notify_task LIKE '%pinyin';
-- =====================================================================
