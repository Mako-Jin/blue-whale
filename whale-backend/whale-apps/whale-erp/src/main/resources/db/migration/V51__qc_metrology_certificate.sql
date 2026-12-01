-- =====================================================================
-- BlueWhale ERP - V51 M5 计量增强：校准机构与证书附件
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.10
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 不重建表，历史量具两列均为空表示未登记；
--            3) 列内容由应用层自由文本维护，库内不建约束。
-- 说明     : calibration_org 为校准机构名称；certificate_url 为校准证书附件地址。
-- =====================================================================

ALTER TABLE erp_qc_measuring_tool
    ADD COLUMN calibration_org VARCHAR(128) DEFAULT NULL COMMENT '校准机构',
    ADD COLUMN certificate_url VARCHAR(512) DEFAULT NULL COMMENT '证书附件地址';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_measuring_tool LIKE '%calibration%';
-- =====================================================================
