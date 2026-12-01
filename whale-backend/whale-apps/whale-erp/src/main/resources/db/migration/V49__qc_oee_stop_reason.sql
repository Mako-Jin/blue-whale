-- =====================================================================
-- BlueWhale ERP - V49 M5 设备增强：OEE 停机原因分类
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.8
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 不重建表，历史记录停机分类/原因为空表示未登记；
--            3) 停机分类取值由应用层校验，库内不建 CHECK 约束。
-- 说明     : stop_category 为停机分类（EQUIPMENT/MATERIAL/CHANGEOVER/QUALITY/OTHER）；
--            stop_reason 为停机原因自由文本，便于追溯停机来源。
-- =====================================================================

ALTER TABLE erp_qc_oee_record
    ADD COLUMN stop_category VARCHAR(32) DEFAULT NULL COMMENT '停机分类：EQUIPMENT/MATERIAL/CHANGEOVER/QUALITY/OTHER',
    ADD COLUMN stop_reason VARCHAR(255) DEFAULT NULL COMMENT '停机原因说明';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_oee_record LIKE 'stop%';
-- =====================================================================
