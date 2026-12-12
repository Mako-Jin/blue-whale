# BI M6b 导出 XLSX 与文件保留期交付记录

> 日期：2026-12-12
> 范围：导出格式扩展（CSV → CSV / XLSX）、导出文件保留期清理、前端格式选择与真实链路验证。
> 结论：**已交付**；XLSX 与 CSV 共用同一取数、掩码与行数上限口径，到期任务连同文件一起清理。

## 一、契约

### 1.1 导出格式

| 项 | 取值 | 说明 |
| --- | --- | --- |
| `format` | `CSV`（默认）/ `XLSX` | 大小写不敏感，用例层统一转大写；其它值由接口层 `@Pattern` 返回 400，用例层再兜一次 `43101` |
| 文件名 | `bi-<target>-<code>-<yyyyMMddHHmmss>.<csv|xlsx>` | 后缀跟随格式，前端下载回退名同样按格式生成 |
| 下载响应 | CSV `text/csv;charset=UTF-8`；XLSX `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | 类型按文件名后缀判定，避免 XLSX 被浏览器当文本打开 |

### 1.2 保留期

| 配置 | 默认 | 说明 |
| --- | --- | --- |
| `whale.bi.export.retention-days` | `30` | 从 `finished_at` 起算；`0`/负数表示不清理 |
| `whale.bi.export.purge-batch-size` | `200` | 单轮最多清理条数，避免一次调度占满线程池 |

清理对象仅限 `SUCCESS`/`FAILED` 且 `finished_at` 早于截止时刻的任务；先删 `whale-service-file`
里的文件，再逻辑删除 `bi_export` 记录。

## 二、后端实现

- `domain/export/BiXlsxBuilder`：EasyExcel 动态表头写出；**所有值按文本/数值单元格写入，不产生公式单元格**，
  因此不做 CSV 式的 `'` 前缀（不污染导出数据）；`java.time` 值统一格式化为文本，避免无转换器时失败。
- `BiExportServiceImpl`：
  - `normalizeFormat` 支持 `CSV`/`XLSX`，`run` 按格式选择 `BiCsvBuilder` / `BiXlsxBuilder`；
  - `fileName`/`extension` 后缀随格式；下载回退名同样按格式；
  - 新增 `purgeExpired()`：无租户上下文跨租户扫描到期任务，逐条绑定租户后删文件、删记录，单条失败只记日志。
- `BiFilePort`/`BiFileClient`：新增 `delete(fileId)`，走文件服务 `DELETE /file/v1/internal/{id}`（管理视角逻辑删除）；
  上传时显式设置 multipart part 的 `Content-Type`（xlsx / csv），使文件服务落库类型正确。
- `BiExportTaskRepository`/`Impl`：新增 `listExpired(before, limit)`（状态 + 完成时间过滤，主键升序）与 `deleteById`。
- `BiScheduleJob`：在每分钟分发里追加一轮导出清理，摘要增加 `export-purged=N`；清理异常不抛出，不影响抽取/预聚合/订阅。
- `ExportCommand`：`format` 白名单放宽为 `CSV|XLSX`；错误文案同步为「当前仅支持 CSV / XLSX」。
- 配置：`application.yml` 增加 `whale.bi.export.*`（env：`WHALE_BI_EXPORT_RETENTION_DAYS`、`WHALE_BI_EXPORT_PURGE_BATCH`）。

## 三、前端

- `api/bi.ts`：新增 `ExportFormat = 'CSV' | 'XLSX'`，`ExportPayload.format` 放宽。
- 导出页：新建导出弹窗增加「导出格式」下拉（默认 CSV）；下载回退文件名按任务格式取后缀；
  页面增加保留期提示「默认保留 30 天，到期自动清理」。
- 文案：`xpFormFormat`、`xpFormatCsv`、`xpFormatXlsx`、`xpRetentionHint`，并更新 `xpIntro`。

## 四、验证

### 4.1 自动化

| 项 | 结果 |
| --- | --- |
| `mvn -o -pl :whale-bi test` | 131 个用例 / 22 个测试类，0 失败 0 错误 |
| 新增单测 | `BiXlsxBuilderTest`（ZIP 魔数、回读表头与行、`=` 开头文本化、敏感列掩码、空值与时间值）；`BiExportServiceImplTest`（保留期关闭、先删文件再删记录、单条失败不拖垮整批） |
| 前端 `pnpm --filter whale-bi lint/test/build` | 全部通过（66 个用例） |
| 门禁 | API 漂移、前端权限映射、qiankun、长 ID、JSON 长 ID、Redis 绑定、YAML 重复键、多构造器 Bean、权限号段、文档一致性全部 PASS |

### 4.2 真实链路（本地 MySQL + 真实 whale-service-file + 分发任务）

配置：`WHALE_BI_SCHEDULE_DISPATCH_CRON=*/5 * * * * ?`、`WHALE_BI_EXPORT_RETENTION_DAYS=30`，29 项断言全部 PASS：

- XLSX 提交：`format=xlsx` 归一化为 `XLSX`，任务 `SUCCESS`，`row_count=3`，文件名 `.xlsx`；
- 下载字节以 `PK\x03\x04` 开头，压缩包含 `xl/workbook.xml` 与 `xl/worksheets/sheet1.xml`，
  表头 `region`/`amount` 存在，敏感列输出 `***`（3 处），工作表无 `<f>` 公式元素；
- 文件服务：`file_info` 落在 `bi` 桶、文件名与 objectKey 均带 `.xlsx`、大小与下载字节一致，
  磁盘对象存在且是真实 xlsx 容器；
- CSV 回归：仍为 `SUCCESS`，文件后缀 `.csv`，下载带 UTF-8 BOM；
- 非法格式：`format=PDF` 被接口层拒绝（400，文案提示仅支持 CSV / XLSX）；
- 保留期：上传一个真实文件并插入一条 `finished_at` 为 40 天前的 `SUCCESS` 任务，
  分发任务在数秒内把 `bi_export` 与 `file_info` 双双置为已删除（`deleted=1`），
  任务详情返回 `43100`；同期新建的 XLSX 任务与其文件保持未删除。

## 五、已知边界

1. XLSX 与 CSV 都受 `whale.bi.query.max-rows` 截断，不提供「全量导出」开关；
2. 导出仍以「可核对」为主：不做多 sheet、不做图片/图表嵌入；
3. 保留期清理为逻辑删除 + 文件服务逻辑删除，磁盘对象由文件服务自身的回收策略回收；
4. 清理只覆盖 `SUCCESS`/`FAILED`；长期停在 `PENDING`/`RUNNING` 的异常任务由 M6c 的卡死回收置为 `FAILED` 后再进入清理
   （[M6c 交付记录](2026-12-12-bi-m6c-stale-export-recovery.md)）。
