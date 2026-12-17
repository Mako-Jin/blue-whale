-- =============================================================================
-- 文件        : V70__auth_api_resource_manifest.sql
-- 说明        : 接口资源清单种子（构建期清单，类 Swagger 的资源注册表）
-- 生成器      : scripts/security/gen-resource-manifest.py --emit-sql
-- 口径        : PERMISSION=绑定权限码 / AUTHENTICATED=仅需登录 / WHITELIST=网关白名单 /
--               INTERNAL=内网令牌；执行期 MAX(id)+ROW_NUMBER() 取号，按 resource_key 幂等。
-- =============================================================================
-- RESOURCE_MANIFEST_SQL v1

INSERT INTO sys_resource (id, resource_key, resource_type, parent_key, service_name, http_method, path_pattern, resource_name, source, access_mode, visibility, status)
SELECT base.max_id + seed.rn, seed.resource_key, seed.resource_type, NULL, seed.service_name, seed.http_method, seed.path_pattern, seed.resource_name, 'MANIFEST', seed.access_mode, seed.visibility, 1
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key) AS rn
    FROM (
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/blacklist/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/v1/gateway/blacklist/{id}' AS path_pattern, '删除黑名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/v1/gateway/route-overrides/{routeId}' AS path_pattern, '删除路由覆盖（恢复路由默认行为）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/whitelist/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/v1/gateway/whitelist/{id}' AS path_pattern, '删除白名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/user-config/{configKey}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/auth/v1/user-config/{configKey}' AS path_pattern, '删除当前用户的一条配置（删除后读取时回到租户默认/消费方默认）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/brand/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/brand/v1/{id}' AS path_pattern, '删除品牌配置（逻辑删除）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/dept/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/dept/v1/{id}' AS path_pattern, '删除部门' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/menu/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/menu/v1/{id}' AS path_pattern, '删除菜单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/oauth-client/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/oauth-client/v1/{id}' AS path_pattern, '停用客户端' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/perm-strategy/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/perm-strategy/v1/{id}' AS path_pattern, '删除权限策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/permission/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/permission/v1/{id}' AS path_pattern, '删除权限点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role-constraint/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/role-constraint/v1/{id}' AS path_pattern, '删除角色约束' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role/v1/groups/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/role/v1/groups/{id}' AS path_pattern, '删除角色组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/role/v1/{id}' AS path_pattern, '删除角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/session/v1/{jti}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/session/v1/{jti}' AS path_pattern, '强制下线指定会话（按 jti）：账本标记 revoked 并写入用户撤销通道即时生效' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/social/v1/bind/{provider}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/social/v1/bind/{provider}' AS path_pattern, '解绑当前用户的指定渠道绑定' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user-group/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/user-group/v1/{id}' AS path_pattern, '删除用户组（并清理成员关系）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user-profile/v1/{userId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/user-profile/v1/{userId}' AS path_pattern, '删除用户身份档案（逻辑删除主表并清理子表）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/user/v1/{id}' AS path_pattern, '删除用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user/v1/{id}/tenants/{tenantId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'DELETE' AS http_method, '/user/v1/{id}/tenants/{tenantId}' AS path_pattern, '解除用户与租户的关系（Wave 5.54 Phase 5.3，仅平台租户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/blacklist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/gateway/blacklist' AS path_pattern, '查询黑名单列表（含已解除项）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/route-overrides' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/gateway/route-overrides' AS path_pattern, '查询路由覆盖列表（含停用与窗口外条目）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/whitelist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/gateway/whitelist' AS path_pattern, '查询白名单列表（含停用项）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/internal/gateway/blacklist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/gateway/blacklist' AS path_pattern, '查询全部生效的平台级黑名单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/internal/gateway/route-overrides' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/gateway/route-overrides' AS path_pattern, '查询全部路由覆盖条目' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/internal/gateway/whitelist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/gateway/whitelist' AS path_pattern, '查询全部启用的平台级白名单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/internal/resource/snapshot' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/internal/resource/snapshot' AS path_pattern, '拉取某服务运行期判权资源快照' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/me' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/me' AS path_pattern, '当前登录用户：角色 / 权限码 / 可见菜单树（前端动态路由与按钮级权限渲染的数据源）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/register/captcha' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/register/captcha' AS path_pattern, '签发注册验证码' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/register/policy' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/register/policy' AS path_pattern, '查询指定租户的注册策略' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/diff' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/diff' AS path_pattern, '查询资源差异统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/doc-setting' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/doc-setting' AS path_pattern, '查询接口文档两态设置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/page' AS path_pattern, '分页查询资源' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/stats' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/stats' AS path_pattern, '查询资源治理统计' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/resource/{id}' AS path_pattern, '查询资源详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/tenants' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/tenants' AS path_pattern, '我的租户：当前用户可进入的租户列表（仅需登录，供前端切换器判断是否展示）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/user-config' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/auth/v1/user-config' AS path_pattern, '列出当前用户在本租户的配置（可按前缀过滤）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/brand/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/brand/v1/page' AS path_pattern, '分页查询品牌配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/brand/v1/resolve' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/brand/v1/resolve' AS path_pattern, '登录页品牌解析（免登录，SecurityConfig 白名单）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/internal/tree' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/dept/v1/internal/tree' AS path_pattern, '查询当前租户全量部门树' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/internal/{id}/leader' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/dept/v1/internal/{id}/leader' AS path_pattern, '解析指定部门的负责人' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/tree' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/dept/v1/tree' AS path_pattern, '部门树：parentId=0 为根，按 sort 升序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/dept/v1/{id}' AS path_pattern, '部门详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/login-history/v1/export' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/login-history/v1/export' AS path_pattern, '导出登录历史为 CSV（UTF-8 带 BOM 便于 Excel 直开' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/login-history/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/login-history/v1/page' AS path_pattern, '分页查询登录历史（按事件时间降序）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/menu/v1/tree' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/menu/v1/tree' AS path_pattern, '菜单树：parentId=0 为根，按 sort 升序' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/menu/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/menu/v1/{id}' AS path_pattern, '菜单详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/oauth-client/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/oauth-client/v1/page' AS path_pattern, '分页查询客户端' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/perm-strategy/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/perm-strategy/v1/page' AS path_pattern, '分页查询权限策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/permission/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/permission/v1/page' AS path_pattern, '分页查询权限点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/permission/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/permission/v1/{id}' AS path_pattern, '权限点详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role-constraint/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role-constraint/v1/page' AS path_pattern, '分页查询角色约束' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/groups' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role/v1/groups' AS path_pattern, '角色组列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/groups/{id}/roles' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role/v1/groups/{id}/roles' AS path_pattern, '查询组内角色 ID' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role/v1/page' AS path_pattern, '分页查询角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role/v1/{id}' AS path_pattern, '角色详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/{id}/permissions' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/role/v1/{id}/permissions' AS path_pattern, '查询角色已分配权限 ID' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/session/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/session/v1/page' AS path_pattern, '分页查询用户会话（refreshToken 记录账本）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/social/v1/bindings' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/social/v1/bindings' AS path_pattern, '当前用户的有效三方绑定列表' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/social/v1/{provider}/authorize' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/social/v1/{provider}/authorize' AS path_pattern, '登录意图：生成渠道授权页 URL' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/social/v1/{provider}/callback' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/social/v1/{provider}/callback' AS path_pattern, '渠道回调：302 重定向回前端回调页（成功带一次性登录码，失败带错误标记）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/config' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/config' AS path_pattern, '列出本租户的配置（可按前缀过滤）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/internal/enabled-ids' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/internal/enabled-ids' AS path_pattern, '内网查询可用租户 ID（启用且未过期），供档案/知识库等后台任务按租户执行' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/members' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/members' AS path_pattern, '查询当前租户成员（Wave 5' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/page' AS path_pattern, '分页查询租户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/password-policy' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/password-policy' AS path_pattern, '查询本租户口令策略（REQ-SEC-023）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/tenant/v1/{id}' AS path_pattern, '租户详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-group/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user-group/v1/page' AS path_pattern, '分页查询用户组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-group/v1/{id}/members' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user-group/v1/{id}/members' AS path_pattern, '查询组成员用户 ID 列表' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-profile/v1/{userId}/credentials/{credentialId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user-profile/v1/{userId}/credentials/{credentialId}' AS path_pattern, '查看证件号明文（敏感读：QUERY 审计且不记录返回结果）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-profile/v1/{userId}/view' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user-profile/v1/{userId}/view' AS path_pattern, '查询用户身份档案（脱敏视图）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/enable-request/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/enable-request/page' AS path_pattern, '分页查询启用申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/import/template' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/import/template' AS path_pattern, '下载用户导入模板（权限中心扩展 M4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/internal/by-role' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/internal/by-role' AS path_pattern, '按角色编码查询内网通讯录（仅启用用户）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/internal/directory' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/internal/directory' AS path_pattern, '分页查询内网通讯录（仅启用用户，手机号/邮箱脱敏）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/internal/{id}/data-scope' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/internal/{id}/data-scope' AS path_pattern, '解析指定用户的数据范围（部门子树 + 角色 + ABAC 属性 + 默认范围）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/page' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/page' AS path_pattern, '分页查询用户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/{id}' AS path_pattern, '用户详情' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}/attrs' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/{id}/attrs' AS path_pattern, 'ABAC 属性读取' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}/roles' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'GET' AS http_method, '/user/v1/{id}/roles' AS path_pattern, '查询用户已分配角色 ID' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/blacklist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/gateway/blacklist' AS path_pattern, '新增黑名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/gateway/route-overrides/{routeId}' AS path_pattern, '新增路由覆盖' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/whitelist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/gateway/whitelist' AS path_pattern, '新增白名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/internal/resource/report' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/internal/resource/report' AS path_pattern, '服务启动上报资源清单' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/login' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/login' AS path_pattern, '登录：成功与失败均留痕（失败原因记录在 error_msg）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/logout' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/logout' AS path_pattern, '登出：使请求头中的 accessToken 与 {@code whale_refresh_token} Cookie 中的 refreshToken' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/reauth' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/reauth' AS path_pattern, '校验当前用户口令并发放 step-up 凭证' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/refresh' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/refresh' AS path_pattern, '刷新 Token：凭 {@code whale_refresh_token} Cookie 换发新令牌（请求体不再传入 refreshToken）' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/register' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/register' AS path_pattern, '自助注册账号' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/resource/sync' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/resource/sync' AS path_pattern, '触发资源对账（返回差异统计）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/resource/{id}/whitelist' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/resource/{id}/whitelist' AS path_pattern, '把资源加入网关白名单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/tenant/switch' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/auth/v1/tenant/switch' AS path_pattern, '切换租户：同一 {@code userId} / {@code sub} 只更换令牌租户上下文与角色' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/brand/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/brand/v1' AS path_pattern, '新增品牌配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/dept/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/dept/v1' AS path_pattern, '创建部门' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/menu/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/menu/v1' AS path_pattern, '创建菜单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/oauth-client/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/oauth-client/v1' AS path_pattern, '注册客户端：密钥明文仅本次返回' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/oauth-client/v1/{id}/secret' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/oauth-client/v1/{id}/secret' AS path_pattern, '轮换客户端密钥：旧密钥立即失效' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/perm-strategy/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/perm-strategy/v1' AS path_pattern, '新增权限策略' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/permission/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/permission/v1' AS path_pattern, '创建权限点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/role-constraint/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/role-constraint/v1' AS path_pattern, '新增角色约束' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/role/v1' AS path_pattern, '创建角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/groups' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/role/v1/groups' AS path_pattern, '新建角色组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/groups/{id}/roles' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/role/v1/groups/{id}/roles' AS path_pattern, '全量设置组内角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/{id}/permissions' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/role/v1/{id}/permissions' AS path_pattern, '全量覆盖分配权限：授权变更属敏感操作，必留痕' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/social/v1/bind/authorize' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/social/v1/bind/authorize' AS path_pattern, '绑定意图：为当前登录用户生成渠道授权页 URL' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/social/v1/login' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/social/v1/login' AS path_pattern, '一次性登录码换令牌：成功后下发 refresh/CSRF Cookie' AS resource_name, 'WHITELIST' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/tenant/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/tenant/v1' AS path_pattern, '开通租户：创建租户并初始化管理员、默认角色、菜单与部门根' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user-group/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user-group/v1' AS path_pattern, '新增用户组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1' AS path_pattern, '创建用户：参数含密码，落库前由脱敏器置为掩码' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/enable-request/{requestId}/approve' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/enable-request/{requestId}/approve' AS path_pattern, '批准启用申请并启用账号' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/enable-request/{requestId}/reject' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/enable-request/{requestId}/reject' AS path_pattern, '驳回启用申请' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/export' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/export' AS path_pattern, '导出用户：≤5 万行直传 xlsx，超限返回 whale-file 文件引用（权限中心扩展 M4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/import/commit' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/import/commit' AS path_pattern, '导入提交：统一临时口令为敏感信息，审计不记录请求参数（权限中心扩展 M4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/import/preview' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/import/preview' AS path_pattern, '导入预检：参数含上传文件，审计不记录请求参数（权限中心扩展 M4）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/internal/config/batch-get' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/internal/config/batch-get' AS path_pattern, '批量读取多个用户在多个配置键上的生效值（合并优先级：用户 &gt; 租户 &gt; 未配置）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/internal/config/locale/batch-resolve' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/internal/config/locale/batch-resolve' AS path_pattern, '批量解析多个用户的生效语言（用户 &gt; 租户 &gt; 默认 {@code zh-CN}）' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/internal/config/set' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/internal/config/set' AS path_pattern, '写入（upsert）一个用户在某个配置键上的值' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/internal/exists' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/internal/exists' AS path_pattern, '批量校验用户是否存在且启用' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/internal/lifecycle' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/internal/lifecycle' AS path_pattern, '执行人员生命周期动作' AS resource_name, 'INTERNAL' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/enable-request' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/{id}/enable-request' AS path_pattern, '提交用户启用申请（双人复核）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/roles' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/{id}/roles' AS path_pattern, '全量覆盖分配角色：授权变更属敏感操作，必留痕' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/tenants' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'POST' AS http_method, '/user/v1/{id}/tenants' AS path_pattern, '为用户绑定可进入的租户（Wave 5' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/blacklist/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/gateway/blacklist/{id}' AS path_pattern, '更新黑名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/gateway/route-overrides/{routeId}' AS path_pattern, '更新路由覆盖' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/whitelist/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/gateway/whitelist/{id}' AS path_pattern, '更新白名单条目' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/password' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/password' AS path_pattern, '自助改密：当前登录用户修改本人口令（REQ-SEC-023）' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/doc-setting' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/resource/doc-setting' AS path_pattern, '更新接口文档两态设置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/access-mode' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/resource/{id}/access-mode' AS path_pattern, '变更资源治理状态' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/permissions' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/resource/{id}/permissions' AS path_pattern, '替换资源绑定的权限码集合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/visibility' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/resource/{id}/visibility' AS path_pattern, '变更资源对外可见级别' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/user-config' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/auth/v1/user-config' AS path_pattern, 'upsert 一条当前用户的配置' AS resource_name, 'AUTHENTICATED' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/brand/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/brand/v1/{id}' AS path_pattern, '编辑品牌配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/dept/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/dept/v1/{id}' AS path_pattern, '更新部门' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/menu/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/menu/v1/{id}' AS path_pattern, '更新菜单' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/oauth-client/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/oauth-client/v1/{id}' AS path_pattern, '编辑客户端配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/perm-strategy/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/perm-strategy/v1/{id}' AS path_pattern, '编辑权限策略（策略编码不可变）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/perm-strategy/v1/{id}/default' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/perm-strategy/v1/{id}/default' AS path_pattern, '设置为默认策略（同租户仅一条，其余自动取消）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/permission/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/permission/v1/{id}' AS path_pattern, '更新权限点' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role-constraint/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/role-constraint/v1/{id}' AS path_pattern, '编辑角色约束（约束编码不可变）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role/v1/groups/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/role/v1/groups/{id}' AS path_pattern, '编辑角色组' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/role/v1/{id}' AS path_pattern, '更新角色' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/config' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/config' AS path_pattern, 'upsert 一条租户配置' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/members/{userId}/roles' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/members/{userId}/roles' AS path_pattern, '全量覆盖成员在当前租户内的角色：授权变更属敏感操作，必留痕' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/password-policy' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/password-policy' AS path_pattern, '配置本租户口令策略（REQ-SEC-023）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/{id}' AS path_pattern, '更新租户名称与配额' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}/renew' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/{id}/renew' AS path_pattern, '租户续期' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/tenant/v1/{id}/status' AS path_pattern, '启用/停用租户' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-group/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user-group/v1/{id}' AS path_pattern, '编辑用户组（组编码不可变）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-group/v1/{id}/members' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user-group/v1/{id}/members' AS path_pattern, '全量替换静态组成员（空列表表示清空' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-profile/v1/{userId}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user-profile/v1/{userId}' AS path_pattern, '保存用户身份档案（整体替换子集合' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user/v1/{id}' AS path_pattern, '更新用户：参数可能含密码，落库前由脱敏器置为掩码' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/attrs' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user/v1/{id}/attrs' AS path_pattern, 'ABAC 属性写入（全量覆盖）：影响数据范围判定，属敏感操作必留痕' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/password' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user/v1/{id}/password' AS path_pattern, '重置用户密码：系统生成一次性随机临时口令并返回（REQ-SEC-023）' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/status' AS resource_key, 'API' AS resource_type, 'whale-service-auth' AS service_name, 'PUT' AS http_method, '/user/v1/{id}/status' AS path_pattern, '启停用户：变更账号状态属敏感操作，必留痕' AS resource_name, 'PERMISSION' AS access_mode, 'INTERNAL' AS visibility
    ) AS raw
) AS seed
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource r WHERE r.resource_key = seed.resource_key);

INSERT INTO sys_resource_permission (id, resource_id, perm_code, source)
SELECT base.max_id + seed.rn, r.id, seed.perm_code, 'MANIFEST'
FROM (
    SELECT raw.*, ROW_NUMBER() OVER (ORDER BY raw.resource_key, raw.perm_code) AS rn
    FROM (
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/blacklist/{id}' AS resource_key, 'sys:gateway:blacklist:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'sys:gateway:route-override:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/auth/v1/gateway/whitelist/{id}' AS resource_key, 'sys:gateway:whitelist:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/brand/v1/{id}' AS resource_key, 'sys:brand:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/dept/v1/{id}' AS resource_key, 'sys:dept:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/menu/v1/{id}' AS resource_key, 'sys:menu:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/oauth-client/v1/{id}' AS resource_key, 'sys:oauth:client:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/perm-strategy/v1/{id}' AS resource_key, 'sys:perm:strategy:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/permission/v1/{id}' AS resource_key, 'sys:permission:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role-constraint/v1/{id}' AS resource_key, 'sys:role:constraint:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role/v1/groups/{id}' AS resource_key, 'sys:role:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/role/v1/{id}' AS resource_key, 'sys:role:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/session/v1/{jti}' AS resource_key, 'sys:session:revoke' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user-group/v1/{id}' AS resource_key, 'sys:user:group:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user-profile/v1/{userId}' AS resource_key, 'sys:user:profile:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user/v1/{id}' AS resource_key, 'sys:user:delete' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:DELETE:/user/v1/{id}/tenants/{tenantId}' AS resource_key, 'sys:user:tenant' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/blacklist' AS resource_key, 'sys:gateway:blacklist:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/route-overrides' AS resource_key, 'sys:gateway:route-override:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/gateway/whitelist' AS resource_key, 'sys:gateway:whitelist:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/diff' AS resource_key, 'sys:auth:resource:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/doc-setting' AS resource_key, 'sys:auth:resource:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/page' AS resource_key, 'sys:auth:resource:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/stats' AS resource_key, 'sys:auth:resource:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/auth/v1/resource/{id}' AS resource_key, 'sys:auth:resource:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/brand/v1/page' AS resource_key, 'sys:brand:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/tree' AS resource_key, 'sys:dept:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/dept/v1/{id}' AS resource_key, 'sys:dept:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/login-history/v1/export' AS resource_key, 'sys:login:history:export' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/login-history/v1/page' AS resource_key, 'sys:login:history:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/menu/v1/tree' AS resource_key, 'sys:menu:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/menu/v1/{id}' AS resource_key, 'sys:menu:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/oauth-client/v1/page' AS resource_key, 'sys:oauth:client:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/perm-strategy/v1/page' AS resource_key, 'sys:perm:strategy:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/permission/v1/page' AS resource_key, 'sys:permission:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/permission/v1/{id}' AS resource_key, 'sys:permission:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role-constraint/v1/page' AS resource_key, 'sys:role:constraint:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/groups' AS resource_key, 'sys:role:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/groups/{id}/roles' AS resource_key, 'sys:role:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/page' AS resource_key, 'sys:role:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/{id}' AS resource_key, 'sys:role:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/role/v1/{id}/permissions' AS resource_key, 'sys:role:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/session/v1/page' AS resource_key, 'sys:session:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/config' AS resource_key, 'sys:tenant:config:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/members' AS resource_key, 'sys:tenant:member:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/page' AS resource_key, 'sys:tenant:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/password-policy' AS resource_key, 'sys:tenant:pwdpolicy:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/tenant/v1/{id}' AS resource_key, 'sys:tenant:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-group/v1/page' AS resource_key, 'sys:user:group:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-group/v1/{id}/members' AS resource_key, 'sys:user:group:member' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-profile/v1/{userId}/credentials/{credentialId}' AS resource_key, 'sys:user:profile:credential-view' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user-profile/v1/{userId}/view' AS resource_key, 'sys:user:profile:view' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/enable-request/page' AS resource_key, 'sys:user:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/import/template' AS resource_key, 'sys:user:import' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/page' AS resource_key, 'sys:user:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}' AS resource_key, 'sys:user:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}/attrs' AS resource_key, 'sys:user:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:GET:/user/v1/{id}/roles' AS resource_key, 'sys:user:list' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/blacklist' AS resource_key, 'sys:gateway:blacklist:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'sys:gateway:route-override:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/gateway/whitelist' AS resource_key, 'sys:gateway:whitelist:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/resource/sync' AS resource_key, 'sys:auth:resource:sync' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/auth/v1/resource/{id}/whitelist' AS resource_key, 'sys:auth:resource:whitelist' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/brand/v1' AS resource_key, 'sys:brand:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/dept/v1' AS resource_key, 'sys:dept:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/menu/v1' AS resource_key, 'sys:menu:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/oauth-client/v1' AS resource_key, 'sys:oauth:client:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/oauth-client/v1/{id}/secret' AS resource_key, 'sys:oauth:client:secret' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/perm-strategy/v1' AS resource_key, 'sys:perm:strategy:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/permission/v1' AS resource_key, 'sys:permission:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/role-constraint/v1' AS resource_key, 'sys:role:constraint:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1' AS resource_key, 'sys:role:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/groups' AS resource_key, 'sys:role:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/groups/{id}/roles' AS resource_key, 'sys:role:assign' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/role/v1/{id}/permissions' AS resource_key, 'sys:role:assign' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/tenant/v1' AS resource_key, 'sys:tenant:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user-group/v1' AS resource_key, 'sys:user:group:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1' AS resource_key, 'sys:user:add' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/enable-request/{requestId}/approve' AS resource_key, 'sys:user:status' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/enable-request/{requestId}/reject' AS resource_key, 'sys:user:status' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/export' AS resource_key, 'sys:user:export' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/import/commit' AS resource_key, 'sys:user:import' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/import/preview' AS resource_key, 'sys:user:import' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/enable-request' AS resource_key, 'sys:user:status' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/roles' AS resource_key, 'sys:user:assign' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:POST:/user/v1/{id}/tenants' AS resource_key, 'sys:user:tenant' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/blacklist/{id}' AS resource_key, 'sys:gateway:blacklist:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/route-overrides/{routeId}' AS resource_key, 'sys:gateway:route-override:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/gateway/whitelist/{id}' AS resource_key, 'sys:gateway:whitelist:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/doc-setting' AS resource_key, 'sys:auth:resource:sync' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/access-mode' AS resource_key, 'sys:auth:resource:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/permissions' AS resource_key, 'sys:auth:resource:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/auth/v1/resource/{id}/visibility' AS resource_key, 'sys:auth:resource:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/brand/v1/{id}' AS resource_key, 'sys:brand:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/dept/v1/{id}' AS resource_key, 'sys:dept:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/menu/v1/{id}' AS resource_key, 'sys:menu:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/oauth-client/v1/{id}' AS resource_key, 'sys:oauth:client:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/perm-strategy/v1/{id}' AS resource_key, 'sys:perm:strategy:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/perm-strategy/v1/{id}/default' AS resource_key, 'sys:perm:strategy:set-default' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/permission/v1/{id}' AS resource_key, 'sys:permission:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role-constraint/v1/{id}' AS resource_key, 'sys:role:constraint:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role/v1/groups/{id}' AS resource_key, 'sys:role:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/role/v1/{id}' AS resource_key, 'sys:role:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/config' AS resource_key, 'sys:tenant:config:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/members/{userId}/roles' AS resource_key, 'sys:tenant:member:assign' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/password-policy' AS resource_key, 'sys:tenant:pwdpolicy:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}' AS resource_key, 'sys:tenant:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}/renew' AS resource_key, 'sys:tenant:renew' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/tenant/v1/{id}/status' AS resource_key, 'sys:tenant:status' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-group/v1/{id}' AS resource_key, 'sys:user:group:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-group/v1/{id}/members' AS resource_key, 'sys:user:group:member' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user-profile/v1/{userId}' AS resource_key, 'sys:user:profile:save' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}' AS resource_key, 'sys:user:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/attrs' AS resource_key, 'sys:user:edit' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/password' AS resource_key, 'sys:user:resetpwd' AS perm_code
        UNION ALL
        SELECT 'whale-service-auth:PUT:/user/v1/{id}/status' AS resource_key, 'sys:user:status' AS perm_code
    ) AS raw
) AS seed
JOIN sys_resource r ON r.resource_key = seed.resource_key
CROSS JOIN (SELECT COALESCE(MAX(id), 0) AS max_id FROM sys_resource_permission) AS base
WHERE NOT EXISTS (SELECT 1 FROM sys_resource_permission rp WHERE rp.resource_id = r.id AND rp.perm_code = seed.perm_code);
