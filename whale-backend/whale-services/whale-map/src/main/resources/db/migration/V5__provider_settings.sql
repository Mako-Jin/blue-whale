-- =====================================================================
-- BlueWhale 地图服务（whale-map） Flyway 版本化迁移 V5
-- =====================================================================
-- 适用库   : bluewhale_map（MySQL 8.0+，utf8mb4）
-- 本轮内容 : 管理员可页面配置的供应商接入、调用方 IP 白名单与月度配额
--
-- 口径说明（三张表都没有 tenant_id）：
--   地图供应商 Key 与配额是平台级共享资源：全租户共用一套 Key、一份月度额度。
--   这不是"偷懒不隔离"，而是供应商按 Key 计量，按租户各存一份 Key 只会让同一份
--   额度被重复计算。租户维度的用量仍留在 V1 的 map_quota_usage（仅用于趋势统计）。
--   因为无 tenant_id，对应 Mapper 必须 @InterceptorIgnore(tenantLine = "true")，
--   否则租户插件会自动追加 tenant_id 条件并报 Unknown column。
--
-- 为什么 Key 存密文：
--   管理页面需要回显，但明文落库等于把供应商账号写在数据库备份里。
--   这里只存 AES-GCM 密文（Base64: iv || ciphertext）与脱敏串（f24b****3bc3），
--   解密密钥来自环境变量 WHALE_MAP_SECRET_KEY，不进数据库、不入 Git。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 供应商接入配置（每供应商一行）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS map_provider_setting (
    id              BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    provider        VARCHAR(16)   NOT NULL                COMMENT '供应商名：amap/tencent',
    api_key_cipher  TEXT          NULL                    COMMENT 'AES-GCM 加密后的 Key（Base64: iv||ciphertext）',
    api_key_masked  VARCHAR(32)   DEFAULT NULL            COMMENT '脱敏 Key（仅页面回显，如 f24b****3bc3）',
    base_url        VARCHAR(255)  NOT NULL                COMMENT '接口基址',
    monthly_quota   INT           NOT NULL DEFAULT 0      COMMENT '月度配额上限（0 表示不限）',
    status          TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用（停用即视为未配置）',
    version         INT           NOT NULL DEFAULT 1      COMMENT '配置版本（每次保存 +1）',
    updated_by      BIGINT        DEFAULT NULL            COMMENT '最后修改人用户ID',
    create_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_map_provider_setting (provider)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='地图供应商接入配置';

-- ---------------------------------------------------------------------
-- 2. 调用方 IP 白名单（单行配置）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS map_access_setting (
    id              BIGINT        NOT NULL                COMMENT '主键ID（固定单行）',
    ip_whitelist    TEXT          NULL                    COMMENT 'IP/CIDR 白名单，每行一个；空表示不限制',
    updated_by      BIGINT        DEFAULT NULL            COMMENT '最后修改人用户ID',
    create_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='地图服务调用方 IP 白名单';

-- ---------------------------------------------------------------------
-- 3. 供应商月度配额用量（跨实例共享，跨月自然换行）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS map_quota_monthly (
    id              BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    provider        VARCHAR(16)   NOT NULL                COMMENT '供应商名',
    usage_month     CHAR(7)       NOT NULL                COMMENT '统计月份（YYYY-MM）',
    used_count      INT           NOT NULL DEFAULT 0      COMMENT '本月已用次数',
    limit_count     INT           NOT NULL DEFAULT 0      COMMENT '本月上限（0 表示不限；读取时以配置为准）',
    create_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    PRIMARY KEY (id),
    UNIQUE KEY uk_map_quota_month (provider, usage_month)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='地图供应商月度配额用量';
