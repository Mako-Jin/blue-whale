-- =====================================================================
-- Wave 5.78 M2 剩余：库存批次追溯（批次登记 + 流水批次维度）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) ALTER TABLE ADD COLUMN / CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 既有库存余额仍按「物料 + 仓库」计价，批次只做追溯维度。
-- 说明     : 1) 库存流水 erp_scm_stock_movement 为只追加表，追加批次号、
--               生产日期与有效期三个可空列，历史流水批次为空不影响既有口径；
--            2) 新增批次登记表 erp_scm_stock_batch，按「租户 + 物料 + 批次号」
--               唯一，保存生产日期/有效期等与流水无关的批次属性。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 库存流水追加批次维度（可空，历史数据不受影响）
-- ---------------------------------------------------------------------
ALTER TABLE erp_scm_stock_movement
    ADD COLUMN batch_no        VARCHAR(64) DEFAULT NULL COMMENT '批次号',
    ADD COLUMN production_date DATE        DEFAULT NULL COMMENT '生产日期',
    ADD COLUMN expiry_date     DATE        DEFAULT NULL COMMENT '有效期至',
    ADD KEY idx_stock_move_batch (tenant_id, batch_no);

-- ---------------------------------------------------------------------
-- 2. 批次登记（租户 + 物料 + 批次号唯一）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS erp_scm_stock_batch (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    batch_no          VARCHAR(64)   NOT NULL            COMMENT '批次号',
    item_id           BIGINT        NOT NULL            COMMENT '物料ID',
    item_code         VARCHAR(64)   NOT NULL            COMMENT '物料编码快照',
    item_name         VARCHAR(128)  NOT NULL            COMMENT '物料名称快照',
    production_date   DATE          DEFAULT NULL        COMMENT '生产日期',
    expiry_date       DATE          DEFAULT NULL        COMMENT '有效期至',
    source_type       VARCHAR(32)   DEFAULT NULL        COMMENT '首次登记来源：GOODS_RECEIPT/PRODUCTION_RECEIPT',
    source_id         VARCHAR(64)   DEFAULT NULL        COMMENT '首次登记来源单据号',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_stock_batch (tenant_id, item_id, batch_no),
    KEY idx_stock_batch_no (tenant_id, batch_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='库存批次登记（按物料 + 批次号唯一）';
