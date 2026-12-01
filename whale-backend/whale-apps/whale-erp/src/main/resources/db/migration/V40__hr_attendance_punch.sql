-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：考勤打卡明细
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，员工编号按 erp_hr_employee.employee_no 逻辑引用；
--            3) 打卡明细只追加，不做物理删除。
-- 说明     : 记录员工每次上下班打卡（手动登记 / 未来导入），可结合班次与排班
--            形成考勤汇总来源；同一员工同一时刻同一类型打卡唯一。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_attendance_punch (
    id             BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id      BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    employee_no    VARCHAR(64)   NOT NULL            COMMENT '员工编号（逻辑引用 erp_hr_employee.employee_no）',
    employee_name  VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    punch_date     DATE          NOT NULL            COMMENT '打卡日期',
    punch_time     DATETIME      NOT NULL            COMMENT '打卡时间',
    punch_type     VARCHAR(8)    NOT NULL            COMMENT '打卡类型：IN 上班 / OUT 下班',
    source         VARCHAR(16)   NOT NULL DEFAULT 'MANUAL' COMMENT '来源：MANUAL 手动 / IMPORT 导入',
    remark         VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_punch (tenant_id, employee_no, punch_time, punch_type, deleted),
    KEY idx_hr_punch_date (tenant_id, punch_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='考勤打卡明细';
