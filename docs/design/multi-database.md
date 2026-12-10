# 数据库可切换适配设计（REQ-ARCH-002）

> 日期：2026-10-25 ｜ 状态：**T1+T2 已实施（2026-10-30）；T6 金仓实机验证完成（2026-12-02）**，T3/T4/T5 按 vendor 逐步补齐；生产仍以 MySQL 8 为主 ｜ 关联：[需求登记册](../requirements/register.md) REQ-ARCH-002、[架构说明](../architecture.md)、[分布式设计](distributed.md)
> 目标：按客户要求切换数据库，覆盖国产化选型（达梦 DM、人大金仓 KingBase、openGauss、OceanBase）；切换不改业务代码、不改 SQL 语义。

---

## 一、现状基线

| 维度 | 事实 | 证据 |
|---|---|---|
| 连接与驱动 | 各服务 `application.yml` 硬编码 `com.mysql.cj.jdbc.Driver` 与 `jdbc:mysql://`，URL 固定 `characterEncoding=utf8`、`connectionCollation=utf8mb4_general_ci`、`serverTimezone=Asia/Shanghai`、`useSSL=false`、`allowPublicKeyRetrieval=true`；仅主机/端口/账号走环境变量 | `whale-backend/whale-services/whale-workflow/src/main/resources/application.yml:11-16` |
| 分页方言 | `PaginationInnerInterceptor(new DbType.MYSQL)` 写死 | `whale-backend/whale-common/whale-spring-boot-starter/src/main/java/com/bluewhale/common/mybatis/config/MybatisPlusConfig.java:53` |
| 租户插件 | `TenantLineInnerInterceptor` + `tenant_id` 已就绪，与方言无关 | 同上 `:47-55`、`:86-118` |
| DDL 方言 | 全仓 SQL 中 `ENGINE=InnoDB` 31 处 / 10 文件；`ON UPDATE CURRENT_TIMESTAMP` 29 处 / 10 文件；`INSERT IGNORE`/`ON DUPLICATE KEY` 21 处 / 9 文件；普遍使用 `TINYINT`、`BIGINT`、`DATETIME`、`utf8mb4_general_ci`、反引号 | `whale-backend/**/src/main/resources/db/*.sql`（含 `whale-auth`、`whale-form`、`whale-agent`、`whale-workflow`、`whale-audit`、`whale-alert`、`whale-pay`、`whale-i18n-sdk`） |
| Mapper SQL | XML 中未检索到 `DATE_FORMAT`/`IFNULL`/`GROUP_CONCAT`/`FIND_IN_SET`/`JSON_EXTRACT`/`LIMIT n` 等 MySQL 专有函数；动态表名与分页由插件生成 | `whale-backend/**/src/main/resources/**/*.xml` 全量检索无匹配 |
| 初始化方式 | **22 个服务库已接入 Flyway（2026-11-01 阶段 4 铺开完成）**：auth + config/audit/alert/workflow/form/agent/doc/file + 12 个业务库（contract/erp/mes/oa/pdm/pm/archive/im/job/message/music/pay）+ video（自 M0 起即用 Flyway）。统一采用 `classpath:db/migration` + `baseline-on-migrate`，空库执行 V1 基线、存量库自动 baseline 到 v1 后仅执行增量；`db/init.sql` 保留为手工空库入口、历史 `migration-*.sql` 保留原位且不参与扫描；见[安全基线设计](security-baseline.md#五flyway-数据库版本化req-sec-022) | 各服务 `src/main/resources/db/migration/` 与 `db/README.md`、`infrastructure/docker/mysql/init/01-init-databases.sql` |
| 多库现状 | 单实例多 schema：`bluewhale_auth/job/workflow/form/file/monitor/audit/pay/alert/agent/nacos/erp/mes/pdm/oa` 等，统一 `utf8mb4` + `utf8mb4_unicode_ci`（建库脚本） | `infrastructure/docker/mysql/init/01-init-databases.sql:2-82` |
| 已有方言目录先例 | 国际化 SDK 已按数据库分目录：`db/i18n/mysql/sys_i18n_message.sql` | `whale-backend/whale-sdk/whale-i18n-sdk/src/main/resources/db/i18n/mysql/` |
| 动态数据源 | 评估稿提到的 `TenantDataSourceRouter` **不存在**；当前「一服务一库」，无多数据源路由 | 全仓检索无该类 |

**结论**：SQL 语句本身对 MySQL 专有函数依赖很低（Mapper 无匹配），主要改造面集中在 **连接/驱动、分页方言、DDL 语法、跨库初始化机制** 四处。

---

## 二、目标架构

### 2.1 方言选择

1. 新增统一配置 `whale.db.type`（默认 `mysql`），取值：`mysql` / `dm` / `kingbase` / `opengauss` / `oceanbase`。
2. `MybatisPlusConfig` 由配置解析 `DbType`（映射到 MP 3.5.17 枚举：`MYSQL`、`DM`、`KINGBASE_ES`、`OPENGAUSS`（若枚举缺失则回落 `POSTGRE_SQL`/`ORACLE` 并记录告警）、`ORACLE` 用于 OceanBase Oracle 模式；OceanBase MySQL 模式直接用 `MYSQL`）。
3. JDBC 驱动与 URL 按 vendor 由环境变量注入（`WHALE_DB_TYPE` + `MYSQL_*` 改名通用 `DB_HOST/DB_PORT/...`），不接受在业务代码里拼 URL。

### 2.2 DDL 版本化与分发

- **目录约定**：`db/{vendor}/` 放方言 DDL；MySQL 维持现状 `db/init.sql`（兼容期），新增 `db/mysql/` 承接新脚本。为避免一次性搬迁风险，先支持「同目录多方言文件」：`init.mysql.sql` / `init.dm.sql`。
- **执行方式（推荐分两步）**：
  - 第一步（低风险）：保留手工/容器执行，增加「启动自检」——按 `whale.db.type` 校验必需表/列存在，缺失即失败并给出目标脚本路径。
  - 第二步（评估后）：引入 Flyway，按 vendor 分 `locations`（`classpath:db/migration/mysql`、`.../dm`）。注意：Flyway Community 对 DM/KingBase/openGauss 的原生支持有限，需企业版或自研扩展；在国产库需求明确前不强行引入。
  - **2026-11-01 决策（已实施，阶段 4 铺开完成）**：Flyway 已在 **22 个服务库**接入运行时（auth 试点 + config/audit/alert/workflow/form/agent/doc/file + 12 个业务库 + video），统一 `classpath:db/migration` + `baseline-on-migrate`；各库 V1 基线完成空库/存量库实机验证（workflow、contract 另有 V2 增量收敛历史漂移）。历史脚本保留在 `db/` 根目录且不参与扫描（口径见各服务 `db/README.md`）。国产库仍按 vendor 目录另立任务，不纳入本期试点。口径与验证证据见[安全基线设计](security-baseline.md)。
- **禁止**：同一脚本内混用多方言 DDL；禁止 `DROP`/`ALTER` 破坏性语句混入 `init.sql`。

#### 2.2.1 迁移漂移核查（本机/联调环境工具）

Flyway 只在**服务启动时**把迁移应用到库上，于是开发环境长期存在一个盲区：迁移文件写了、门禁全绿、
单测全过，而库里根本没有那一版 —— 接口在真机上才报 `Unknown column`。
2026-11-28 实测本机开发库：**17 个模块落后、合计 70 个版本**（auth 停在 V41、磁盘有 V49；pay 停在 V2、
磁盘有 V9；file 停在 V2、磁盘有 V10；form 停在 V1、磁盘有 V17），其中就包括「代码引用、库里从未播种」
的 V48/V49 权限码 —— 这正是 11-26 那条教训（迁移写了 ≠ 库里有）的复现，只是当时只核了权限表。

`scripts/verify/MigrationDriftCheck.java`（JDK 单文件 + mysql-connector-j，同 `AuditDbGrantCheck` 的形态）
把这件事机械化，按模块比对磁盘 `V*.sql` 与真库 `flyway_schema_history`，三类都判 FAIL：

| 类别 | 含义 | 后果 |
|---|---|---|
| pending | 文件有、库里没应用 | 接口报列/表不存在，启动期看不到 |
| orphan | 库里有、文件找不到 | `validate-on-migrate` 拒绝启动（`applied migration not resolved locally`） |
| failed | `success=0` 的残留行 | 之后每次启动都 `Validate failed`，必须 `flyway repair` |

```bash
DB_USER=root DB_PWD=*** java -cp ~/.m2/repository/com/mysql/mysql-connector-j/8.3.0/mysql-connector-j-8.3.0.jar \
    scripts/verify/MigrationDriftCheck.java            # --host/--port/--backend/--json
```

退出码 0/1/2（干净 / 漂移 / 用法或连接失败），扫不到模块也判 1（零对象守卫）。
**不挂 CI**：CI 没有开发库；它的位置是「实机冒烟之前先看一眼」，负向验证用临时库 + 假模块跑过
（pending/orphan/failed 三类同报、零模块 rc=1、连不上 rc=2）。
口径细节：`type='BASELINE'` 的历史行是「存量库自动打底」标记，不对应磁盘文件，不能算 orphan；
但它声明的版本要当作「≤ 该版本已应用」，否则 `baseline-version=1` 的库会把 `V1` 误报成待应用。


#### 2.2.2 KingBaseES 实机验证（2026-12-02，T6 首个国产库）

**环境**：KingbaseES V9R1C10，实例运行在 `mysql` 兼容模式，端口 `54321`；验证库 `bluewhale_auth_verify` / `bluewhale_mall_verify` / `bluewhale_crm_verify` / `bluewhale_erp_verify` / `bluewhale_alert_verify` / `bluewhale_archive_verify` / `bluewhale_job_verify` / `bluewhale_twin_verify` / `bluewhale_audit_verify` / `bluewhale_contract_verify` / `bluewhale_mes_verify` / `bluewhale_oa_verify` / `bluewhale_pdm_verify` / `bluewhale_pm_verify` / `bluewhale_lms_verify` / `bluewhale_party_verify` / `bluewhale_config_verify`，统一建在 `app` schema；测试账号 `bw_verify`（库 owner）。MySQL 8 侧使用同名验证库与同一账号做对照。

**验证结果**（两库结果逐项一致）：

| 项 | 金仓 | MySQL 8 |
|---|---|---|
| auth 迁移（49 个 V*.sql） | 49/49 执行成功 | 49/49 执行成功 |
| mall 迁移（10 个 V*.sql） | 10/10 执行成功 | 10/10 执行成功 |
| auth 服务启动 | `whale-service-auth` 启动成功，Hikari 连接 `com.kingbase8.jdbc` | 启动成功 |
| 登录 / 首登改密 / 重新登录 | `code=0`，`mustChangePassword` 先 true 后 false | 同左 |
| `GET /auth/v1/me` | `code=0`，`super_admin`，186 个权限码 | 同左 |
| mall 类目新增 / 列表 / 删除 | `code=0`，树节点 1 → 0 | 同左 |
| crm 迁移（14 个 V*.sql） | 14/14 执行成功（含保留字 `level` 列） | 14/14 执行成功 |
| CRM 客户新增 / 按 `level` 分页 | `code=0`，`level=A` 命中 1 条 | 同左 |
| CRM 客户分析 `levelDistribution` | `code=0`，`{"A":"1"}` | 同左 |
| 租户隔离与逻辑删除 | `tenant_id=1`、`deleted=0` 条件均正确下推 | 同左 |
| ERP 迁移（66 个 V*.sql） | 66/66 执行成功 | 66/66 执行成功 |
| ERP 对象数量 | 113 张表 + 6 个视图 = 119 | 119（含视图） |
| ERP 服务启动 / `actuator/health` | 启动成功，`status=UP` | `status=UP` |
| ERP 供应商分页（种子数据） | `code=0`，`total=2` | `total=2` |
| `GET /erp/overview` | `code=0`，三 KPI 均为 0（空库口径） | 同左 |
| ERP 预警规则新增 / 分页（`level=CRITICAL`） | `code=0`，规则回读 `level=CRITICAL` | 同左 |
| 告警 / 档案 / 任务 / 孪生迁移 | 2/2、1/1、17/17、6/6 全部成功 | 同左 |
| 四服务对象数量 | 6/10/8/10（含服务自建 `sys_i18n_message`） | 5/9/7/9 + 自建 i18n 表后一致 |
| 告警规则分页（种子 `level`） | `code=0`，返回 WARN / CRITICAL 两条 | 同左 |
| 档案门类新增 / 树查询（`level` 计算列） | `code=0`，根节点 `level=1`，写入与回读一致 | 同左 |
| 任务告警分页（`level`） | `code=0`，返回 `level=ERROR` | 同左 |
| 孪生告警汇总（`level` 过滤） | `code=0`，SQL 为 `... AND `level` = ?`，计数正常 | 同左 |
| 全仓迁移（25 个模块 / 334 个 `V*.sql`） | 全部成功（auth 49、ERP 66、workflow 14、form 17、OA 17、job 17、message 14、CRM 14、PDM 14、forum 13、MES 11、file 10、mall 10 等） | 同左，逐库对象数一致 |
| 工作流定义分页 | `code=0`，返回 3 条种子定义 | 同左 |
| 工作流发起 → 两级审批 → 实例通过 | `code=0`：`OA_LEAVE` 发起（`dept_manager`）→ 同意（`hr`）→ 同意（`status=1/end`） | 同左 |
| 表单发布 → 物理表 → 提交 → 分页 | `code=0`：发布生成 `form_data_kb_verify_form_v1`，提交 1 条后分页 `total=1` | 同左 |
| message 模板新增 / 公告发布 → 站内信 → 撤回 | `code=0`：模板建成；公告投递 1 条站内信，未读 1，撤回后 `status=REVOKED` | 同左 |
| file 上传 / 下载 / 重命名 / 删除 / 回收站 / 恢复 | `code=0`：上传 44B、下载 44B、改名生效、删除入回收站、恢复成功 | 同左 |
| pay 创建 / 支付 / 取消 / 分页 | `code=0`：`CREATED→PAID`、另一单 `CANCELLED`，分页 `total=2` | 同左 |
| doc 空间 / 页面 / 保存 / 树 / 发布 | `code=0`：保存 revision 0→1，树 1 节点，发布 `PUBLISHED` | 同左 |
| forum 板块 / 主题 / 经验 / 我的主题 | `code=0`：板块与主题创建成功，主题分页 `total=1`，经验值 +5 | 同左 |
| im 会话 / 发消息 / 拉取 / 已读 | `code=0`：群会话创建，消息 `seq=1`，拉取 1 条，已读成功 | 同左 |
| iot 产品创建 / 发布 / 设备注册 / 影子 | `code=0`：产品 `draft→published`；修复 `online` 保留字与缺表后可注册设备并查询影子 | 同左 |
| contract 合同分页（种子） | `code=0`，2 条（DRAFT/APPROVED） | 同左 |
| mes 采集设备分页 | `code=0`，`mes_cl_device` 计数与分页正常 | 同左 |
| oa 印章使用分页 / 报表目录 | `code=0`，`oa_seal_use` 分页与报表目录正常 | 同左 |
| pdm 产品分页（种子） | `code=0`，2 条（ENABLED/DISABLED） | 同左 |
| pm 项目分页（种子） | `code=0`，1 条示例项目 | 同左 |
| lms 课程分页（种子） | `code=0`，1 条课程 | 同左 |
| party 会员分页（种子） | `code=0`，1 条会员 | 同左 |
| mall 商品分页 | `code=0`，`mall_spu` 计数与分页正常 | 同左 |
| erp 销售订单分页 | `code=0`，分页结构正常 | 同左 |
| archive / job / twin / config / ops-audit 分页 | 五服务 `code=0`：档案条目、任务告警、孪生场景、配置项、审计日志均可分页查询 | 同左 |

**关键约束与处置**：

1. **Flyway Community 不识别 KingbaseES**：国产库不启用 Flyway，改用 [`scripts/verify/kingbase_migration_loader.py`](../../scripts/verify/kingbase_migration_loader.py) 读取服务 `db/migration/V*.sql`，做最小方言转换后按版本升序执行。转换规则：去表选项尾（`ENGINE`/`CHARSET`/`COLLATE`/表注释）、去 `AFTER` 排序、`DROP INDEX`→幂等 `DO` 块（先 `DROP CONSTRAINT IF EXISTS` 再 `DROP INDEX IF EXISTS`）、`ADD [UNIQUE] KEY/INDEX`→`CREATE INDEX`、索引前缀长度 `col(64)`→`col`、`FULLTEXT/SPATIAL` 索引整段移除（含 `WITH PARSER ngram`）、`CONV(hex,16,10)`→`ABS(HASHTEXT(...))`、`UUID_SHORT()`→时间戳+随机哈希、`LOCATE(a,b)`→`strpos(b,a)`、`SUBSTRING_INDEX(s,sep,n)`→`split_part(s,sep,n)`、MySQL JSON 函数→`jsonb` 运算、多表 `UPDATE ... JOIN`→`UPDATE ... FROM`；并提取 `SET @ddl := IF(...)` / `SET @ddl := (SELECT IF(...) ...)` 守卫中的真实 DDL。索引类 `ALTER` 按行首锚定，避免命中注释示例；`INSERT` 列清单、索引列清单与列定义中的保留字 `level`/`online` 自动加反引号。正式交付的 vendor DDL 与 Flyway 替代 runner 仍属 T3/T4。
2. **系统视图同名冲突**：金仓系统目录统一以 `sys_*` 命名，`sys_user` 等与业务表同名。验证库把业务表建在独立 `app` schema，并对连接执行 `SET search_path TO app, sys_catalog, public`（本次通过 Hikari `connection-init-sql` 下发），确保业务表优先命中且系统视图仍可访问。
3. **保留字**：`level` 在金仓为保留字（`catcode=R`）。已完成全仓 `level` 列适配：CRM `crm_customer.level` / `crm_partner.level`，ERP `erp_bi_alert_rule.level` / `erp_bi_alert_event.level`，档案 `archive_category.level`，任务 `job_alert.level`，运维告警 `alert_rule.level`，孪生 `twin_alert.level` / `twin_alert_dispatch.level` —— 对应实体字段统一加 `@TableField("`level`")`（MySQL 同样接受反引号）；CRM 分析/导出原生 SQL 补反引号；迁移加载器对列定义中的 `level` 自动加反引号。ERP 运行期已验证 MP 生成 `INSERT ... (..., `level`, ...)` 与 `SELECT ..., `level`, ...` 均可在金仓执行并正确回读。
4. **驱动**：父 POM 默认 `cn.com.kingbase:kingbase8:8.6.0`，可从 Maven 中央（经阿里云镜像）解析，`mvn -Pdb-kingbase -pl whale-apps/whale-erp -am package` 默认版本构建成功，产物 `BOOT-INF/lib/kingbase8-8.6.0.jar`；本机安装包 9.0.0 也已装入本地仓库 `F:\respository\maven`，需要时以 `-Dkingbase8.version=9.0.0` 覆盖（auth 验证即用 9.0.0）。
5. **运行期参数**（两服务一致）：`spring.datasource.url=jdbc:kingbase8://host:54321/<db>`、`driver-class-name=com.kingbase8.Driver`、`whale.db.type=kingbase`、`spring.flyway.enabled=false`，Nacos 与 MQ 关闭，`whale.audit.forward.enabled=false`；auth 另设 `WHALE_AUTH_ADMIN_INIT_PASSWORD` 以固定初始口令。
6. **动态物理表（表单 T5 场景）**：`FormTableDdlGenerator` 原先固定输出 `ENGINE=InnoDB DEFAULT CHARSET=...` 的 MySQL DDL，金仓发布时报 `语法错误 在 "ENGINE" 或附近`。已按 `whale.db.type` 切换方言：MySQL/OceanBase 维持原 DDL；金仓等去掉表选项尾，`ALTER ADD INDEX`→`CREATE INDEX IF NOT EXISTS`、`DROP INDEX`→`DROP INDEX IF EXISTS`、`MODIFY COLUMN`→`ALTER COLUMN ... TYPE ...`。金仓实机验证「发布表单 → 建物理表 → 提交数据 → 分页查询」全链路通过。
7. **公共日志表与实体保留字（运行期发现）**：
   - `whale-common` 的 `ApiLogFilter` / 审计切面依赖 `api_log`、`audit_log`，但 iot / assistant（两张都缺）、mail / map（缺 `api_log`）、ops-alert（缺 `audit_log`）的迁移集未建表。表现：`api_log` 缺失时异步日志刷 `relation "api_log" does not exist`（接口仍 200，日志丢失）；`audit_log` 缺失时带 `@AuditLog` 的写接口直接 500（如 iot 设备注册）。已按服务补幂等迁移（iot `V2__common_log_tables.sql`、assistant `V2__common_log_tables.sql`、mail `V6__api_log.sql`、map `V4__api_log.sql`、alert `V3__audit_log.sql`），DDL 与既有服务同构。
   - `iot_device.online` 为金仓保留字，实体字段已补 `@TableField("`online`")`；MySQL 同样接受反引号。
8. **MySQL 兼容模式并非全语法兼容（运行期发现）**：实测金仓 `mysql` 兼容模式**支持** `INSERT IGNORE`、`IFNULL()`、`DATE_FORMAT()`、`FIND_IN_SET()`、`LOCATE()`、`SUBSTRING_INDEX()`、`TIMESTAMPDIFF()`、`LAST_INSERT_ID(expr)`（会话内保持）、`IF()`、`LIMIT offset, size`、`DELETE ... ORDER BY ... LIMIT`、`TIMESTAMPADD()`，但**不支持** `INSERT ... ON DUPLICATE KEY UPDATE`（报唯一键冲突）与 `DATE_ADD(x, INTERVAL n DAY)`（语法错误，`INTERVAL n` 处报错）。处置：
   - **自增流水**：OA `oa_sequence` 与档案 `archive_sequence` 按方言分流——MySQL 保留原写法；金仓/openGauss 改用单语句 `INSERT ... ON CONFLICT (...) DO UPDATE ... RETURNING current_value`，方法标注 `@InterceptorIgnore(tenantLine = "true")` 且 SQL 显式携带 `tenant_id`，避免租户插件改写破坏语法。实机验证：OA 发文文号 `BW-OUT-2026-001 → 002`、档号 `BW-KB_VERIFY-2026-000001` 均按序分配。
   - **报表区间**：OA 报表用 `DATE_ADD(#{to}, INTERVAL 1 DAY)` 的 6 个方法改为服务层传入 `to.plusDays(1)`，SQL 改为 `< #{toExclusive}`，与数据库方言无关；「审批效率 / 部门报销 / 用车 / 用章 / 会议室 / 公告阅读率」6 张报表实机返回 `code=0`。
   - **通知重试时间**：论坛 outbox `fm_notify_outbox.next_retry_time` 原用 `DATE_ADD(NOW(), INTERVAL #{delaySeconds} SECOND)`，金仓语法错误；改为 `TIMESTAMPADD(SECOND, #{delaySeconds}, NOW())`，MySQL 8 与金仓 `mysql` 模式均支持，无需方言分流。
   - **命名锁**：文件服务配额临界区用 `GET_LOCK`/`RELEASE_LOCK`，金仓无这两个函数（`GET_LOCK(unknown, integer)` 不存在）；改为按方言分流——MySQL 保留原写法，金仓/openGauss 改用 `pg_try_advisory_lock(hashtextextended(name, 0))` / `pg_advisory_unlock(...)`，并以 50ms 轮询模拟原 5s 等待超时。实机验证：默认 1GB 配额下上传 38B 文件 `code=0`。
   - **全文检索**：论坛 `fm_thread`、文档 `doc_page` 用 MySQL ngram `MATCH(...) AGAINST(...)`，金仓不支持；按方言把 `useFulltext` 置为 false，统一回退 `LIKE`（结果正确、速度较慢）。邮件服务已有「全文失败回退 LIKE」兜底，并可用 `whale.mail.search.engine=lucene` 脱离数据库全文索引。
   - **JSqlParser 关键字**：`absent` 是 JSqlParser 5.2 的保留 token（数据库本身不保留），`oa_att_daily.absent` 未加引号时租户插件解析 SQL 直接抛 `ParseException`，使「考勤月报」接口 500。已给实体补 `@TableField("`absent`")`、报表原生 SQL 补反引号；并对全仓 2310 个实体字段做 JSqlParser 解析扫描，确认仅此一处冲突。
9. **表单物理表元数据内省（运行期发现）**：`JdbcFormDataEngine` 的列/索引内省原固定使用 `information_schema.STATISTICS` 与 `DATABASE()`；金仓两者均不可用（`DATABASE()` 函数不存在、`information_schema.STATISTICS` 关系不存在），元数据模型发布、重复发布与结构漂移检测都会 500。处置：按 `whale.db.type` 分流——PG 系（金仓/openGauss）改用 `information_schema.columns` + `current_schema()` 与 `pg_indexes`；并把 PG 口径列类型归一为 MySQL 口径（`character varying(n)`→`varchar(n)`、`numeric(p,s)`→`decimal(p,s)`、`integer`→`int`、`timestamp*`→`datetime`、`boolean`→`tinyint`），避免存量物理表每次发布都被误判为「类型变更」而反复 `ALTER`。实机验证：新建表定义发布 → 原样重复发布 → 列长 100→150 再发布均 `code=0`，漂移检测 `status=OK`，物理列落为 `character varying(150)`。

**未覆盖**：多租户分页在 500+ 权限下的长请求头、达梦/openGauss/OceanBase 尚未实机验证；全仓 25 个模块已完成迁移与对象数对账，运行期冒烟已覆盖 auth/mall/CRM/ERP/告警/档案/任务/孪生/审计/config/workflow/form/message/file/pay/doc/forum/im/iot/assistant/mail/map/music/scene/video/agent/contract/mes/oa/pdm/pm/lms/party 共 33 个服务（含表单动态物理表、工作流审批、文件上传下载、IoT 设备注册、OA 文号与档案档号序列），仅 gateway 无数据库不涉及。

### 2.3 去 MySQL 专有写法（映射表）

| MySQL 写法 | 目标写法 | 处理方式 |
|---|---|---|
| `ENGINE=InnoDB`、`DEFAULT CHARSET`、`COLLATE` | 删除（DM/KingBase/openGauss 无此概念） | DDL 生成模板按 vendor 输出 |
| `TINYINT` | `SMALLINT` / `NUMBER(3)` | 类型映射；布尔语义统一 0/1 |
| `BIGINT AUTO_INCREMENT` | `BIGINT IDENTITY` / `BIGSERIAL` / 序列 | 统一使用雪花 ID（现状已如此），主键自增仅测试脚本使用 |
| `DATETIME` / `ON UPDATE CURRENT_TIMESTAMP` | `TIMESTAMP` / `TIMESTAMP DEFAULT CURRENT_TIMESTAMP` | **更新时间由 `MetaObjectHandler.updateFill` 写入**（已存在），DDL 去掉 `ON UPDATE` |
| `INSERT IGNORE` | `INSERT ... WHERE NOT EXISTS` / `MERGE` | 迁移脚本改为「先查后插」或服务层幂等 |
| `ON DUPLICATE KEY UPDATE` | `INSERT ... ON CONFLICT ... DO UPDATE ... RETURNING`（金仓/openGauss）/ `MERGE INTO`（DM） | 按方言分流，已落地 OA 序列与档案档号；MySQL 分支保持原写法 |
| `DATE_ADD(x, INTERVAL n UNIT)` | `TIMESTAMPADD(UNIT, n, x)` | 金仓不支持 `INTERVAL n` 表达式；`TIMESTAMPADD` 两库通用，已用于论坛通知重试 |
| `JSON` 类型 | `CLOB` / `TEXT` / `JSONB`（openGauss） | 统一按字符串列 + 应用层序列化（现状 `tool_trace_json` 即 TEXT） |
| `UNSIGNED` | 删除，改用 CHECK 约束 | 现状未使用，避免新增 |
| 反引号 | 双引号或裸标识符 | 一般标识符不加；与 JSqlParser/数据库关键字冲突时加反引号（`level`/`online`/`absent`），MySQL 与金仓均接受 |
| `LIMIT` | `LIMIT`（DM/OceanBase 兼容）/ `FETCH FIRST`（Oracle 模式） | 由 MP 分页插件生成，不手写 |
| `VARCHAR(n)` 长度语义 | DM 默认按字节，需显式 `VARCHAR(n CHAR)` | 中文列长度按字符声明，或统一放大 4 倍字节数 |

### 2.4 兼容层与边界

- **多 schema**：继续「一服务一库」，国产库侧用 schema/用户映射；不引入跨库事务。
- **租户隔离**：`TenantLineInnerInterceptor` 依赖标准 SQL，换库不需要改；但需验证各 vendor 的分页 + 租户插件叠加生成的 SQL。
- **对象存储/缓存**：与数据库选型无关，不在本设计范围。

---

## 三、实施清单（建议顺序）

| # | 任务 | 落点 | 验收 |
|---|---|---|---|
| T1 | `whale.db.type` 配置 + `DbType` 解析 + 分页方言可切换 | `whale-spring-boot-starter`（`MybatisPlusConfig`、新增 `DatabaseProperties`） | 单测覆盖 5 种取值；MySQL 默认行为不变 |
| T2 | 驱动依赖按 vendor 可选（`mysql`/`dm`/`kingbase`/`opengauss`/`oceanbase` profile 或 optional 依赖） | 各服务 `pom.xml`、父 POM `dependencyManagement` | 默认构建只带 MySQL 驱动；切换 profile 可打包对应驱动 |
| T3 | DDL 方言化：先补 `db/mysql/` 与新脚本模板，统计的 31/29/21 处逐条替换 | `whale-backend/**/src/main/resources/db/*` | MySQL 脚本语义等价；新增 DM/KingBase/openGauss 版本可执行 |
| T4 | 初始化机制：启动自检（表/列缺失即失败）→ 评估 Flyway | 公共 starter `DatabaseSchemaVerifier` | 缺失表启动失败并输出脚本路径；Flyway 决策记录留档 |
| T5 | SQL 兼容审计：动态表名、`LIKE`、批量插入、`last("limit 1")` 等 MP 生成 SQL | `whale-form`（动态表）、`whale-auth`（`limit 1`）、`whale-service-im` | 各 vendor 冒烟：登录、分页、表单动态表、IM 会话列表 |
| T6 | 验证矩阵与文档 | 本文件 + `docs/design/cicd.md` | MySQL 8 回归全绿；国产库至少 1 种（建议 DM 或 KingBase）跑通登录 + 分页 + 租户隔离。**KingBase 已完成 auth + mall + CRM + ERP + 告警/档案/任务/孪生 + workflow + form（含动态物理表）+ OA 报表与文号序列 + 档案档号序列 + 其余 20 余服务分页实机验证（2026-12-02，见 §2.2.2）**，DM/openGauss/OceanBase 待环境 |

---

## 四、风险

| 风险 | 说明 | 缓解 |
|---|---|---|
| 国产库驱动/连接池兼容 | 达梦/金仓 JDBC 驱动与 Hikari、MyBatis-Plus 版本组合需实测；openGauss 需 PostgreSQL 协议驱动 | 先做单服务 POC（`whale-auth`），再铺开 |
| Flyway 支持面 | Community 版对 DM/KingBase/openGauss 支持有限 | 第一步不引入；用启动自检 + 方言脚本，待需求明确再评估企业版/自研 runner |
| DDL 语义差异 | 字符长度（字节 vs 字符）、大小写敏感、`NULL` 排序、索引长度上限 | 统一 `VARCHAR(n CHAR)`；排序显式 `NULLS LAST`；索引列长度按最小 vendor 约束设计 |
| 保留字冲突 | `status`、`type`、`level` 等在部分库为保留字 | 统一加前缀/改名，或按 vendor 加引号（禁止依赖反引号） |
| JSON/大文本 | 各库 JSON 能力不同 | 统一 TEXT/CLOB + 应用层 JSON 序列化 |
| 时区与精度 | `DATETIME` 无时区，`TIMESTAMP` 有时区 | 全链路 `Asia/Shanghai`，Java 侧 `LocalDateTime`，禁止依赖库默认时区 |
| 数据迁移 | 存量 MySQL → 国产库需结构 + 数据同步 | 另立迁移方案（工具导出 + 校验行数/校验和），不在本设计内展开 |

---

## 五、附：现状统计口径

- `ENGINE=InnoDB`：31 处 / 10 文件（`whale-agent`、`whale-form`、`whale-workflow`、`whale-alert`、`whale-audit` 等）。
- `ON UPDATE CURRENT_TIMESTAMP`：29 处 / 10 文件。
- `INSERT IGNORE` / `ON DUPLICATE KEY UPDATE`：21 处 / 9 文件（集中在 `whale-auth` 迁移脚本）。
- Mapper XML 中 MySQL 专有函数：0 处。

> 统计命令示例：`rg -c "ENGINE\s*=\s*InnoDB" backend --glob "*.sql"`。
