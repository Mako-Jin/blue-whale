-- =====================================================================
-- BlueWhale 企业资源计划应用（whale-erp）Flyway 增量 V20：MRP 计划订单转单
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 规则     : 1) 仅追加迁移，不修改历史脚本；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY。
-- 说明     : 计划订单可转采购申请（PURCHASE）或生产订单（PRODUCTION），
--            转单后状态由 PLANNED 变为 CONVERTED，并记录目标单据类型、主键、单号与转单时间。
--            未转单时四个字段均为 NULL，转单只允许发生一次（服务层校验 + 条件更新）。
-- =====================================================================

ALTER TABLE erp_mfg_mrp_planned_order
    ADD COLUMN converted_type     VARCHAR(32) DEFAULT NULL COMMENT '转单目标类型：PURCHASE_REQUISITION/PRODUCTION_ORDER',
    ADD COLUMN converted_order_id BIGINT      DEFAULT NULL COMMENT '转单目标单据主键',
    ADD COLUMN converted_order_no VARCHAR(64) DEFAULT NULL COMMENT '转单目标单号',
    ADD COLUMN converted_at       DATETIME    DEFAULT NULL COMMENT '转单时间';
