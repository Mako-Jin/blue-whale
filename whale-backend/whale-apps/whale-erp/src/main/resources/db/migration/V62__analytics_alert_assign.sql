-- =====================================================================
-- BlueWhale ERP - V62 M6 预警增强：事件指派
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.13
-- 规则     : 1) ALTER TABLE ADD COLUMN，仅追加列；
--            2) 已关闭事件不允许指派，由领域层校验；
--            3) 历史数据默认空字符串（视为未指派）。
-- =====================================================================

ALTER TABLE erp_bi_alert_event
    ADD COLUMN assignee VARCHAR(64) NOT NULL DEFAULT '' COMMENT '负责人' AFTER suggestion,
    ADD COLUMN assigned_by VARCHAR(64) NOT NULL DEFAULT '' COMMENT '指派人' AFTER assignee,
    ADD COLUMN assigned_at DATETIME DEFAULT NULL COMMENT '指派时间' AFTER assigned_by;

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_bi_alert_event;
-- =====================================================================
