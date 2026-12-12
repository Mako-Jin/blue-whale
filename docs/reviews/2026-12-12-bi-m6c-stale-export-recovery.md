# BI M6c 导出任务卡死回收交付记录

> 日期：2026-12-12
> 范围：回收长期停在 `PENDING`/`RUNNING` 的导出任务，补齐 M6b 留下的运维边界。
> 结论：**已交付**；阈值到期后统一置为 `FAILED` 并写明原因，任务重新进入保留期清理范围。

## 一、问题

`BiExportServiceImpl#run` 的状态推进依赖 `try/finally`：正常异常能落到 `FAILED`，但
**进程重启、执行线程被 kill、节点宕机**时 `finally` 不会执行，任务会永久停在 `RUNNING`
（提交后没被线程池捡起的则是永久 `PENDING`）。后果有三：

1. 前端一直显示「生成中」，用户不知道要不要重试；
2. 保留期清理只认 `SUCCESS`/`FAILED`，这些记录永远不会被清掉；
3. 任务列表被无效记录长期占据。

## 二、契约

| 配置 | 默认 | 说明 |
| --- | --- | --- |
| `whale.bi.export.stale-minutes` | `30` | 超过该时长仍未结束即回收；`0`/负数表示不回收 |

判定基准按状态区分：`PENDING` 用 `create_time`（一直没被捡起），`RUNNING` 用 `started_at`
（执行线程已消失）。阈值必须明显大于最长导出耗时，默认 30 分钟。

回收动作：`status → FAILED`、`error_message` 写入可读原因、`finished_at = now`、
`cost_ms = 结束时间 - 判定基准时间`，随后由 M6b 的保留期清理按常规节奏清掉文件与记录。

## 三、实现

- `BiProperties.Export`：新增 `staleMinutes`。
- `BiExportTaskRepository` / `Impl`：新增 `listStale(before, limit)`，SQL 条件为
  `(status='PENDING' AND create_time < ?) OR (status='RUNNING' AND started_at < ?)`，
  主键升序、单轮限量（复用 `purge-batch-size`）。
- `BiExportServiceImpl#recoverStale()`：跨租户扫描（调度线程无租户上下文），逐条绑定租户后
  更新，单条失败只记日志继续下一条；开关关闭时直接返回 0，不查库。
- `BiScheduleJob#dispatch()`：在保留期清理之后追加一轮回收，摘要新增 `export-stale=N`；
  回收异常不抛出，不影响抽取/预聚合/订阅。
- 配置：`application.yml` 增加 `whale.bi.export.stale-minutes`
  （env：`WHALE_BI_EXPORT_STALE_MINUTES`）。

## 四、验证

### 4.1 自动化

| 项 | 结果 |
| --- | --- |
| `mvn -o -pl :whale-bi test` | 134 个用例 / 22 个测试类，0 失败 0 错误 |
| 新增单测 | 阈值 0 不查库；`RUNNING` 超时置 `FAILED` 且原因/结束时间/耗时正确；`PENDING` 按创建时间判定、单条更新失败不影响后续 |

### 4.2 真实链路（本地 MySQL + 分发任务）

配置：`WHALE_BI_SCHEDULE_DISPATCH_CRON=*/5 * * * * ?`、`WHALE_BI_EXPORT_STALE_MINUTES=30`，11 项断言全部 PASS：

- 造 3 条任务：`RUNNING`（开始于 45 分钟前）、`PENDING`（创建于 45 分钟前）、`RUNNING`（刚刚开始）；
- 分发任务数秒内把前两条置为 `FAILED`，`error_message` 有可读原因、`finished_at` 有值、
  `cost_ms` 与停滞时长一致（约 270 万毫秒）；
- 刚刚开始的 `RUNNING` 任务保持不动；近期 `SUCCESS` 任务不受影响；
- 回收后的任务进入保留期清理范围（与 M6b 清理链路一致）。

## 五、已知边界

1. 回收是「判定 + 改状态」，不负责中断仍在运行的线程；若线程其实还活着且最终成功，
   `run()` 的 `finally` 会把状态改回 `SUCCESS`（后写覆盖），不会丢结果；
2. 阈值是全局配置，不区分数据集大小与图表复杂度；超大导出需要按环境调大；
3. 回收只覆盖导出任务；抽取/预聚合/订阅各自的失败留痕由各自链路负责（抽取已有 `last_result`）。
