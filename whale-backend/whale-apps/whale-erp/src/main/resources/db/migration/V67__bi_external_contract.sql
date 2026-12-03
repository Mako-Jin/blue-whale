-- =====================================================================
-- BlueWhale ERP - V67 外部 BI 接入契约（只读数据集注册表 + 目录视图）
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-external-bi-contract.md
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS / CREATE OR REPLACE VIEW / INSERT IGNORE；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 外部 BI 只允许读 v_erp_bi_* 视图，禁止直连交易表；
--            4) 所有数据集必须暴露 tenant_id 与时间列，由 BI 侧按租户过滤。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 外部 BI 数据集注册表（平台级，tenant_id = 0）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS erp_bi_external_dataset (
    id                BIGINT        NOT NULL            COMMENT '主键ID（固定编号，保证幂等）',
    tenant_id         BIGINT        NOT NULL DEFAULT 0  COMMENT '租户ID（0=平台级数据集注册表）',
    dataset_code      VARCHAR(64)   NOT NULL            COMMENT '数据集编码（全局唯一）',
    dataset_name      VARCHAR(128)  NOT NULL            COMMENT '数据集名称',
    domain            VARCHAR(32)   NOT NULL            COMMENT '业务域：SALES/COST/STOCK/RECEIVABLE/QUALITY',
    view_name         VARCHAR(128)  NOT NULL            COMMENT '只读视图名（v_erp_bi_*）',
    tenant_column     VARCHAR(64)   NOT NULL DEFAULT 'tenant_id' COMMENT '租户过滤列',
    time_column       VARCHAR(64)   NOT NULL            COMMENT '时间列（增量抽取水位）',
    refresh_mode      VARCHAR(16)   NOT NULL DEFAULT 'REALTIME' COMMENT '刷新方式：REALTIME/SNAPSHOT',
    status            VARCHAR(16)   NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED/DISABLED',
    description       VARCHAR(512)  DEFAULT NULL        COMMENT '口径说明',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_external_dataset_code (dataset_code),
    KEY idx_bi_external_dataset_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='外部BI数据集注册表';

-- ---------------------------------------------------------------------
-- 2. 数据集登记（固定 ID，INSERT IGNORE 保证迁移幂等）
-- ---------------------------------------------------------------------
INSERT IGNORE INTO erp_bi_external_dataset
    (id, tenant_id, dataset_code, dataset_name, domain, view_name, time_column, refresh_mode, status, description)
VALUES
    (6701, 0, 'ERP_SALES_FACT', '销售事实', 'SALES', 'v_erp_bi_sales_fact', 'doc_date', 'REALTIME', 'ENABLED',
     '已审核/部分发货/已发货/已关闭销售订单行；金额为订单行金额'),
    (6702, 0, 'ERP_COST_FACT', '出库成本事实', 'COST', 'v_erp_bi_cost_fact', 'occurred_date', 'REALTIME', 'ENABLED',
     '出库方向库存流水；金额为出库成本'),
    (6703, 0, 'ERP_STOCK_FACT', '库存余额事实', 'STOCK', 'v_erp_bi_stock_fact', 'snapshot_at', 'SNAPSHOT', 'ENABLED',
     '当前库存余额快照；按租户+仓库+物料粒度'),
    (6704, 0, 'ERP_RECEIVABLE_FACT', '应收事实', 'RECEIVABLE', 'v_erp_bi_receivable_fact', 'doc_date', 'REALTIME', 'ENABLED',
     '应收单事实；含已核销与坏账金额'),
    (6705, 0, 'ERP_QUALITY_FACT', '质量不合格事实', 'QUALITY', 'v_erp_bi_quality_fact', 'created_at', 'REALTIME', 'ENABLED',
     '不合格品单事实；含质量成本');

-- ---------------------------------------------------------------------
-- 3. 目录视图（外部 BI 发现数据集用，只读）
-- ---------------------------------------------------------------------
-- 外部 BI 需要统一时间水位：库存余额视图补 snapshot_at（其余视图沿用 V8 定义）
CREATE OR REPLACE VIEW v_erp_bi_stock_fact AS
SELECT b.tenant_id    AS tenant_id,
       b.item_id      AS item_id,
       b.item_code    AS item_code,
       b.item_name    AS item_name,
       b.warehouse_id AS warehouse_id,
       b.quantity     AS quantity,
       b.amount       AS amount,
       b.create_time  AS snapshot_at
FROM erp_scm_stock_balance b
WHERE b.deleted = 0;

CREATE OR REPLACE VIEW v_erp_bi_catalog AS
SELECT dataset_code,
       dataset_name,
       domain,
       view_name,
       tenant_column,
       time_column,
       refresh_mode,
       description
FROM erp_bi_external_dataset
WHERE deleted = 0
  AND status = 'ENABLED'
  AND tenant_id = 0;

-- =====================================================================
-- 完成。校验建议：
--   SELECT * FROM v_erp_bi_catalog;
--   SELECT COUNT(*) FROM v_erp_bi_sales_fact WHERE tenant_id = 1;
-- 外部账号收权模板：scripts/verify/erp-bi-readonly-grants.sql
-- =====================================================================
