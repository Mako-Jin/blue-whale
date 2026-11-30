-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：组织增强第二期（岗位职级）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，组织编码按 erp_hr_org_unit.code 逻辑引用；
--            3) 同一租户岗位编码唯一。
-- 说明     : 岗位为主数据，员工档案岗位仍为文本快照，不做外键引用。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_position (
    id            BIGINT      NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id     BIGINT      NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    position_code VARCHAR(32) NOT NULL            COMMENT '岗位编码（租户内唯一，大写字母/数字/下划线）',
    position_name VARCHAR(64) NOT NULL            COMMENT '岗位名称',
    job_level     VARCHAR(32) NOT NULL            COMMENT '职级（如 P5 / M2）',
    job_family    VARCHAR(32) DEFAULT NULL        COMMENT '职级序列（如 技术 / 管理），可空',
    org_code      VARCHAR(32) DEFAULT NULL        COMMENT '所属组织编码（逻辑引用 erp_hr_org_unit.code），可空',
    status        VARCHAR(16) NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark        VARCHAR(255) DEFAULT NULL       COMMENT '备注',
    create_time   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time   DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted       TINYINT     NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_position_code (tenant_id, position_code),
    KEY idx_hr_position_org (tenant_id, org_code),
    KEY idx_hr_position_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='人力岗位职级主数据';
