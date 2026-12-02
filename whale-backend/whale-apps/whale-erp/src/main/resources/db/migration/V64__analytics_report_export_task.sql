-- =====================================================================
-- BlueWhale ERP - V64 报表异步导出任务（M6 报表导出增强：大数据量异步）
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §16.20
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 文件本体归 whale-file，本表只存 file_id / 文件名等引用；
--            4) 状态机：PENDING → RUNNING → SUCCESS / FAILED。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_bi_report_export_task (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    task_no           VARCHAR(64)   NOT NULL            COMMENT '任务编号（租户内唯一）',
    report_no         VARCHAR(64)   NOT NULL            COMMENT '报表编号',
    format            VARCHAR(16)   NOT NULL DEFAULT 'XLSX' COMMENT '导出格式：XLSX / PDF',
    from_date         DATE          DEFAULT NULL        COMMENT '统计开始日期',
    to_date           DATE          DEFAULT NULL        COMMENT '统计结束日期',
    status            VARCHAR(16)   NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING / RUNNING / SUCCESS / FAILED',
    row_count         INT           DEFAULT NULL        COMMENT '导出数据行数',
    file_id           BIGINT        DEFAULT NULL        COMMENT 'whale-file 文件ID',
    file_name         VARCHAR(255)  DEFAULT NULL        COMMENT '导出文件名（含扩展名）',
    file_size         BIGINT        DEFAULT NULL        COMMENT '导出文件大小（字节）',
    error_message     VARCHAR(512)  DEFAULT NULL        COMMENT '失败原因',
    requested_by      BIGINT        DEFAULT NULL        COMMENT '发起人用户ID',
    started_at        DATETIME      DEFAULT NULL        COMMENT '开始执行时间',
    finished_at       DATETIME      DEFAULT NULL        COMMENT '结束时间',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_report_export_task_no (tenant_id, task_no),
    KEY idx_bi_report_export_status (tenant_id, status),
    KEY idx_bi_report_export_report (tenant_id, report_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='报表异步导出任务';

-- =====================================================================
-- 完成。校验建议：
--   SHOW TABLES LIKE 'erp_bi_report_export_task';
-- =====================================================================
