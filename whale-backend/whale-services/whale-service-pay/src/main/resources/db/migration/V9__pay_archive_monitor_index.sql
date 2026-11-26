-- =====================================================================
-- 归档可观测性所需的四组单列索引
-- ---------------------------------------------------------------------
-- 1) 积压查询（每 10 分钟一次）：
--      SELECT COUNT(*) FROM pay_transaction      WHERE create_time < ?
--      SELECT COUNT(*) FROM pay_notify_task      WHERE status='SUCCESS' AND create_time < ?
--    热表现有的 idx_tenant_create_time 最左列是 tenant_id，跨租户的归档谓词用不上它，
--    会退化成全索引扫描；加单列 create_time 后只扫「已过期那一段」。
-- 2) 容量/超期查询（每小时一次）：
--      SELECT COUNT(*) FROM pay_*_history WHERE create_time < ?
--    归档表只有 (tenant_id, create_time)，同一问题，同样补单列索引。
--
-- 为什么值得为此加四个索引：归档与监控都是无人值守的后台路径，扫描代价会被
-- 「每 10 分钟一次」放大成持续负载；单列索引只占 create_time 的宽度，
-- 而这两张表的写入是支付/通知链路，索引维护成本远低于反复全表扫描。
--
-- 幂等口径：先查 information_schema.STATISTICS 再决定是否 ADD INDEX，可重复执行。
-- =====================================================================

SET @has_tx_ct = (SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pay_transaction' AND INDEX_NAME = 'idx_create_time');
SET @ddl = IF(@has_tx_ct = 0,
    'ALTER TABLE pay_transaction ADD INDEX idx_create_time (create_time)',
    'SELECT ''pay_transaction.idx_create_time 已存在，跳过''');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_notify_ct = (SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pay_notify_task' AND INDEX_NAME = 'idx_create_time');
SET @ddl = IF(@has_notify_ct = 0,
    'ALTER TABLE pay_notify_task ADD INDEX idx_create_time (create_time)',
    'SELECT ''pay_notify_task.idx_create_time 已存在，跳过''');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_tx_hist_ct = (SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pay_transaction_history' AND INDEX_NAME = 'idx_create_time');
SET @ddl = IF(@has_tx_hist_ct = 0,
    'ALTER TABLE pay_transaction_history ADD INDEX idx_create_time (create_time)',
    'SELECT ''pay_transaction_history.idx_create_time 已存在，跳过''');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_notify_hist_ct = (SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pay_notify_task_history' AND INDEX_NAME = 'idx_create_time');
SET @ddl = IF(@has_notify_hist_ct = 0,
    'ALTER TABLE pay_notify_task_history ADD INDEX idx_create_time (create_time)',
    'SELECT ''pay_notify_task_history.idx_create_time 已存在，跳过''');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- =====================================================================
-- 完成。校验建议：
--   SHOW INDEX FROM pay_transaction WHERE Key_name = 'idx_create_time';
--   SELECT COUNT(*) FROM pay_transaction WHERE create_time < NOW() - INTERVAL 180 DAY;  -- 应走 range
-- =====================================================================
