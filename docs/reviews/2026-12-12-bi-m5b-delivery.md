# whale-bi M5b-1 交付记录（2026-12-12）：预聚合与调度

| 项 | 内容 |
| --- | --- |
| 里程碑 | M5b-1（M5b 拆两段：本段「预聚合 + 调度」，下段「订阅推送 + 导出」） |
| 关联需求 | REQ-FUNC-096、REQ-ARCH-028、REQ-SEC-038 |
| 方案 | [自建 BI 平台](../plans/2026-12-11-self-hosted-bi-platform.md) §4.1 / §4.2 / §5 / §12 |
| 前序 | [M5a 交付记录](2026-12-12-bi-m5-delivery.md)（抽取与对账） |
| 验证 | 后端 88 单测 + checkstyle；前端 lint / 58 测试 / build；9 类门禁；真实 MySQL 8.0.45 + Memurai 28 项断言 + 调度实跑 |

---

## 一、需求项

1. **预聚合**：在数据集之上按「维度 + 度量」预计算汇总表，图表查询命中后改读汇总表，把「跨域大屏每次刷都扫明细」变成「扫已经聚合好的小表」。
2. **定时调度**：`bi_extract_task.cron` 已落库但从未被调度；预聚合也需要定时刷新。两者统一由 `whale-job` 登记的固定任务分发。
3. **命中不能算错**：维度更细、聚合不一致、过滤落在度量上，都必须回落明细；宁可慢，不能给出错误的聚合数。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

| 层 | 内容 |
| --- | --- |
| 迁移 | `V3__pre_aggregate.sql`：新增 `bi_pre_aggregate`；`bi_extract_task` 增加 `last_schedule_at`（与 `last_run_at` 分开，手动运行不推迟 cron 到期） |
| 错误码 | `43085`–`43091`：定义不存在 / 编码冲突 / 维度非法 / 度量非法 / 刷新失败 / 汇总表名非法 / 调度表达式非法 |
| 领域 | `BiPreAggregate`、`PreAggregateMeasure`、`BiPreAggregateNames`（`bi_agg_` 前缀 + 标识符白名单 + 列类型映射）、`AggColumn`、`BiAggregateSource`、`BiPreAggregateMatcher`、`BiPreAggregateStore` 端口、`BiQuerySources`（数据集派生表来源收敛到一处） |
| 基础设施 | `JdbcBiPreAggregateStore`（建表 / 结构变化重建 / 同事务「删本租户 + 批量写」/ 计数 / 删表）、`BiPreAggregatePo/Mapper/RepositoryImpl`（配置 JSON 编解码、物理删除、调度 CAS 认领） |
| 应用 | `BiPreAggregateService`（分页 / 详情 / 新建 / 编辑 / 删除 / 手动刷新 / 调度刷新 / 命中判定 / 随数据集删除清理）、`BiScheduleJob`（`@ScheduledJob(code="bi.schedule.dispatch")`，默认每分钟扫描） |
| 查询编译器 | `BiChartQueryCompiler.compile(..., BiAggregateSource)`：命中时派生表换成 `SELECT * FROM bi_agg_x`，结果列仍展示图表配置的聚合，SQL 按可加性改写（COUNT → SUM） |
| 取数路由 | `BiQueryRouter.query(..., warehouseOnly)`：**命中预聚合强制走自有库**——数据集可能是 `DIRECT`，按数据集模式路由会把汇总表 SQL 打到业务库并直接报表不存在（联调时实测踩到） |
| 抽取 | `BiExtractService.runForSchedule(id)`：`trigger_type=CRON`，供调度线程在绑定租户后调用 |

### 前端（`whale-frontend/platform-apps/whale-bi`）

- 新增 `/bi/pre-aggregate` 页：列表（数据集 / 编码 / 维度 / 度量 / 刷新方式 / 最近结果 / 最近刷新）、新建与编辑弹窗（维度多选、度量 Form.List 选字段 + 聚合、手动/定时切换 + cron）、手动刷新与删除。
- `api/bi.ts` 增加 6 个接口与类型；`App.tsx` 同步 `NavKey` / `NAV_ITEMS` / `NAV_PATHS` / `navFromPath`；`messages.ts` 增加文案与 `paDeleteConfirm` / `paRefreshed` / `paMeasureLabel` 带参函数。

### auth（`whale-service-auth-starter`）

- `V64__bi_pre_aggregate_menu_permission.sql`：权限 `sys:bi:preagg:list`（2476）、`sys:bi:preagg:manage`（2477），授权 `bi_admin` / `bi_developer`，下发 `/bi/pre-aggregate` 菜单（平台租户 + 存量业务租户）。

## 三、真实环境联调（MySQL 8.0.45 + Memurai/Redis 6379）

冒烟脚本 `.toolchains/tmp/bi-m5b-smoke.ps1`，28 项断言全部 PASS：

| 分组 | 验证点 |
| --- | --- |
| 定义 | 建表名为 `bi_agg_*`；新定义 `lastStatus=NEVER`；`CRON` 模式落库；重复编码 43086；`AVG` 43088；租户列作度量 43088 |
| 刷新 | 成功、写入 3 行（租户 1 的 3 个维度组合）、汇总表 3 行、汇总合计与源库合计一致（450.00） |
| 命中 | 图表合计 450；把汇总表数据翻倍后**同一图表返回 900**（证明查询确实改读汇总表）；再刷新回到 450 |
| COUNT 改写 | `COUNT` 图表合计 3；把计数列清零后**合计 0**（若仍是 SQL `COUNT` 会返回行数而非 0，证明改写为 `SUM(计数列)`） |
| 编辑 | 维度从 2 个改为 1 个后结构重建、`lastStatus` 重置为 `NEVER` |
| 删除 | 定义物理删除、汇总表同步 DROP |
| 调度 | 建 `cron=0 * * * * ?` 的预聚合后不手动触发，02:01:00 由 `bi.schedule.dispatch` 自动刷新成功（2 行），`last_schedule_at` 与 `last_refresh_at` 同步更新 |

## 四、验证结果

| 门禁 | 结果 |
| --- | --- |
| `mvn -pl :whale-bi test` | 88 单测通过（新增编译重写 2 + 命中判定 7 + 命名 5 + 调度到期 5） |
| `mvn -pl :whale-bi checkstyle:check` | 通过 |
| `pnpm --filter whale-bi lint` / `test` / `build` | 通过（58 测试） |
| API 路径漂移 / 前端权限映射 / qiankun / 长 ID / JSON ID / Redis / YAML / 多构造器 Bean | 8 项全 PASS |
| 权限号段 / 文档一致性 | `PERMISSION-ID-CHECK-PASS`（最大 2477）、`DOC-CONSISTENCY-PASS` |

## 五、已知边界与待做项

1. **预聚合刷新与抽取解耦**：抽取完成后不会自动触发依赖的预聚合刷新；刷新频率必须按数据更新频率配置（本段按「独立 cron / 手动刷新」交付）。
2. **AVG / COUNT_DISTINCT 不支持**：二次平均会失真、去重计数无法合并，保存时直接拒绝并提示改用 EXTRACT 宽表。
3. **维度组合上限**：`whale.bi.pre-aggregate.max-rows`（默认 50000）为单次刷新读入上限，超限直接失败；这也意味着「维度接近明细」的配置不适合预聚合。
4. **过滤只支持维度**：过滤度量字段的查询不命中，回落明细。
5. **汇总表无主键**：与宽表一致，只建租户索引；重复写入靠「先删本租户」保证幂等。
6. **建表 DDL 隐式提交**：结构变化重建时无法与配置更新同事务，极端失败会留下「定义在、表为空」的状态，下次刷新自动重建。
7. **调度串行**：分发任务单线程顺序执行，单任务耗时上限由 `timeoutSeconds=1800` 兜底；任务很多时需要拆分片（未做）。
8. **待做（M5b-2）**：订阅推送（`whale-message`）、导出（`whale-file`）。

---

# whale-bi M5b-2 交付记录（2026-12-12）：订阅推送与导出

| 项 | 内容 |
| --- | --- |
| 里程碑 | M5b-2（M5b 第二段，M5b 至此收口） |
| 关联需求 | REQ-FUNC-096、REQ-ARCH-028、REQ-SEC-038 |
| 方案 | [自建 BI 平台](../plans/2026-12-11-self-hosted-bi-platform.md) §10.3（订阅）、§17（导出） |
| 前序 | 本文件 §一–§五（M5b-1 预聚合与调度） |
| 验证 | 后端 100 单测 + checkstyle；前端 lint / 66 测试 / build；10 类门禁；真实 MySQL 8.0.45 + Memurai + 本地消息/文件桩 31 项断言；真实 `whale-message` / `whale-service-file` 实例 37 项断言 |

## 六、需求项

1. **订阅推送**：把「每天上班先打开大屏抄数」变成「到点收到摘要」——图表订阅推送行数 + 样例，大屏订阅推送版本 + 组件健康度。
2. **导出**：图表 / 数据集可导出 CSV，落到 `whale-service-file` 拿文件ID，前端凭 BI 的下载端点取回。
3. **两条硬约束**：导出必须防公式注入并对敏感字段整列掩码；消息 / 文件服务未配置时必须**失败关闭**并给出可读错误，不允许「没发出去却记成功」。

## 七、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

| 层 | 内容 |
| --- | --- |
| 迁移 | `V4__subscription_export.sql`：新增 `bi_subscription`（目标二选一、cron、渠道、接收人 JSON、最近结果、`last_schedule_at`）与 `bi_export`（目标、格式、状态、`file_id`、行数、耗时） |
| 错误码 | `43092`–`43104`：订阅不存在 / 名称冲突 / 目标非法 / 表达式非法 / 渠道非法 / 接收人非法 / 推送失败 / 集成未配置 / 导出任务不存在 / 格式不支持 / 导出目标非法 / 执行失败 / 文件读写失败 |
| 领域 | `BiSubscription`、`BiSubscriptionRecipient`、`BiExportTask`、`BiSubscriptionRepository`、`BiExportTaskRepository`、`BiMessagePort`、`BiFilePort`、`BiCsvBuilder`（UTF-8 BOM + 公式注入前置单引号 + 敏感列 `***`） |
| 基础设施 | `BiSubscriptionPo/Mapper/RepositoryImpl`（渠道逗号串、接收人 JSON、CAS 抢占）、`BiExportTaskPo/Mapper/RepositoryImpl`、`BiMessageClient`（`POST /message/v1/internal/send`）、`BiFileClient`（multipart `/file/v1/internal/upload`、读 `/file/v1/internal/{id}/content`） |
| 配置 | `BiProperties.integration`（message/file 基址、桶名、超时）；基址为空即功能不可用并报 `INTEGRATION_DISABLED`；`BiExportConfig` 提供 `biExportExecutor`（1–2 线程 + `TenantContextTaskDecorator`） |
| 应用 | `BiSubscriptionService`（CRUD / 手动推送 / 调度推送 / 结果回写）、`BiExportService`（提交落 `PENDING` → 后台生成 CSV → 上传 → 回填 `SUCCESS` / 失败原因）、`BiScheduleJob` 增加订阅分发 |
| 接口 | `/bi/v1/subscription`（分页 / 详情 / 新建 / 编辑 / 删除 / `POST {id}/send`）、`/bi/v1/export`（分页 / 提交 / 详情 / `GET {id}/download`） |

### 前端（`whale-frontend/platform-apps/whale-bi`）

- 新增 `/bi/subscription` 页：列表（目标 / 计划 / 渠道 / 接收人数 / 最近推送 / 状态）、新建与编辑弹窗（图表或大屏二选一、cron、渠道多选、接收人 ID）、立即推送与删除。
- 新增 `/bi/export` 页：提交导出（图表或数据集）+ 任务列表（状态 / 行数 / 耗时 / 失败原因）+ 成功后下载；有进行中任务时每 4 秒轮询，全部结束自动停止。
- `api/bi.ts` 增加订阅 6 个、导出 4 个接口与类型；`api/client.ts` 增加 `download()` 包装（复用共享客户端的 401 续期与文件名解析）；`App.tsx` 同步 `NavKey` / `NAV_ITEMS` / `NAV_PATHS` / `navFromPath`；`messages.ts` 增加文案与 3 个带参函数。

### auth（`whale-service-auth-starter`）

- `V65__bi_subscription_export_menu_permission.sql`：新增 `sys:bi:subscription:list`（2478）、`sys:bi:subscription:manage`（2479）；导出复用 V58 已登记的 `sys:bi:data:export`（2474，路径 `/bi/v1/export`），不重复建权限点。
- 授权：订阅两项给 `bi_admin` / `bi_developer` / `bi_designer`，导出另授 `bi_viewer`；下发 `/bi/subscription` 与 `/bi/export` 菜单（平台租户 + 存量业务租户，`/bi/export` 挂导出权限）。

## 八、真实环境联调（MySQL 8.0.45 + Memurai + 本地桩 → 真实服务复核）

先用桩把「BI 侧请求 + 状态回写 + 文件回读」拉通，再启动真实 `whale-message`（8094）与
`whale-service-file`（8085）复核契约，两轮都跑通。

### 8.1 本地桩（`.toolchains/tmp/bi-m5b2-smoke.ps1` + `.toolchains/tmp/BiIntegrationStub.java`）

桩模拟 `whale-message` 发送与 `whale-service-file` 上传/读取，31 项断言全部 PASS：

| 分组 | 验证点 |
| --- | --- |
| 订阅定义 | 新建成功且 `lastStatus=NEVER`；视图回填图表名；接收人去重；同名 43093；非法 cron 43095；非法渠道 43096；用户ID 为 0 → 43097 |
| 手动推送 | 推送成功并回写 `SUCCESS`；桩收到标题含 `BI` 与接收人 `userId` |
| 调度推送 | `cron=*/5 * * * * ?` 的订阅不手动触发，15 秒内由 `bi.schedule.dispatch` 自动认领并推送（`lastStatus` 离开 `NEVER`） |
| 导出 | 数据集导出 `SUCCESS`、3 行（只含租户 1，租户 2 的 999 未混入）、`fileId` 回填；图表导出 `SUCCESS` 且含 `2026-01` 聚合行 |
| CSV 安全 | 下载字节以 `EF BB BF` 开头；`region` 置为敏感后三行该列均为 `***`，源值未泄漏 |
| 参数校验 | 不存在的图表导出 → 43102；导出分页可见两条记录 |
| 清理 | 删除订阅返回 code 0；`sensitive_flag` 复位 |

### 8.2 真实服务复核：`whale-message` 8094 + `whale-service-file` 8085

两个服务按仓库现有 `application.yml` 启动（Flyway 自动迁移到 `bluewhale_message` V14、
`bluewhale_file` V10；Nacos 发现/配置关闭，`whale.file.storage.type=local`），
BI 的 `WHALE_BI_MESSAGE_BASE_URL` / `WHALE_BI_FILE_BASE_URL` 改指真实端口，三方共用同一个
`WHALE_INTERNAL_TOKEN`。脚本 `.toolchains/tmp/bi-m5b2-real-smoke.ps1`，37 项断言全部 PASS：

| 分组 | 验证点 |
| --- | --- |
| 手动推送 | BI 返回 code 0 并回写 `SUCCESS`；`bluewhale_message.msg_record` 落库恰好 1 条，`tenant_id=1`、`biz_type=BI_SUBSCRIPTION`、`biz_id=订阅ID` |
| 消息内容 | 标题含订阅名；渠道落库 `INAPP,EMAIL`；`recipients_json` 同时含 `userId 1` 与 `userId 2`；连续两次手动推送各自成条（毫秒幂等键不被误吞） |
| 调度推送 | `*/5 * * * * ?` 订阅由 `bi.schedule.dispatch` 认领并向真实消息服务落库 1 条 |
| 真实上传 | 导出 `SUCCESS`、3 行、`fileId` 来自文件服务（雪花ID）；`bluewhale_file.file_info` 落库 `tenant_id=1`、`bucket=bi`、`object_key=tenants/1/2026/12/12/*.csv` |
| 落盘校验 | `whale.file.storage.root` 下 `bi/<objectKey>` 实际存在，磁盘字节数与元数据 `file_size` 一致 |
| 回读一致性 | BI 下载的 SHA-256 与文件服务 `/file/v1/internal/{id}/content` 完全一致；CSV 带 BOM、三处敏感值为 `***`、租户 2 的 999 未混入 |
| 其余 | 图表导出含 `2026-01` 聚合行；导出分页 ≥2 条；未知图表 43102；删除订阅 code 0 |

结论：BI 侧两条出站契约（发送 JSON 字段、multipart `file`+`bucket`、响应 `data.id`）与真实服务一致，
无需改客户端代码；此前记录的「残余风险」已消除。

## 九、验证结果

| 门禁 | 结果 |
| --- | --- |
| `mvn -pl :whale-bi test` | 100 单测通过（新增 CSV 5 + 订阅 7） |
| `mvn -pl :whale-bi checkstyle:check` | 通过 |
| `pnpm --filter whale-bi lint` / `test` / `build` | 通过（66 测试，新增订阅 5 + 导出 3） |
| API 路径漂移 / 前端权限映射 / qiankun / 长 ID / JSON ID / Redis / YAML / 多构造器 Bean | 8 项全 PASS（订阅 6 + 导出 4 个新路径全部命中后端端点） |
| 权限号段 / 文档一致性 | `PERMISSION-ID-CHECK-PASS`（最大 2479）、`DOC-CONSISTENCY-PASS` |

## 十、已知边界与待做项

1. **真实渠道与对象存储未覆盖**：已用真实 `whale-message` / `whale-service-file` 实例复核内网契约
   （发送落库、multipart 上传、内容回读一致），但外部渠道（SMTP / 短信网关 / IM）仍走 `mock=true`
   记 `MOCKED/SKIPPED`，文件存储用 `local` 插件；上线前需在集成环境打开真实渠道并把存储切到 MinIO/OSS。
2. **默认失败关闭**：`whale.bi.integration.message-base-url` / `file-base-url` 默认空，未配置时订阅推送与导出直接报 `INTEGRATION_DISABLED`；部署清单需显式配置。
3. **接收人只支持用户ID**：邮件 / 短信地址由消息服务按用户档案补齐，BI 不存手机号与邮箱（避免多一处个人信息副本）；需要「外发到非平台用户」时再扩展。
4. **导出目标与格式**：仅图表与数据集、仅 CSV；数据集导出受 `whale.bi.query.max-rows` 截断，超出部分不导。
5. **敏感字段整列掩码**：没有字段级授权模型，`sensitive_flag=1` 的列一律 `***`，不做「按人放行」。
6. **异步导出无重试**：失败只留原因，需要重试由用户重新提交；线程池 1–2 线程，队列 200，不做过期清理。
7. **订阅不做补发**：错过一轮（服务停机）不会补发历史，只看下一轮 cron。
8. **调度串行**：订阅推送与抽取、预聚合刷新共用同一个分发任务，单轮串行；订阅很多时需要拆片（未做）。
