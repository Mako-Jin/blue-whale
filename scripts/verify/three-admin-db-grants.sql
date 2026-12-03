-- =============================================================================
-- 三员分立：审计库应用账号按表收权（等保 2.0 审计记录防篡改的第二道防线）
-- =============================================================================
-- 目标：审计服务使用的数据库账号只保留 audit_log 的 SELECT / INSERT，
--       不授予 UPDATE / DELETE / DROP / ALTER。代码层已有追加写保护与数据库触发器，
--       账号权限是最后一道「即使拿到连接也改不了历史」的兜底。
--
-- 用法：
--   1. 替换 __AUDIT_USER__ / __AUDIT_HOST__ / __AUDIT_PASSWORD__ / __AUDIT_DB__
--   2. mysql -h <host> -u root -p < scripts/verify/three-admin-db-grants.sql
--   3. 执行文末「验证」段落，确认全库级 UPDATE/DELETE 权限为 0
--
-- 注意：
--   · 账号已存在时 CREATE USER IF NOT EXISTS 不会改密码；轮换密码请用 ALTER USER。
--   · 审计服务若还需读其它表（归档水位等），按同样原则只加 SELECT。
--   · 库名/账号名以实际部署为准，本文件是可重复执行的收权模板。
-- =============================================================================

CREATE USER IF NOT EXISTS '__AUDIT_USER__'@'__AUDIT_HOST__' IDENTIFIED BY '__AUDIT_PASSWORD__';

-- 只读 + 追加写：审计记录不可修改、不可删除
GRANT SELECT, INSERT ON `__AUDIT_DB__`.`audit_log` TO '__AUDIT_USER__'@'__AUDIT_HOST__';

-- 归档水位/归档任务表按需补 SELECT（只读）；不使用归档可删除本段
-- GRANT SELECT ON `__AUDIT_DB__`.`audit_archive_watermark` TO '__AUDIT_USER__'@'__AUDIT_HOST__';

FLUSH PRIVILEGES;

-- -----------------------------------------------------------------------------
-- 验证：01 应只出现 SELECT/INSERT；02 必须 PASS（无库级写权限）
-- -----------------------------------------------------------------------------
SELECT '01 audit_log 表级权限(仅 SELECT/INSERT)' AS check_name,
       GROUP_CONCAT(privilege_type ORDER BY privilege_type) AS actual,
       IF(GROUP_CONCAT(privilege_type ORDER BY privilege_type) = 'INSERT,SELECT', 'PASS', 'FAIL') AS result
FROM information_schema.TABLE_PRIVILEGES
WHERE table_schema = '__AUDIT_DB__'
  AND table_name = 'audit_log'
  AND grantee = CONCAT('''', '__AUDIT_USER__', '''@''', '__AUDIT_HOST__', '''');

SELECT '02 全库级写权限数(期望0)' AS check_name, '0' AS expected,
       CAST(COUNT(*) AS CHAR) AS actual,
       IF(COUNT(*) = 0, 'PASS', 'FAIL') AS result
FROM information_schema.SCHEMA_PRIVILEGES
WHERE table_schema = '__AUDIT_DB__'
  AND grantee = CONCAT('''', '__AUDIT_USER__', '''@''', '__AUDIT_HOST__', ''')
  AND privilege_type IN ('UPDATE', 'DELETE', 'DROP', 'ALTER', 'ALL PRIVILEGES');
