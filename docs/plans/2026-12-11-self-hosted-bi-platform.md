# 自建 BI 平台（`whale-bi`）：独立、可配置、可嵌入

| 项 | 内容 |
| --- | --- |
| 状态 | **规划（零代码，2026-12-11）**；M0 待启动 |
| 决策来源 | 用户 2026-12-11：**不与业务系统耦合**，独立可配置 BI；数据源配置、大屏拖拽与自定义样式、图表自选；平台内查看 + 通过 API / 嵌入进其他系统与主平台 |
| 取代关系 | 取代 ERP M6「外部 BI 接入」的 D14 悬置。`docs/design/erp-external-bi-contract.md`（V67 数据集注册 + 5 个 `v_erp_bi_*` 视图 + 收权模板）**原样保留**，作为「外部只读接口」继续有效，不被本方案作废 |
| 关联需求 | REQ-FUNC-096（BI 平台功能集）、REQ-ARCH-028（边界与选型）、REQ-SEC-038（BI 数据安全） |
| 命名 | 服务 `whale-bi` / 端口 **9013** / 前缀 `/bi/**` / 库 **`bluewhale_bi`** / 表前缀 `bi_` / 前端子应用 **8124**（base `/bi`，同时支持独立模式） |
| 号段预留 | 权限 **2400–2459**、菜单 **520–549**、角色 **25140–25142**（`bi_admin` / `bi_designer` / `bi_viewer`） |

---

## 1. 目标与边界

### 1.1 要做成的四件事

1. **独立**：独立服务、独立库、独立前端。不 import 任何业务服务的代码，不读任何业务库的表，不依赖业务服务的接口版本。业务系统只提供「只读账号 + 视图」。
2. **可配置**：数据源、数据集、图表、大屏、主题、嵌入令牌全部在界面上配，改配置不发版。
3. **可视化大屏**：拖拽布局、自由摆放、组件级样式覆盖、整套主题切换；图表类型随选随配。
4. **可嵌入**：平台内查看；iframe 嵌入其他系统；JS SDK 取高度/透传主题；开放 API 供后端取数或取图表 spec。

### 1.2 本轮不做（划清范围，防止散掉）

| 不做 | 理由 |
| --- | --- |
| 面向业务的 ad-hoc SQL 编辑器 | 开放裸 SQL 给业务等于开放整库；数据集 SQL 只给「数据开发」角色 |
| Notebook / 机器学习 / 预测 | 不是 BI 的边界，ERP 侧已有预测模块 |
| 实时流（Kafka / Flink）、OLAP 引擎（ClickHouse / Doris） | 第一期 MySQL 8.4 + 预聚合足够；量级触发条件见 §14 Q1 |
| 第二套用户体系 | 身份只认 auth：平台内走登录态，外部走签名票据 |
| 大屏联动/钻取/动画编排 | 第一期只做「按组件定时刷新 + 点击跳转 URL」 |
| 3D / 数字孪生大屏 | 已有 `whale-twin` / `whale-world`，本平台只管 2D 图表大屏 |
| 替换各域现有报表 | 域内报表继续留在域内，见 §1.3 |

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

## 2. 关键决策（D-BI-1 ~ D-BI-8）

| 编号 | 决策 | 理由 / 代价 |
| --- | --- | --- |
| **D-BI-1** | 独立服务 + 独立库 + 独立前端，**不 import 业务代码、不读业务表** | 这是「不和其他系统染到一起」的硬保证。代价：拿不到业务侧内存态，只能读落库数据 |
| **D-BI-2** | 数据接入走**只读账号 + 视图**，**不走业务服务 API** | 走 API 会把 BI 绑死在 N 个服务的接口版本上，任一方改字段就断。视图是更稳的契约 |
| **D-BI-3** | 配置化分两层：**数据集（开发态，受控 SQL）** 与 **图表/大屏（配置态，零 SQL）** | 业务用户永远看不到 SQL；数据开发只维护少量数据集 |
| **D-BI-4** | 查询接口**只认 `datasetId` + 字段组合**，前端永不下发裸 SQL | 这是安全与性能的唯一闸门，破了就是整库裸奔 |
| **D-BI-5** | 嵌入身份**复用 auth**（平台内登录态）或**签名票据**（外部系统），绝不建第二套用户 | 双用户体系必然导致权限对不上、审计断链 |
| **D-BI-6** | **免登录嵌入默认关闭**，开启必须配域名白名单 + 显式审计 | 默认关闭是安全基线，不是可选项 |
| **D-BI-7** | 布局**双模式**：`CANVAS`（固定设计稿等比缩放，用于大屏）+ `GRID`（12 栅格响应式，用于看板/门户卡片） | 一种布局做不了两件事：大屏要绝对控制，门户卡片要自适应 |
| **D-BI-8** | SQL **方言无关**（MySQL / KingbaseES / PostgreSQL），图表库 **ECharts 按需引入** | 国产库已实机验证（B2），BI 不能成为唯一跑不起来的模块；全量 ECharts ≈1MB，必须按需 |

---

## 3. 总体架构

```
        ┌──────────────────────────────────────────────────────────┐
        │  呈现                                                      │
        │  whale-bi 前端（8124，独立模式 / qiankun 子应用 /bi）        │
        │  其他系统：iframe · JS SDK · OpenAPI                       │
        └───────────────────────────┬──────────────────────────────┘
                                    │ ticket / AppKey 签名
        ┌───────────────────────────▼──────────────────────────────┐
        │  whale-bi（9013 /bi/**）                                   │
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

第一期只做 `DIRECT`，把链路跑通；`EXTRACT` 在 M5 落地，接口与配置字段预留（`bi_dataset.source_mode`）。

### 4.2 五条护栏（缺一条就不能上线）

1. **只读账号**：由 DBA 建，仅授予视图 `SELECT`；模板沿用 `scripts/verify/erp-bi-readonly-grants.sql` 的三条断言（仅视图 / 无写 / 无基表）。
2. **会话只读**：取连接后立刻 `SET SESSION TRANSACTION READ ONLY`（MySQL）/ `SET default_transaction_read_only = on`（Kingbase/PG）。
3. **SQL 白名单**：用 **JSqlParser**（仓库已在用）解析，只允许单条 `SELECT` / `WITH`；拒绝多语句、`INTO OUTFILE`、`LOAD_FILE`、`FOR UPDATE`、DDL/DML。
4. **强制谓词注入**：编译期把 `tenant_id = :ctxTenant` 与本用户的**行级数据范围**（auth `data-scope`）拼进 WHERE，**不允许数据集绕过**。
5. **资源闸门**：语句超时默认 10s（`bi.query.timeout-ms`）、结果行上限默认 5000、单数据源并发信号量默认 2、超出排队并返回 `BI_QUERY_BUSY`。

### 4.3 方言与字段发现

- `bi_datasource.dialect`：`MYSQL` / `KINGBASE` / `POSTGRESQL`，编译期决定分页语法（`LIMIT` vs `LIMIT/OFFSET` 一致，但 `DATE_FORMAT` → `to_char`、`IFNULL` → `COALESCE` 需分流）。
- 字段发现：`SELECT * FROM (数据集SQL) t LIMIT 0` 读 `ResultSetMetaData`，映射为 `DIMENSION / MEASURE / TIME / DETAIL` 四型；表型数据集走 `information_schema.columns`。
- **禁止**在数据集 SQL 里写 `ORDER BY`（分页与聚合由编译层负责），保存时校验并提示。

---

## 5. 数据模型（12 张表）

| # | 表 | 职责 | 关键字段 / 唯一键 |
| --- | --- | --- | --- |
| 1 | `bi_datasource` | 数据源 | `type/dialect/host/port/db_name/username/password_cipher/pool_json/status`；`uk_bi_datasource_code` |
| 2 | `bi_dataset` | 数据集（开发态） | `datasource_id/source_mode/sql_text/param_json/row_scope_field/status`；`uk_bi_dataset_code` |
| 3 | `bi_dataset_field` | 字段元数据 | `dataset_id/field_key/field_type/agg_default/format/unit/sensitive`；`uk_bi_dataset_field` |
| 4 | `bi_chart` | 图表定义（可复用） | `dataset_id/chart_type/slot_json/style_json/filter_json/top_n` |
| 5 | `bi_dashboard` | 大屏/看板（草稿） | `layout_mode/design_w/h/layout_json/theme_id/status`；`uk_bi_dashboard_code` |
| 6 | `bi_dashboard_version` | **发布版本快照**（不可变） | `dashboard_id/version_no/snapshot_json/published_by/published_at`；`uk_bi_dashboard_version` |
| 7 | `bi_share` | 分享/嵌入配置 | `dashboard_id/share_code/scope_json/anonymous/domain_whitelist/expire_at/status`；`uk_bi_share_code` |
| 8 | `bi_theme` | 主题与色板 | `tokens_json/is_default` |
| 9 | `bi_open_app` | 开放 API 应用 | `app_key/secret_cipher/dataset_whitelist/rate_limit/status`；`uk_bi_open_app_key` |
| 10 | `bi_query_log` | 查询审计 | `tenant_id/user_id/dataset_id/cost_ms/row_count/blocked_reason/sql_digest` |
| 11 | `bi_folder` | 目录树 | `parent_id/name/sort_no` |
| 12 | `bi_extract_task` | 抽取任务（M5） | `dataset_id/watermark_field/last_watermark/cron/status`；`uk_bi_extract_task` |

### 5.1 聚合与不变量

- **大屏发布即快照**：运行态只读 `bi_dashboard_version`，编辑不影响线上；回滚 = 把旧版本重新发布，不删历史。
- **图表必须绑定数据集，字段必须在数据集字段清单内**：数据集改字段名后，引用它的图表标红并提示「字段已失效」，**不静默回落**。
- **删除有引用的数据集/图表必须拒绝**（返回引用清单），不做级联删除。
- **分享令牌必须绑定** `dashboardId + tenantId + userId + 数据范围快照`，TTL 300s，过期即废。
- **审计不可缺省**：每次渲染取数写 `bi_query_log`（被拦截也要写，`blocked_reason` 非空）。

---

## 6. 配置化模型（三层，逐层收敛自由度）

```
数据集（谁能看什么数据）  →  图表（怎么算、怎么画）  →  大屏（摆在哪、长什么样）
   数据开发维护                 设计者配置                 设计者配置
```

| 层 | 可配项 | 不可配（红线） |
| --- | --- | --- |
| 数据集 | SQL、参数、字段类型、聚合默认值、行范围字段 | 不得绕过租户过滤；不得写 SQL |
| 图表 | 图表类型、维度/度量槽位、过滤、排序、TOP N、数字格式、色板 | 不得引用数据集外字段 |
| 大屏 | 画布尺寸、布局、背景、主题、组件层级、刷新间隔、跳转链接 | 不得注入自定义 JS/HTML（`text` 组件只渲染纯文本与受限 Markdown） |

**组件级样式覆盖**优先于主题，主题优先于系统默认，三级回退。样式存 `style_json`，只允许白名单 key（`background/title/axis/legend/label/gridColor/palette` 等），未知 key 丢弃并告警。

---

## 7. 图表与渲染

### 7.1 图表注册表（14 个组件，按需加载）

| 组件 | 槽位（维度 / 度量） | 说明 |
| --- | --- | --- |
| `line` 折线 | x, y[1..n], series? | 时间序列主力 |
| `bar` 柱/条形 | x, y[1..n], series? | 支持横向 |
| `stackedBar` 堆叠 | x, y[1..n], series | 结构占比 |
| `pie` / `donut` 饼/环 | category, value | 分类占比 |
| `scatter` 散点 | x, y, size?, color? | 相关性 |
| `radar` 雷达 | indicator, y[1..n] | 多维评分 |
| `funnel` 漏斗 | stage, value | 转化 |
| `gauge` 仪表盘 | value, target? | 单指标达标 |
| `heatmap` 热力 | x, y, value | 日历/矩阵 |
| `map` 地图 | region, value | 省市热力（geoJSON 按需加载） |
| `table` 明细/透视 | columns[], 行/列/值 | 明细与交叉表 |
| `metric` 指标卡 | value, compare? | 大屏顶部数字，带同比/环比 |
| `progress` 进度/排行 | category, value | 排行榜条 |
| `text` / `image` / `iframe` | — | 装饰与外链（外链走域名白名单） |

新增图表 = 加一个 `ChartSpec` 实现 + 注册表一行，**不改渲染核心**。

### 7.2 样式模型（theme token）

`background`、`cardBg`、`primary`、`palette[8]`、`fontFamily`、`fontScale`、`borderRadius`、`title`、`axis`、`legend`、`numberFormat`。

内置 3 套主题（深色大屏 / 浅色看板 / 高对比），可复制改造；色板默认取 `--viz-series-1..8` 同源顺序，保证同一指标在不同大屏上颜色一致。

### 7.3 布局双模式

| 模式 | 存法 | 渲染 | 用于 |
| --- | --- | --- | --- |
| `CANVAS` | 设计稿 `1920×1080`（可配 2560×1440），组件存绝对坐标 | `scale = 容器宽 / 设计宽`，`transform: scale()` + 容器占位高度 = `设计高 × scale` | 大屏、汇报投屏 |
| `GRID` | 12 列栅格，组件存 `x/y/w/h` | CSS Grid + 三档断点（≥1200 / ≥768 / <768 降为单列） | 看板、门户卡片、手机 |

编辑器三栏：左「组件库 + 数据集字段」、中「画布（吸附对齐 + 层级 + 锁定）」、右「数据 / 样式 / 交互」。
**第一期不做**组件组合、撤销重做、多选对齐 —— 这三件事的工作量被严重低估，先留接口。

### 7.4 自适应与嵌入缩放

- 画布容器用 `ResizeObserver` 监听，`CANVAS` 模式按宽度等比缩放，高度跟随内容，**不出现滚动条**。
- ECharts 实例统一走 `chart.resize()` 批处理（一帧一次），避免多组件同时 resize 打满主线程。
- 嵌入时主页面通过 `postMessage` 把高度回传给宿主（见 §8.2）。

---

## 8. 嵌入与开放（三通道）

| 通道 | 场景 | 鉴权 | 返回 |
| --- | --- | --- | --- |
| **iframe** | 其他系统/门户直接嵌整块大屏 | 一次性票据（登录态换取）或匿名签名 | HTML 页面 |
| **JS SDK** | 要原生位置、自动高度、跟随宿主主题 | SDK 内部换票 | iframe + 自动高度 + 主题透传 |
| **OpenAPI** | 后端取数 / 前端自己渲染 | AppKey + HMAC 签名 | `{columns, rows}` 或图表 spec |

### 8.1 票据流程（平台内与其他系统通用）

```
宿主系统（已登录）--POST /bi/v1/share/{code}/ticket--> whale-bi
whale-bi：校验 dashboard 可见性 + 解析 auth data-scope
        → Redis SET bi:ticket:{uuid} = {dashboardId,tenantId,userId,scope} EX 300
        → 返回 {ticket, embedUrl}
宿主 <iframe src="{embedUrl}?ticket=...">
渲染前：GET → 校验存在 → 绑定渲染上下文 → 写审计
```

取舍：**TTL 内可复用**（不采用单次消费），否则用户刷新即白屏；安全靠「300s + 绑定数据范围快照 + 域名白名单 + 审计」兜住。

### 8.2 匿名嵌入（默认关闭）

开启条件三项齐全：`anonymous=true` + `domain_whitelist` 非空 + `expire_at` 必填。链接带 `ts + nonce + sign = HMAC(shareCode|ts|nonce)`，`nonce` 进 Redis 去重（防重放），`ts` 偏差 > 5 分钟拒绝。任何匿名访问写审计并打 `anonymous=true` 标记，便于事后追溯。

### 8.3 OpenAPI

- `X-Bi-AppKey` / `X-Bi-Timestamp` / `X-Bi-Nonce` / `X-Bi-Sign = HMAC-SHA256(secret, appKey|ts|nonce|sha256(body))`。
- 行权限由请求体 `tenantId` + `userId` 决定（服务间调用必须显式传，不接受「取默认租户」）。
- AppKey 绑定**数据集白名单**，越界返回 403 并审计。
- 限流：默认 60 次/分钟/AppKey；单次最多 5000 行；不支持导出文件（导出走 `whale-file` 异步任务）。

---

## 9. API 设计（约 45 个端点）

| 分组 | 端点 | 说明 |
| --- | --- | --- |
| 数据源 | `/bi/v1/datasource/**` | 分页/详情/新建/编辑/删除/**test-connection**/启停；密码只写不读，返回 `hasPassword` |
| 数据集 | `/bi/v1/dataset/**` | 分页/详情/新建/编辑/删除/**validate**（解析+试跑 LIMIT 1）/**fields**（字段发现）/**preview**（前 50 行） |
| 图表 | `/bi/v1/chart/**` | 分页/详情/新建/编辑/删除/**preview-data** |
| 大屏 | `/bi/v1/dashboard/**` | 分页/详情/新建/编辑/删除/**save-layout**/**publish**/**versions**/**rollback**/**copy** |
| 渲染（运行态） | `POST /bi/v1/render/chart/{id}/data`、`GET /bi/v1/render/dashboard/{code}` | 只读发布快照；带缓存 |
| 分享 | `/bi/v1/share/**` | 创建/编辑/撤销/**ticket**/访问统计 |
| 嵌入页 | `GET /bi/embed/{code}?ticket=` | 免登录页面（仅令牌有效时） |
| 主题 | `/bi/v1/theme/**` | 分页/详情/新建/编辑/删除/设为默认 |
| 目录 | `/bi/v1/folder/**` | 树查询/新建/重命名/移动/删除 |
| 开放 API | `/bi/open/v1/query`、`/bi/open/v1/dashboard/{code}/spec` | AppKey 签名 |
| 治理 | `/bi/v1/query-log/page`、`/bi/v1/meta` | 审计查询、元信息 |

**渲染取数统一返回**：

```json
{ "columns": [{"key":"month","label":"月份","type":"TIME"},
              {"key":"amount","label":"销售额","type":"MEASURE","format":"currency"}],
  "rows": [["2026-01", 123456.78]],
  "total": 12, "cached": true, "costMs": 37 }
```

---

## 10. 前端应用（`whale-frontend/platform-apps/whale-bi`，8124）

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

工程约束：**ECharts 按需引入**（`echarts/core` + 用到的 chart/component/renderer），首屏目标 < 400KB（gzip）；独立模式与 qiankun 子应用双跑，样式用 CSS 变量隔离，避免与宿主主题互相污染。

---

## 11. 权限、菜单、角色

| 项 | 内容 |
| --- | --- |
| 权限 2400–2459 | `sys:bi:datasource:list/manage`、`dataset:list/manage`、`chart:list/manage`、`dashboard:list/manage/publish/share`、`theme:manage`、`openapp:manage`、`querylog:list`、`extract:manage` |
| 菜单 520–549 | 520 数据源、521 数据集、522 图表库、523 大屏、524 嵌入与开放、525 主题、526 查询审计、527 目录 |
| 角色 25140–25142 | `bi_admin`（全量）、`bi_designer`（数据集只读 + 图表/大屏全量）、`bi_viewer`（只看已发布） |
| 数据权限 | 复用 auth `data-scope`；BI 不自建部门树，只消费「可见范围」结果 |
| 迁移 | `migration-6.44-bi-m0.sql` 幂等；须过 `check-perm-coverage.py` 与 `check-role-coverage.py` |

---

## 12. 分期（M0–M5）

| 里程碑 | 范围 | 验收 | 量级 |
| --- | --- | --- | --- |
| **M0** 骨架与数据接入 | 服务/库/网关/前端壳；数据源 CRUD + 测试连接 + 加密；数据集 CRUD + JSqlParser 校验 + 字段发现 + 前 50 行预览；单图表 `table` 预览 | 能连一个只读账号，配出数据集并看到前 50 行；写 SQL 被拒 | 1 个 wave |
| **M1** 图表引擎 | ECharts 按需接入；14 个组件注册表；槽位映射、聚合、排序、TOP N；样式面板；图表库页 | 10 种图在同一数据集上配出来 | 1.5 个 wave |
| **M2** 大屏编辑器 | `CANVAS` / `GRID` 双布局；拖拽、吸附、层级、锁定；主题三级覆盖；发布版本与回滚；全屏查看 | 做出一块 1920×1080 经营大屏并发布/回滚 | 2 个 wave |
| **M3** 嵌入与开放 | 分享票据、iframe 页、JS SDK（自动高度 + 主题）、OpenAPI（签名 + 白名单 + 限流）、域名白名单 | 嵌入 OA 首页卡片 + 外部系统 iframe 均可用 | 1.5 个 wave |
| **M4** 权限与治理 | 行级数据范围注入、租户隔离、查询审计与慢查询榜、配额与队列、越权矩阵 | 跨租户/越权矩阵全绿；审计可回溯到行 | 1 个 wave |
| **M5** 抽取与订阅 | `EXTRACT` 数据集 + 水位增量 + 对账；预聚合；订阅推送（`whale-job` + `whale-message` + `whale-file` 导出） | 跨域大屏查询 P95 < 800ms；每日对账 0 偏差 | 2 个 wave |

> 合计约 **9 个 wave**。这个量级要说清楚：它相当于 Superset 的一个子集 + dbt 的指标层，不是「两周加几个图表」。

---

## 13. 验收场景（4 条，缺一不算完成）

1. **跨域经营大屏**：销售（ERP）→ 库存（ERP）→ 应收（ERP）→ 质量（ERP）→ 人力（ERP）→ 项目（PM），6 个数据集、8 个组件，1920×1080，深色主题。
2. **嵌入主平台**：以 `GRID` 模式做一个「今日经营」卡片，嵌到基座门户首页，宽度 360px 时不溢出、字体不小于 11px。
3. **嵌入外部系统**：用匿名签名链接嵌进一个非本平台页面，域名白名单生效（换域名 403），令牌过期后刷新失败并给出可读提示。
4. **安全**：以 `bi_viewer` 身份尝试越权（改 `tenantId`、改 `dashboardCode`、伪造 ticket、直接调 `/bi/open/v1/query` 不带签名），全部拒绝并留审计。

---

## 14. 风险与对策

| 风险 | 影响 | 对策 |
| --- | --- | --- |
| 直连打爆业务库 | ERP 主库抖动 | 只读账号 + 超时 10s + 行数上限 + 单源并发 2 + 慢查询告警；M5 起把重查询转 `EXTRACT` |
| 跨库直连违反「一服务一库」总则 | 架构一致性被破 | 显式登记为例外：**BI 是唯一允许跨库只读消费方**，且只读视图、不写、不 JOIN 基表；写入 `docs/database.md` 例外条款 |
| 数据集 SQL 成为后门 | 数据泄露 | 只给 `bi_admin`/数据开发；JSqlParser 白名单 + 强制租户注入；数据集变更留审计与版本 |
| 大屏拖拽复杂度被低估 | M2 超期 | 第一期砍掉组合/撤销重做/多选对齐；先做「单组件拖动 + 吸附 + 层级」 |
| ECharts 体积与 qiankun 冲突 | 首屏慢、样式串 | 按需引入；CSS 变量命名空间 `--bi-*`；不挂全局变量 |
| 配置化导致「千人千面口径」 | 同一指标两个数 | 数据集字段带 `unit/format/agg_default`，同一指标只允许一个数据集字段；跨数据集同名指标在 M4 加「口径备注」必填 |
| 免登录嵌入被滥用 | 数据裸奔 | 默认关闭；三项开启条件缺一不可；域名白名单 + 时间戳 + nonce + 审计 |
| 国产库方言 | 金仓跑不起来 | 编译层方言分流；CI 增加 Kingbase 冒烟（沿用 B2 已验证路径） |

---

## 15. 开放问题（待拍板）

| 编号 | 问题 | 备选 | 建议 |
| --- | --- | --- | --- |
| Q1 | 何时引入 OLAP（ClickHouse / Doris） | ① 一直 MySQL ② 数据量或 P95 触发 | 设阈值：单数据集 > 500 万行或 P95 > 3s 时评估，不提前引入 |
| Q2 | 是否允许「表型数据集」（选表选字段，不写 SQL） | ① 只允许 SQL ② SQL + 表型 | 两者都要：表型给业务自助，SQL 给数据开发 |
| Q3 | 大屏是否支持自定义 HTML/CSS | ① 不支持 ② 白名单 CSS | 不支持 HTML；CSS 只开放 token，避免 XSS 与样式逃逸 |
| Q4 | 是否做移动端适配 | ① 只做 `GRID` 响应式 ② 独立 H5 | 先做 `GRID` 响应式，H5 等有真实需求 |
| Q5 | 数据源是否支持非关系型（ES / MongoDB / HTTP） | ① 只关系型 ② 后期加 HTTP | 一期只关系型；HTTP 数据源留给 M5 之后 |
| Q6 | 与 ERP `analytics` 的收敛节奏 | ① 长期并存 ② 逐步迁到 BI | 并存。ERP 保留域内驾驶舱与凭证级报表，BI 只做跨域与对外 |

---

## 16. 与 D14 / ERP M6 的关系（口径对齐）

- ERP M6 的「外部 BI 接入」不再是阻塞项，也不再需要等第三方工具选型：**本平台就是那个 BI**。
- `V67` 的 `erp_bi_external_dataset` + `v_erp_bi_catalog` 继续作为**数据集契约**使用；BI 侧读同一批视图，只是把「注册表」从 ERP 库搬到 `bluewhale_bi.bi_dataset`（M0 时按 `v_erp_bi_catalog` 一次性导入种子）。
- 已交付的 `erp-bi-readonly-grants.sql` 直接作为 BI 数据源的收权模板，不重写。
- 结论写回 `docs/plans/2026-11-22-workspace-open-items.md` 的 B9 条目：**「外部 BI 待 D14」→「转自建 `whale-bi`（REQ-FUNC-096）」**。
