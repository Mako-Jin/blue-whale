-- =====================================================================
-- Wave 5.78 M4 轻量人力扩展：招聘与入职
-- =====================================================================
-- 库       : bluewhale_erp
-- 规则     : 1) CREATE TABLE IF NOT EXISTS；
--            2) 不建物理外键，候选人与 Offer 以主键逻辑引用；
--            3) 候选人编号在租户内唯一；Offer 每个候选人最多一条。
-- 说明     : 候选人状态 NEW 新建 / SCREENING 筛选中 / INTERVIEW 面试中 /
--            OFFER 已发 Offer / HIRED 已入职 / REJECTED 已淘汰；
--            面试结果 PENDING 待定 / PASS 通过 / FAIL 未通过；
--            Offer 状态 DRAFT 草稿 / SENT 已发送 / ACCEPTED 已接受 / REJECTED 已拒绝。
-- =====================================================================

CREATE TABLE IF NOT EXISTS erp_hr_candidate (
    id                BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id         BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    candidate_no      VARCHAR(64)   NOT NULL            COMMENT '候选人编号（租户内唯一）',
    name              VARCHAR(64)   NOT NULL            COMMENT '姓名',
    gender            VARCHAR(16)   DEFAULT NULL        COMMENT '性别：MALE / FEMALE / UNKNOWN',
    phone             VARCHAR(32)   DEFAULT NULL        COMMENT '手机号',
    email             VARCHAR(64)   DEFAULT NULL        COMMENT '邮箱',
    apply_position    VARCHAR(64)   DEFAULT NULL        COMMENT '应聘岗位',
    org_code          VARCHAR(64)   DEFAULT NULL        COMMENT '意向组织编码',
    source            VARCHAR(32)   DEFAULT NULL        COMMENT '来源：官网 / 内推 / 招聘平台等',
    expected_salary   DECIMAL(18,2) DEFAULT NULL        COMMENT '期望月薪',
    status            VARCHAR(16)   NOT NULL DEFAULT 'NEW' COMMENT '状态：NEW / SCREENING / INTERVIEW / OFFER / HIRED / REJECTED',
    remark            VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted           TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_candidate_no (tenant_id, candidate_no),
    KEY idx_hr_candidate_status (tenant_id, status),
    KEY idx_hr_candidate_org (tenant_id, org_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='招聘候选人';

CREATE TABLE IF NOT EXISTS erp_hr_interview (
    id               BIGINT       NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id        BIGINT       NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    candidate_id     BIGINT       NOT NULL            COMMENT '候选人主键',
    round_no         INT          NOT NULL            COMMENT '面试轮次（从 1 开始）',
    interviewer      VARCHAR(64)  NOT NULL            COMMENT '面试官',
    interview_time   DATETIME     NOT NULL            COMMENT '面试时间',
    result           VARCHAR(16)  NOT NULL DEFAULT 'PENDING' COMMENT '结果：PENDING 待定 / PASS 通过 / FAIL 未通过',
    score            INT          DEFAULT NULL        COMMENT '面试评分（0-100）',
    comment          VARCHAR(255) DEFAULT NULL        COMMENT '面试评语',
    create_time      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted          TINYINT      NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_interview_round (tenant_id, candidate_id, round_no),
    KEY idx_hr_interview_candidate (tenant_id, candidate_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='招聘面试记录';

CREATE TABLE IF NOT EXISTS erp_hr_offer (
    id                  BIGINT        NOT NULL            COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL DEFAULT 1  COMMENT '租户ID（行级隔离）',
    candidate_id        BIGINT        NOT NULL            COMMENT '候选人主键',
    org_code            VARCHAR(64)   NOT NULL            COMMENT '录用组织编码',
    position            VARCHAR(64)   NOT NULL            COMMENT '录用岗位',
    monthly_salary      DECIMAL(18,2) NOT NULL            COMMENT '录用月薪',
    expected_hire_date  DATE          NOT NULL            COMMENT '预计入职日期',
    probation_months    INT           NOT NULL DEFAULT 3  COMMENT '试用期月数',
    status              VARCHAR(16)   NOT NULL DEFAULT 'DRAFT' COMMENT '状态：DRAFT / SENT / ACCEPTED / REJECTED',
    remark              VARCHAR(255)  DEFAULT NULL        COMMENT '备注',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT       NOT NULL DEFAULT 0  COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_hr_offer_candidate (tenant_id, candidate_id),
    KEY idx_hr_offer_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='招聘录用 Offer';
