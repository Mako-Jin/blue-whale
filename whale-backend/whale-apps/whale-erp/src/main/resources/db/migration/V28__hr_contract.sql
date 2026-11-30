-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：劳动合同
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，员工以 employee_no 逻辑引用，姓名落快照；
--            3) 合同编号在租户内唯一；合同只做状态流转，不做物理删除。
-- 说明     : 合同类型 FIXED 固定期限 / OPEN_ENDED 无固定期限 / INTERN 实习；
--            状态 ACTIVE 生效 → TERMINATED 已终止；
--            仅生效合同可续签或终止，日期与原因由应用层校验。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_contract (
    id                 BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id          BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    contract_no        VARCHAR(64)   NOT NULL            COMMENT '合同编号（租户内唯一）',
    employee_no        VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    employee_name      VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    contract_type      VARCHAR(16)   NOT NULL            COMMENT '类型：FIXED 固定期限 / OPEN_ENDED 无固定期限 / INTERN 实习',
    start_date         DATE          NOT NULL            COMMENT '合同开始日期',
    end_date           DATE          DEFAULT NULL        COMMENT '合同结束日期（无固定期限为空）',
    sign_date          DATE          NOT NULL            COMMENT '签订日期',
    status             VARCHAR(16)   NOT NULL DEFAULT 'ACTIVE' COMMENT '状态：ACTIVE 生效 / TERMINATED 已终止',
    terminated_date    DATE          DEFAULT NULL        COMMENT '终止日期',
    termination_reason VARCHAR(255)  DEFAULT NULL        COMMENT '终止原因',
    remark             VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time        DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted            TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_contract_no (tenant_id, contract_no),
    KEY idx_hr_contract_employee (tenant_id, employee_no),
    KEY idx_hr_contract_end (tenant_id, status, end_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='劳动合同';
