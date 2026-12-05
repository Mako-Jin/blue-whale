-- =============================================================================
-- 文件        : V54__role_group.sql
-- 说明        : 新增角色组表，并在 sys_role 上增加 group_id 归属列
--
-- 背景：
--   1. 注册与管理员添加用户需要按租户配置自动绑定默认角色；
--   2. 默认角色以「角色组」为单位配置，两个入口可指向同一个组或不同组；
--   3. 默认组配置存 sys_tenant_config：
--        auth.register.default-role-group-id
--        auth.user.default-role-group-id
--
-- 说明：
--   - 角色组编码租户内唯一（uk_tenant_role_group_code）；
--   - group_id = 0 表示未分组；角色组仓储通过该列维护成员；
--   - 复用现有角色管理权限与菜单，不新增权限点。
-- =============================================================================

CREATE TABLE IF NOT EXISTS sys_role_group (
    id           BIGINT       NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id    BIGINT       NOT NULL                COMMENT '租户ID',
    group_code   VARCHAR(64)  NOT NULL                COMMENT '角色组编码（租户内唯一）',
    group_name   VARCHAR(128) NOT NULL                COMMENT '角色组名称',
    description  VARCHAR(512) DEFAULT NULL            COMMENT '描述',
    sort_no      INT          NOT NULL DEFAULT 0      COMMENT '排序号',
    status       TINYINT      NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    deleted      TINYINT      NOT NULL DEFAULT 0      COMMENT '逻辑删除：0 未删除 / 1 已删除',
    create_time  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_tenant_role_group_code (tenant_id, group_code),
    KEY idx_tenant_role_group_status (tenant_id, status)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COMMENT = '角色组';

-- sys_role.group_id：幂等补列
SET @role_group_col_exists = (SELECT COUNT(*)
                              FROM information_schema.COLUMNS
                              WHERE TABLE_SCHEMA = DATABASE()
                                AND TABLE_NAME = 'sys_role'
                                AND COLUMN_NAME = 'group_id');
SET @role_group_ddl = IF(@role_group_col_exists = 0,
    'ALTER TABLE sys_role ADD COLUMN group_id BIGINT NOT NULL DEFAULT 0 COMMENT ''所属角色组ID（0 表示未分组）'' AFTER category',
    'SELECT 1');
PREPARE role_group_stmt FROM @role_group_ddl;
EXECUTE role_group_stmt;
DEALLOCATE PREPARE role_group_stmt;

-- sys_role(tenant_id, group_id)：幂等补索引
SET @role_group_idx_exists = (SELECT COUNT(*)
                              FROM information_schema.STATISTICS
                              WHERE TABLE_SCHEMA = DATABASE()
                                AND TABLE_NAME = 'sys_role'
                                AND INDEX_NAME = 'idx_tenant_role_group');
SET @role_group_idx_ddl = IF(@role_group_idx_exists = 0,
    'ALTER TABLE sys_role ADD KEY idx_tenant_role_group (tenant_id, group_id)',
    'SELECT 1');
PREPARE role_group_idx_stmt FROM @role_group_idx_ddl;
EXECUTE role_group_idx_stmt;
DEALLOCATE PREPARE role_group_idx_stmt;
