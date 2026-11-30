-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：组织增强第一期（编制管理）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，组织编码按 erp_hr_org_unit.code 逻辑引用；
--            3) 同一租户「组织 + 岗位」仅一条编制记录。
-- 说明     : 编制为计划值，在职人数由员工档案实时统计，不落库；
--            岗位为文本快照，不关联岗位主数据。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_headcount (
    id            BIGINT      NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id     BIGINT      NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    org_code      VARCHAR(32) NOT NULL            COMMENT '组织编码（逻辑引用 erp_hr_org_unit.code）',
    position      VARCHAR(64) NOT NULL            COMMENT '岗位名称',
    planned_count INT         NOT NULL DEFAULT 0  COMMENT '计划编制数（正整数）',
    status        VARCHAR(16) NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark        VARCHAR(255) DEFAULT NULL       COMMENT '备注',
    create_time   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted       TINYINT     NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_headcount (tenant_id, org_code, position),
    KEY idx_hr_headcount_org (tenant_id, org_code),
    KEY idx_hr_headcount_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='人力编制台账';
