-- =============================================================================
-- 文件        : V55__register_captcha_whitelist.sql
-- 说明        : 注册验证码接口补入网关白名单
--
-- 背景：
--   1. 租户可通过配置键 auth.register.captcha-enabled 开启注册验证码；
--   2. 验证码在登录前签发，必须免 JWT，故补入平台级网关白名单；
--   3. 默认不开启，既有注册链路不受影响。
--
-- 幂等：
--   - 白名单按 path_pattern + http_method + scope + tenant_id 判重；
--   - 不写入租户配置默认值，不新增权限点。
-- =============================================================================

SET @next_whitelist_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM sys_gateway_whitelist);

INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, tenant_id, source, remark, status, sort_no)
SELECT @next_whitelist_id, '/auth/v1/register/captcha', '*', 'PLATFORM', 0, 'MIGRATION',
       '注册验证码签发（登录前）', 1, 103
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/auth/v1/register/captcha' AND http_method = '*'
                    AND scope = 'PLATFORM' AND tenant_id = 0);
