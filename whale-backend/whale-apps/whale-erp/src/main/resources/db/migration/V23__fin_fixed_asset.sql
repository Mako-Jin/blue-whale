-- =====================================================================
-- Wave 5.78 M2 财务扩展：固定资产（卡片 / 折旧 / 处置）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，跨表关系由应用层保证；
--            3) 资产不删除，处置通过状态流转留痕。
-- 说明     : 1) erp_fin_asset 资产卡片，租户内资产编号唯一；
--            2) erp_fin_asset_depreciation 折旧计提记录，按「资产 + 期间」
--               唯一，既作为折旧明细也作为重复计提的幂等保护。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_fin_asset (
    id                      BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id               BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    asset_no                VARCHAR(32)   NOT NULL            COMMENT '资产编号（租户内唯一）',
    name                    VARCHAR(128)  NOT NULL            COMMENT '资产名称',
    category                VARCHAR(64)   DEFAULT NULL        COMMENT '资产类别',
    department              VARCHAR(64)   DEFAULT NULL        COMMENT '使用部门',
    location                VARCHAR(128)  DEFAULT NULL        COMMENT '存放地点',
    acquisition_date        DATE          NOT NULL            COMMENT '购入日期',
    original_cost           DECIMAL(18,4) NOT NULL            COMMENT '原值',
    salvage_rate            DECIMAL(8,4)  NOT NULL DEFAULT 0  COMMENT '残值率（0–1）',
    useful_life_months      INT           NOT NULL            COMMENT '预计使用月数',
    accumulated_depreciation DECIMAL(18,4) NOT NULL DEFAULT 0 COMMENT '累计折旧',
    net_book_value          DECIMAL(18,4) NOT NULL            COMMENT '账面净值',
    status                  VARCHAR(16)   NOT NULL DEFAULT 'IN_USE' COMMENT '状态：IN_USE/DISPOSED',
    funding_account         VARCHAR(32)   DEFAULT NULL        COMMENT '购入资金来源科目（默认银行存款）',
    disposed_date           DATE          DEFAULT NULL        COMMENT '处置日期',
    disposal_amount         DECIMAL(18,4) DEFAULT NULL        COMMENT '处置收入',
    remark                  VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time             DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted                 TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_asset_no (tenant_id, asset_no),
    KEY idx_fin_asset_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='固定资产卡片';

CREATE TABLE IF NOT EXISTS erp_fin_asset_depreciation (
    id                 BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id          BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    asset_id           BIGINT        NOT NULL            COMMENT '资产ID',
    asset_no           VARCHAR(32)   NOT NULL            COMMENT '资产编号快照',
    period_code        VARCHAR(8)    NOT NULL            COMMENT '计提期间 yyyyMM',
    amount             DECIMAL(18,4) NOT NULL            COMMENT '本期折旧额',
    accumulated_after  DECIMAL(18,4) NOT NULL            COMMENT '计提后累计折旧',
    voucher_id         BIGINT        DEFAULT NULL        COMMENT '折旧凭证ID',
    remark             VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted            TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fin_asset_period (tenant_id, asset_id, period_code),
    KEY idx_fin_asset_period (tenant_id, period_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='固定资产折旧计提记录';
