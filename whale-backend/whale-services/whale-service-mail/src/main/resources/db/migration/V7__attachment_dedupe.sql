-- ============================================================
-- V7：附件登记幂等键
--
-- 背景：附件按需登记（首次打开详情时回源 IMAP 并写入文件服务），
-- 并发打开同一封邮件会各写一行，导致附件列表重复。
-- 应用侧已按 messageId 串行化，这里再补数据库唯一键兜底跨实例并发。
--
-- 键选择 (tenant_id, message_id, content_id)：
--   1. 内联附件（cid 图片）的 Content-ID 在同一封邮件内唯一，可安全去重；
--   2. 普通附件的 content_id 为 NULL，MySQL 唯一索引不约束 NULL，
--      因此同名普通附件不会被误判为重复。
-- 执行注意：先清理历史并发产生的重复内联行，再建唯一键，
-- 避免存量脏数据导致 ALTER 失败。
-- ============================================================

DELETE a1 FROM mail_attachment a1
    JOIN mail_attachment a2
      ON a1.tenant_id = a2.tenant_id
     AND a1.message_id = a2.message_id
     AND a1.content_id = a2.content_id
     AND a1.id > a2.id
WHERE a1.content_id IS NOT NULL
  AND a2.content_id IS NOT NULL;

ALTER TABLE mail_attachment
    ADD UNIQUE KEY uk_tenant_message_content (tenant_id, message_id, content_id);
