-- =============================================================================
-- 文件        : V79__abac_policy.sql
-- 说明        : ABAC-M1 数据策略：sys_abac_policy 建表 + 管理权限点/菜单 + 管理接口资源行
--               + 内网策略快照资源行 + CRM 客户数据对象试点策略
--
-- 边界：
--   - sys_abac_policy 为全局表（不分租户，与 sys_permission 一致）；
--   - 权限点执行期 MAX(id)+ROW_NUMBER() 取号，不硬编码 id；判重键 perm_code；
--   - 菜单判重键 (tenant_id, path)，主键 MD5 派生，可重复执行；
--   - 策略判重键 policy_code，可重复执行；全脚本无 DROP / TRUNCATE / DELETE。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 数据策略表（全局）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sys_abac_policy (
    id               BIGINT       NOT NULL                   COMMENT '主键ID',
    policy_code      VARCHAR(64)  NOT NULL                   COMMENT '策略编码（全局唯一）',
    policy_name      VARCHAR(128) NOT NULL                   COMMENT '策略名称',
    resource_pattern VARCHAR(191) NOT NULL                   COMMENT '数据资源模式：data:crm:customer / data:crm:*',
    action           VARCHAR(32)  NOT NULL                   COMMENT '动作：READ / UPDATE / EXPORT / DELETE / *',
    subject_type     VARCHAR(16)  NOT NULL                   COMMENT '主体类型：USER / ROLE / DEPT / ALL',
    subject_value    VARCHAR(128) NOT NULL                   COMMENT '主体值：用户ID / 角色编码 / 部门ID / *',
    effect           VARCHAR(8)   NOT NULL DEFAULT 'ALLOW'   COMMENT '效果：ALLOW / DENY（DENY 优先）',
    condition_json   TEXT         DEFAULT NULL               COMMENT '附加条件 JSON（M2/M3 行过滤/字段脱敏）',
    priority         INT          NOT NULL DEFAULT 100       COMMENT '优先级（数字小者优先）',
    status           TINYINT      NOT NULL DEFAULT 1         COMMENT '状态：1 启用 / 0 停用',
    description      VARCHAR(255) DEFAULT NULL               COMMENT '描述',
    create_time      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted          TINYINT      NOT NULL DEFAULT 0         COMMENT '逻辑删除：0 未删除 / 1 已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_abac_policy_code (policy_code),
    KEY idx_abac_resource_pattern (resource_pattern),
    KEY idx_abac_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='数据策略表（ABAC）';

-- ---------------------------------------------------------------------
-- 2. 权限点：数据策略查询 / 编辑
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT base.max_id + seed.rn, 0, seed.perm_code, seed.perm_name, 'API', seed.path, seed.method,
       base.max_id + seed.rn, 1
FROM (
    SELECT raw.perm_code, raw.perm_name, raw.path, raw.method,
           ROW_NUMBER() OVER (ORDER BY raw.perm_code) AS rn
    FROM (
        SELECT 'sys:auth:abac:list' AS perm_code, '查询数据策略' AS perm_name,
               '/auth/v1/abac/policy/page,/auth/v1/abac/policy/{id}' AS path, 'GET' AS method
        UNION ALL
        SELECT 'sys:auth:abac:edit' AS perm_code, '编辑数据策略' AS perm_name,
               '/auth/v1/abac/policy,/auth/v1/abac/policy/{id}' AS path, 'POST,PUT,DELETE' AS method
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM (SELECT id FROM sys_permission) AS t) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_permission p WHERE p.perm_code = seed.perm_code);

-- ---------------------------------------------------------------------
-- 3. 授权：tenant_admin 角色（各租户同名角色）
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT src.id, src.role_id, src.permission_id
FROM (
    SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
           r.id AS role_id, p.id AS permission_id
    FROM sys_role r
    JOIN sys_permission p ON p.deleted = 0 AND p.status = 1
    WHERE r.deleted = 0 AND r.status = 1
      AND r.role_code = 'tenant_admin'
      AND p.perm_code IN ('sys:auth:abac:list', 'sys:auth:abac:edit')
) src
WHERE NOT EXISTS (
    SELECT 1 FROM sys_role_permission tgt
    WHERE tgt.id = src.id OR (tgt.role_id = src.role_id AND tgt.permission_id = src.permission_id)
);

-- ---------------------------------------------------------------------
-- 4. 菜单：平台租户 /system/abac-policy（数据策略）
-- ---------------------------------------------------------------------
INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5('menu:abac-policy'), 1, 15), 16, 10) AS UNSIGNED),
       1,
       COALESCE((SELECT id FROM sys_menu
                 WHERE tenant_id = 1 AND path = '/system' AND menu_type = 'DIR' AND deleted = 0
                 LIMIT 1), 0),
       '数据策略', '/system/abac-policy', 'system/abac-policy/index', 'safety', 21,
       'MENU', 'sys:auth:abac:list', 1, 1
FROM DUAL
WHERE NOT EXISTS (
    SELECT 1 FROM sys_menu WHERE tenant_id = 1 AND path = '/system/abac-policy' AND deleted = 0
);

INSERT INTO sys_menu (id, tenant_id, parent_id, name, path, component, icon, sort,
                      menu_type, permission_code, visible, status)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(t.id, ':menu:abac-policy')), 1, 15), 16, 10) AS UNSIGNED),
       t.id, COALESCE(sysdir.id, 0), '数据策略', '/system/abac-policy',
       'system/abac-policy/index', 'safety', 21,
       'MENU', 'sys:auth:abac:list', 1, 1
FROM sys_tenant t
LEFT JOIN sys_menu sysdir ON sysdir.tenant_id = t.id AND sysdir.path = '/system'
     AND sysdir.menu_type = 'DIR' AND sysdir.deleted = 0
WHERE t.id <> 1 AND t.tenant_type = 'TENANT' AND t.deleted = 0 AND t.status = 1
  AND NOT EXISTS (
      SELECT 1 FROM sys_menu x
      WHERE x.tenant_id = t.id AND x.path = '/system/abac-policy' AND x.deleted = 0
  );

-- ---------------------------------------------------------------------
-- 5. 资源行：数据策略管理接口（PERMISSION）+ 内网策略快照（INTERNAL）
-- ---------------------------------------------------------------------
INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-service-auth:GET:/auth/v1/abac/policy/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/abac/policy/page' AS path_pattern, '分页查询数据策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/abac/policy/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/abac/policy/{id}' AS path_pattern, '查询数据策略详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/abac/policy' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/abac/policy' AS path_pattern, '新建数据策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/abac/policy/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/abac/policy/{id}' AS path_pattern, '更新数据策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/abac/policy/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/v1/abac/policy/{id}' AS path_pattern, '删除数据策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/internal/abac/snapshot' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/abac/snapshot' AS path_pattern, '拉取某服务数据策略快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (resource_id, perm_code)
SELECT r.id, seed.perm_code
FROM (
    SELECT 'whale-service-auth:GET:/auth/v1/abac/policy/page' AS resource_key, 'sys:auth:abac:list' AS perm_code
    UNION ALL
    SELECT 'whale-service-auth:GET:/auth/v1/abac/policy/{id}' AS resource_key, 'sys:auth:abac:list' AS perm_code
    UNION ALL
    SELECT 'whale-service-auth:POST:/auth/v1/abac/policy' AS resource_key, 'sys:auth:abac:edit' AS perm_code
    UNION ALL
    SELECT 'whale-service-auth:PUT:/auth/v1/abac/policy/{id}' AS resource_key, 'sys:auth:abac:edit' AS perm_code
    UNION ALL
    SELECT 'whale-service-auth:DELETE:/auth/v1/abac/policy/{id}' AS resource_key, 'sys:auth:abac:edit' AS perm_code
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);

-- ---------------------------------------------------------------------
-- 6. CRM 客户数据对象试点策略（data:crm:customer，角色维度）
-- ---------------------------------------------------------------------
INSERT INTO sys_abac_policy (id, policy_code, policy_name, resource_pattern, action, subject_type,
                             subject_value, effect, priority, status, description)
SELECT base.max_id + seed.rn, seed.policy_code, seed.policy_name, seed.resource_pattern, seed.action,
       seed.subject_type, seed.subject_value, seed.effect, seed.priority, 1, seed.description
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.policy_code) AS rn
    FROM (
        SELECT 'crm_customer_read_tenant_admin' AS policy_code, '租户管理员可读客户档案' AS policy_name,
               'data:crm:customer' AS resource_pattern, 'READ' AS action, 'ROLE' AS subject_type,
               'tenant_admin' AS subject_value, 'ALLOW' AS effect, 100 AS priority, 'ABAC-M1 试点' AS description
        UNION ALL
        SELECT 'crm_customer_read_crm_admin', 'CRM 管理员可读客户档案',
               'data:crm:customer', 'READ', 'ROLE', 'crm_admin', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_read_sales_manager', '销售主管可读客户档案',
               'data:crm:customer', 'READ', 'ROLE', 'crm_sales_manager', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_read_analyst', '分析角色可读客户档案',
               'data:crm:customer', 'READ', 'ROLE', 'crm_analyst', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_update_tenant_admin', '租户管理员可更新客户档案',
               'data:crm:customer', 'UPDATE', 'ROLE', 'tenant_admin', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_update_crm_admin', 'CRM 管理员可更新客户档案',
               'data:crm:customer', 'UPDATE', 'ROLE', 'crm_admin', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_export_tenant_admin', '租户管理员可导出客户档案',
               'data:crm:customer', 'EXPORT', 'ROLE', 'tenant_admin', 'ALLOW', 100, 'ABAC-M1 试点'
        UNION ALL
        SELECT 'crm_customer_export_crm_admin', 'CRM 管理员可导出客户档案',
               'data:crm:customer', 'EXPORT', 'ROLE', 'crm_admin', 'ALLOW', 100, 'ABAC-M1 试点'
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_abac_policy) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_abac_policy p WHERE p.policy_code = seed.policy_code);
