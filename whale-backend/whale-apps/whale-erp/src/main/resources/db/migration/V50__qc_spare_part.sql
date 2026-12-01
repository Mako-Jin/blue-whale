-- =====================================================================
-- BlueWhale ERP - V50 M5 设备增强：备件清单
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.9
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) 备件编号租户内唯一；设备编码可空表示通用备件。
-- 说明     : stock_qty 为当前库存，min_qty 为最低库存量；库存低于最低量时前端提示低库存。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_spare_part (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    spare_no          VARCHAR(64)   NOT NULL            COMMENT '备件编号（租户内唯一）',
    name              VARCHAR(128)  NOT NULL            COMMENT '备件名称',
    spec              VARCHAR(128)  DEFAULT NULL        COMMENT '规格型号',
    unit              VARCHAR(16)   DEFAULT NULL        COMMENT '计量单位',
    equipment_no      VARCHAR(64)   DEFAULT NULL        COMMENT '适用设备编码（空表示通用备件）',
    stock_qty         DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '当前库存数量',
    min_qty           DECIMAL(18,4) NOT NULL DEFAULT 0  COMMENT '最低库存量',
    location          VARCHAR(128)  DEFAULT NULL        COMMENT '存放位置',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_qc_spare_part_no (tenant_id, spare_no),
    KEY idx_qc_spare_part_equipment (tenant_id, equipment_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='设备备件清单';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'erp_qc_spare_part';
--   SHOW INDEX FROM erp_qc_spare_part;
-- =====================================================================
