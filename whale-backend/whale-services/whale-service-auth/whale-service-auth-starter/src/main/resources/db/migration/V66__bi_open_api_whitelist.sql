-- =============================================================================
-- 文件        : V66__bi_open_api_whitelist.sql
-- 说明        : whale-bi 开放 API 补入网关白名单（AppKey + HMAC 签名，无登录态）
--
-- 背景：
--   1. 自建 BI 的开放 API 走 `/bi/open/v1/**`（`/query`、`/dashboard/{code}/spec`、
--      `/embed/{code}/data`），鉴权是 `X-Bi-AppKey/X-Bi-Timestamp/X-Bi-Nonce/X-Bi-Sign`
--      四头 HMAC，调用方是**外部系统的后端**，天然没有平台登录态；
--      不在白名单时网关在 JWT 层直接 401，签名校验永远走不到。
--   2. 安全边界不因白名单放宽：bi 服务内仍强制「启停 → 时间窗 → 签名（常量时间比较）
--      → nonce 去重 → 限流 → 数据集白名单 / 范围」六道闸门；白名单只跳过 JWT 一层。
--   3. 管理端 `/bi/v1/**` **不放行**（必须带登录态与 `sys:bi:*` 权限）。
--   4. 嵌入页 `/bi/embed/**` 是前端（Nginx，8126 / `/bi`）承接的静态路由，
--      不经网关，故此处不登记，避免把页面路径放进 API 白名单。
--
-- 幂等：
--   - 白名单判重键 path_pattern + http_method + scope + tenant_id（uk_gateway_whitelist）；
--   - 不新增权限点、不改租户配置；全脚本无 DROP / TRUNCATE / DELETE。
-- =============================================================================

SET @next_whitelist_id = (SELECT COALESCE(MAX(id), 0) + 1 FROM sys_gateway_whitelist);
SET @next_whitelist_sort = (SELECT COALESCE(MAX(sort_no), 0) + 1 FROM sys_gateway_whitelist);

INSERT INTO sys_gateway_whitelist (id, path_pattern, http_method, scope, tenant_id, source, remark, status, sort_no)
SELECT @next_whitelist_id, '/bi/open/**', '*', 'PLATFORM', 0, 'MIGRATION',
       'BI 开放 API（AppKey + HMAC 签名，外部后端调用，无登录态）', 1, @next_whitelist_sort
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_gateway_whitelist
                  WHERE path_pattern = '/bi/open/**' AND http_method = '*'
                    AND scope = 'PLATFORM' AND tenant_id = 0);
