-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：组织历史版本
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，组织编码按 erp_hr_org_unit.code 逻辑引用；
--            3) 只追加不改写，每次组织变更写入一条快照。
-- 说明     : 在组织新增（CREATE）、编辑（UPDATE）、启用（ENABLE）、停用（DISABLE）
--            时记录组织字段快照，供组织历史追溯；停用级联时每个受影响组织各记一条。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_org_history (
    id             BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id      BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    org_code       VARCHAR(64)   NOT NULL            COMMENT '组织编码（逻辑引用 erp_hr_org_unit.code）',
    change_type    VARCHAR(16)   NOT NULL            COMMENT '变更类型：CREATE/UPDATE/ENABLE/DISABLE',
    name           VARCHAR(128)  NOT NULL            COMMENT '组织名称快照',
    parent_code    VARCHAR(64)   DEFAULT NULL        COMMENT '上级组织编码快照',
    manager        VARCHAR(64)   DEFAULT NULL        COMMENT '负责人快照',
    status         VARCHAR(16)   NOT NULL            COMMENT '状态快照：ENABLED/DISABLED',
    remark         VARCHAR(255)  DEFAULT NULL        COMMENT '备注快照',
    changed_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '变更时间',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    KEY idx_hr_org_history_code (tenant_id, org_code, changed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='组织历史版本';
