-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：薪资增强第二期（年终奖单独计税）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，奖金以员工编号逻辑引用；
--            3) 同一员工同一纳税年度只允许一笔全年一次性奖金。
-- 说明     : 年终奖按全年一次性奖金单独计税（奖金 ÷ 12 确定月度税率与速算扣除数，
--            税额 = 奖金 × 税率 − 速算扣除数），不并入当月综合所得；
--            状态 DRAFT 已计税 / PAID 已发放 / CANCELLED 已取消。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_annual_bonus (
    id             BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id      BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    bonus_no       VARCHAR(64)   NOT NULL            COMMENT '年终奖单号（租户内唯一）',
    employee_no    VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    employee_name  VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    bonus_year     INT           NOT NULL            COMMENT '奖金所属年度',
    amount         DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '奖金金额',
    tax            DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '单独计税个税',
    net_amount     DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '实发金额',
    status         VARCHAR(16)   NOT NULL DEFAULT 'DRAFT' COMMENT '状态：DRAFT/PAID/CANCELLED',
    remark         VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_bonus_no (tenant_id, bonus_no),
    UNIQUE KEY uk_hr_bonus_employee_year (tenant_id, employee_no, bonus_year),
    KEY idx_hr_bonus_year (tenant_id, bonus_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='年终奖';
