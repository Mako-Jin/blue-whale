-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：考勤增强第一期（班次与排班）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，排班以员工编号与班次编码逻辑引用；
--            3) 班次编码租户内唯一；同一员工同一日期最多一条排班。
-- 说明     : 班次状态 ENABLED 启用 / DISABLED 停用；
--            仅启用班次可被排班，停用由应用层校验；
--            班次开始时间必须早于结束时间，工时大于 0，由领域层校验。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_shift (
    id            BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id     BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    shift_code    VARCHAR(64)   NOT NULL            COMMENT '班次编码（租户内唯一）',
    name          VARCHAR(64)   NOT NULL            COMMENT '班次名称',
    start_time    TIME          NOT NULL            COMMENT '上班时间',
    end_time      TIME          NOT NULL            COMMENT '下班时间',
    work_hours    DECIMAL(5,2)  NOT NULL            COMMENT '标准工时（小时）',
    status        VARCHAR(16)   NOT NULL DEFAULT 'ENABLED' COMMENT '状态：ENABLED 启用 / DISABLED 停用',
    remark        VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted       TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_shift_code (tenant_id, shift_code),
    KEY idx_hr_shift_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='考勤班次';

CREATE TABLE IF NOT EXISTS erp_hr_schedule (
    id           BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id    BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    employee_no  VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    work_date    DATE          NOT NULL            COMMENT '排班日期',
    shift_code   VARCHAR(64)   NOT NULL            COMMENT '班次编码',
    remark       VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted      TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_schedule_day (tenant_id, employee_no, work_date),
    KEY idx_hr_schedule_date (tenant_id, work_date),
    KEY idx_hr_schedule_shift (tenant_id, shift_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='考勤排班';
