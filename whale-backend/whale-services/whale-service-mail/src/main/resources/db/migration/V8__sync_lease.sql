-- ============================================================
-- V8：定时同步互斥租约
--
-- 背景：MailSyncServiceImpl 的 @Scheduled 在每个实例上都会触发，而
-- selectSyncTargetsAcrossTenants 取的是全量账号，多实例部署时同一账号会被
-- 多个实例同时拉取：重复的 IMAP 流量、重复的规则命中计数，并发插入还会撞
-- 唯一键把整轮同步打断。
--
-- 为什么不用 Redis 分布式锁：邮箱服务的锁粒度是「账号 × 分钟级」，一条带
-- 到期时间的列就能表达；更重要的是同步进程被强杀后租约到期自动失效，
-- 不需要额外的清理任务，也不给邮件服务引入新的中间件依赖。
--
-- 语义：
--   sync_lease_owner 为空 / 租约已过期 / owner 就是自己 → 可抢占；
--   抢占成功的实例负责在 finally 里把两列清空（WHERE owner = 自己）。
-- ============================================================

ALTER TABLE mail_account
    ADD COLUMN sync_lease_owner VARCHAR(64) NULL COMMENT '同步租约持有者（实例标识）' AFTER last_sync_time,
    ADD COLUMN sync_lease_until DATETIME    NULL COMMENT '同步租约到期时间，过期后可被其他实例抢占' AFTER sync_lease_owner;
