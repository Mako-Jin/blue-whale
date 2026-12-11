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
