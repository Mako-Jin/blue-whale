-- =====================================================================
-- BlueWhale ERP - V47 M5 设备增强：设备点检
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/design/erp-module-panorama.md §15.5
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止 DROP / TRUNCATE / DELETE（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) 点检按「设备 + 点检日期」唯一：同设备同日期重复提交覆盖同一记录，
--               与 OEE 回传一致，保证现场重复上报幂等。
-- 取舍     : 点检异常仅记录结果与描述，不自动改写设备状态，避免与保养/OEE 判定冲突，
--            设备运行状态仍由设备档案显式维护。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_equipment_check (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    check_no          VARCHAR(64)   NOT NULL            COMMENT '点检单号（租户内唯一）',
    equipment_no      VARCHAR(64)   NOT NULL            COMMENT '设备编码',
    check_date        DATE          NOT NULL            COMMENT '点检日期',
    checker           VARCHAR(64)   NOT NULL            COMMENT '点检人',
    result            VARCHAR(16)   NOT NULL DEFAULT 'NORMAL' COMMENT '点检结果：NORMAL/ABNORMAL',
    abnormal_desc     VARCHAR(255)  DEFAULT NULL        COMMENT '异常描述（结果为 ABNORMAL 时必填）',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_qc_equip_check_no (tenant_id, check_no),
    UNIQUE KEY uk_qc_equip_check_day (tenant_id, equipment_no, check_date),
    KEY idx_qc_equip_check_result (tenant_id, result)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='设备点检记录';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'erp_qc_equipment_check';
--   SHOW INDEX FROM erp_qc_equipment_check;
-- =====================================================================
