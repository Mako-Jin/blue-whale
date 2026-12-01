-- =====================================================================
-- BlueWhale ERP - V56 M5 设备增强：OEE 产线维度
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.18
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.4
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) production_line 为空表示未登记，兼容历史记录；
--            3) 唯一键仍为「设备编码 + 统计日期」，库内不新增约束。
-- =====================================================================

ALTER TABLE erp_qc_oee_record
    ADD COLUMN production_line VARCHAR(64) DEFAULT NULL COMMENT '产线';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_oee_record LIKE 'production_line';
-- =====================================================================
