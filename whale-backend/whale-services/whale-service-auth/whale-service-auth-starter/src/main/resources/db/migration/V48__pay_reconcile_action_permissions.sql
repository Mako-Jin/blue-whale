-- =============================================================================
-- 文件        : V48__pay_reconcile_action_permissions.sql
-- 说明        : 对账处置与手动触发对账的权限点种子
--
-- 背景：
--   PayReconcileController 的两个写动作一直要求独立权限码，但从未播种：
--     POST /pay/v1/reconcile/diff/{id}/handle  -> sys:pay:reconcile:handle
--     POST /pay/v1/reconcile/batch            -> sys:pay:reconcile:run
--   查询用的 sys:pay:reconcile（id 245）只有读语义。缺少种子意味着除硬旁路的
--   super_admin 外一律 403：租户管理员看得见对账批次与差异，却点不动「处置」
--   和「立即对账」——编译、启动、单测全绿，只有真人点按钮才暴露。
--
-- 边界：
--   1. 权限 ID 2426/2427 接续 V47 的 2424/2425，全库未占用；
--   2. 只授予 tenant_admin：按三员分立口径，system_admin（系统管理员）不管资金账，
--      super_admin 由系统内置全量权限覆盖；
--   3. 均为 NOT EXISTS 插入，可重复执行。
-- =============================================================================

-- ---------------------------------------------------------------------
-- 1. 权限点
-- ---------------------------------------------------------------------
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2426, 0, 'sys:pay:reconcile:handle', '对账差异处置', 'API',
       '/pay/v1/reconcile/diff/{id}/handle', 'POST', 2426, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2426 OR perm_code = 'sys:pay:reconcile:handle');

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2427, 0, 'sys:pay:reconcile:run', '手动触发批量对账', 'API',
       '/pay/v1/reconcile/batch', 'POST', 2427, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2427 OR perm_code = 'sys:pay:reconcile:run');

-- ---------------------------------------------------------------------
-- 2. 授权：租户管理员
-- ---------------------------------------------------------------------
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED) AS id,
       r.id AS role_id, p.id AS permission_id
FROM sys_role r
JOIN sys_permission p ON p.perm_code IN ('sys:pay:reconcile:handle', 'sys:pay:reconcile:run')
     AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code = 'tenant_admin'
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));

-- =============================================================================
-- 完成。校验建议：
--   SELECT id, perm_code, path, method FROM sys_permission WHERE perm_code LIKE 'sys:pay:reconcile%';
--   SELECT r.role_code, p.perm_code FROM sys_role_permission rp
--     JOIN sys_role r ON r.id = rp.role_id
--     JOIN sys_permission p ON p.id = rp.permission_id
--    WHERE p.perm_code LIKE 'sys:pay:reconcile:%';
-- =============================================================================
