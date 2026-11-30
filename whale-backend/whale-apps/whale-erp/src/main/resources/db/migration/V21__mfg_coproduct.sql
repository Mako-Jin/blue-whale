-- =====================================================================
-- BlueWhale ERP - V21 生产联产品 / 副产品
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §5.x
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §13.11
-- 规则     : 1) CREATE TABLE IF NOT EXISTS / ALTER TABLE ADD COLUMN；
--            2) 禁止 DROP / TRUNCATE / DELETE；
--            3) 数量 DECIMAL(18,4)，金额 DECIMAL(18,2)，比例 DECIMAL(8,4)；
--            4) 表间逻辑外键，不建物理 FOREIGN KEY。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 生产订单联产品 / 副产品（按订单定义产出物与成本分摊比例）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS erp_mfg_production_coproduct (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    order_id          BIGINT        NOT NULL            COMMENT '生产订单ID',
    line_no           INT           NOT NULL            COMMENT '行号（订单内唯一）',
    item_id           BIGINT        NOT NULL            COMMENT '物料ID',
    item_code         VARCHAR(64)   NOT NULL            COMMENT '物料编码快照',
    item_name         VARCHAR(128)  NOT NULL            COMMENT '物料名称快照',
    uom               VARCHAR(16)   DEFAULT NULL        COMMENT '计量单位',
    output_type       VARCHAR(16)   NOT NULL            COMMENT '产出类型：COPRODUCT 联产品 / BYPRODUCT 副产品',
    planned_quantity  DECIMAL(18,4) NOT NULL            COMMENT '整单计划产出数量',
    cost_share        DECIMAL(8,4)  NOT NULL DEFAULT 0  COMMENT '材料成本分摊比例（0-1）',
    received_quantity DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '累计已入库数量',
    received_cost     DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '累计已入库成本',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_mfg_coproduct_line (tenant_id, order_id, line_no),
    KEY idx_mfg_coproduct_item (tenant_id, item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='生产联产品/副产品';
