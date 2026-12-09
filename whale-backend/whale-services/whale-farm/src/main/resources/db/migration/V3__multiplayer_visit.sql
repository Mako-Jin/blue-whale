-- =====================================================================
-- 农庄联机互动：围观 / 帮忙浇水 / 偷菜（P1 数据结构）
-- =====================================================================
-- 菜畦新增「被偷」「被帮浇」状态；两张日志表用唯一键天然限制
-- 「每次种植每个访客只能偷一次 / 帮浇一次」，并支持按访客统计每日次数。
-- 脚本只做 ALTER / CREATE，不含 DROP / TRUNCATE / DELETE（REQ-SEC-022）。
-- =====================================================================

ALTER TABLE fm_plot
    ADD COLUMN stolen_amount     INT      NOT NULL DEFAULT 0 COMMENT '本次种植累计被偷份数' AFTER watered_at,
    ADD COLUMN stolen_by         BIGINT   DEFAULT NULL       COMMENT '最近偷取访客ID' AFTER stolen_amount,
    ADD COLUMN helped_watered_at DATETIME DEFAULT NULL       COMMENT '访客帮浇时间' AFTER stolen_by,
    ADD COLUMN helped_watered_by BIGINT   DEFAULT NULL       COMMENT '帮浇访客ID' AFTER helped_watered_at;

-- ---------------------------------------------------------------------
-- 偷菜日志：唯一键限制每人每块地每次种植只能偷一次；
-- 索引支持按访客统计每日偷取次数（限额）。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fm_steal_log (
    id          BIGINT      NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id   BIGINT      NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    owner_id    BIGINT      NOT NULL                COMMENT '被偷玩家ID',
    visitor_id  BIGINT      NOT NULL                COMMENT '偷取访客ID',
    plot_index  TINYINT     NOT NULL                COMMENT '菜畦下标 0-31',
    crop_code   VARCHAR(32) NOT NULL                COMMENT '作物编码',
    amount      INT         NOT NULL DEFAULT 1      COMMENT '偷取份数',
    planted_at  DATETIME    NOT NULL                COMMENT '本次种植时间（唯一键组成）',
    create_time DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fm_steal_log (tenant_id, owner_id, visitor_id, plot_index, planted_at),
    KEY idx_fm_steal_daily (tenant_id, visitor_id, create_time)
) COMMENT='偷菜日志';

-- ---------------------------------------------------------------------
-- 帮浇日志：唯一键限制每人每块地每次种植只能帮浇一次。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fm_help_log (
    id          BIGINT      NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id   BIGINT      NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    owner_id    BIGINT      NOT NULL                COMMENT '被帮浇玩家ID',
    visitor_id  BIGINT      NOT NULL                COMMENT '帮浇访客ID',
    plot_index  TINYINT     NOT NULL                COMMENT '菜畦下标 0-31',
    crop_code   VARCHAR(32) NOT NULL                COMMENT '作物编码',
    planted_at  DATETIME    NOT NULL                COMMENT '本次种植时间（唯一键组成）',
    create_time DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fm_help_log (tenant_id, owner_id, visitor_id, plot_index, planted_at),
    KEY idx_fm_help_daily (tenant_id, visitor_id, create_time)
) COMMENT='帮浇日志';
