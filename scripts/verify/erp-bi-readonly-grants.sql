-- =============================================================================
-- ERP 外部 BI 只读账号收权模板
-- =============================================================================
-- 目标：外部 BI 只能 SELECT v_erp_bi_* 视图，不能读交易基表，更不能写任何数据。
-- 用法：
--   1. 替换 __BI_USER__ / __BI_HOST__ / __BI_PASSWORD__ / __ERP_DB__
--   2. mysql -h <host> -u root -p < scripts/verify/erp-bi-readonly-grants.sql
--   3. 执行文末三条验证，全部 PASS 才允许接入
-- 说明：
--   · 账号已存在时 CREATE USER IF NOT EXISTS 不改密码；轮换用 ALTER USER。
--   · 新增数据集时先登记 erp_bi_external_dataset，再在此追加对应视图的 SELECT。
-- =============================================================================

CREATE USER IF NOT EXISTS '__BI_USER__'@'__BI_HOST__' IDENTIFIED BY '__BI_PASSWORD__';

GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_catalog` TO '__BI_USER__'@'__BI_HOST__';
GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_sales_fact` TO '__BI_USER__'@'__BI_HOST__';
GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_cost_fact` TO '__BI_USER__'@'__BI_HOST__';
GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_stock_fact` TO '__BI_USER__'@'__BI_HOST__';
GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_receivable_fact` TO '__BI_USER__'@'__BI_HOST__';
GRANT SELECT ON `__ERP_DB__`.`v_erp_bi_quality_fact` TO '__BI_USER__'@'__BI_HOST__';

FLUSH PRIVILEGES;

-- -----------------------------------------------------------------------------
-- 验证：01 只应出现 6 个视图；02/03 必须是 0
-- -----------------------------------------------------------------------------
SELECT '01 BI 账号可访问对象(仅 v_erp_bi_*)' AS check_name,
       GROUP_CONCAT(table_name ORDER BY table_name) AS actual,
       IF(COUNT(*) = 6 AND SUM(table_name LIKE 'v_erp_bi_%') = 6, 'PASS', 'FAIL') AS result
FROM information_schema.TABLE_PRIVILEGES
WHERE table_schema = '__ERP_DB__'
  AND grantee = CONCAT('''', '__BI_USER__', '''@''', '__BI_HOST__', '''');

SELECT '02 写权限数(期望0)' AS check_name, '0' AS expected,
       CAST(COUNT(*) AS CHAR) AS actual,
       IF(COUNT(*) = 0, 'PASS', 'FAIL') AS result
FROM information_schema.TABLE_PRIVILEGES
WHERE table_schema = '__ERP_DB__'
  AND grantee = CONCAT('''', '__BI_USER__', '''@''', '__BI_HOST__', ''')
  AND privilege_type IN ('INSERT', 'UPDATE', 'DELETE');

SELECT '03 交易基表权限数(期望0)' AS check_name, '0' AS expected,
       CAST(COUNT(*) AS CHAR) AS actual,
       IF(COUNT(*) = 0, 'PASS', 'FAIL') AS result
FROM information_schema.TABLE_PRIVILEGES
WHERE table_schema = '__ERP_DB__'
  AND grantee = CONCAT('''', '__BI_USER__', '''@''', '__BI_HOST__', ''')
  AND table_name NOT LIKE 'v_erp_bi_%';
