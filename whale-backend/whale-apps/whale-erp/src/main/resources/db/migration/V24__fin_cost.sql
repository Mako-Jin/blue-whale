-- =====================================================================
-- Wave 5.78 M2 财务扩展：成本核算（归集 / 分摊 / 差异）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 归集与分摊均只追加，不物理删除。
-- 说明     : 1) erp_fin_cost_collection 按「期间 + 成本中心 + 成本类型」
--               唯一，重复录入走更新；
--            2) erp_fin_cost_allocation 按「期间 + 产品编码」唯一，
--               同一期间只允许运行一次分摊。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_fin_cost_collection (
    id           BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id    BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    period_code  VARCHAR(8)    NOT NULL            COMMENT '期间 yyyyMM',
    cost_center  VARCHAR(64)   NOT NULL            COMMENT '成本中心',
    cost_type    VARCHAR(16)   NOT NULL            COMMENT '成本类型：MATERIAL/LABOR/OVERHEAD',
    amount       DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '归集金额',
    remark       VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted      TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_cost_collection (tenant_id, period_code, cost_center, cost_type),
    KEY idx_fin_cost_collection_period (tenant_id, period_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='成本归集';

CREATE TABLE IF NOT EXISTS erp_fin_cost_allocation (
    id                  BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    period_code         VARCHAR(8)    NOT NULL            COMMENT '期间 yyyyMM',
    product_item_id     BIGINT        DEFAULT NULL        COMMENT '产品物料ID（可空，手工录入时为空）',
    product_code        VARCHAR(64)   NOT NULL            COMMENT '产品编码',
    product_name        VARCHAR(128)  NOT NULL            COMMENT '产品名称快照',
    quantity            DECIMAL(18,4) NOT NULL            COMMENT '完工数量（分摊权重）',
    weight_ratio        DECIMAL(10,6) NOT NULL DEFAULT 0  COMMENT '分摊权重占比',
    material_cost       DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '分摊材料成本',
    labor_cost          DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '分摊人工成本',
    overhead_cost       DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '分摊制造费用',
    total_cost          DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '分摊总成本',
    unit_cost           DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '实际单位成本',
    standard_unit_cost  DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '标准单位成本',
    variance            DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '成本差异（实际 - 标准）',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_cost_allocation (tenant_id, period_code, product_code),
    KEY idx_fin_cost_allocation_period (tenant_id, period_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='成本分摊结果';
