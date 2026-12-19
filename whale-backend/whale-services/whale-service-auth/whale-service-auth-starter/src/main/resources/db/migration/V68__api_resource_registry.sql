-- =============================================================================
-- 文件        : V68__api_resource_registry.sql
-- 说明        : 接口资源注册表（类 Swagger 扩展）+ 资源-权限关联 + 接口文档两态设置
--
-- 背景：
--   `@RequirePermission("sys:xxx")` 把权限码硬编码在控制器上，接口地址与权限码
--   绑死在注解里：一接口多权限 / 多接口一权限 / 公开或白名单接口都表达不了，
--   `sys_permission.path` 也只是反推出来的展示字段。本迁移建立资源注册体系：
--     1. `sys_resource`：被保护对象清单（API / DATA_OBJECT / FIELD / MENU / BUTTON），
--        带治理状态 access_mode（PERMISSION / WHITELIST / INTERNAL / UNGOVERNED）
--        与对外可见级别 visibility（INTERNAL 仅内部联调 / EXTERNAL 对外可调用）；
--     2. `sys_resource_permission`：资源与权限码多对多（逻辑关联 perm_code）；
--     3. `sys_api_doc_setting`：接口文档两态全局设置（doc_mode：AUTO / EXTERNAL_ONLY / ALL）；
--     4. 管理接口权限点 4 个（sys:auth:resource:list/edit/whitelist/sync）。
--
-- 权限编号 : 执行期取号（MAX(id) + ROW_NUMBER()），不占固定号段。
-- 幂等     : 建表 IF NOT EXISTS；权限点按 perm_code 判重；设置行按 setting_key 判重。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 资源注册表
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_resource (
    id             BIGINT       NOT NULL                  COMMENT '主键ID',
    resource_key   VARCHAR(191) NOT NULL                  COMMENT '资源键：API={service}:{METHOD}:{path}；数据=data:{domain}:{object}[:{field}]',
    resource_type  VARCHAR(16)  NOT NULL DEFAULT 'API'    COMMENT '资源类型：API / DATA_OBJECT / FIELD / MENU / BUTTON',
    parent_key     VARCHAR(191) DEFAULT NULL              COMMENT '父资源键（字段→对象、子资源）',
    service_name   VARCHAR(64)  NOT NULL                  COMMENT '所属服务（spring.application.name）',
    http_method    VARCHAR(8)   DEFAULT NULL              COMMENT 'HTTP 方法（仅 API）',
    path_pattern   VARCHAR(512) DEFAULT NULL              COMMENT '接口路径模板（{id} 占位，仅 API）',
    resource_name  VARCHAR(128) NOT NULL                  COMMENT '资源名称',
    source         VARCHAR(16)  NOT NULL DEFAULT 'MANIFEST' COMMENT '来源：MANIFEST / ANNOTATION / MANUAL / REPORT',
    access_mode    VARCHAR(16)  NOT NULL DEFAULT 'UNGOVERNED' COMMENT '治理状态：PERMISSION / WHITELIST / INTERNAL / UNGOVERNED',
    visibility     VARCHAR(16)  NOT NULL DEFAULT 'INTERNAL' COMMENT '可见级别：INTERNAL 仅内部联调 / EXTERNAL 对外可调用',
    status         TINYINT      NOT NULL DEFAULT 1        COMMENT '状态：1 启用 / 0 停用',
    last_seen_at   DATETIME     DEFAULT NULL              COMMENT '启动上报最近可见时间',
    last_seen_ver  VARCHAR(64)  DEFAULT NULL              COMMENT '启动上报应用版本',
    create_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted        TINYINT      NOT NULL DEFAULT 0        COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_resource_key (resource_key),
    KEY idx_resource_service (service_name, resource_type),
    KEY idx_resource_access_mode (access_mode),
    KEY idx_resource_parent (parent_key),
    KEY idx_resource_visibility (visibility)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='接口/数据资源注册表';

-- ---------------------------------------------------------------------
-- 2. 资源-权限关联表（多对多，按 perm_code 逻辑关联 sys_permission）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_resource_permission (
    id          BIGINT       NOT NULL AUTO_INCREMENT COMMENT '主键ID（自增，资源绑定 INSERT 可省略 id）',
    resource_id BIGINT       NOT NULL              COMMENT '资源ID（逻辑关联 sys_resource.id）',
    perm_code   VARCHAR(128) NOT NULL              COMMENT '权限编码（逻辑关联 sys_permission.perm_code）',
    source      VARCHAR(16)  NOT NULL DEFAULT 'MANIFEST' COMMENT '绑定来源：MANIFEST / MANUAL',
    create_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_resource_perm (resource_id, perm_code),
    KEY idx_resource_perm_code (perm_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='资源-权限关联表';

-- ---------------------------------------------------------------------
-- 3. 接口文档两态全局设置（KV，单例键 doc_mode）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_api_doc_setting (
    id            BIGINT       NOT NULL              COMMENT '主键ID',
    setting_key   VARCHAR(64)  NOT NULL              COMMENT '设置键（doc_mode）',
    setting_value VARCHAR(255) NOT NULL              COMMENT '设置值（AUTO / EXTERNAL_ONLY / ALL）',
    update_time   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_api_doc_setting_key (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='接口文档设置表';

INSERT INTO sys_api_doc_setting (id, setting_key, setting_value)
SELECT COALESCE(MAX(id), 0) + 1, 'doc_mode', 'AUTO'
FROM sys_api_doc_setting
WHERE NOT EXISTS (SELECT 1 FROM sys_api_doc_setting WHERE setting_key = 'doc_mode');

-- ---------------------------------------------------------------------
-- 4. 管理接口权限点（执行期取号，不占固定号段）
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,
       base.max_id + seed.rn, 1
FROM (
    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,
           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn
    FROM (
        SELECT 'sys:auth:resource:list' AS perm_code, '查询接口资源' AS perm_name,
               '/auth/v1/resource/page,/auth/v1/resource/{id},/auth/v1/resource/stats,/auth/v1/resource/doc-setting,/auth/v1/resource/diff' AS path,
               'GET' AS method
        UNION ALL
        SELECT 'sys:auth:resource:edit' AS perm_code, '编辑接口资源' AS perm_name,
               '/auth/v1/resource/{id}/permissions,/auth/v1/resource/{id}/visibility,/auth/v1/resource/{id}/access-mode' AS path,
               'PUT' AS method
        UNION ALL
        SELECT 'sys:auth:resource:whitelist' AS perm_code, '接口资源加入白名单' AS perm_name,
               '/auth/v1/resource/{id}/whitelist' AS path,
               'POST' AS method
        UNION ALL
        SELECT 'sys:auth:resource:sync' AS perm_code, '接口资源对账与文档设置' AS perm_name,
               '/auth/v1/resource/sync,/auth/v1/resource/doc-setting' AS path,
               'POST' AS method
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM (SELECT id FROM sys_permission) AS t) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);
