-- =============================================================================
-- 文件        : V53__tenant_self_register.sql
-- 说明        : 租户自助注册开关（sys_tenant_config）与网关白名单补入
--
-- 背景：
--   1. 3D 蓝鲸城与 2D 后台都需要在登录页展示「注册账号」入口；
--   2. 是否允许自助注册由租户配置键 auth.register.self-service-enabled 控制，
--      值固定为 JSON 布尔 true / false，未配置视为关闭；
--   3. 注册接口在登录前调用，必须免 JWT，故补入平台级网关白名单。
--
-- 幂等：
--   - 白名单按 path_pattern + http_method + scope + tenant_id 判重；
--   - 本脚本不写入租户配置默认值（关闭即默认），不新增权限点。
-- =============================================================================

SET @next_whitelist_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM sys_gateway_whitelist);

INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, tenant_id, source, remark, status, sort_no)
SELECT @next_whitelist_id, '/auth/v1/register', '*', 'PLATFORM', 0, 'MIGRATION',
       '租户自助注册（登录前）', 1, 101
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/auth/v1/register' AND http_method = '*'
                    AND scope = 'PLATFORM' AND tenant_id = 0);

SET @next_whitelist_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM sys_gateway_whitelist);

INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, tenant_id, source, remark, status, sort_no)
SELECT @next_whitelist_id, '/auth/v1/register/policy', '*', 'PLATFORM', 0, 'MIGRATION',
       '租户注册策略查询（登录前）', 1, 102
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/auth/v1/register/policy' AND http_method = '*'
                    AND scope = 'PLATFORM' AND tenant_id = 0);
