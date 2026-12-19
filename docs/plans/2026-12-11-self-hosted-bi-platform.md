# 自建 BI 平台（`whale-bi`）：独立、可配置、可嵌入

| 项 | 内容 |
| --- | --- |
| 状态 | **规划已评审修订（2026-12-11）；M0–M4、M5a（抽取与对账）、M5b-1（预聚合与调度）、M5b-2（订阅推送与导出）、M6a（行级范围 SELF/DEPT）、M6b（导出 XLSX 与文件保留期）、M6c（导出卡死任务回收）、M6d（开放应用白名单校验）、M7a（行级范围 CUSTOM 映射）均已交付**；部署侧接入（Nacos 路由制品、开放 API 白名单、CI 镜像清单、compose 服务段、Nginx 三路分流、前端镜像 `whale-fe-bi`）已于 2026-12-12 落盘并在真实 Docker + 网关 + Nginx + 浏览器下验证，**§13 场景 2/3 已实测通过**（[记录](../reviews/2026-12-12-bi-deploy-integration.md)） |
| 决策来源 | 用户 2026-12-11：**不与业务系统耦合**，独立可配置 BI；数据源配置、大屏拖拽与自定义样式、图表自选；平台内查看 + 通过 API / 嵌入进其他系统与主平台 |
| 评审结论 | [2026-12-11-bi-platform-plan-review.md](../reviews/2026-12-11-bi-platform-plan-review.md)；本版已吸收 P0/P1 修订 |
| 取代关系 | 取代 ERP M6「外部 BI 接入」的 D14 悬置。`docs/design/erp-external-bi-contract.md`（V67 数据集注册 + `v_erp_bi_*` 视图 + 收权模板）**原样保留**，作为「外部只读接口」继续有效，不被本方案作废 |
| 关联需求 | REQ-FUNC-096（BI 平台功能集）、REQ-ARCH-028（边界与选型）、REQ-SEC-038（BI 数据安全） |
| 命名 | 服务 `whale-bi` / 端口 **9013** / 前缀 `/bi/**` / 库 **`bluewhale_bi`** / 表前缀 `bi_` / 前端子应用 **8126**（base `/bi`，同时支持独立模式） |
| 号段 | 权限 **2460–2519**（auth 现有最高 2451，2460 起未占用）；角色模板 **26007–26010**（平台租户角色段 26000–26099）；菜单不占数字号段，按 `path/component` 清单登记 |
| 路径分工 | `/bi/v1/**`、`/bi/open/**` → 后端 9013；`/bi/embed/**`、`/bi/` 静态资源 → 前端 8126 / Nginx。网关与 Nginx 必须按此前缀优先级配置 |

---

## 1. 目标与边界

### 1.1 要做成的四件事

1. **独立**：独立服务、独立库、独立前端。不 import 任何业务服务的代码，不读任何业务库的基表，不依赖业务服务的接口版本。业务系统只提供「只读账号 + 视图」。
2. **可配置**：数据源、数据集、图表、大屏、主题、嵌入令牌全部在界面上配，改配置不发版。
3. **可视化大屏**：拖拽布局、自由摆放、组件级样式覆盖、整套主题切换；图表类型随选随配。
4. **可嵌入**：平台内查看；iframe 嵌入其他系统；JS SDK 取高度/透传主题；开放 API 供后端取数或取图表 spec。

### 1.2 本轮不做（划清范围，防止散掉）

| 不做 | 理由 |
| --- | --- |
| 面向业务的 ad-hoc SQL 编辑器 | 开放裸 SQL 给业务等于开放整库；数据集 SQL 只给 `bi_developer` / `bi_admin` |
| Notebook / 机器学习 / 预测 | 不是 BI 的边界，ERP 侧已有预测模块 |
| 实时流（Kafka / Flink）、OLAP 引擎（ClickHouse / Doris） | 第一期 MySQL 8.4 + 预聚合足够；量级触发条件见 §15 Q1 |
| 第二套用户体系 | 身份只认 auth：平台内走登录态，外部走签名票据 |
| 大屏联动/钻取/动画编排 | 第一期只做「按组件定时刷新 + 点击跳转 URL」 |
| 3D / 数字孪生大屏 | 已有 `whale-twin` / `whale-world`，本平台只管 2D 图表大屏 |
| 替换各域现有报表 | 域内报表继续留在域内，见 §1.3 |
| 运行时上传 JDBC 驱动 / 自定义脚本 | 驱动随镜像发布；脚本执行不开放，避免 RCE 与 SSRF 面扩大 |

### 1.3 与现有分析能力的分工（唯一判定规则）

> **跨 2 个以上业务域、被 3 个以上角色复用的看板 → 进 BI 平台；单域明细报表 → 留在域内页面；运维指标 → 留 Grafana。**

| 现有能力 | 归属 | 与 BI 的关系 |
| --- | --- | --- |
| ERP `analytics`（驾驶舱/多维 cube/报表定义/调度/导出/预警） | ERP 域内 | 保留；其 `v_erp_bi_*` 视图成为 BI 的数据源之一 |
| CRM `analytics`、OA `report`、LMS/Party 指标快照 | 各域内 | 保留；数据集按需登记，不迁移代码 |
| MES 看板（SSE 实时） | MES 域内 | 实时性由 MES 负责，BI 不复刻 |
| `whale-monitor` + Prometheus + Grafana | 运维 | **不接入**。BI 面向业务数据，不面向 JVM/HTTP 指标 |
| 本平台 | 跨域 + 对外呈现 | 只读消费，不写任何业务库 |

---

## 2. 关键决策（D-BI-1 ~ D-BI-11）

| 编号 | 决策 | 理由 / 代价 |
| --- | --- | --- |
| **D-BI-1** | 独立服务 + 独立库 + 独立前端，**不 import 业务代码、不读业务基表** | 「不和其他系统染到一起」的硬保证。代价：拿不到业务侧内存态，只能读落库数据 |
| **D-BI-2** | 数据接入走**只读账号 + 契约视图**，**不走业务服务 API** | 走 API 会把 BI 绑死在 N 个服务的接口版本上；视图是更稳的契约 |
| **D-BI-3** | 配置化分两层：**数据集（开发态，受控 SQL）** 与 **图表/大屏（配置态，零 SQL）** | 业务用户永远看不到 SQL；数据开发只维护少量数据集 |
| **D-BI-4** | 查询接口**只认 `datasetId` + 字段组合**，前端永不下发裸 SQL | 安全与性能的唯一闸门 |
| **D-BI-5** | 嵌入身份**复用 auth**（平台内登录态）或**签名票据**（外部系统），绝不建第二套用户 | 双用户体系必然导致权限对不上、审计断链 |
| **D-BI-6** | **免登录嵌入默认关闭**，开启必须配域名白名单 + 显式审计 + CSP | 默认关闭是安全基线 |
| **D-BI-7** | 布局**双模式**：`CANVAS`（固定设计稿等比缩放）+ `GRID`（12 栅格响应式） | 大屏要绝对控制，门户卡片要自适应 |
| **D-BI-8** | 编译层**屏蔽分页/标识符差异**；业务函数按方言维护；图表库 **ECharts 按需引入** | 国产库已实机验证（B2）；不宣称「手写 SQL 完全方言无关」 |
| **D-BI-9** | 租户隔离在 **M0** 强制；行级范围按 `scope_type` 分级，**M0 先支持 TENANT/ALL，SELF/DEPT 需要视图暴露范围列后才启用** | 避免「先上线全量可见、M4 再补权限」的越权窗口 |
| **D-BI-10** | 大屏发布快照**内联图表 spec 与字段快照**；回滚 = 复制旧快照**新建版本**，历史版本只增不改 | 保证「发布即快照」名副其实 |
| **D-BI-11** | 数据源管理仅平台租户 `bi_admin` 可操作；目标主机白名单、服务端拼 JDBC URL、危险参数黑名单 | 防止租户管理员把 BI 当内网探测器 |

---

## 3. 总体架构

```
        ┌──────────────────────────────────────────────────────────┐
        │  呈现                                                      │
        │  whale-bi 前端（8126，独立模式 / qiankun 子应用 /bi）        │
        │  其他系统：iframe · JS SDK · OpenAPI                       │
        └───────────────────────────┬──────────────────────────────┘
                                    │ ticket / AppKey 签名
        ┌───────────────────────────▼──────────────────────────────┐
        │  whale-bi（9013 /bi/v1/** · /bi/open/**）                  │
        │  ┌────────────┬────────────┬────────────┬───────────────┐ │
        │  │ 配置中心     │ 渲染服务    │ 嵌入与开放  │ 治理          │ │
        │  │ 数据源/数据集│ 查询编译    │ 分享票据    │ 审计/限流     │ │
        │  │ 图表/大屏/主题│ 缓存/队列  │ OpenAPI    │ 慢查询        │ │
        │  └────────────┴────────────┴────────────┴───────────────┘ │
        │  复用的基座：auth(data-scope) · whale-job · message · file  │
        └───────┬───────────────────────────────┬──────────────────┘
                │ 只读 JDBC（视图/只读账号）      │ 增量抽取（M5）
        ┌───────▼───────────────┐       ┌───────▼──────────────────┐
        │ 业务库（约 30 个）       │       │ bluewhale_bi（自有库）     │
        │ v_*_bi_* 契约视图        │       │ 配置表 + 抽取宽表 + 缓存    │
        │ 只读账号，禁写、禁直连基表 │       │ 不存业务原始明细（按需）    │
        └───────────────────────┘       └──────────────────────────┘
```

三条横切：**权限**（租户 + 行级数据范围）、**审计**（谁在什么时间看了哪张数据的哪些行）、**配额**（数据源并发 / 单查询超时 / 行数上限）。

---

## 4. 数据接入模型

### 4.1 两种数据源，各司其职

| 类型 | 用法 | 适用 | 代价 |
| --- | --- | --- | --- |
| **DIRECT（直连）** | 运行时对业务库只读视图发查询 | 单域、数据量小、要求实时 | 压业务库；跨库不能 JOIN |
| **EXTRACT（抽取，M5）** | 按水位把视图增量抽到 `bluewhale_bi` 宽表 | 跨域、大表、慢查询、需要历史快照 | 有延迟；要建同步任务与对账 |

M0–M4 只做 `DIRECT`；`EXTRACT` 在 **M5a 已落地**：`bi_dataset.source_mode=EXTRACT` +
`bi_dataset.extract_table`（服务端生成宽表名）+ `bi_extract_task`（模式/水位/批量）+
`bi_extract_run` / `bi_extract_check`（运行与对账留痕），见
[M5 交付记录](../reviews/2026-12-12-bi-m5-delivery.md)。

### 4.2 六条护栏（缺一条就不能上线）

1. **只读账号**：DBA 创建，仅授予视图 `SELECT`；模板沿用 `scripts/verify/erp-bi-readonly-grants.sql` 的三条断言。
2. **会话只读**：取连接后立刻 `SET SESSION TRANSACTION READ ONLY`（MySQL）/ `SET default_transaction_read_only = on`（Kingbase/PG）。
3. **SQL AST 白名单**：JSqlParser 解析，只允许单条 `SELECT` / `WITH`；拒绝多语句、`INTO OUTFILE`、`LOAD_FILE`、`FOR UPDATE`、DDL/DML、系统库表、`SLEEP/BENCHMARK` 等函数；`UNION` 每个分支单独校验。
4. **强制租户 + 范围注入**：编译模板固定为
   `SELECT ... FROM (<dataset_sql>) bi_ds WHERE bi_ds.tenant_id = :ctxTenant [AND scope]`；
   数据集保存时强制校验结果列包含 `tenant_id` 与所声明的范围列；聚合数据集要求 `GROUP BY` 含 `tenant_id`。
5. **资源闸门**：语句超时默认 10s（`whale.bi.query.timeout-ms`）、结果行上限默认 5000、单数据源并发信号量默认 2、超出排队返回 `BI_QUERY_BUSY`。
6. **数据源接入闸门**：仅平台租户 `bi_admin`；目标主机白名单；服务端拼 JDBC URL；危险参数黑名单；禁止驱动上传；`test-connection` 独立限流与审计。

### 4.3 方言与字段发现

- `bi_datasource.dialect`：`MYSQL` / `KINGBASE` / `POSTGRESQL`；编译层处理分页与标识符引用，业务函数由数据开发按方言维护。
- 字段发现：`SELECT * FROM (数据集SQL) t LIMIT 0` 读 `ResultSetMetaData`，映射为 `DIMENSION / MEASURE / TIME / DETAIL`；表型数据集走 `information_schema.columns`。
- **禁止**在数据集 SQL 顶层写 `ORDER BY` / `LIMIT`（分页与聚合由编译层负责），保存时校验并提示。
- Kingbase 冒烟纳入 CI；不通过不得发布方言支持声明。

### 4.4 数据集字段与范围契约

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `tenant_column` | 是 | 默认 `tenant_id`；保存时校验结果列存在 |
| `scope_type` | 是 | `TENANT` / `ALL` / `SELF` / `DEPT` / `CUSTOM`；M0 开通 `TENANT`/`ALL`，M6a 开通 `SELF`/`DEPT`，M7a 开通 `CUSTOM` |
| `scope_column` | 条件 | `SELF` 需要 `owner_user_id`；`DEPT` 需要 `dept_id`；`CUSTOM` 需要 `scope_column` + `bi_scope_member` 映射（按「用户 / 部门 → 范围值」） |
| `time_column` | 是（抽取） | 增量水位列 |
| `param_json` | 否 | 命名参数定义；查询时只接受键值对，编译层绑定，不拼字符串 |

> ERP 现有 `v_erp_bi_*` 只暴露 `tenant_id/customer_id/warehouse_id`，没有 `dept_id/owner_user_id`。因此 **M0 只启用租户级隔离**；`SELF/DEPT` 需先补视图范围列（见 §12 M0 前置契约）。`CUSTOM` 不依赖视图补列（映射键由数据开发维护），但**映射未命中一律恒假**，不得回落 `TENANT`。

### 4.5 数据源安全基线

- 目标主机白名单按环境配置（`whale.bi.datasource.allowed-hosts`），默认仅允许业务库网段；
- 拒绝 `127.0.0.1`、`localhost`、`169.254.0.0/16`、云元数据地址与未登记端口；
- JDBC URL 由服务端拼装，禁止透传用户提供的 query 参数；
- 参数黑名单：`allowLoadLocalInfile`、`autoDeserialize`、`allowUrlInLocalInfile`、`allowPublicKeyRetrieval`（按驱动最小化）；
- 数据源密码 AES-256-GCM 加密入库，主密钥来自 `WHALE_BI_SECRET_KEY`；密钥轮换提供重加密任务；
- 连接池按需懒创建、按数据源隔离、设上限与空闲回收。

---

## 5. 数据模型（16 张表 + 派生汇总表）

> 所有表统一包含：`id BIGINT`（雪花）、`tenant_id BIGINT`、`create_time`、`update_time`、`created_by`、`updated_by`、`deleted TINYINT`、`version BIGINT`。平台级配置用 `tenant_id=0` 并显式注明。业务唯一键一律按 `(tenant_id, code, deleted)` 收敛。

| # | 表 | 职责 | 关键字段 / 唯一键 |
| --- | --- | --- | --- |
| 1 | `bi_datasource` | 数据源（平台级） | `type/dialect/host/port/db_name/username/password_cipher/pool_json/status`；`uk_bi_datasource_code(tenant_id, code, deleted)` |
| 2 | `bi_dataset` | 数据集（开发态） | `datasource_id/source_mode/sql_text/param_json/tenant_column/scope_type/scope_column/status`；`uk_bi_dataset_code` |
| 3 | `bi_dataset_field` | 字段元数据 | `dataset_id/field_key/field_type/agg_default/format/unit/sensitive_flag`（`sensitive` 是 MySQL 保留字，列名加 `_flag`）；`uk_bi_dataset_field(dataset_id, field_key)` |
| 4 | `bi_chart` | 图表定义（草稿，可复用） | `dataset_id/chart_type/slot_json/style_json/filter_json/top_n` |
| 5 | `bi_dashboard` | 大屏/看板（草稿） | `layout_mode/design_w/h/layout_json/theme_id/status/version`；`uk_bi_dashboard_code` |
| 6 | `bi_dashboard_version` | **发布版本快照**（不可变） | `dashboard_id/version_no/snapshot_json/published_by/published_at`；`uk_bi_dashboard_version(dashboard_id, version_no)` |
| 7 | `bi_share` | 分享/嵌入配置 | `dashboard_id/share_code/scope_json/anonymous/domain_whitelist/expire_at/status`；`uk_bi_share_code` |
| 8 | `bi_theme` | 主题与色板 | `tokens_json/is_default` |
| 9 | `bi_open_app` | 开放 API 应用 | `app_key/secret_cipher/tenant_id/max_scope/dataset_whitelist/rate_limit/status`；`uk_bi_open_app_key` |
| 10 | `bi_query_log` | 查询审计 | `tenant_id/user_id/dashboard_id/chart_id/dataset_id/share_code/channel/cost_ms/row_count/params_digest/scope_digest/client_ip/user_agent/anonymous/blocked_reason/sql_digest`；按月分区 |
| 11 | `bi_folder` | 目录树 | `parent_id/name/sort_no`；禁止环 |
| 12 | `bi_extract_task` | 抽取任务（M5） | `dataset_id/watermark_field/last_watermark/cron/status`；`uk_bi_extract_task` |
| 13 | `bi_pre_aggregate` | 预聚合定义（M5b） | `dataset_id/agg_code/agg_table/dimension_json/measure_json/refresh_mode/cron/status`；`uk_bi_pre_aggregate(tenant_id, agg_code, deleted)`；汇总表 `bi_agg_<id>_<code>` 属派生数据，随定义重建/删除 |
| 14 | `bi_subscription` | 订阅推送（M5b-2） | `target_type/chart_id/dashboard_id/cron/channels/recipients_json/last_status/last_error/last_send_at/last_schedule_at`；`uk_bi_subscription(tenant_id, sub_name, deleted)`；接收人按用户ID，邮件/短信由消息服务补齐 |
| 15 | `bi_export` | 导出任务（M5b-2 / M6b） | `target_type/chart_id/dataset_id/export_format/status/file_id/file_name/row_count/error_message/cost_ms`；CSV / XLSX 本体存 `whale-service-file`，本表只存 `file_id`；完成时间 + `whale.bi.export.retention-days` 决定清理时机 |
| 16 | `bi_scope_member` | CUSTOM 行级范围映射（M7a） | `dataset_id/subject_type(USER/DEPT)/subject_id/scope_value`；`uk_bi_scope_member(dataset_id, subject_type, subject_id, scope_value)`；**唯一键不含 `deleted`，删除走物理删除**（否则「删掉再加回来」恒撞键）；随数据集删除级联清理 |

### 5.1 聚合与不变量

- **发布即快照**：`snapshot_json` 必须内联「组件布局 + 图表 spec + 数据集字段快照（field_key/type/format/agg）」，不能只存 chartId；运行态只读版本表。
- **版本只增不改**：回滚 = 复制旧快照**新建版本**；禁止复用历史 `version_no`。
- **并发控制**：大屏/数据集编辑保存使用 `version` 乐观锁（CAS）；两个设计者同时保存时后写失败并返回可读提示。
- **引用保护**：删除数据源/数据集/图表/主题/目录前必须检查引用并拒绝（返回引用清单），不做级联删除。
- **分享令牌**：绑定 `dashboardId + tenantId + userId + 数据范围快照 + audience`，TTL 300s，过期即废；撤销分享立即失效（不等待票据 TTL，已签发票据最长存活不超过 300s）。
- **审计不可缺省**：每次渲染取数写 `bi_query_log`（被拦截也要写，`blocked_reason` 非空）；配置变更另挂 `@AuditLog`。
- **降级不造假**：数据源超时/宕机时组件返回错误态，禁止用 0 或假数据填充。
- **范围未命中即恒假**：`CUSTOM` 数据集没有任何命中映射时编译为 `1 = 0`；**任何情况下都不允许回落成「不过滤」**。

---

## 6. 配置化模型（三层，逐层收敛自由度）

```
数据集（谁能看什么数据）  →  图表（怎么算、怎么画）  →  大屏（摆在哪、长什么样）
   数据开发维护                 设计者配置                 设计者配置
```

| 层 | 可配项 | 不可配（红线） |
| --- | --- | --- |
| 数据集 | SQL、参数、字段类型、聚合默认值、租户列、范围类型/列 | 不得绕过租户过滤；不得写 SQL |
| 图表 | 图表类型、维度/度量槽位、过滤、排序、TOP N、数字格式、色板 | 不得引用数据集外字段 |
| 大屏 | 画布尺寸、布局、背景、主题、组件层级、刷新间隔、跳转链接 | 不得注入自定义 JS/HTML（`text` 组件只渲染纯文本与受限 Markdown） |

**组件级样式覆盖**优先于主题，主题优先于系统默认，三级回退。样式存 `style_json`，只允许白名单 key，未知 key 丢弃并告警。

---

## 7. 图表与渲染

### 7.1 图表注册表（14 个组件，按需加载）

| 组件 | 槽位（维度 / 度量） | 说明 |
| --- | --- | --- |
| `line` / `bar` / `stackedBar` | x, y[1..n], series? | 时间序列、结构占比 |
| `pie` / `donut` | category, value | 分类占比 |
| `scatter` / `radar` / `funnel` / `gauge` | 按组件 | 相关性、评分、转化、达标 |
| `heatmap` / `map` | x,y,value / region,value | 日历矩阵、省市热力 |
| `table` | columns[], 行/列/值 | 明细与交叉表 |
| `metric` / `progress` | value,compare / category,value | 指标卡、排行榜 |
| `text` / `image` / `iframe` | — | 装饰与外链（域名白名单） |

新增图表 = 加一个 `ChartSpec` 实现 + 注册表一行，**不改渲染核心**。

### 7.2 样式模型（theme token）

`background`、`cardBg`、`primary`、`palette[8]`、`fontFamily`、`fontScale`、`borderRadius`、`title`、`axis`、`legend`、`numberFormat`。内置 3 套主题；色板取 `--viz-series-1..8` 同源顺序。

### 7.3 布局双模式

| 模式 | 存法 | 渲染 | 用于 |
| --- | --- | --- | --- |
| `CANVAS` | 设计稿 `1920×1080`（可配 2560×1440），组件存绝对坐标 | `scale = 容器宽 / 设计宽`，`transform: scale()` + 占位高度 | 大屏、汇报投屏 |
| `GRID` | 12 列栅格，组件存 `x/y/w/h` | CSS Grid + 三档断点（≥1200 / ≥768 / <768 降为单列） | 看板、门户卡片、手机 |

编辑器三栏：左「组件库 + 数据集字段」、中「画布（吸附对齐 + 层级 + 锁定）」、右「数据 / 样式 / 交互」。第一期不做组合、撤销重做、多选对齐。

### 7.4 自适应与嵌入缩放

- 画布容器用 `ResizeObserver`；`CANVAS` 模式按宽度等比缩放，高度跟随内容，不出现滚动条。
- ECharts 实例统一走 `chart.resize()` 批处理（一帧一次）。
- 嵌入时通过 `postMessage` 把高度回传给宿主。

---

## 8. 嵌入与开放（三通道）

| 通道 | 场景 | 鉴权 | 返回 |
| --- | --- | --- | --- |
| **iframe** | 其他系统/门户直接嵌整块大屏 | 一次性票据（登录态换取）或匿名签名 | HTML 页面 |
| **JS SDK** | 要原生位置、自动高度、跟随宿主主题 | SDK 内部换票 | iframe + 自动高度 + 主题透传 |
| **OpenAPI** | 后端取数 / 前端自己渲染 | AppKey + HMAC 签名 | `{columns, rows}` 或图表 spec |

### 8.1 票据流程

```
宿主系统（已登录）--POST /bi/v1/share/{code}/ticket--> whale-bi
whale-bi：校验 dashboard 可见性 + 解析 auth data-scope
        → Redis SET whale:bi:ticket:{uuid} = {dashboardId,tenantId,userId,scope,audience} EX 300
        → 返回 {ticket, embedUrl}
宿主 <iframe src="{embedUrl}?ticket=...">
渲染前：GET → 校验存在 → 绑定渲染上下文 → 写审计
```

- TTL 内可复用（避免刷新白屏）；安全靠「300s + 范围快照 + 域名白名单 + CSP + 审计」兜住。
- ticket 只允许用于 `audience=dashboard:{id}` 的渲染，不得调管理接口。
- 嵌入路径设置 `Content-Security-Policy: frame-ancestors <分享域名白名单>`，并移除 `X-Frame-Options: DENY`；`Referrer-Policy: no-referrer`。
- 外部系统若需非匿名票据，使用 AppKey 换取 `audience` 受限票据；不接受平台登录 Cookie。

### 8.2 匿名嵌入（默认关闭）

开启条件三项齐全：`anonymous=true` + `domain_whitelist` 非空 + `expire_at` 必填。链接带 `ts + nonce + sign = HMAC(shareCode|ts|nonce)`，`nonce` 进 Redis `whale:bi:nonce:*` 去重，`ts` 偏差 > 5 分钟拒绝；任何匿名访问写审计并打 `anonymous=true` 标记。

### 8.3 OpenAPI

- `X-Bi-AppKey` / `X-Bi-Timestamp` / `X-Bi-Nonce` / `X-Bi-Sign = HMAC-SHA256(secret, appKey|ts|nonce|sha256(body))`。
- **AppKey 绑定 `tenant_id` 与 `max_scope`**；服务端调用 auth 解析用户范围，**不接受请求体自报 `tenantId/userId` 作为权限依据**。
- AppKey 绑定**数据集白名单**，越界返回 403 并审计。
- 限流默认 60 次/分钟/AppKey；单次最多 5000 行；不支持导出文件（导出走 `whale-file` 异步任务）。
- 签名校验使用常量时间比较；nonce TTL ≥ 时间窗；secret 支持双版本轮换。

---

## 9. API 设计（约 50 个端点）

| 分组 | 端点 | 说明 |
| --- | --- | --- |
| 数据源 | `/bi/v1/datasource/**` | 分页/详情/新建/编辑/删除/**test-connection**/启停；密码只写不读，返回 `hasPassword` |
| 数据集 | `/bi/v1/dataset/**` | 分页/详情/新建/编辑/删除/**validate**/**fields**/**preview** |
| 范围映射 | `/bi/v1/scope-member/**` | `CUSTOM` 数据集的「用户 / 部门 → 范围值」映射：分页/新增/编辑/删除（错误码 43111–43114） |
| 图表 | `/bi/v1/chart/**` | 分页/详情/新建/编辑/删除/**preview-data** |
| 大屏 | `/bi/v1/dashboard/**` | 分页/详情/新建/编辑/删除/**save-layout**/**publish**/**versions**/**rollback**/**copy** |
| 渲染 | `POST /bi/v1/render/chart/{id}/data`、`GET /bi/v1/render/dashboard/{code}` | 只读发布快照；带缓存；校验图表/大屏访问权 |
| 分享 | `/bi/v1/share/**` | 创建/编辑/撤销/**ticket**/访问统计 |
| 嵌入页 | `GET /bi/embed/{code}?ticket=` | 前端 8126 承接；仅令牌有效时渲染 |
| 主题 | `/bi/v1/theme/**` | 分页/详情/新建/编辑/删除/设为默认 |
| 目录 | `/bi/v1/folder/**` | 树查询/新建/重命名/移动/删除 |
| 开放 API | `/bi/open/v1/query`、`/bi/open/v1/dashboard/{code}/spec` | AppKey 签名 |
| 治理 | `/bi/v1/query-log/page`、`/bi/v1/meta` | 审计查询、元信息 |
| 导出 | `/bi/v1/export/**` | 独立 `sys:bi:data:export`；异步任务写 `whale-file` |

所有接口返回平台统一 `Result<T>` / `PageResult<T>`；渲染数据放在 `data` 内：

```json
{ "code": 0, "message": "success",
  "data": { "columns": [{"key":"month","label":"月份","type":"TIME"},
                         {"key":"amount","label":"销售额","type":"MEASURE","format":"currency"}],
            "rows": [["2026-01", 123456.78]],
            "total": 12, "cached": true, "costMs": 37 } }
```

---

## 10. 前端应用（`whale-frontend/platform-apps/whale-bi`，8126）

| 页面 | 路由 | 要点 |
| --- | --- | --- |
| 数据源 | `/bi/datasource` | 表单 + 测试连接 + 密码脱敏显示 |
| 数据集 | `/bi/dataset` | 左右分栏：SQL 编辑器（只读校验提示）+ 字段面板（维度/度量拖拽改类型） |
| 图表库 | `/bi/chart` | 卡片墙 + 快速预览 |
| 大屏编辑器 | `/bi/dashboard/:id/edit` | 三栏；画布支持缩放、吸附、层级、锁定 |
| 大屏查看 | `/bi/dashboard/:code/view` | 全屏、按组件刷新、暗色 |
| 嵌入与开放 | `/bi/share` | 令牌、域名白名单、AppKey 管理 |
| 主题 | `/bi/theme` | token 编辑 + 实时预览 |
| 查询审计 | `/bi/query-log` | 慢查询榜、被拦截查询 |
| 抽取任务 | `/bi/extract` | 模式/水位/批量配置，手动运行、运行记录与对账记录 |

工程约束：ECharts 按需引入；首屏目标 < 400KB（gzip）；独立模式与 qiankun 子应用双跑；CSS 变量命名空间 `--bi-*`；API 通过统一 `@bluewhale/http`，禁止 `any`。

---

## 11. 权限、菜单、角色

| 项 | 内容 |
| --- | --- |
| 权限 2460–2519 | `sys:bi:datasource:list/manage`、`dataset:list/manage`、`chart:list/manage`、`dashboard:list/manage/publish/share`、`theme:manage`、`openapp:manage`、`querylog:list`、`extract:list`（2475）/`extract:manage`（2473）、`data:export` |
| 菜单（path/component） | `/bi/datasource` → `bi/datasource`、`/bi/dataset` → `bi/dataset`、`/bi/chart` → `bi/chart`、`/bi/dashboard` → `bi/dashboard`、`/bi/share` → `bi/share`、`/bi/theme` → `bi/theme`、`/bi/query-log` → `bi/query-log`、`/bi/extract` → `bi/extract` |
| 角色 26007–26010 | `bi_admin`（全量）、`bi_developer`（数据集 SQL + 字段管理）、`bi_designer`（数据集只读 + 图表/大屏全量）、`bi_viewer`（只看已发布） |
| 数据权限 | 复用 auth `data-scope`；BI 不自建部门树，只消费「可见范围」结果；M0 仅 TENANT/ALL |
| 迁移 | `V1__baseline.sql`（或 `migration-6.44-bi-m0.sql`）幂等；须过 `check-perm-coverage.py` 与 `check-role-coverage.py` |

---

## 12. 分期（M0–M5）

| 里程碑 | 范围 | 验收 | 量级 |
| --- | --- | --- | --- |
| **M0** 骨架与数据接入 | 服务/库/网关/前端壳；数据源 CRUD + 测试连接 + 加密；数据集 CRUD + JSqlParser 校验 + 字段发现 + 前 50 行预览；**租户强制注入**；单图表 `table` 预览 | 能连一个只读账号，配出数据集并看到前 50 行；写 SQL 被拒；跨租户取数被拒 | 1 个 wave |
| **M1** 图表引擎 | ECharts 按需接入；14 个组件注册表；槽位映射、聚合、排序、TOP N；样式面板；图表库页 | 10 种图在同一数据集上配出来 | 1.5 个 wave |
| **M2** 大屏编辑器 | `CANVAS` / `GRID` 双布局；拖拽、吸附、层级、锁定；主题三级覆盖；发布版本与回滚；全屏查看 | 做出一块 1920×1080 经营大屏并发布/回滚 | 2 个 wave |
| **M3** 嵌入与开放 | 分享票据、iframe 页、JS SDK、OpenAPI（签名 + 白名单 + 限流 + 租户绑定）、域名白名单 + CSP | 嵌入 OA 首页卡片 + 外部系统 iframe 均可用 | 1.5 个 wave |
| **M4** 权限与治理 | 行级范围（SELF/DEPT，需视图范围列）、查询审计与慢查询榜、配额与队列、越权矩阵 | 跨租户/越权矩阵全绿；审计可回溯到行 | 1 个 wave，**已交付**（[交付记录](../reviews/2026-12-11-bi-m4-delivery.md)）：查询审计、主题、目录树、渲染缓存、滑动窗口限流、JS SDK；行级 SELF/DEPT 于 M6a 补齐（[交付记录](../reviews/2026-12-12-bi-m6a-row-scope-delivery.md)） |
| **M5a** 抽取与对账 | `EXTRACT` 数据集 + 自有宽表 + 水位增量（幂等窗口）+ 对账（行数/度量合计）；`FULL`/`INCREMENT` 双模式；运行与对账留痕；图表/大屏/开放 API/预览统一走取数路由 | 抽取后图表读宽表；重跑不重复；对账 0 偏差 | 1 个 wave，**已交付**（[交付记录](../reviews/2026-12-12-bi-m5-delivery.md)） |
| **M5b** 预聚合与订阅 | 预聚合表与刷新任务；定时调度（`whale-job`）；订阅推送（`whale-message`）与导出（`whale-file`） | 跨域大屏查询 P95 < 800ms；订阅按时送达 | 已拆分交付：**M5b-1 预聚合与调度**、**M5b-2 订阅推送与导出**（[交付记录](../reviews/2026-12-12-bi-m5b-delivery.md)） |
| **M6** 导出与行级范围 | XLSX 导出、文件保留期与卡死任务回收；开放应用白名单校验；数据集行级范围 `SELF`/`DEPT` 与范围列注入 | 导出可选 CSV / XLSX；到期文件自动清理；卡死任务自动回收；白名单保存期校验；越权行不可见 | 分段交付：**M6a 行级范围**（[交付记录](../reviews/2026-12-12-bi-m6a-row-scope-delivery.md)）、**M6b 导出 XLSX 与保留期**（[交付记录](../reviews/2026-12-12-bi-m6b-export-delivery.md)）、**M6c 卡死任务回收**（[交付记录](../reviews/2026-12-12-bi-m6c-stale-export-recovery.md)）、**M6d 开放应用白名单**（[交付记录](../reviews/2026-12-12-bi-m6d-openapp-whitelist.md)） |
| **M7a** 自定义行级范围 | 数据集 `scope_type=CUSTOM`：按「用户 / 部门 → 范围列取值」建映射，取数按当前用户与可见部门命中并集过滤；映射缺失、身份缺失、auth 不可用一律失败关闭 | 映射 CRUD 与归一化去重；有映射只看到命中行、无映射 `1 = 0` 恒假；改映射下一条查询即时生效；删数据集级联清映射 | 1 个 wave，**已交付**（[交付记录](../reviews/2026-12-12-bi-m7a-custom-scope-member.md)） |

> 合计约 **10 个 wave**。M0 前置契约：ERP 补 `v_erp_bi_hr_headcount`（人力）、PM 补 `v_pm_bi_project_fact`（项目），并为需要 `SELF/DEPT` 的数据集补 `owner_user_id/dept_id`；`CUSTOM` 不需要补视图列，映射由数据开发在 BI 内维护。

---

## 13. 验收场景（4 条，缺一不算完成）

1. **跨域经营大屏**：销售（ERP）→ 库存（ERP）→ 应收（ERP）→ 质量（ERP）→ 人力（ERP）→ 项目（PM），6 个数据集、8 个组件，1920×1080，深色主题。
2. **嵌入主平台**：以 `GRID` 模式做一个「今日经营」卡片，嵌到基座门户首页，宽度 360px 时不溢出、字体不小于 11px。
   — **2026-12-12 已实测**：`scripts/bi-embed-grid-setup.py` 建 `embed_card_board`（GRID）+ `embed_card_share`，
   `whale-frontend/e2e/tools/bi-embed-360.mjs` 在真浏览器里量到 scrollWidth=clientWidth=360、body 344、最小字号 12px、图表 canvas 324px。
3. **嵌入外部系统**：用匿名签名链接嵌进一个非本平台页面，域名白名单生效（换域名 403），令牌过期后刷新失败并给出可读提示。
   — **2026-12-12 已实测**：换宿主 `evil.localhost` 时页面显示「嵌入来源域名不在白名单内」且无图表数据；
   接口层 `scripts/bi-embed-chain-smoke.py` 16/16（含 43045/43061/43062/43063）。
4. **安全**：以 `bi_viewer` 身份尝试越权（改 `tenantId`、改 `dashboardCode`、伪造 ticket、直接调 `/bi/open/v1/query` 不带签名），全部拒绝并留审计。

---

## 14. 风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 直连打爆业务库 | ERP 主库抖动 | 只读账号 + 超时 10s + 行数上限 + 单源并发 2 + 慢查询告警；优先只读副本；M5 起把重查询转 `EXTRACT` |
| 跨库直连违反「一服务一库」总则 | 架构一致性被破 | 显式登记例外：**BI 是唯一允许跨库只读消费方**，且只读视图、不写、不 JOIN 基表；写入 `docs/database.md` 例外条款 |
| 数据集 SQL 成为后门 | 数据泄露 | 只给 `bi_developer`/`bi_admin`；JSqlParser 白名单 + 强制租户注入 + 范围字段校验；数据集变更留审计与版本 |
| 行级范围无法映射 | 越权或功能缺失 | M0 只开 TENANT/ALL；SELF/DEPT 先补视图范围列；CUSTOM 无映射恒假、绝不回落全量；四种范围都纳入数据集保存校验 |
| 发布快照被后续编辑污染 | 线上口径漂移 | snapshot 内联图表与字段快照；版本 append-only；发布校验引用失效 |
| 数据源被用于 SSRF | 内网探测/越权 | 平台级权限 + 主机白名单 + URL 服务端拼装 + 危险参数黑名单 + 禁止驱动上传 |
| 大屏拖拽复杂度被低估 | M2 超期 | 第一期砍掉组合/撤销重做/多选对齐 |
| ECharts 体积与 qiankun 冲突 | 首屏慢、样式串 | 按需引入；CSS 变量命名空间 `--bi-*`；不挂全局变量 |
| 配置化导致「千人千面口径」 | 同一指标两个数 | 数据集字段带 `unit/format/agg_default`，同一指标只允许一个数据集字段；M4 加「口径备注」必填 |
| 免登录嵌入被滥用 | 数据裸奔 | 默认关闭；三项开启条件缺一不可；域名白名单 + CSP + 时间戳 + nonce + 审计 |
| 国产库方言 | 金仓跑不起来 | 编译层分页/标识符分流；CI 增加 Kingbase 冒烟 |

---

## 15. 开放问题（已拍板）

| 编号 | 问题 | 结论 |
| --- | --- | --- |
| Q1 | 何时引入 OLAP | 单数据集 > 500 万行或 P95 > 3s 时评估，不提前引入 |
| Q2 | 是否允许表型数据集 | 两者都要：表型给业务自助，SQL 给 `bi_developer` |
| Q3 | 大屏是否支持自定义 HTML/CSS | 不支持 HTML；CSS 只开放 token |
| Q4 | 是否做移动端适配 | 先做 `GRID` 响应式；H5 等真实需求 |
| Q5 | 数据源是否支持非关系型 | 一期只关系型；HTTP 数据源留 M5 之后 |
| Q6 | 与 ERP `analytics` 的收敛节奏 | 长期并存；ERP 保留域内驾驶舱与凭证级报表，BI 只做跨域与对外 |

---

## 16. 与 D14 / ERP M6 的关系

- ERP M6 的「外部 BI 接入」不再是阻塞项：**本平台就是那个 BI**。
- `V67` 的 `erp_bi_external_dataset` + `v_erp_bi_catalog` 继续作为**数据集契约**使用；BI 侧 M0 按 `v_erp_bi_catalog` 一次性导入种子。
- 已交付的 `erp-bi-readonly-grants.sql` 直接作为 BI 数据源的收权模板，不重写。
- 结论写回 `docs/plans/2026-11-22-workspace-open-items.md` 的 B9 条目：**「外部 BI 待 D14」→「转自建 `whale-bi`（REQ-FUNC-096）」**。

---

## 17. 数据安全与审计清单

| 面 | 要求 |
| --- | --- |
| 租户 | 所有 BI 表带 `tenant_id`；查询编译强制 `tenant_id = :ctxTenant`；跨租户仅平台租户显式授权 |
| 行级范围 | `scope_type` + `scope_column`；TENANT/ALL 恒开；SELF/DEPT 需视图范围列；CUSTOM 需映射且未命中恒假（禁止回落 TENANT） |
| 数据源 | 平台级管理；主机白名单；密码 AES-256-GCM；只写不读；测试连接限流 |
| SQL | AST 白名单；单语句；函数黑名单；参数绑定；结果列含租户列；禁止顶层 ORDER BY/LIMIT |
| 嵌入 | ticket 300s + audience + 范围快照；CSP frame-ancestors；Referrer-Policy；匿名默认关闭 |
| OpenAPI | AppKey 绑定租户与 max_scope；服务端解析用户范围；HMAC + nonce + 时间窗；常量时间比较 |
| 导出 | 独立权限；敏感字段掩码/禁出；CSV 公式注入防护 + XLSX 文本写入（不产生公式单元格）；保留期到期删文件与记录；异步任务 + 审计 |
| 审计 | `bi_query_log` 记录渠道/图表/参数摘要/范围摘要/行数/拦截原因；配置变更挂 `@AuditLog` |
| 可观测 | 查询 P95、缓存命中、被拦截、排队、数据源健康；接入 Prometheus/Grafana |

---

## 18. 交付与测试门禁

| 门禁 | 内容 |
| --- | --- |
| 架构 | ArchUnit：BI 不依赖任何业务模块；四层依赖方向 `interfaces → application → domain ← infrastructure` |
| 权限 | `check-perm-coverage.py` / `check-role-coverage.py`；2460–2519 号段扫描；菜单 path 映射校验 |
| SQL | JSqlParser 绕过语料库（注释、分号、大小写、Unicode、嵌套 CTE、UNION）100% 拒绝 |
| 数据 | 契约视图字段对账（`tenant_id`/时间列/范围列）；跨租户/跨部门/本人越权矩阵 |
| 方言 | Kingbase 冒烟；MySQL 8 主路径 |
| 前端 | lint + tsc + vitest + build；ECharts 首屏体积门禁；`check-frontend-perm-mapping` |
| 交付 | parent POM 模块、网关路由、免鉴权白名单、Nacos 配置、Compose/K8s、迁移流水线、Grafana 看板。**2026-12-12 已补齐**：路由制品 / 白名单 / CI 镜像清单 / compose `bi` 段 / Nginx 三路分流均落盘并真机验证；剩前端镜像 `whale-fe-bi` 与 §13 验收 2/3（[记录](../reviews/2026-12-12-bi-deploy-integration.md)） |

---

## 19. M0 落地清单

1. 后端模块 `whale-backend/whale-services/whale-bi`，端口 9013，包根 `com.bluewhale.bi`；
2. Flyway `V1__baseline.sql`：12 张表的最小可用子集（数据源/数据集/字段/查询日志）；
3. 权限迁移：2460 起，角色 26007–26009（`bi_admin`/`bi_developer`/`bi_viewer`）；
4. 数据源 CRUD + 测试连接 + AES 加密 + 主机白名单；
5. 数据集 CRUD + JSqlParser 校验 + 字段发现 + 前 50 行预览 + 租户强制注入；
6. 网关路由 `/bi/**`、白名单 `/bi/embed/**`、`/bi/open/**`；
7. 前端 `platform-apps/whale-bi`（8126）壳 + 数据源/数据集页面；
8. 单测/ArchUnit/迁移测试 + 构建 + 文档登记。

---

## 20. M1 落地清单（图表引擎）

1. 后端图表 CRUD：`/bi/v1/chart/**`（分页/详情/新建/编辑/删除/`preview-data`），落表 `bi_chart`；
2. 查询编译器 `BiChartQueryCompiler`：字段白名单、聚合白名单（SUM/AVG/COUNT/COUNT_DISTINCT/MAX/MIN）、
   过滤操作符白名单（参数绑定）、排序/TOP N、按方言引用标识符；租户条件固定为第一个绑定参数；
3. 保存链路：解析槽位/过滤 JSON → 白名单校验 → 序列化规范化落库；样式 JSON 只接受对象；
   数据集详情接口补 `fields`，数据集删除增加图表引用保护；
4. 取数链路：读配置 → 重新编译 → 只读连接执行 → 返回 `{columns, rows, total, cached, truncated, costMs}`，
   列元数据带 `field/role/agg/format`；
5. 前端图表库 `/bi/chart`：14 个组件注册表、槽位映射、聚合/排序/TOP N、色板与样式面板、列表与预览；
6. ECharts 按需注册并动态加载（首屏不加载图表运行时），表格/指标卡/进度排行走 React 渲染；
7. 权限与菜单：复用 V58 的 `sys:bi:chart:list/manage`；`V59__bi_chart_menu_visible.sql` 将 `/bi/chart` 菜单置为可见；
8. 门禁：后端单测 + Checkstyle；前端 lint/test/build；API 漂移、权限映射、qiankun、长 ID、号段扫描。

> M1 已知边界：`map` 未内置底图数据，先以横向排行呈现（M2 随地理数据包接入）；图表过滤条件后端已支持，
> 前端编辑面板暂未开放。真实 MySQL 联调已完成（见 M1 交付记录 §三），生产部署仍需注入
> `WHALE_BI_SECRET_KEY`/`WHALE_BI_ALLOWED_HOSTS` 并配置 Nacos 与网关路由。

---

## 21. M2 落地清单（大屏编辑器）

1. 后端大屏 CRUD：`/bi/v1/dashboard/**`（分页/详情/新建/编辑/删除/复制），落表 `bi_dashboard`；
2. 布局保存 `PUT /{id}/save-layout`：服务端归一化（组件 ≤100、类型、坐标/栅格、层级、锁定、
   样式白名单），`version` 行版本 CAS，冲突返回 `43035`；
3. 发布 `POST /{id}/publish`：校验组件引用的图表/数据集可用后，把「布局 + 图表 spec + 数据集字段快照」
   内联进 `bi_dashboard_version.snapshot_json`，版本号只增；并发发布撞唯一键同样返回 `43035`；
4. 版本与回滚：`GET /{id}/versions`；`POST /{id}/rollback` 复制旧快照**新建版本**并恢复草稿布局，
   历史版本只增不改；
5. 已发布查看：`GET /published/{code}` 与 `POST /published/{code}/data`；渲染按快照 spec 重新编译取数，
   组件级失败只返回该组件错误态，不用 0 或假数据填充；
6. 布局双模式：`CANVAS` 按设计稿等比缩放（8px 吸附），`GRID` 12 列栅格；主题三级覆盖
   （组件样式 > `themeCode` token > 系统默认），内置 default/dark/tech/light 四套；
7. 前端：大屏列表 `/bi/dashboard`（新建/发布/版本回滚/复制/删除）、三栏编辑器
   `/bi/dashboard/{id}/edit`（组件库 / 拖拽缩放画布 / 数据与样式面板）、全屏查看
   `/bi/dashboard/{code}/view`（60s 自动刷新），`App.tsx` 支持深链解析；
8. 权限与菜单：复用 V58 的 `sys:bi:dashboard:list/manage/publish`；`V60__bi_dashboard_menu_visible.sql`
   将 `/bi/dashboard` 菜单置为可见；
9. 门禁：后端 37 个单测 + Checkstyle；前端 lint / 48 单测 / build；API 漂移、权限映射、qiankun、
   长 ID、JSON ID、角色覆盖、号段扫描；
10. 错误码扩展 43032–43038（大屏不存在/编码冲突/布局非法/版本冲突/未发布/版本不存在/引用图表失效）。

> M2 已知边界：文件夹树、分享/嵌入票据、组件级过滤与跳转、组合/撤销重做未开放（按 §1.2 与
> §12 留到 M3/M4）；`map` 仍以排行兜底。真实 MySQL 联调见 M2 交付记录 §三。

---

## 22. M3 落地清单（分享 / 嵌入 / 开放 API）

1. 分享配置：`/bi/v1/share/**`（分页/详情/新建/编辑/撤销），落表 `bi_share`；编辑走 `version` CAS；
   匿名嵌入默认关闭，开启必须 `anonymous + 域名白名单 + 过期时间` 三项齐全；
2. 嵌入票据：`POST /bi/v1/share/{code}/ticket`，Redis `whale:bi:ticket:{uuid}` TTL 300s，
   载荷绑定 `dashboardId + dashboardCode + tenantId + userId + scopeType + audience`；
3. 匿名链接：`GET /bi/v1/share/{code}/anonymous-link`，签名
   `HMAC-SHA256(masterKey, shareCode|ts|nonce)`；时间窗 ±300s、nonce 一次性、来源域名白名单；
4. 嵌入取数：`POST /bi/open/v1/embed/{code}/data`（无登录态），票据通道与匿名通道都只渲染
   `bi_dashboard_version` 已发布快照；撤销分享立即失效；
5. 开放应用：`/bi/v1/open-app/**`（分页/详情/新建/编辑/删除/轮换密钥），AppKey + AppSecret
   AES-256-GCM 落库，Secret 只在创建/轮换响应出现一次；绑定租户、最大范围、数据集白名单、限流；
6. 开放 API：`POST /bi/open/v1/query`（只接受 `datasetId + 维度/度量/过滤`）与
   `GET /bi/open/v1/dashboard/{code}/spec`；签名 `HMAC-SHA256(secret, appKey|ts|nonce|sha256(body))`，
   常量时间比较；链路为 AppKey → 启停 → 时间窗 → 签名 → nonce → 限流 → 白名单/范围；
7. spec 脱敏：开放 API 的 `datasets` 移除 `sqlText`，外部取数只能走 `/query`；
8. 前端：`/bi/share`「分享与开放」页（分享配置 / 开放应用两个页签、票据与匿名链接弹窗、密钥轮换），
   `/bi/embed/{code}` 嵌入页（票据 60s 自动刷新，匿名不自动刷新）；`App.tsx` 增加导航与嵌入深链；
9. 权限与菜单：复用 `sys:bi:dashboard:share`（2469）与 `sys:bi:openapp:manage`（2471）；
   `V61__bi_share_menu_visible.sql` 将 `/bi/share` 菜单置为可见（幂等 UPDATE，不新增号段）；
10. 错误码扩展 43039–43064（分享/票据/开放应用/签名/时间窗/nonce/限流/白名单/范围/版本冲突）；
11. 门禁：后端 41 单测 + Checkstyle；前端 lint / 48 单测 / build；API 漂移、权限映射、qiankun、
    长 ID、JSON ID、号段、Redis 绑定、文档一致性；真实 MySQL + Redis 端到端 38 项断言。

> M3 已知边界：`bi_query_log` 审计落库、JS SDK（高度/主题透传）、
> AppKey 换票留到后续（CSP `frame-ancestors` 已按分享域名白名单动态下发，2026-12-19 收口：Nginx `auth_request` 子请求
> `/_bi_embed_frame_ancestors` → `GET /bi/open/v1/embed/frame-ancestors` → `X-Bi-Frame-Ancestors` 响应头）；滑动窗口限流已在 M4 落地（Redis ZSET）。开放应用的数据集白名单当前填数据集 ID，管理页暂无下拉选择器。
> 真实 MySQL + Redis 联调见 M3 交付记录 §三。
