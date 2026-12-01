-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：绩效与调薪联动
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，调薪以员工编号与绩效周期主键逻辑引用；
--            3) 同一员工同一调薪年度只允许一条调薪建议。
-- 说明     : 依据绩效周期结果与等级比例生成调薪建议（调薪金额 = 调薪前月基本工资 × 比例，
--            比例正为涨薪、负为降薪），状态 DRAFT 草稿 / EFFECTIVE 已生效（回写员工基本工资）
--            / CANCELLED 已取消。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_salary_adjustment (
    id                   BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id            BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    employee_no          VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    employee_name        VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    cycle_id             BIGINT        NOT NULL            COMMENT '绩效周期主键',
    cycle_no             VARCHAR(64)   NOT NULL            COMMENT '绩效周期编号快照',
    adjust_year          INT           NOT NULL            COMMENT '调薪年度',
    grade                VARCHAR(16)   DEFAULT NULL        COMMENT '绩效等级快照',
    current_base_salary  DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '调薪前月基本工资',
    adjust_ratio         DECIMAL(10,4) NOT NULL DEFAULT 0  COMMENT '调薪比例（正为涨薪，可为负）',
    adjust_amount        DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '调薪金额',
    new_base_salary      DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '调薪后月基本工资',
    status               VARCHAR(16)   NOT NULL DEFAULT 'DRAFT' COMMENT '状态：DRAFT/EFFECTIVE/CANCELLED',
    effective_date       DATE          DEFAULT NULL        COMMENT '生效日期',
    remark               VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time          DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted              TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_salary_adjust (tenant_id, employee_no, adjust_year),
    KEY idx_hr_salary_adjust_year (tenant_id, adjust_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='绩效联动调薪建议';
