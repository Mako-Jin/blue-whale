-- =============================================================================
-- 文件        : V60__bi_dashboard_menu_visible.sql
-- 说明        : whale-bi M2 大屏编辑器页面落地，将 /bi/dashboard 菜单从隐藏改为可见
--
-- 背景：
--   V58 建 BI 菜单时大屏页面尚未实现，visible 先置 0。M2 已交付大屏列表、三栏编辑器
--   （CANVAS / GRID、拖拽吸附、层级、锁定、主题）与发布/回滚、全屏查看，本迁移只做
--   菜单可见性翻转。权限点 2466/2467/2468 在 V58 已登记，不新增号段。
--
-- 幂等约定：
--   1. 只更新 visible = 0 的行，重复执行无副作用；
--   2. 覆盖平台租户与已复制菜单的业务租户（按 path 匹配）；
--   3. 无 DROP / TRUNCATE / DELETE。
-- =============================================================================

UPDATE sys_menu
SET visible = 1
WHERE path = '/bi/dashboard'
  AND menu_type = 'MENU'
  AND visible = 0
  AND status = 1
  AND deleted = 0;
