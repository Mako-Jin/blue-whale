-- =============================================================================
-- 文件        : V52__map_permission_id_collision_fix.sql
-- 说明        : 修复地图权限 2114 撞号（provider:manage / fence:manage）
--
-- 背景：
--   V51 把 sys:map:provider:manage 放到 2114，migration-5.92 把
--   sys:map:fence:manage 也放到 2114。幂等条件 `WHERE id = 2114 OR perm_code = ?`
--   会让后执行的那份整条跳过，结果是一个权限点静默缺失、接口一路 403。
--
-- 口径：
--   2114 保留给 sys:map:provider:manage；围栏管理迁到 2116。
--   先复制新行、再迁授权、最后删旧行，避免主键被外键引用时直接 UPDATE 失败。
-- 权限编号 : 地图段 2110–2116；本脚本使用 2114 / 2116
-- =============================================================================

-- 1. 围栏管理迁到 2116（若旧库里仍占用 2114）
INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2116, parent_id, perm_code, perm_name, perm_type, path, method, 2116, status
FROM sys_permission
WHERE id = 2114
  AND perm_code = 'sys:map:fence:manage'
  AND NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2116 OR perm_code = 'sys:map:fence:manage');

-- 2. 已按旧 ID 授出去的围栏权限跟随迁移
UPDATE sys_role_permission
SET permission_id = 2116
WHERE permission_id = 2114
  AND EXISTS (SELECT 1 FROM sys_permission WHERE id = 2116 AND perm_code = 'sys:map:fence:manage');

-- 3. 腾出的 2114 归还给供应商配置管理
DELETE FROM sys_permission
WHERE id = 2114
  AND perm_code = 'sys:map:fence:manage';

INSERT INTO sys_permission (id, parent_id, perm_code, perm_name, perm_type, path, method, sort_no, status)
SELECT 2114, 0, 'sys:map:provider:manage', '管理地图供应商配置', 'API',
       '/map/provider/settings/{provider},/map/access/settings', 'PUT', 2114, 1
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM sys_permission WHERE id = 2114 OR perm_code = 'sys:map:provider:manage');

-- 4. V51 的授权在权限缺失时被幂等跳过，这里补授
INSERT INTO sys_role_permission (id, role_id, permission_id)
SELECT CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED), r.id, p.id
FROM sys_role r
JOIN sys_permission p ON p.perm_code = 'sys:map:provider:manage' AND p.deleted = 0 AND p.status = 1
WHERE r.deleted = 0 AND r.status = 1 AND r.role_code IN ('tenant_admin', 'system_admin')
  AND NOT EXISTS (
      SELECT 1 FROM sys_role_permission tgt
      WHERE tgt.id = CAST(CONV(SUBSTR(MD5(CONCAT(r.id, ':', p.id)), 1, 15), 16, 10) AS UNSIGNED)
         OR (tgt.role_id = r.id AND tgt.permission_id = p.id));
