-- =====================================================================
-- BlueWhale 自建 BI 服务（whale-bi）M5b-2 订阅推送与导出迁移
-- =====================================================================
-- 范围：
--   1. 新增 bi_subscription（定时订阅：目标图表/大屏 + cron + 渠道 + 接收人）；
--   2. 新增 bi_export（导出任务：目标图表/数据集 + 状态 + whale-file 文件ID）。
--
-- 两者都是「配置 + 运行结果留痕」，导出的 CSV 本体存 whale-file，本库只存 file_id，
-- 避免把大文本塞进业务库。
--
-- 脚本约束：只做 CREATE TABLE IF NOT EXISTS，无 DROP / TRUNCATE / DELETE。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 订阅
--    target_type=CHART 时只填 chart_id；=DASHBOARD 时只填 dashboard_id。
--    recipients_json 形如 [{"userId":1,"email":null,"phone":null}]；
--    channels 为逗号分隔的 INAPP / EMAIL / SMS / IM。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_subscription (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    sub_name            VARCHAR(128)  NOT NULL                COMMENT '订阅名称（租户内唯一）',
    target_type         VARCHAR(16)   NOT NULL                COMMENT '订阅目标：CHART 图表 / DASHBOARD 大屏',
    chart_id            BIGINT        DEFAULT NULL            COMMENT '图表ID（target_type=CHART）',
    dashboard_id        BIGINT        DEFAULT NULL            COMMENT '大屏ID（target_type=DASHBOARD）',
    cron                VARCHAR(64)   NOT NULL                COMMENT '推送表达式（6 段 cron）',
    channels            VARCHAR(64)   NOT NULL                COMMENT '推送渠道，逗号分隔：INAPP/EMAIL/SMS/IM',
    recipients_json     TEXT          NOT NULL                COMMENT '接收人 JSON 数组',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1启用/0停用',
    last_status         VARCHAR(16)   NOT NULL DEFAULT 'NEVER' COMMENT '最近一次推送结果：NEVER/SUCCESS/FAILED',
    last_error          VARCHAR(1000) DEFAULT NULL            COMMENT '最近一次失败原因（成功时清空）',
    last_send_at        DATETIME(3)   DEFAULT NULL            COMMENT '最近一次推送完成时间',
    last_schedule_at    DATETIME(3)   DEFAULT NULL            COMMENT '最近一次调度认领时间（cron 到期判定）',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_subscription (tenant_id, sub_name, deleted),
    KEY idx_bi_subscription_target (tenant_id, target_type, chart_id, dashboard_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 定时订阅';

-- ---------------------------------------------------------------------
-- 2. 导出任务
--    状态：PENDING 排队 / RUNNING 生成中 / SUCCESS 已上传 / FAILED 失败。
--    file_id 指向 whale-file 的文件ID，本表不存文件内容。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_export (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    target_type         VARCHAR(16)   NOT NULL                COMMENT '导出目标：CHART 图表 / DATASET 数据集',
    chart_id            BIGINT        DEFAULT NULL            COMMENT '图表ID（target_type=CHART）',
    dataset_id          BIGINT        DEFAULT NULL            COMMENT '数据集ID（target_type=DATASET）',
    export_format       VARCHAR(16)   NOT NULL DEFAULT 'CSV'  COMMENT '导出格式（当前仅 CSV）',
    file_id             BIGINT        DEFAULT NULL            COMMENT 'whale-file 文件ID（成功后回填）',
    file_name           VARCHAR(255)  DEFAULT NULL            COMMENT '导出文件名',
    row_count           BIGINT        NOT NULL DEFAULT 0      COMMENT '导出行数',
    status              VARCHAR(16)   NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING/RUNNING/SUCCESS/FAILED',
    error_message       VARCHAR(1000) DEFAULT NULL            COMMENT '失败原因',
    cost_ms             BIGINT        NOT NULL DEFAULT 0      COMMENT '生成耗时（毫秒）',
    started_at          DATETIME(3)   DEFAULT NULL            COMMENT '开始生成时间',
    finished_at         DATETIME(3)   DEFAULT NULL            COMMENT '结束时间',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    KEY idx_bi_export_tenant (tenant_id, create_time),
    KEY idx_bi_export_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 导出任务';
