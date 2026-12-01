-- =====================================================================
-- BlueWhale ERP - V60 M5 设备增强：设备资产卡片与折旧
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.23
-- 规则     : 1) 仅追加列，不改动既有列语义；
--            2) 资产字段允许为空，未登记资产卡片的设备保持原行为；
--            3) 折旧采用直线法，累计折旧与账面净值随计提更新。
-- =====================================================================

ALTER TABLE erp_qc_equipment
    ADD COLUMN asset_no VARCHAR(64) DEFAULT NULL COMMENT '资产编号',
    ADD COLUMN original_cost DECIMAL(18,2) DEFAULT NULL COMMENT '资产原值',
    ADD COLUMN salvage_rate DECIMAL(10,4) DEFAULT NULL COMMENT '残值率（0–1）',
    ADD COLUMN useful_life_months INT DEFAULT NULL COMMENT '预计使用月数',
    ADD COLUMN accumulated_depreciation DECIMAL(18,2) NOT NULL DEFAULT 0.00 COMMENT '累计折旧',
    ADD COLUMN net_book_value DECIMAL(18,2) DEFAULT NULL COMMENT '账面净值',
    ADD COLUMN last_depreciation_period VARCHAR(8) DEFAULT NULL COMMENT '最后折旧期间 yyyyMM';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_equipment LIKE '%_cost';
--   SHOW FULL COLUMNS FROM erp_qc_equipment LIKE 'accumulated_depreciation';
-- =====================================================================
