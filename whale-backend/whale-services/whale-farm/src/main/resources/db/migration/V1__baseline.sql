-- =====================================================================
-- BlueWhale 南郊农庄服务（whale-farm）Flyway 基线脚本
-- =====================================================================
-- 库名       : bluewhale_farm（空库启动由 Flyway 自动建表）
-- 数据库版本 : MySQL 8.0+
-- 字符集     : utf8mb4，排序规则 utf8mb4_general_ci
-- 存储引擎   : InnoDB
-- 公共字段   : id BIGINT（雪花算法生成）、tenant_id、create_time、update_time、
--              deleted TINYINT（逻辑删除：0 未删除 / 1 已删除）
-- 业务口径   : 作物目录为平台级共享；玩家农场固定 32 块菜畦，按 (tenant_id, user_id)
--              隔离。生长进度以 growth_ms + last_grow_at 累计，服务端时间为权威。
-- 脚本约束   : 禁止 DROP / TRUNCATE；种子使用 INSERT ... WHERE NOT EXISTS，
--              可重复执行（REQ-SEC-022）。
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 作物目录（平台级共享，管理员维护）
--    season: 0 春 / 1 夏 / 2 秋 / 3 冬
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fm_crop (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL DEFAULT 1      COMMENT '租户ID（平台级目录仅作审计留痕）',
    crop_code           VARCHAR(32)   NOT NULL                COMMENT '作物编码（平台唯一）',
    name_zh             VARCHAR(64)   NOT NULL                COMMENT '中文名',
    name_en             VARCHAR(64)   NOT NULL                COMMENT '英文名',
    season              TINYINT       NOT NULL DEFAULT 0      COMMENT '适种季：0春/1夏/2秋/3冬',
    grow_seconds        INT           NOT NULL DEFAULT 60     COMMENT '全熟秒数（未浇水）',
    water_boost         DECIMAL(3,2)  NOT NULL DEFAULT 0.40   COMMENT '浇水缩短比例',
    yield_amount        INT           NOT NULL DEFAULT 1      COMMENT '收获数量',
    leaf_color          VARCHAR(7)    NOT NULL DEFAULT '#6f9a45' COMMENT '苗期颜色 #RRGGBB',
    ripe_color          VARCHAR(7)    NOT NULL DEFAULT '#a8c95a' COMMENT '成熟颜色 #RRGGBB',
    icon_url            VARCHAR(512)  DEFAULT NULL            COMMENT '图标地址',
    enabled             TINYINT       NOT NULL DEFAULT 1      COMMENT '是否启用：1启用/0停用',
    sort_no             INT           NOT NULL DEFAULT 1      COMMENT '排序号',
    description         VARCHAR(500)  DEFAULT NULL            COMMENT '说明',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fm_crop_code (crop_code),
    KEY idx_fm_crop_enabled (enabled, sort_no)
) COMMENT='农庄作物目录（平台级）';

-- ---------------------------------------------------------------------
-- 2. 菜畦（每个用户固定 32 块，空地可不落行）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fm_plot (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    user_id             BIGINT        NOT NULL                COMMENT '用户ID',
    plot_index          TINYINT       NOT NULL                COMMENT '菜畦下标 0-31',
    crop_code           VARCHAR(32)   NOT NULL                COMMENT '作物编码',
    planted_at          DATETIME      NOT NULL                COMMENT '播种时间',
    watered_at          DATETIME      DEFAULT NULL            COMMENT '浇水时间',
    growth_ms           BIGINT        NOT NULL DEFAULT 0      COMMENT '已累计生长毫秒',
    last_grow_at        DATETIME      DEFAULT NULL            COMMENT '上次推进生长时间',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '行版本号',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fm_plot (tenant_id, user_id, plot_index),
    KEY idx_fm_plot_user (tenant_id, user_id)
) COMMENT='玩家菜畦';

-- ---------------------------------------------------------------------
-- 3. 农场档案（粮仓 / 农事册 / 聚合版本）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fm_profile (
    id                  BIGINT        NOT NULL                COMMENT '主键ID（雪花算法）',
    tenant_id           BIGINT        NOT NULL DEFAULT 1      COMMENT '租户ID（行级隔离）',
    user_id             BIGINT        NOT NULL                COMMENT '用户ID',
    granary_json        JSON          NOT NULL                COMMENT '粮仓 JSON（作物编码 → 数量）',
    album_json          JSON          NOT NULL                COMMENT '农事册 JSON（首次收获的作物编码）',
    version             BIGINT        NOT NULL DEFAULT 1      COMMENT '聚合版本号',
    create_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    update_time         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
    deleted             TINYINT       NOT NULL DEFAULT 0      COMMENT '逻辑删除：0未删除/1已删除',
    PRIMARY KEY (id),
    UNIQUE KEY uk_fm_profile (tenant_id, user_id)
) COMMENT='玩家农场档案';

-- ---------------------------------------------------------------------
-- 4. 操作审计日志表（whale-spring-boot-starter @AuditLog 切面采集）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
    id             BIGINT        NOT NULL               COMMENT '主键ID（雪花算法）',
    trace_id       VARCHAR(64)   DEFAULT NULL           COMMENT '链路追踪ID（跨服务调用串联）',
    user_id        BIGINT        DEFAULT NULL           COMMENT '操作用户ID（匿名访问为 NULL）',
    tenant_id      BIGINT        DEFAULT NULL           COMMENT '租户ID（网关可信注入）',
    username       VARCHAR(64)   DEFAULT NULL           COMMENT '操作用户名（冗余存储，用户删除后仍可追溯）',
    module         VARCHAR(64)   DEFAULT NULL           COMMENT '业务模块，如 whale-farm',
    operation      VARCHAR(128)  DEFAULT NULL           COMMENT '操作描述',
    operate_type   VARCHAR(32)   DEFAULT NULL           COMMENT '操作类型：CREATE/UPDATE/DELETE/QUERY/OTHER 等',
    method         VARCHAR(255)  DEFAULT NULL           COMMENT '请求方法（全限定类名.方法名）',
    request_uri    VARCHAR(255)  DEFAULT NULL           COMMENT '请求URI',
    http_method    VARCHAR(16)   DEFAULT NULL           COMMENT 'HTTP 方法：GET/POST/PUT/DELETE',
    target_type    VARCHAR(64)   DEFAULT NULL           COMMENT '操作对象类型，如 fm_crop',
    target_id      VARCHAR(64)   DEFAULT NULL           COMMENT '操作对象ID',
    request_params TEXT          NULL                   COMMENT '请求参数（JSON，敏感字段已脱敏）',
    result_body    TEXT          NULL                   COMMENT '返回体（JSON，脱敏 + 截断）',
    response_code  INT           DEFAULT NULL           COMMENT '响应状态码',
    biz_status     TINYINT       NOT NULL DEFAULT 1     COMMENT '业务结果：1 成功 / 0 失败',
    error_msg      VARCHAR(512)  DEFAULT NULL           COMMENT '失败原因（异常类名 + 消息，已脱敏）',
    ip             VARCHAR(64)   DEFAULT NULL           COMMENT '操作IP地址（兼容 IPv6）',
    user_agent     VARCHAR(512)  DEFAULT NULL           COMMENT '用户代理（浏览器/客户端标识）',
    cost_ms        BIGINT        DEFAULT NULL           COMMENT '接口耗时（毫秒）',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间（即操作发生时间）',
    PRIMARY KEY (id),
    KEY idx_trace_id (trace_id),
    KEY idx_user_id (user_id),
    KEY idx_module (module),
    KEY idx_operate_type (operate_type),
    KEY idx_biz_status (biz_status),
    KEY idx_tenant_time (tenant_id, create_time),
    KEY idx_create_time (create_time)
) COMMENT='操作审计日志表';

-- ---------------------------------------------------------------------
-- 5. 后端接口日志表（whale-spring-boot-starter ApiLogFilter 采集）
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS api_log (
    id             BIGINT        NOT NULL               COMMENT '主键ID（雪花算法）',
    trace_id       VARCHAR(64)   DEFAULT NULL           COMMENT '链路追踪ID（跨服务调用串联）',
    user_id        BIGINT        DEFAULT NULL           COMMENT '操作用户ID（匿名访问为 NULL）',
    username       VARCHAR(64)   DEFAULT NULL           COMMENT '操作用户名',
    tenant_id      BIGINT        DEFAULT NULL           COMMENT '租户ID（网关可信注入）',
    module         VARCHAR(64)   DEFAULT NULL           COMMENT '业务模块，如 whale-farm',
    request_uri    VARCHAR(255)  DEFAULT NULL           COMMENT '请求URI',
    http_method    VARCHAR(16)   DEFAULT NULL           COMMENT 'HTTP 方法：GET/POST/PUT/DELETE',
    query_string   VARCHAR(1024) DEFAULT NULL           COMMENT '查询串（敏感字段已脱敏）',
    request_params TEXT          NULL                   COMMENT '请求体（JSON，敏感字段已脱敏）',
    response_body  TEXT          NULL                   COMMENT '响应体（JSON，敏感字段已脱敏，超限截断）',
    response_code  INT           DEFAULT NULL           COMMENT '响应状态码（HTTP 状态）',
    biz_status     TINYINT       NOT NULL DEFAULT 1     COMMENT '业务结果：1 成功 / 0 失败',
    error_msg      VARCHAR(512)  DEFAULT NULL           COMMENT '失败原因（异常类名 + 消息）',
    ip             VARCHAR(64)   DEFAULT NULL           COMMENT '调用方IP（兼容 IPv6）',
    user_agent     VARCHAR(512)  DEFAULT NULL           COMMENT '用户代理（浏览器/客户端标识）',
    cost_ms        BIGINT        DEFAULT NULL           COMMENT '接口耗时（毫秒）',
    create_time    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
    PRIMARY KEY (id),
    KEY idx_trace_id (trace_id),
    KEY idx_create_time (create_time),
    KEY idx_user_id (user_id),
    KEY idx_tenant_create (tenant_id, create_time),
    KEY idx_biz_status (biz_status)
) COMMENT='后端接口日志表（农庄）';

-- ---------------------------------------------------------------------
-- 6. 基线种子：四季各一种主作物，参数与前端 farm-crops.ts 对齐（幂等）
-- ---------------------------------------------------------------------
INSERT INTO fm_crop (id, tenant_id, crop_code, name_zh, name_en, season, grow_seconds, water_boost,
                     yield_amount, leaf_color, ripe_color, enabled, sort_no, description, deleted)
SELECT 7101, 1, 'qingcai', '青菜', 'Greens', 0, 180, 0.40, 2, '#6f9a45', '#a8c95a', 1, 1,
       '春季主作物，长得快，适合新手', 0
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fm_crop WHERE crop_code = 'qingcai');

INSERT INTO fm_crop (id, tenant_id, crop_code, name_zh, name_en, season, grow_seconds, water_boost,
                     yield_amount, leaf_color, ripe_color, enabled, sort_no, description, deleted)
SELECT 7102, 1, 'xigua', '西瓜', 'Watermelon', 1, 300, 0.40, 1, '#4f8a3d', '#3f7f34', 1, 2,
       '夏季主作物，一颗顶一筐', 0
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fm_crop WHERE crop_code = 'xigua');

INSERT INTO fm_crop (id, tenant_id, crop_code, name_zh, name_en, season, grow_seconds, water_boost,
                     yield_amount, leaf_color, ripe_color, enabled, sort_no, description, deleted)
SELECT 7103, 1, 'daogu', '稻谷', 'Rice', 2, 360, 0.40, 3, '#7a9a3a', '#d8b84a', 1, 3,
       '秋季主作物，收成最丰', 0
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fm_crop WHERE crop_code = 'daogu');

INSERT INTO fm_crop (id, tenant_id, crop_code, name_zh, name_en, season, grow_seconds, water_boost,
                     yield_amount, leaf_color, ripe_color, enabled, sort_no, description, deleted)
SELECT 7104, 1, 'luobo', '萝卜', 'Radish', 3, 240, 0.40, 2, '#5f8b4a', '#e8d8c8', 1, 4,
       '冬季主作物，温棚半速生长', 0
FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM fm_crop WHERE crop_code = 'luobo');
