-- =====================================================================
-- BlueWhale ERP - V61 M5 设备增强：OEE MES/SCADA 采集批次
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.24
-- 规则     : 1) 批次号租户内唯一，重复推送直接返回既有批次，保证采集幂等；
--            2) 批次记录采集来源（MES/SCADA）、条数、成功条数与采集时间；
--            3) OEE 明细仍落 erp_qc_oee_record，按设备 + 日期幂等覆盖。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_oee_collect_batch (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    batch_no          VARCHAR(64)   NOT NULL            COMMENT '采集批次号（租户内唯一）',
    source            VARCHAR(16)   NOT NULL            COMMENT '采集来源：MES / SCADA',
    record_count      INT           NOT NULL DEFAULT 0  COMMENT '提交条数',
    success_count     INT           NOT NULL DEFAULT 0  COMMENT '写入条数',
    status            VARCHAR(16)   NOT NULL DEFAULT 'SUCCESS' COMMENT '批次状态：SUCCESS / FAILED',
    collect_time      DATETIME      NOT NULL            COMMENT '采集时间',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_oee_collect_batch (tenant_id, batch_no),
    KEY idx_oee_collect_time (tenant_id, collect_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='OEE 采集批次';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL COLUMNS FROM erp_qc_oee_collect_batch;
--   SHOW INDEX FROM erp_qc_oee_collect_batch;
-- =====================================================================
