-- =====================================================================
-- BlueWhale 自建 BI 服务（whale-bi）M5 抽取里程碑迁移
-- =====================================================================
-- 范围：
--   1. bi_dataset 增加 extract_table（EXTRACT 数据集的宽表名，服务端生成）；
--   2. bi_extract_task 补齐运行态字段（模式、批量、最近一次结果）；
--   3. 新增 bi_extract_run（每次运行明细）与 bi_extract_check（对账记录）。
--
-- 水位口径：
--   last_watermark 保存「已成功写入宽表的最大水位值」；增量读取条件为
--   {@code 水位 >= last_watermark}，写入前先删除 {@code 水位 >= last_watermark}
--   的行，保证同一批数据重跑幂等。
--
-- 脚本约束：只做 ADD COLUMN / CREATE TABLE IF NOT EXISTS，无 DROP / TRUNCATE / DELETE，
-- 可重复执行（Flyway 只执行一次，人工重放也不破坏数据）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 数据集：抽取宽表名
--    命名规则 bi_ext_<datasetId>_<code 截断>，由服务端生成，不接受前端传入
-- ---------------------------------------------------------------------
ALTER TABLE bi_dataset
    ADD COLUMN extract_table VARCHAR(64) DEFAULT NULL
        COMMENT '抽取宽表名（source_mode=EXTRACT 时服务端生成）' AFTER source_mode;

-- ---------------------------------------------------------------------
-- 2. 抽取任务：运行态字段
-- ---------------------------------------------------------------------
ALTER TABLE bi_extract_task
    ADD COLUMN extract_mode VARCHAR(16) NOT NULL DEFAULT 'INCREMENT'
        COMMENT '抽取模式：FULL 全量覆盖 / INCREMENT 水位增量' AFTER dataset_id,
    ADD COLUMN batch_size INT NOT NULL DEFAULT 2000
        COMMENT '单批读取行数上限（100-20000）' AFTER cron,
    ADD COLUMN extract_table VARCHAR(64) DEFAULT NULL
        COMMENT '宽表名（与数据集一致，运行期冗余便于定位）' AFTER last_watermark,
    ADD COLUMN last_status VARCHAR(16) NOT NULL DEFAULT 'NEVER'
        COMMENT '最近一次运行结果：NEVER/SUCCESS/FAILED' AFTER last_run_at,
    ADD COLUMN last_rows BIGINT NOT NULL DEFAULT 0
        COMMENT '最近一次写入行数' AFTER last_status,
    ADD COLUMN last_cost_ms BIGINT NOT NULL DEFAULT 0
        COMMENT '最近一次运行耗时（毫秒）' AFTER last_rows,
    ADD COLUMN last_error VARCHAR(1000) DEFAULT NULL
        COMMENT '最近一次失败原因（成功时由服务端清空）' AFTER last_cost_ms;

-- ---------------------------------------------------------------------
-- 3. 抽取运行明细（每次手动/调度触发一条）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_extract_run (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    task_id             BIGINT        NOT NULL                COMMENT '抽取任务ID',
    dataset_id          BIGINT        NOT NULL                COMMENT '数据集ID',
    trigger_type        VARCHAR(16)   NOT NULL DEFAULT 'MANUAL' COMMENT '触发方式：MANUAL 手动 / CRON 调度',
    extract_mode        VARCHAR(16)   NOT NULL                COMMENT '本次抽取模式：FULL / INCREMENT',
    status              VARCHAR(16)   NOT NULL                COMMENT '运行结果：SUCCESS / FAILED',
    read_rows           BIGINT        NOT NULL DEFAULT 0      COMMENT '从源库读取行数',
    written_rows        BIGINT        NOT NULL DEFAULT 0      COMMENT '写入宽表行数',
    watermark_before    VARCHAR(128)  DEFAULT NULL            COMMENT '本次运行前水位',
    watermark_after     VARCHAR(128)  DEFAULT NULL            COMMENT '本次运行后水位',
    cost_ms             BIGINT        NOT NULL DEFAULT 0      COMMENT '耗时（毫秒）',
    error_message       VARCHAR(1000) DEFAULT NULL            COMMENT '失败原因',
    started_at          DATETIME(3)   DEFAULT NULL            COMMENT '开始时间',
    finished_at         DATETIME(3)   DEFAULT NULL            COMMENT '结束时间',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    KEY idx_bi_extract_run_task (tenant_id, task_id, id),
    KEY idx_bi_extract_run_time (tenant_id, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 抽取运行明细';

-- ---------------------------------------------------------------------
-- 4. 抽取对账记录（源库口径 vs 宽表口径）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_extract_check (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    task_id             BIGINT        NOT NULL                COMMENT '抽取任务ID',
    dataset_id          BIGINT        NOT NULL                COMMENT '数据集ID',
    check_type          VARCHAR(32)   NOT NULL DEFAULT 'COUNT_SUM' COMMENT '对账类型：COUNT_SUM',
    watermark_upper     VARCHAR(128)  DEFAULT NULL            COMMENT '对账水位上界（源库只统计到该水位）',
    source_rows         BIGINT        NOT NULL DEFAULT 0      COMMENT '源库行数',
    target_rows         BIGINT        NOT NULL DEFAULT 0      COMMENT '宽表行数',
    source_sum          DECIMAL(38,6) DEFAULT NULL            COMMENT '源库度量合计（无度量字段时为空）',
    target_sum          DECIMAL(38,6) DEFAULT NULL            COMMENT '宽表度量合计（无度量字段时为空）',
    matched             TINYINT       NOT NULL DEFAULT 0      COMMENT '是否一致：1一致/0有偏差',
    message             VARCHAR(500)  DEFAULT NULL            COMMENT '偏差说明',
    checked_at          DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '对账时间',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    KEY idx_bi_extract_check_task (tenant_id, task_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 抽取对账记录';
