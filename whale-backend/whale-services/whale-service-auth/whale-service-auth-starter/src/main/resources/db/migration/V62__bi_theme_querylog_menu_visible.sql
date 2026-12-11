-- =============================================================================
-- 文件        : V62__bi_theme_querylog_menu_visible.sql
-- 说明        : whale-bi M4 主题与查询审计页面落地，将 /bi/theme 与 /bi/query-log
--               菜单从隐藏改为可见
--
-- 背景：
--   V58 建 BI 菜单时主题页与查询审计页尚未实现，visible 先置 0。M4 已交付
--   主题管理、目录树、查询审计落库与慢查询榜，本迁移只做菜单可见性翻转。
--   权限点 2470（主题维护）与 2472（查询审计）在 V58 已登记，不新增号段。
--
-- 幂等约定：
--   1. 只更新 visible = 0 的行，重复执行无副作用；
--   2. 覆盖平台租户与已复制菜单的业务租户（按 path 匹配）；
--   3. 无 DROP / TRUNCATE / DELETE。
-- =============================================================================

UPDATE sys_menu
SET visible = 1
WHERE path IN ('/bi/theme', '/bi/query-log')
  AND menu_type = 'MENU'
  AND visible = 0
  AND status = 1
  AND deleted = 0;
