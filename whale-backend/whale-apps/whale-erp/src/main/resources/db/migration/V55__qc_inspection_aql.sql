-- =====================================================================
-- BlueWhale ERP - V55 M5 质量增强：检验单 AQL 抽样方案
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.17
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.4
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 未填写 AQL 时四列为空，兼容历史记录；
--            3) AQL 水平取值与应用层计算口径由应用层校验，库内不建约束。
-- =====================================================================

ALTER TABLE erp_qc_inspection_order
    ADD COLUMN aql_level DECIMAL(5, 2) DEFAULT NULL COMMENT 'AQL 抽样水平(%)',
    ADD COLUMN sample_size INT DEFAULT NULL COMMENT '抽样数量',
    ADD COLUMN accept_number INT DEFAULT NULL COMMENT '接收数 Ac',
    ADD COLUMN reject_number INT DEFAULT NULL COMMENT '拒收数 Re';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_inspection_order LIKE 'aql_level';
-- =====================================================================
