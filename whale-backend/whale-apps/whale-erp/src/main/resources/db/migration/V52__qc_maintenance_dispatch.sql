-- =====================================================================
-- BlueWhale ERP - V52 M5 设备增强：保养工单派工与维修工时
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.12
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) assignee 为空表示未派工；labor_hours 默认 0 兼容历史工单；
--            3) 工时由应用层保证非负且最多两位小数，库内不建约束。
-- =====================================================================

ALTER TABLE erp_qc_maintenance_order
    ADD COLUMN assignee VARCHAR(64) DEFAULT NULL COMMENT '维修人',
    ADD COLUMN labor_hours DECIMAL(10,2) NOT NULL DEFAULT 0 COMMENT '维修工时(小时)';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_maintenance_order LIKE '%labor%';
-- =====================================================================
