-- =====================================================================
-- BlueWhale 自建 BI 服务（whale-bi）Flyway 基线脚本
-- =====================================================================
-- 库名       : bluewhale_bi（空库启动由 Flyway 自动建表）
-- 数据库版本 : MySQL 8.0+
-- 字符集     : utf8mb4，排序规则 utf8mb4_general_ci
-- 存储引擎   : InnoDB
-- 公共字段   : id BIGINT（雪花算法生成）、tenant_id、create_time、update_time、
--              created_by、updated_by、deleted TINYINT（逻辑删除：0 未删除 / 1 已删除）、
--              version BIGINT（行版本号，编辑保存走乐观锁）
-- 业务口径   : 数据源、图表、大屏等配置一律按 tenant_id 行级隔离；业务唯一键统一按
--              (tenant_id, code, deleted) 收敛，逻辑删除后同编码可再次创建。
-- 脚本约束   : 禁止 DROP / TRUNCATE；全部使用 CREATE TABLE IF NOT EXISTS，可重复执行
--              （REQ-SEC-022）。M0 代码只用前 4 张表，其余表按方案 §5 预留最小字段。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 数据源（平台级配置，仅平台租户可维护）
--    password_cipher: AES-256-GCM 密文 base64(iv):base64(ciphertext)，绝不存明文
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_datasource (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（平台级配置固定为平台租户）',
    datasource_code     VARCHAR(64)   NOT NULL                COMMENT '数据源编码（租户内唯一）',
    datasource_name     VARCHAR(128)  NOT NULL                COMMENT '数据源名称',
    type                VARCHAR(32)   NOT NULL DEFAULT 'MYSQL' COMMENT '数据源类型：MYSQL',
    dialect             VARCHAR(32)   NOT NULL DEFAULT 'MYSQL' COMMENT 'SQL 方言：MYSQL / KINGBASE / POSTGRESQL',
    host                VARCHAR(128)  NOT NULL                COMMENT '主机（必须在白名单内）',
    port                INT           NOT NULL DEFAULT 3306   COMMENT '端口 1-65535',
    db_name             VARCHAR(64)   NOT NULL                COMMENT '库名',
    username            VARCHAR(64)   NOT NULL                COMMENT '只读账号',
    password_cipher     VARCHAR(1024) NOT NULL                COMMENT '密码密文 AES-256-GCM（只写不读）',
    pool_json           JSON          DEFAULT NULL            COMMENT '连接池参数（M0 仅留字段）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_datasource_code (tenant_id, datasource_code, deleted),
    KEY idx_bi_datasource_status (tenant_id, status),
    KEY idx_bi_datasource_time (tenant_id, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 数据源（平台级）';

-- ---------------------------------------------------------------------
-- 2. 数据集（开发态 SQL + 租户/范围契约）
--    source_mode: DIRECT 直连（M0 唯一可用）/ EXTRACT 抽取（M5）
--    tenant_column 默认 tenant_id；保存时校验结果列必须包含该列
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_dataset (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    datasource_id       BIGINT        NOT NULL                COMMENT '所属数据源ID',
    dataset_code        VARCHAR(64)   NOT NULL                COMMENT '数据集编码（租户内唯一）',
    dataset_name        VARCHAR(128)  NOT NULL                COMMENT '数据集名称',
    source_mode         VARCHAR(16)   NOT NULL DEFAULT 'DIRECT' COMMENT '取数模式：DIRECT 直连 / EXTRACT 抽取',
    sql_text            TEXT          NOT NULL                COMMENT '数据集 SQL（单条 SELECT，禁止顶层 ORDER BY/LIMIT）',
    param_json          JSON          DEFAULT NULL            COMMENT '命名参数定义（M0 不支持 ? 占位）',
    tenant_column       VARCHAR(64)   NOT NULL DEFAULT 'tenant_id' COMMENT '租户列（结果列必须包含）',
    scope_type          VARCHAR(16)   NOT NULL DEFAULT 'TENANT' COMMENT '范围类型：TENANT / ALL / SELF / DEPT / CUSTOM（M0 仅 TENANT/ALL）',
    scope_column        VARCHAR(64)   DEFAULT NULL            COMMENT '范围列（SELF/DEPT/CUSTOM 需要）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号（编辑保存乐观锁）',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_dataset_code (tenant_id, dataset_code, deleted),
    KEY idx_bi_dataset_datasource (tenant_id, datasource_id),
    KEY idx_bi_dataset_status (tenant_id, status),
    KEY idx_bi_dataset_time (tenant_id, create_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 数据集';

-- ---------------------------------------------------------------------
-- 3. 数据集字段元数据（字段发现结果，图表侧维度/度量来源）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_dataset_field (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dataset_id          BIGINT        NOT NULL                COMMENT '所属数据集ID',
    field_key           VARCHAR(128)  NOT NULL                COMMENT '字段键（结果集列标签）',
    field_label         VARCHAR(255)  DEFAULT NULL            COMMENT '字段显示名',
    sql_type            VARCHAR(32)   DEFAULT NULL            COMMENT '数据源列类型名（VARCHAR/DECIMAL/DATETIME 等）',
    field_type          VARCHAR(16)   NOT NULL DEFAULT 'DIMENSION' COMMENT '字段角色：DIMENSION/MEASURE/TIME/DETAIL',
    agg_default         VARCHAR(16)   DEFAULT NULL            COMMENT '默认聚合：SUM/AVG/COUNT/MAX/MIN',
    format              VARCHAR(64)   DEFAULT NULL            COMMENT '数字格式：currency/percent/number',
    unit                VARCHAR(32)   DEFAULT NULL            COMMENT '单位',
    sensitive           TINYINT       NOT NULL DEFAULT 0      COMMENT '是否敏感字段：1是/0否',
    sort_no             INT           NOT NULL DEFAULT 0      COMMENT '排序号（结果集列顺序）',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_dataset_field (dataset_id, field_key),
    KEY idx_bi_dataset_field_sort (dataset_id, sort_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 数据集字段';

-- ---------------------------------------------------------------------
-- 4. 图表定义（草稿，可复用；M1 起使用）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_chart (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dataset_id          BIGINT        NOT NULL                COMMENT '所属数据集ID',
    chart_code          VARCHAR(64)   NOT NULL                COMMENT '图表编码（租户内唯一）',
    chart_name          VARCHAR(128)  NOT NULL                COMMENT '图表名称',
    chart_type          VARCHAR(32)   NOT NULL                COMMENT '图表类型：line/bar/pie/table/metric 等',
    slot_json           JSON          DEFAULT NULL            COMMENT '维度/度量槽位配置',
    style_json          JSON          DEFAULT NULL            COMMENT '样式覆盖（白名单 key）',
    filter_json         JSON          DEFAULT NULL            COMMENT '默认过滤条件',
    top_n               INT           DEFAULT NULL            COMMENT 'TOP N（空表示不限）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_chart_code (tenant_id, chart_code, deleted),
    KEY idx_bi_chart_dataset (tenant_id, dataset_id),
    KEY idx_bi_chart_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 图表定义';

-- ---------------------------------------------------------------------
-- 5. 大屏 / 看板（草稿态；发布走 bi_dashboard_version 快照）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_dashboard (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dashboard_code      VARCHAR(64)   NOT NULL                COMMENT '大屏编码（租户内唯一）',
    dashboard_name      VARCHAR(128)  NOT NULL                COMMENT '大屏名称',
    layout_mode         VARCHAR(16)   NOT NULL DEFAULT 'GRID' COMMENT '布局模式：CANVAS / GRID',
    design_width        INT           NOT NULL DEFAULT 1920   COMMENT '设计稿宽',
    design_height       INT           NOT NULL DEFAULT 1080   COMMENT '设计稿高',
    layout_json         JSON          DEFAULT NULL            COMMENT '组件布局（草稿）',
    theme_id            BIGINT        DEFAULT NULL            COMMENT '主题ID',
    folder_id           BIGINT        DEFAULT NULL            COMMENT '所属目录ID',
    status              TINYINT       NOT NULL DEFAULT 0      COMMENT '状态：1 已发布 / 0 草稿',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号（编辑保存乐观锁）',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_dashboard_code (tenant_id, dashboard_code, deleted),
    KEY idx_bi_dashboard_status (tenant_id, status),
    KEY idx_bi_dashboard_folder (tenant_id, folder_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 大屏/看板（草稿）';

-- ---------------------------------------------------------------------
-- 6. 大屏发布版本快照（不可变；回滚 = 复制旧快照新建版本）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_dashboard_version (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dashboard_id        BIGINT        NOT NULL                COMMENT '所属大屏ID',
    version_no          INT           NOT NULL                COMMENT '版本号（只增不改）',
    snapshot_json       JSON          NOT NULL                COMMENT '快照：布局 + 图表 spec + 字段快照',
    published_by        BIGINT        DEFAULT NULL            COMMENT '发布人',
    published_at        DATETIME      DEFAULT NULL            COMMENT '发布时间',
    remark              VARCHAR(255)  DEFAULT NULL            COMMENT '发布备注',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_dashboard_version (dashboard_id, version_no),
    KEY idx_bi_dashboard_version_tenant (tenant_id, dashboard_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 大屏发布版本快照';

-- ---------------------------------------------------------------------
-- 7. 分享 / 嵌入配置（票据与匿名签名在 M3 落地）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_share (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dashboard_id        BIGINT        NOT NULL                COMMENT '所属大屏ID',
    share_code          VARCHAR(64)   NOT NULL                COMMENT '分享编码（全局唯一，用于嵌入 URL）',
    scope_json          JSON          DEFAULT NULL            COMMENT '数据范围快照',
    anonymous           TINYINT       NOT NULL DEFAULT 0      COMMENT '是否允许匿名：1是/0否（默认关闭）',
    domain_whitelist    VARCHAR(1024) DEFAULT NULL            COMMENT '允许嵌入的域名白名单（逗号分隔）',
    expire_at           DATETIME      DEFAULT NULL            COMMENT '过期时间（匿名必填）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 已撤销',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_share_code (tenant_id, share_code, deleted),
    KEY idx_bi_share_dashboard (tenant_id, dashboard_id),
    KEY idx_bi_share_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 分享/嵌入配置';

-- ---------------------------------------------------------------------
-- 8. 主题与色板
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_theme (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    theme_code          VARCHAR(64)   NOT NULL                COMMENT '主题编码（租户内唯一）',
    theme_name          VARCHAR(128)  NOT NULL                COMMENT '主题名称',
    tokens_json         JSON          DEFAULT NULL            COMMENT '主题 token（背景/主色/色板/字号等）',
    is_default          TINYINT       NOT NULL DEFAULT 0      COMMENT '是否默认主题：1是/0否',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_theme_code (tenant_id, theme_code, deleted),
    KEY idx_bi_theme_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 主题与色板';

-- ---------------------------------------------------------------------
-- 9. 开放 API 应用（AppKey + HMAC 签名，M3 起使用）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_open_app (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '绑定租户ID（调用身份来源，不接受请求体自报）',
    app_key             VARCHAR(64)   NOT NULL                COMMENT 'AppKey',
    app_name            VARCHAR(128)  NOT NULL                COMMENT '应用名称',
    secret_cipher       VARCHAR(1024) NOT NULL                COMMENT 'AppSecret 密文（只写不读）',
    max_scope           VARCHAR(16)   NOT NULL DEFAULT 'TENANT' COMMENT '最大数据范围：TENANT / ALL',
    dataset_whitelist   VARCHAR(2048) DEFAULT NULL            COMMENT '数据集白名单（逗号分隔，越界 403）',
    rate_limit          INT           NOT NULL DEFAULT 60     COMMENT '限流（次/分钟）',
    status              TINYINT       NOT NULL DEFAULT 1      COMMENT '状态：1 启用 / 0 停用',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_open_app_key (tenant_id, app_key, deleted),
    KEY idx_bi_open_app_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 开放 API 应用';

-- ---------------------------------------------------------------------
-- 10. 查询审计（每次渲染取数写一条；被拦截也要写，blocked_reason 非空）
--     只存 SQL 摘要与参数摘要，绝不落裸 SQL / 裸参数
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_query_log (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    user_id             BIGINT        DEFAULT NULL            COMMENT '用户ID（匿名访问为空）',
    dashboard_id        BIGINT        DEFAULT NULL            COMMENT '大屏ID',
    chart_id            BIGINT        DEFAULT NULL            COMMENT '图表ID',
    dataset_id          BIGINT        DEFAULT NULL            COMMENT '数据集ID',
    share_code          VARCHAR(64)   DEFAULT NULL            COMMENT '分享编码（嵌入/分享渠道）',
    channel             VARCHAR(32)   NOT NULL DEFAULT 'ADMIN' COMMENT '渠道：ADMIN/EMBED/OPENAPI',
    cost_ms             BIGINT        DEFAULT NULL            COMMENT '耗时（毫秒）',
    row_count           INT           DEFAULT NULL            COMMENT '返回行数',
    params_digest       VARCHAR(128)  DEFAULT NULL            COMMENT '参数摘要（SHA-256，不存裸参数）',
    scope_digest        VARCHAR(128)  DEFAULT NULL            COMMENT '数据范围摘要（SHA-256）',
    client_ip           VARCHAR(64)   DEFAULT NULL            COMMENT '调用方IP（兼容 IPv6）',
    user_agent          VARCHAR(512)  DEFAULT NULL            COMMENT '用户代理',
    anonymous           TINYINT       NOT NULL DEFAULT 0      COMMENT '是否匿名访问：1是/0否',
    blocked_reason      VARCHAR(255)  DEFAULT NULL            COMMENT '拦截原因（为空表示放行）',
    sql_digest          VARCHAR(128)  DEFAULT NULL            COMMENT 'SQL 摘要（SHA-256，不存裸 SQL）',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    KEY idx_bi_query_log_time (tenant_id, create_time),
    KEY idx_bi_query_log_dataset (tenant_id, dataset_id),
    KEY idx_bi_query_log_user (tenant_id, user_id),
    KEY idx_bi_query_log_channel (tenant_id, channel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 查询审计日志';

-- ---------------------------------------------------------------------
-- 11. 目录树（禁止环；M2 使用）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_folder (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    parent_id           BIGINT        NOT NULL DEFAULT 0      COMMENT '父目录ID（0 表示根）',
    folder_code         VARCHAR(64)   NOT NULL                COMMENT '目录编码（租户内唯一）',
    folder_name         VARCHAR(128)  NOT NULL                COMMENT '目录名称',
    sort_no             INT           NOT NULL DEFAULT 0      COMMENT '排序号',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_folder_code (tenant_id, folder_code, deleted),
    KEY idx_bi_folder_parent (tenant_id, parent_id, sort_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 目录树';

-- ---------------------------------------------------------------------
-- 12. 抽取任务（M5 使用；M0 仅建表）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS bi_extract_task (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL                COMMENT '租户ID（行级隔离）',
    dataset_id          BIGINT        NOT NULL                COMMENT '所属数据集ID（source_mode=EXTRACT）',
    watermark_field     VARCHAR(128)  DEFAULT NULL            COMMENT '增量水位字段',
    last_watermark      VARCHAR(128)  DEFAULT NULL            COMMENT '最近一次水位值',
    cron                VARCHAR(64)   DEFAULT NULL            COMMENT '调度表达式',
    status              TINYINT       NOT NULL DEFAULT 0      COMMENT '状态：1 运行 / 0 停止',
    last_run_at         DATETIME      DEFAULT NULL            COMMENT '最近运行时间',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    created_by          BIGINT        DEFAULT NULL            COMMENT '创建人',
    updated_by          BIGINT        DEFAULT NULL            COMMENT '更新人',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    PRIMARY KEY (id),
    UNIQUE KEY uk_bi_extract_task (tenant_id, dataset_id, deleted),
    KEY idx_bi_extract_task_status (tenant_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BI 抽取任务';
