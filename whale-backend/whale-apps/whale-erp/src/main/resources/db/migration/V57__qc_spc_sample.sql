-- =====================================================================
-- BlueWhale ERP - V57 M5 质量增强：SPC 过程能力样本
-- =====================================================================
-- 适用库   : bluewhale_erp（MySQL 8.0+，utf8mb4）
-- 设计稿   : docs/plans/2026-11-03-wave5.78-erp-panorama.md §15.19
-- 计划     : docs/plans/2026-11-03-wave5.78-erp-panorama.md §M5
-- 规则     : 1) 仅 CREATE TABLE IF NOT EXISTS；
--            2) 禁止破坏性语句（基线测试强校验）；
--            3) 表间逻辑外键，不建物理 FOREIGN KEY；
--            4) 一条记录一个实测值，规格上下限随样本冗余存储，兼容历史样本缺规格；
--            5) 实测值允许为负，规格上限必须大于下限（应用层校验）。
-- 说明     : 过程能力（Cp/Cpk）按「物料 + 质量特性 + 设备/工序」分组，取组内最新非空规格计算。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_qc_spc_sample (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    item_code         VARCHAR(64)   NOT NULL            COMMENT '物料编码',
    item_name         VARCHAR(128)  DEFAULT NULL        COMMENT '物料名称快照',
    characteristic    VARCHAR(128)  NOT NULL            COMMENT '质量特性',
    equipment_no      VARCHAR(64)   DEFAULT NULL        COMMENT '设备/工序编码（空表示未登记）',
    usl               DECIMAL(18,6) DEFAULT NULL        COMMENT '规格上限 USL',
    lsl               DECIMAL(18,6) DEFAULT NULL        COMMENT '规格下限 LSL',
    target_value      DECIMAL(18,6) DEFAULT NULL        COMMENT '目标值',
    measured_value    DECIMAL(18,6) NOT NULL            COMMENT '实测值',
    measure_date      DATE          NOT NULL            COMMENT '测量日期',
    sample_no         INT           NOT NULL DEFAULT 1  COMMENT '样本序号（同批次内从 1 开始）',
    operator          VARCHAR(64)   DEFAULT NULL        COMMENT '测量人',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    KEY idx_qc_spc_sample_spec (tenant_id, item_code, characteristic, measure_date),
    KEY idx_qc_spc_sample_date (tenant_id, measure_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='SPC 过程能力样本';

-- =====================================================================
-- 完成。校验建议：
--   SHOW FULL TABLES LIKE 'erp_qc_spc_sample';
--   SHOW INDEX FROM erp_qc_spc_sample;
-- =====================================================================
