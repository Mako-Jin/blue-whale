# 自建 BI 平台方案评审（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 评审对象 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md)（`whale-bi`，Wave 6.44，零代码规划） |
| 关联文档 | [ERP 外部 BI 接入契约](../design/erp-external-bi-contract.md)、[需求登记 §二十三](../requirements/register.md)、[service-catalog](../service-catalog.md)、[naming-conventions](../naming-conventions.md)、[database](../database.md) |
| 评审方式 | 方案走查 + 与现有迁移脚本、前端端口配置、RBAC 种子、ERP 契约视图交叉核对；方案为零代码规划，本轮未执行构建 |
| 结论 | **方向正确，但不能按现稿直接开 M0**。存在 8 个阻断项，其中 3 个是与仓库现状直接冲突（权限号段、前端端口、验收数据集），3 个是安全模型未闭环（行级范围、OpenAPI 身份、数据源 SSRF），2 个是核心承诺未落地（发布快照不可变、SQL 编译契约） |
| 本轮验证 | 读取方案全文、ERP `V8/V46/V67` 迁移、auth `V21/V22/V24/V30/V32/V33/V40/V47/V48/V49/V57` 权限种子、`whale-world` Vite 配置、`UserDataScopeVO` 与 `UserDataScopeAppServiceImpl`；未修改代码 |

## 一、总体判断

方案的产品边界、独立服务定位、只读视图接入、双布局、嵌入三通道、默认关闭匿名嵌入这些大方向是对的，且明确划出了「不做 Notebook / OLAP / 3D / 域内报表迁移」的范围，避免了 BI 变成第二个报表平台。

问题集中在「把设计写到可落码的粒度」这一步：若干关键契约仍停留在口号级，且与仓库当前实现不一致。下面按 P0（M0 前必须修订）、P1（对应里程碑前必须补齐）、P2（可并行治理）分级。

## 二、P0：M0 前必须修订

### P0-1 权限号段 2400–2459 与存量权限大面积冲突

- **证据**
  - 方案 [§头部号段](../plans/2026-12-11-self-hosted-bi-platform.md) 写「权限 **2400–2459**」。
  - auth 迁移已占用：`V21__permission_policy.sql:128-168`（2400–2408）、`V22__session_device.sql:121-131`（2410–2412）、`V24__user_import_export.sql:11-16`（2413–2414）、`V30__form_data_export_permission.sql:24`（2420）、`V32`（2421）、`V33`（2422）、`V40`（2423）、`V47`（2424–2425）、`V48`（2426–2427）、`V49`（2428–2431）、`V57__farm_permission_menu.sql:25-37`（2450–2451）。
  - 全量扫描 auth 迁移中 `sys_permission` 的四位 ID，最高已到 **2451**。
- **影响**：按现稿写 `migration-6.44-bi-m0.sql` 时，`INSERT` 会与既有主键/权限码冲突；即使改成 `INSERT IGNORE`，也会导致 BI 权限点静默缺失或把既有权限覆盖，属于上线即坏。
- **建议**
  1. 权限号段改为 **2460–2519**（当前扫描未见占用），并在迁移注释中登记「2460 起 = whale-bi」；
  2. 沿用仓库做法：先判 `perm_code` 再判 `id`，两者都不存在才插入；
  3. 在 CI 的号段扫描门禁中增加本段白名单，避免后续模块再次撞号。

### P0-2 前端端口 8124 已被 `whale-world` 占用；`/bi/embed` 路由归属未定义

- **证据**
  - 方案写前端子应用 **8124**（[§头部](../plans/2026-12-11-self-hosted-bi-platform.md)、[§10](../plans/2026-12-11-self-hosted-bi-platform.md)），`service-catalog.md:291` 也登记 8124。
  - `whale-frontend/platform-apps/whale-world/vite.config.ts:54` 的 dev 端口就是 `8124`，`:59` 的 preview 端口是 `8125`；`V16__world_menu.sql:5` 也明确「前端端口 8124，activeRule /world」。
  - 方案 [§9](../plans/2026-12-11-self-hosted-bi-platform.md) 又把 `GET /bi/embed/{code}?ticket=` 列在「API 设计」；而前端子应用 base 也是 `/bi`，两者在同一路径前缀下未说明由谁承接。
- **影响**：本地同时启动 `whale-world` 与 `whale-bi` 会端口冲突；网关/前端同路径 `/bi/**` 会出现路由抢占，嵌入页可能 404 或被后端 API 截走。
- **建议**
  1. 前端端口改用 **8126**（或 8120/8121/8123 中经确认空闲者），同步更新 `service-catalog.md`、Vite 配置、启动脚本与 e2e；
  2. 明确路径分工：`/bi/v1/**`、`/bi/open/**` 归后端 9013；`/bi/embed/**`、静态资源归前端/Nginx；在网关与 Nginx 配置中写死优先级；
  3. 在方案 §8/§9 增加一张「路径 → 承接方 → 鉴权方式」表，避免嵌入页与 API 混写。

### P0-3 验收场景所需的「人力 / 项目」数据集当前不存在

- **证据**
  - 方案 [验收场景 1](../plans/2026-12-11-self-hosted-bi-platform.md) 要求「销售（ERP）→ 库存（ERP）→ 应收（ERP）→ 质量（ERP）→ **人力（ERP）** → **项目（PM）**，6 个数据集」。
  - ERP `V67__bi_external_contract.sql:39-51` 只登记 5 个数据集：`ERP_SALES_FACT`、`ERP_COST_FACT`、`ERP_STOCK_FACT`、`ERP_RECEIVABLE_FACT`、`ERP_QUALITY_FACT`；`V8__bi.sql` 的视图也只覆盖销售/成本/库存/应收/质量，另有 `V46__bi_budget_alert.sql:13` 的 `v_erp_bi_budget_fact` 未写入契约文档。
  - PM 库迁移中未发现任何 `CREATE OR REPLACE VIEW`，不存在 `v_pm_bi_*` 契约。
  - ERP 虽有 `erp_hr_*` 表（`V36`–`V45`），但没有对应的 `v_erp_bi_hr_*` 只读视图。
- **影响**：验收场景 1 按现契约无法完成；到 M2 做「跨域经营大屏」时才发现缺视图，会迫使 BI 直连基表，直接破坏 D-BI-1/D-BI-2。
- **建议**
  1. 二选一：把验收场景改为现有 5 个 ERP 数据集可覆盖的范围；或在 M0 前补 `v_erp_bi_hr_*`、`v_pm_bi_project_*` 契约（含 `tenant_id` + 时间列）并登记到 `erp_bi_external_dataset` / `v_erp_bi_catalog`；
  2. 把 `v_erp_bi_budget_fact` 补进 [ERP 外部 BI 接入契约](../design/erp-external-bi-contract.md)，保证「注册表 / 视图 / 文档」三方一致；
  3. 在 M0 验收里增加一条「契约数据集清单与 `v_erp_bi_catalog` 逐行一致」的自动对账。

### P0-4 行级数据范围按现有视图无法落地，且里程碑与「缺一不上线」矛盾

- **证据**
  - 方案 [§4.2 第 4 条](../plans/2026-12-11-self-hosted-bi-platform.md) 说「编译期把租户与本用户的行级数据范围（auth `data-scope`）拼进 WHERE，**不允许数据集绕过**」，并声明五条护栏「缺一条就不能上线」。
  - auth `UserDataScopeVO.java:22-44` 返回的是 `userId / deptId / deptIds / roleCodes / scope`（ALL / DEPT_AND_CHILD / DEPT / SELF）。但 ERP `v_erp_bi_sales_fact`（`V8__bi.sql:146-165`）只暴露 `tenant_id/customer_id/warehouse_id/item_id`，没有 `dept_id`、`owner_user_id`、`create_by`；应收、质量、成本、库存视图同样没有。
  - 方案 [§12](../plans/2026-12-11-self-hosted-bi-platform.md) 又把「行级数据范围注入、租户隔离」排在 **M4**，与 §4.2「五条护栏缺一不上线」直接矛盾。
- **影响**：按现视图，`SELF` / `DEPT` / `DEPT_AND_CHILD` 三种范围无法映射到任何列，只能退化成 `ALL`；如果 M0–M3 先开放给业务用户，等于先上线一个「租户内全量可见」的 BI，M4 再补权限，期间存在横向越权窗口。
- **建议**
  1. 先定范围模型：每个数据集声明 `scope_type`（TENANT / DEPT / OWNER / CUSTOM）与对应列；视图必须补 `dept_id` / `owner_user_id` 等范围列，或由 BI 维护「用户/部门 → 客户/仓库」映射表；
  2. 如果短期无法补列，方案应明确「M0–M3 仅平台租户内部使用，行级范围 M4 才对外开放」，并删掉「五条护栏缺一不上线」的绝对表述，避免自相矛盾；
  3. 把租户隔离 + 范围注入前移到 M0（至少租户列强制），M4 只保留审计、配额、越权矩阵；
  4. 增加跨租户/跨部门/本人三组集成测试，作为 M0/M4 的门禁。

### P0-5 「发布即快照」与 `bi_chart` / `bi_dataset` 可变冲突

- **证据**
  - 方案 [§5.1](../plans/2026-12-11-self-hosted-bi-platform.md) 承诺「大屏发布即快照：运行态只读 `bi_dashboard_version`，编辑不影响线上」。
  - 但 [§5 表 4/5](../plans/2026-12-11-self-hosted-bi-platform.md) 的 `bi_chart` 是可编辑的图表定义，`bi_dashboard_version.snapshot_json` 只描述大屏快照；方案没有 `bi_chart_version` / `bi_dataset_version`，也没有说明 `snapshot_json` 是否内联图表定义与字段元数据。
  - 同一节又说「数据集改字段名后，引用它的图表标红并提示字段失效」，说明数据集字段确实会变。
- **影响**：发布后编辑一个被引用的图表或数据集，线上大屏会跟着变；「发布快照」名存实亡，回滚也无法回到当时的图表/字段口径。
- **建议**
  1. `bi_dashboard_version.snapshot_json` 必须内联「组件布局 + 图表 spec + 数据集字段快照（field_key/type/format/agg）」，不能只存 chartId；
  2. 或者新增 `bi_chart_version` / `bi_dataset_version`，发布时绑定版本号，运行态按版本取；
  3. 数据集字段只允许追加、不允许改语义；改语义必须新建数据集编码（沿用 ERP 契约的破坏性变更口径）；
  4. 发布接口增加校验：空组件、引用失效图表、数据集字段缺失、快照超限时拒绝发布。

### P0-6 OpenAPI 允许调用方自报 `tenantId + userId`，AppKey 只绑数据集

- **证据**
  - 方案 [§8.3](../plans/2026-12-11-self-hosted-bi-platform.md)：「行权限由请求体 `tenantId` + `userId` 决定（服务间调用必须显式传，不接受取默认租户）」；AppKey 只绑定「数据集白名单」。
  - [§5 表 9](../plans/2026-12-11-self-hosted-bi-platform.md) 的 `bi_open_app` 字段也只有 `app_key/secret_cipher/dataset_whitelist/rate_limit/status`，没有租户绑定或用户范围绑定。
- **影响**：任何持有 AppKey 的调用方只要改请求体里的 `tenantId` / `userId`，就能读取其他租户或其他用户可见范围的数据；这不是「服务间信任」，而是把越权入口做进了协议。
- **建议**
  1. `bi_open_app` 增加 `tenant_id`（或租户白名单）与 `max_scope`；AppKey 只能在绑定租户内使用；
  2. `userId` 不由调用方任意指定：要么由 AppKey 绑定服务身份（无用户维度），要么由平台签发的用户票据携带；
  3. 服务端仍调用 auth 解析该用户范围，忽略请求体中的范围字段；
  4. 越权矩阵增加「改 tenantId / 改 userId / 跨 AppKey 数据集」三条用例。

### P0-7 数据源管理可被租户管理员用于 SSRF / 任意 JDBC 连接

- **证据**
  - 方案 [§9](../plans/2026-12-11-self-hosted-bi-platform.md) 提供数据源 CRUD 与 `test-connection`；[§11](../plans/2026-12-11-self-hosted-bi-platform.md) 只定义 `sys:bi:datasource:manage`，没有区分平台级与租户级。
  - 方案 [§5 表 1](../plans/2026-12-11-self-hosted-bi-platform.md) 的 `bi_datasource` 允许配置 `host/port/db_name/username/password_cipher`，但没有限制目标主机、没有说明 JDBC URL 由服务端拼装、没有禁止驱动上传。
- **影响**：拥有该权限的租户管理员可以新增一个指向内网元数据地址、其他租户库、甚至 `localhost` 的数据源，用 `test-connection` 做端口探测；如果允许在 JDBC URL 中附加 `allowLoadLocalInfile=true`、`autoDeserialize=true` 等参数，风险更高。
- **建议**
  1. 数据源管理限定为**平台租户的 `bi_admin`**，不授予业务租户管理员；业务租户只能使用平台已登记的数据源；
  2. 服务端拼装 JDBC URL，主机/端口走白名单，显式拒绝 loopback、link-local、云元数据地址与未登记网段；
  3. JDBC 属性使用白名单，禁止 `allowLoadLocalInfile`、`autoDeserialize`、`allowUrlInLocalInfile` 等危险参数；
  4. 禁止运行时上传/加载 JDBC 驱动；驱动随镜像发布并固定版本；
  5. `test-connection` 独立限流与审计，失败只返回分类错误，不回显底层堆栈。

### P0-8 数据集 SQL 的「租户/范围注入」编译契约未定义

- **证据**
  - 方案 [§4.2](../plans/2026-12-11-self-hosted-bi-platform.md) 只说「拼进 WHERE」，没有定义是「包一层子查询后在外层过滤」还是「解析 AST 改写原 SQL」；也没有说明数据集 SQL 未 SELECT `tenant_id`、含 `GROUP BY`、含 `WITH`、含 `UNION` 时如何处理。
  - [§4.3](../plans/2026-12-11-self-hosted-bi-platform.md) 又允许 `SELECT * FROM (数据集SQL) t LIMIT 0` 做字段发现，说明数据集 SQL 是任意子查询；但 [§5 表 2](../plans/2026-12-11-self-hosted-bi-platform.md) 只给了 `row_scope_field` 一个字段。
  - [§4.3](../plans/2026-12-11-self-hosted-bi-platform.md) 声称 SQL「方言无关」，但数据集 SQL 是数据开发手写的原始 SQL，`DATE_FORMAT` / `IFNULL` 等函数仍由人写。
- **影响**：编译层是 BI 唯一的越权与注入闸门。契约不清晰会导致两种坏结果：注入后 SQL 语法错误（聚合/CTE 场景），或注入被数据集 SQL 绕过（未暴露租户列、`UNION` 引入其他表）。
- **建议**
  1. 固定编译模板：`SELECT ... FROM (<dataset_sql>) bi_ds WHERE bi_ds.tenant_id = :tenant [AND scope predicates]`，并在数据集保存时强制要求结果列包含 `tenant_id` 与范围列；
  2. 明确聚合数据集的口径：要么在数据集 SQL 内按租户聚合（保存时校验 `GROUP BY` 含 `tenant_id`），要么禁止聚合数据集使用行级范围；
  3. 用 JSqlParser 做 AST 白名单：只允许单条 `SELECT` / `WITH`，禁止 `INTO OUTFILE`、`LOAD_FILE`、`FOR UPDATE`、DDL/DML、系统库表、`SLEEP/BENCHMARK` 等函数；对 `UNION` 的每个分支单独校验；
  4. 数据集 SQL 禁止顶层 `ORDER BY` / `LIMIT`（分页由编译层负责），保存时校验并给出可读提示；
  5. 建立 SQL 注入/绕过语料库（注释、分号、大小写、Unicode、嵌套 CTE、联合查询）作为单测门禁；
  6. 方言问题二选一：数据集按数据源方言分别维护，或只承诺「分页/标识符引用」由编译层处理，放弃「业务 SQL 完全方言无关」的表述。

## 三、P1：对应里程碑前必须补齐

| 编号 | 问题 | 证据 / 影响 | 建议 |
| --- | --- | --- | --- |
| P1-1 | 12 张表未声明 `tenant_id` 与审计字段，唯一键未按租户收敛 | 方案 [§5](../plans/2026-12-11-self-hosted-bi-platform.md) 只列业务字段；`uk_bi_dataset_code` 等若全局唯一，多租户下同码无法共存；与 [database.md](../database.md) 的 `tenant_id` / `deleted` / 审计字段约定不一致 | 所有 BI 表补 `tenant_id/create_time/update_time/created_by/updated_by/deleted/version`；业务唯一键改 `(tenant_id, code, deleted)`；平台级数据源用 `tenant_id=0` 并显式说明 |
| P1-2 | Redis key 与配置前缀违反命名规范 | 方案 `bi:ticket:{uuid}`（[§8.1](../plans/2026-12-11-self-hosted-bi-platform.md)）、`bi.query.timeout-ms`（[§4.2](../plans/2026-12-11-self-hosted-bi-platform.md)）；规范要求 `whale:<域>:<用途>:<标识>` 与 `whale.<域>.<能力>`（[naming-conventions.md:134](../naming-conventions.md)、[:145](../naming-conventions.md)） | 改为 `whale:bi:ticket:*`、`whale:bi:nonce:*`、`whale:bi:cache:*`、`whale.bi.query.timeout-ms`；环境变量用 `WHALE_BI_*` |
| P1-3 | 渲染接口只校验数据集，未校验图表/大屏访问权 | `/bi/v1/render/chart/{id}/data` 可直接传任意 chartId；方案没有说明如何校验该用户对该图表/大屏的可见性 | 渲染前校验：用户可查看所属大屏或图表 + 租户匹配 + 图表绑定的数据集在授权范围内；禁止仅凭 ID 取数（IDOR） |
| P1-4 | `bi_query_log` 字段不足以支撑「谁看了哪张数据的哪些行」 | 方案 [§5 表 10](../plans/2026-12-11-self-hosted-bi-platform.md) 只有 `tenant_id/user_id/dataset_id/cost_ms/row_count/blocked_reason/sql_digest` | 补 `dashboard_id/chart_id/share_code/channel(PLATFORM/EMBED/OPENAPI)/params_digest/scope_digest/client_ip/user_agent/anonymous/result_rows`；按时间分区并定保留期；异步写入但失败要告警 |
| P1-5 | 缓存键、失效与并发未定义 | 方案只提到「缓存」和 `cached` 标志，没有说明键是否含租户/范围/参数/版本 | 缓存键至少包含 `tenant + dataset + chart + 参数摘要 + 范围摘要 + 版本`；数据集/发布/分享变更时主动失效；同键请求做 single-flight，避免缓存击穿 |
| P1-6 | 导出缺少独立权限、脱敏与 CSV 注入防护 | 方案 [§8.3](../plans/2026-12-11-self-hosted-bi-platform.md) 只说导出走 `whale-file`；没有导出权限码、敏感字段掩码、CSV 公式注入处理 | 增加独立 `sys:bi:data:export`；按字段 `sensitive` 做掩码/禁止导出；CSV 单元格以 `= @ + - 制表符 换行` 开头时前置单引号；导出异步化并审计 |
| P1-7 | 角色清单与「数据开发」表述不一致 | 方案 [§1.2](../plans/2026-12-11-self-hosted-bi-platform.md) 说数据集 SQL 只给「数据开发」角色，[§11](../plans/2026-12-11-self-hosted-bi-platform.md) 只有 `bi_admin/bi_designer/bi_viewer`，没有数据开发角色 | 要么新增 `bi_developer`（数据集 SQL + 字段管理），要么明确「数据集 SQL 仅 `bi_admin`」，并同步 §1.2 与权限矩阵 |
| P1-8 | 回滚语义与 append-only 版本模型冲突；编辑器无并发控制 | 方案 [§5.1](../plans/2026-12-11-self-hosted-bi-platform.md) 说「回滚 = 把旧版本重新发布」，未说明是新建版本还是改指针；两个设计者同时编辑大屏时没有乐观锁 | 回滚必须**新建**一个版本（复制旧快照），历史版本只增不改；`bi_dashboard` / `bi_dataset` 增加 `version` 乐观锁，保存时 CAS，冲突返回可读提示 |
| P1-9 | 数据源连接池、健康检查、超时与只读副本未设计 | 方案只提「单数据源并发 2」；30 个库若每个建池，连接数会失控；直连主库有抖动风险 | 池按需懒创建并设上限/空闲回收；连接超时、socket timeout、查询超时与 cancel；数据源健康检查与熔断；优先接只读副本，并在方案中明确「BI 不直连主库」的部署要求 |
| P1-10 | 「SQL 方言无关」与手写数据集 SQL 冲突 | 见 P0-8；`DATE_FORMAT` / `IFNULL` / 分页语法仍由数据开发手写 | 改为「编译层屏蔽分页/标识符差异，业务函数按方言维护」；CI 增加 Kingbase 冒烟；数据集保存时按所选方言做函数校验 |
| P1-11 | 配置变更缺少平台审计 | 方案只有查询审计 `bi_query_log`；数据源密码、数据集 SQL、发布、分享、AppKey 都是高敏操作 | 数据源/数据集/发布/回滚/分享/AppKey/主题变更统一挂 `@AuditLog`；敏感字段走现有脱敏器；审计与查询日志分表 |
| P1-12 | 嵌入安全缺少浏览器侧约束 | 方案有域名白名单与签名，但没提 `CSP frame-ancestors`、`X-Frame-Options`、`Referrer-Policy`、`Origin` 校验；ticket 放在 URL 中，300s 内可复用 | 每个分享生成 `Content-Security-Policy: frame-ancestors <白名单>`；嵌入路径移除 `X-Frame-Options: DENY`；校验 `Origin/Referer` 且在缺失时 fail-closed；设置 `Referrer-Policy: no-referrer`；ticket 绑定 audience 且不写访问日志 |
| P1-13 | 后端错误码 / 前端文案未接国际化 | 方案出现 `BI_QUERY_BUSY` 等错误码，但没有 messageKey、中文兜底与资源包；仓库已有 i18n 约定 | 按现有 `BizException(messageKey, 中文兜底)` 模式登记错误码；新增 `i18n/bi/messages{,_zh_CN,_en_US}.properties`，三份键集一致；前端文案按平台要求接 i18n |
| P1-14 | M5 抽取的幂等、水位、对账与失败恢复未展开 | 方案只有「水位增量 + 对账」一句；没有定义更新时间回拨、晚到数据、删除同步、重试与死信 | 水位用「时间 + 主键」双字段；写入幂等 upsert；晚到数据回刷窗口；失败重试 + 死信 + 告警；每日对账输出偏差报告；抽取宽表定保留期与 PII 分级 |
| P1-15 | 缺少降级与可观测性设计 | 方案没有说明某个数据源超时/宕机时大屏如何表现，也没有 BI 自身指标 | 组件级错误态，禁止用 0 或假数据填充；暴露查询 P95、缓存命中、被拦截、排队、数据源健康等指标；接入 Prometheus/Grafana；auth 不可用时 fail-closed |

## 四、P2：可并行治理

| 编号 | 问题 | 建议 |
| --- | --- | --- |
| P2-1 | 文档登记不完整 | [naming-conventions.md](../naming-conventions.md) §3.4 端口段与 §八域词表尚未登记 `whale-bi` / 9013 / 8126；[database.md](../database.md) 的「一服务一库」例外条款尚未落地；`api.md`、`frontend.md`、`architecture.md` 未同步。M0 前补齐，避免「先码后规」 |
| P2-2 | 菜单/角色主键分配方式与现状不符 | 方案预留「菜单 520–549、角色 25140–25142」；现有菜单主键按 `MD5(tenant:path)` 派生（`V16__world_menu.sql:36-41`、`V57:47-53`），平台角色用 26000–26099（`V10:107-123`、`V36:59-73`）。建议改为「菜单 path/component 清单 + 角色 26007–26009」，不要引入新的数字号段 |
| P2-3 | 部署、CI/CD、网关、Nacos、监控未纳入 | 新增服务需要：parent POM 模块、网关路由 `/bi/**`、免鉴权白名单 `/bi/embed/**` 与 `/bi/open/**`、Nacos 配置、Docker Compose/K8s、CI 构建与迁移流水线、Grafana 看板与告警规则。方案应补一节「交付与运维」 |
| P2-4 | 测试策略缺失 | 补：ArchUnit（服务内不得 import 业务模块）、SQL 白名单绕过语料、跨租户/跨部门/本人越权矩阵、Kingbase 冒烟、契约视图字段对账、ECharts 首屏体积门禁 |
| P2-5 | 端点清单与「约 45 个」不一致 | 按分组粗算已超过 50 个；建议给出完整端点表（方法 + 路径 + 权限码 + 请求/响应），并去掉估算数字 |
| P2-6 | 响应体与平台 `Result<T>` 未对齐 | 方案 [§9](../plans/2026-12-11-self-hosted-bi-platform.md) 直接给出 `{columns, rows, total...}`；平台约定是 `{code,message,data}`（[api.md:9-12](../api.md)）。明确渲染/OpenAPI 是否走统一包装，避免前端两套解包 |
| P2-7 | 地图与外链资源合规 | `map` 组件的 geoJSON 来源、审图号、离线托管；`iframe/image` 外链域名白名单与 SSRF/防盗链；第三方字体/图表许可 |
| P2-8 | 小项 | ECharts 版本与按需组件清单、首屏 400KB 预算的测量口径、快照 JSON 大小上限、时区/数字格式的租户级配置、缓存压缩 |

## 五、与现有规范对齐清单

| 维度 | 方案现状 | 仓库规范 / 现状 | 结论 |
| --- | --- | --- | --- |
| 权限号段 | 2400–2459 | 2400–2451 已占用（auth 迁移） | **冲突，必须改** |
| 前端端口 | 8124 | `whale-world` 已用 8124 / preview 8125 | **冲突，必须改** |
| 菜单/角色主键 | 固定号段 | 菜单 MD5 派生、角色 26000–26099 | 方式不一致，建议改 |
| 库名/表前缀 | `bluewhale_bi` / `bi_` | `bluewhale_<域>` / `<域>_` | 合规 |
| 迁移命名 | `migration-6.44-bi-m0.sql` | `migration-*.sql` 幂等可重跑 | 合规 |
| 跨库 | BI 唯一跨库只读消费方 | `database.md` 一服务一库 | 需先落例外条款 |
| Redis key | `bi:ticket:*` | `whale:<域>:<用途>:*` | **不合规** |
| 配置前缀 | `bi.query.*` | `whale.<域>.<能力>` | **不合规** |
| 响应体 | 裸 `{columns, rows}` | `Result<T>` | 需明确包装 |
| 行级范围 | 复用 auth data-scope | auth 返回 dept/user/scope；ERP 视图无对应列 | **无法直接落地** |

## 六、建议修订顺序（M0 前）

1. 修正权限号段、前端端口与 `/bi/embed` 路由归属（P0-1、P0-2）；
2. 定稿行级范围模型与契约视图补齐方案（P0-3、P0-4、P0-8）；
3. 定稿发布快照的版本模型（P0-5）；
4. 定稿 OpenAPI 身份绑定与数据源安全策略（P0-6、P0-7）；
5. 补数据模型标准列、唯一键、缓存/审计/导出/嵌入安全（P1）；
6. 更新 `naming-conventions`、`database` 例外条款、`api/frontend/architecture` 与交付运维章节（P2）；
7. 以上完成后再开 M0；M0 验收增加「号段扫描、端口占用、契约视图对账、SQL 绕过语料」四项门禁。

## 七、需求项 / 完成项 / 待做项 / 已修正问题项

| 类别 | 内容 |
| --- | --- |
| 需求项 | 评审工作空间内的自建 BI 平台方案，判断其是否可进入 M0，并给出可执行的修订建议 |
| 完成项 | 通读方案 16 节；交叉核对 ERP `V8/V46/V67` 契约视图、auth 权限/角色种子、`whale-world` 端口、auth data-scope 实现、命名/数据库/API 规范；形成 P0 8 项、P1 15 项、P2 8 项结论 |
| 待做项 | 方案作者按第六节顺序修订；补齐 HR/PM 契约视图或调整验收；补 `database.md` 例外条款与 `naming-conventions` 登记；补 CI/部署/监控与测试策略 |
| 已修正问题项 | 无。本次为评审，未直接改动方案文档；所有问题以建议形式记录，避免在未确认口径前改动规划 |

## 八、证据索引

- 方案：[2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md)
- ERP 契约：[V8__bi.sql](../../whale-backend/whale-apps/whale-erp/src/main/resources/db/migration/V8__bi.sql)、[V46__bi_budget_alert.sql](../../whale-backend/whale-apps/whale-erp/src/main/resources/db/migration/V46__bi_budget_alert.sql)、[V67__bi_external_contract.sql](../../whale-backend/whale-apps/whale-erp/src/main/resources/db/migration/V67__bi_external_contract.sql)
- 权限/角色种子：[V21](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V21__permission_policy.sql)、[V22](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V22__session_device.sql)、[V24](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V24__user_import_export.sql)、[V30](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V30__form_data_export_permission.sql)、[V32](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V32__form_data_reconcile_permission.sql)、[V33](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V33__form_data_import_permission.sql)、[V40](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V40__pay_notify_retry_permission.sql)、[V47](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V47__file_quota_permission_and_menu.sql)、[V48](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V48__pay_reconcile_action_permissions.sql)、[V49](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V49__alert_silence_permissions.sql)、[V57](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V57__farm_permission_menu.sql)
- 角色基线：[V10__rbac_role_baseline.sql](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V10__rbac_role_baseline.sql)、[V36__three_admin_segregation.sql](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-starter/src/main/resources/db/migration/V36__three_admin_segregation.sql)
- 前端端口：[whale-world vite.config.ts](../../whale-frontend/platform-apps/whale-world/vite.config.ts)、[service-catalog.md](../service-catalog.md)
- 数据范围：[UserDataScopeVO.java](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-application/src/main/java/com/bluewhale/auth/application/model/vo/UserDataScopeVO.java)、[UserDataScopeAppServiceImpl.java](../../whale-backend/whale-services/whale-service-auth/whale-service-auth-application/src/main/java/com/bluewhale/auth/application/service/impl/UserDataScopeAppServiceImpl.java)
- 规范：[naming-conventions.md](../naming-conventions.md)、[database.md](../database.md)、[api.md](../api.md)
