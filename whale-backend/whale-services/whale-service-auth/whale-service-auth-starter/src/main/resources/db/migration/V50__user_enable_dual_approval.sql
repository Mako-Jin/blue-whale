-- =====================================================================
-- V50 用户启用双人复核（三员分立，等保三级可选）
-- =====================================================================
-- 适用库：bluewhale_auth（MySQL 8.0+，utf8mb4）
-- 规则：仅 CREATE TABLE IF NOT EXISTS；禁止 DROP / TRUNCATE / DELETE。
-- 说明：
--   1) PENDING 申请由生成列 pending_user_id 参与唯一约束，
--      DB 层保证同一租户同一用户最多一条待审申请（并发重复提交幂等）。
--   2) 审批人不得为申请人本人，由领域聚合 UserEnableRequest 校验。
--   3) 批准后由应用服务在同一事务内启用账号。
-- =====================================================================

CREATE TABLE IF NOT EXISTS sys_user_enable_request (
    id              BIGINT       NOT NULL              COMMENT '主键ID',
    tenant_id       BIGINT       NOT NULL              COMMENT '租户ID',
    user_id         BIGINT       NOT NULL              COMMENT '待启用用户ID',
    status          VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '状态：PENDING/APPROVED/REJECTED',
    reason          VARCHAR(255) DEFAULT NULL          COMMENT '申请理由',
    requested_by    BIGINT       NOT NULL              COMMENT '申请人ID',
    requested_at    DATETIME     NOT NULL              COMMENT '申请时间',
    decided_by      BIGINT       DEFAULT NULL          COMMENT '审批人ID',
    decided_at      DATETIME     DEFAULT NULL          COMMENT '审批时间',
    decision_remark VARCHAR(255) DEFAULT NULL          COMMENT '审批意见',
    pending_user_id BIGINT       GENERATED ALWAYS AS (
        CASE WHEN status = 'PENDING' THEN user_id ELSE NULL END
    ) STORED                                            COMMENT '待审用户（仅 PENDING 有值，供唯一约束）',
    deleted         TINYINT      NOT NULL DEFAULT 0    COMMENT '逻辑删除：0 未删除 / 1 已删除',
    create_time     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_enable_request_pending (tenant_id, pending_user_id),
    KEY idx_enable_request_user (tenant_id, user_id, status),
    KEY idx_enable_request_status (tenant_id, status, requested_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='用户启用申请（双人复核）';
