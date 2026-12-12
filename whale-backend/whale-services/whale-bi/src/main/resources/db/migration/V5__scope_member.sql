-- =====================================================================
-- BlueWhale 自建 BI 服务（whale-bi）Flyway 增量脚本
-- =====================================================================
-- 内容       : 数据集 CUSTOM 行级范围映射表
-- 版本       : V5（M7a）
-- 数据库版本 : MySQL 8.0+
-- 脚本约束   : 禁止 DROP / TRUNCATE；CREATE TABLE IF NOT EXISTS，可重复执行（REQ-SEC-022）
-- =====================================================================

-- ---------------------------------------------------------------------
-- 16. 数据集 CUSTOM 范围映射（主体 → 允许的范围列取值）
--
--     口径：
--       1) subject_type=USER 映射「用户」到允许值；subject_type=DEPT 映射「部门」到允许值；
--       2) 取数时按当前用户 ID + 其可见部门集合命中映射，命中值的并集作为
--          `范围列 IN (...)` 的绑定值；一条都没命中则恒假（1 = 0），不放行全量；
--       3) 映射值是「数据集范围列」的取值，同一个数据集内的取值域由数据开发维护；
--       4) 运维删除映射是物理删除（唯一键不含 deleted）：逻辑删除会让
--          「删掉再加回来」永远撞唯一键，而映射本身就是纯配置，没有留痕需求。
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_scope_member (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dataset_id          BIGINT        NOT NULL                COMMENT '所属数据集ID（范围类型必须为 CUSTOM）',
    subject_type        VARCHAR(16)   NOT NULL                COMMENT '主体类型：USER 用户 / DEPT 部门',
    subject_id          BIGINT        NOT NULL                COMMENT '主体ID（用户ID或部门ID）',
    scope_value         VARCHAR(128)  NOT NULL                COMMENT '允许访问的范围列取值',
    remark              VARCHAR(255)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除（本表删除走物理删除）',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_scope_member (dataset_id, subject_type, subject_id, scope_value),
    KEY idx_bi_scope_member_subject (tenant_id, dataset_id, subject_type, subject_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 数据集 CUSTOM 范围映射';
