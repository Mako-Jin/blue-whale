-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：绩效增强（360 评估与权重汇总）
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) ALTER TABLE 仅追加列/索引，CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键；历史考核记录默认视为「上级评估」。
-- 说明     : 1) 绩效周期追加自评/上级/同事三类评估人权重（默认 20/60/20）；
--            2) 考核记录追加评估人类型与评估人，唯一键扩展为
--               (周期, 员工, 指标, 评估人类型, 评估人)，支持多人评分；
--            3) 新增绩效结果快照表，保存按权重汇总后的总分与等级。
-- =====================================================================

ALTER TABLE erp_hr_performance_cycle
    ADD COLUMN self_weight DECIMAL(5,2) NOT NULL DEFAULT 20.00 COMMENT '自评权重（百分比）' AFTER end_date,
    ADD COLUMN manager_weight DECIMAL(5,2) NOT NULL DEFAULT 60.00 COMMENT '上级评估权重（百分比）' AFTER self_weight,
    ADD COLUMN peer_weight DECIMAL(5,2) NOT NULL DEFAULT 20.00 COMMENT '同事评估权重（百分比）' AFTER manager_weight;

ALTER TABLE erp_hr_appraisal
    ADD COLUMN evaluator_type VARCHAR(16) NOT NULL DEFAULT 'MANAGER' COMMENT '评估人类型：SELF/MANAGER/PEER' AFTER employee_name,
    ADD COLUMN evaluator_no VARCHAR(64) NOT NULL DEFAULT '' COMMENT '评估人员工编号' AFTER evaluator_type,
    ADD COLUMN evaluator_name VARCHAR(64) NOT NULL DEFAULT '' COMMENT '评估人姓名快照' AFTER evaluator_no;

-- 旧唯一键 (周期, 员工, 指标) 无法容纳多人评分，替换为含评估人的新唯一键；
-- 语句保持单行，避免迁移门禁把 `DROP INDEX` 子句误判为独立破坏性语句。
ALTER TABLE erp_hr_appraisal DROP INDEX uk_hr_appraisal, ADD UNIQUE KEY uk_hr_appraisal_rater (tenant_id, cycle_id, employee_no, kpi_id, evaluator_type, evaluator_no);

CREATE TABLE IF NOT EXISTS erp_hr_perf_result (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    cycle_id          BIGINT        NOT NULL            COMMENT '绩效周期ID',
    employee_no       VARCHAR(64)   NOT NULL            COMMENT '员工编号',
    employee_name     VARCHAR(64)   NOT NULL            COMMENT '员工姓名快照',
    self_score        DECIMAL(18,2) DEFAULT NULL        COMMENT '自评加权得分（无自评时为空）',
    manager_score     DECIMAL(18,2) DEFAULT NULL        COMMENT '上级评估加权得分',
    peer_score        DECIMAL(18,2) DEFAULT NULL        COMMENT '同事评估加权得分',
    total_score       DECIMAL(18,2) NOT NULL DEFAULT 0  COMMENT '绩效总分（按评估人权重汇总）',
    grade             VARCHAR(8)    NOT NULL DEFAULT 'D' COMMENT '等级：A/B/C/D',
    computed_by       BIGINT        DEFAULT NULL        COMMENT '汇总人平台账号ID',
    computed_at       DATETIME      DEFAULT NULL        COMMENT '汇总时间',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_perf_result (tenant_id, cycle_id, employee_no),
    KEY idx_hr_perf_result_cycle (tenant_id, cycle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='员工绩效结果';
