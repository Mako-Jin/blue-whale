-- =====================================================================
-- BlueWhale 自建 BI 服务（whale-bi）M5b 预聚合迁移
-- =====================================================================
-- 范围：
--   1. 新增 bi_pre_aggregate（预聚合定义：数据集 + 维度 + 度量 + 刷新方式）；
--   2. bi_extract_task 增加 last_schedule_at（cron 到期判定与多实例抢占）。
--
-- 汇总表（物化结果）由服务端在 bluewhale_bi 内按 bi_agg_ 前缀创建，不纳管：
--   表名 bi_agg_<预聚合ID>_<编码截断>，列为「租户列 + 维度列 + 度量列」，
--   刷新即「删本租户 + 按维度重算写回」，属于可重建的派生数据。
--
-- 脚本约束：只做 CREATE TABLE IF NOT EXISTS / ADD COLUMN，无 DROP / TRUNCATE / DELETE。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 预聚合定义
--    dimension_json 形如 ["month","region"]；
--    measure_json 形如 [{"field":"amount","agg":"SUM"}]。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_pre_aggregate (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dataset_id          BIGINT        NOT NULL                COMMENT '数据集ID',
    agg_code            VARCHAR(64)   NOT NULL                COMMENT '预聚合编码（租户内唯一）',
    agg_name            VARCHAR(128)  NOT NULL                COMMENT '预聚合名称',
    agg_table           VARCHAR(64)   DEFAULT NULL            COMMENT '汇总表名（服务端生成 bi_agg_<id>_<code>）',
    dimension_json      TEXT          NOT NULL                COMMENT '维度字段 JSON 数组',
    measure_json        TEXT          NOT NULL                COMMENT '度量与聚合 JSON 数组',
    refresh_mode        VARCHAR(16)   NOT NULL DEFAULT 'MANUAL' COMMENT '刷新方式：MANUAL 手动 / CRON 定时',
    cron                VARCHAR(64)   DEFAULT NULL            COMMENT '定时刷新表达式（refresh_mode=CRON）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1启用/0停用',
    last_status         VARCHAR(16)   NOT NULL DEFAULT 'NEVER' COMMENT '最近一次刷新结果：NEVER/SUCCESS/FAILED',
    last_rows           BIGINT        NOT NULL DEFAULT 0      COMMENT '最近一次写入行数',
    last_cost_ms        BIGINT        NOT NULL DEFAULT 0      COMMENT '最近一次刷新耗时（毫秒）',
    last_error          VARCHAR(1000) DEFAULT NULL            COMMENT '最近一次失败原因（成功时清空）',
    last_refresh_at     DATETIME(3)   DEFAULT NULL            COMMENT '最近一次刷新完成时间',
    last_schedule_at    DATETIME(3)   DEFAULT NULL            COMMENT '最近一次调度认领时间（cron 到期判定）',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_pre_aggregate (tenant_id, agg_code, deleted),
    KEY idx_bi_pre_aggregate_dataset (tenant_id, dataset_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 预聚合定义';

-- ---------------------------------------------------------------------
-- 2. 抽取任务：调度认领时间
--    与 last_run_at 分开：手动运行不应推迟 cron 的下一次到期判定。
-- ---------------------------------------------------------------------
ALTER TABLE bi_extract_task
    ADD COLUMN last_schedule_at DATETIME(3) DEFAULT NULL
        COMMENT '最近一次调度认领时间（cron 到期判定与多实例抢占）' AFTER last_run_at;
