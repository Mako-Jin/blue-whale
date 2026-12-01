-- =====================================================================
-- BlueWhale ERP - V53 M5 质量增强：不合格品 8D 原因分析与 CAPA
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.15
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 四列均可空，兼容历史不合格品单；
--            3) 关闭前根因与纠正措施必填由应用层保证，库内不建约束。
-- =====================================================================

ALTER TABLE erp_qc_ncr
    ADD COLUMN root_cause VARCHAR(500) DEFAULT NULL COMMENT '根本原因(8D)',
    ADD COLUMN responsibility VARCHAR(128) DEFAULT NULL COMMENT '责任部门/责任人',
    ADD COLUMN corrective_action VARCHAR(500) DEFAULT NULL COMMENT '纠正措施(CAPA)',
    ADD COLUMN preventive_action VARCHAR(500) DEFAULT NULL COMMENT '预防措施(CAPA)';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_ncr LIKE '%action%';
-- =====================================================================
