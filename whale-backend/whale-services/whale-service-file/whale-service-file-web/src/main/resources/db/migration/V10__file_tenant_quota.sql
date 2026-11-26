-- =====================================================================
-- whale-file：租户差异化配额覆盖表（批次 7 待做项 2）
-- =====================================================================
-- 背景：租户/桶上限此前只有全局配置 whale.file.quota.tenant-bytes /
--       bucket-bytes，所有租户共用一条线。新增覆盖表后，按当前租户上下文
--       优先取本表的值；无记录时回落全局配置，升级前后行为不变。
-- 口径：
--   1) 一行一个租户，tenant_id 唯一；
--   2) tenant_bytes / bucket_bytes <= 0 表示该维度不限（与 StorageQuota 同口径）；
--   3) 行级租户插件会按 TenantContext 自动追加 tenant_id 条件；管理接口
--      只允许操作当前租户，跨租户须先切换租户上下文，避免平台超管误改别家配额；
--   4) CREATE TABLE IF NOT EXISTS 保证重复执行不报错。
-- =====================================================================

CREATE TABLE IF NOT EXISTS file_tenant_quota (
    id BIGINT NOT NULL AUTO_INCREMENT COMMENT '主键',
    tenant_id BIGINT NOT NULL COMMENT '租户 ID（一租户一行）',
    tenant_bytes BIGINT NOT NULL DEFAULT 0 COMMENT '租户级配额字节数；<=0 不限',
    bucket_bytes BIGINT NOT NULL DEFAULT 0 COMMENT '单桶配额字节数；<=0 不限',
    create_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_file_tenant_quota_tenant (tenant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='文件租户配额覆盖';

-- 完成。校验建议：
--   SELECT tenant_id, tenant_bytes, bucket_bytes FROM file_tenant_quota;
