# whale-bi M5a 交付记录（2026-12-12）：抽取与对账

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M5a：`EXTRACT` 数据集、自有宽表、水位增量与全量覆盖、抽取运行留痕、源库/宽表对账、取数路由统一 |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §4.1 / §4.2 / §5 / §12 |
| 前置 | [2026-12-11-bi-m4-delivery.md](2026-12-11-bi-m4-delivery.md) |
| 结论 | M5a 代码、迁移、前端页与门禁已落地；M5b（预聚合 + 调度 + 订阅推送/导出）待开工 |

## 一、需求项

1. **EXTRACT 数据集**：数据集取数模式可选 `DIRECT` / `EXTRACT`。选择 `EXTRACT` 后，源 SQL 只用于抽取，
   图表、大屏、开放 API、数据集预览统一改读 BI 自有宽表。
2. **宽表命名**：`bi_ext_<datasetId>_<编码截断>`，服务端生成并落 `bi_dataset.extract_table`；
   只允许操作 `bi_ext_` 前缀的小写标识符，前端不能传表名。
3. **抽取任务**：数据集为 `EXTRACT` 时自动建任务（有水位字段走 `INCREMENT`，否则 `FULL`），
   任务含模式、水位字段、当前水位、批量、调度表达式（先落库）、状态、最近结果/行数/耗时/错误。
4. **幂等增量**：读取 `水位 >= last_watermark` 并按水位升序取一批，写入前删除
   `水位 >= last_watermark` 的行，再批量插入；同一批重跑不产生重复。
5. **对账**：源库与宽表按「行数 + 第一个数值度量合计」比对，水位口径为 `水位 <= last_watermark`；
   结果写 `bi_extract_check` 并返回偏差说明。
6. **运行留痕**：每次手动运行写 `bi_extract_run`（成功/失败都写），失败原因同时落在任务上，
   成功时清空错误列。
7. **引用生命周期**：删除数据集级联删除任务与宽表；数据集切回 `DIRECT` 时同样清理任务与宽表。
8. **权限**：新增 `sys:bi:extract:list`（2475）用于查询，维护动作沿用 `sys:bi:extract:manage`（2473）；
   菜单 `/bi/extract` 下发到存量租户。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- **迁移** `V2__extract.sql`：
  - `bi_dataset.extract_table`；
  - `bi_extract_task` 增加 `extract_mode` / `batch_size` / `extract_table` / `last_status` /
    `last_rows` / `last_cost_ms` / `last_error`；
  - 新建 `bi_extract_run`、`bi_extract_check`（均为仅追加的日志表）。
- **领域**：
  - `BiExtractNames`：宽表名生成、标识符白名单、数据源类型 → DDL 类型映射、水位文本化
    （`LocalDateTime`/`Timestamp`/`Date`/`BigDecimal` 统一为可比较文本）。
  - `BiExtractStore`（端口）+ `JdbcBiExtractStore`：建表 / 结构变化重建、按租户清空、
    按水位删窗口、批量写入、计数、度量合计、删表；全部走 `PreparedStatement` 绑定。
  - `BiWarehouseQueryEngine`（端口）+ `JdbcBiWarehouseQueryEngine`：自有库只读查询，
    供 `EXTRACT` 数据集取数与预览。
- **用例** `BiExtractService`：
  - 任务 CRUD（数据集绑定后不允许换数据集；任务与数据集一对一）；
  - `syncForDataset` / `refreshForDataset`：数据集保存或字段刷新后同步任务与宽表结构，
    列结构变化时重建宽表并重置水位（必须重新抽取）；
  - `run`：`FULL` 先清空租户数据再写；`INCREMENT` 先删水位窗口再写；整批停在同一水位
    且达到批量上限时返回 `EXTRACT_WATERMARK_STALLED`，避免静默漏数；
  - `check`：行数与度量合计双口径，偏差写入 `message`；
  - `removeForDataset`：数据集删除 / 切回 `DIRECT` 时清理任务与宽表。
- **取数路由** `BiQueryRouter`：`DIRECT` 走业务库只读连接池并解密口令；`EXTRACT` 走自有宽表。
  图表预览、已发布渲染、开放 API 取数、数据集预览四条链路统一走路由，避免某条链路漏改后
  「口径看着对、其实还在打业务库」。
- **编译层** `BiChartQueryCompiler`：`EXTRACT` 数据集的派生表改为 `SELECT * FROM \`宽表\``；
  宽表名非法直接以 `43082` 拒绝。
- **大屏快照**：发布快照的 `datasets` 节点新增 `sourceMode` / `extractTable`，旧快照缺字段时
  按 `DIRECT` 处理（快照语义不变）。
- **错误码**：扩展 43076–43084（任务不存在/已存在、非抽取数据集、水位字段非法、字段非法、
  运行失败、宽表名非法、水位未推进、对账偏差）。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- **抽取任务页** `pages/ExtractPage.tsx`：任务列表（数据集、模式、水位、当前水位、宽表、最近结果）、
  新建/编辑（数据集、模式、水位字段、批量、调度表达式、启停、说明）、运行、对账、
  运行记录与对账记录双 Tab、删除确认。
- **数据集页** `pages/DatasetPage.tsx`：新增「取数模式」列与表单项；`EXTRACT` 时展示水位字段输入，
  编辑已有抽取数据集时回填任务的水位字段，避免误切为全量覆盖。
- **接口层** `api/bi.ts`：抽取任务 8 个方法与 `SourceMode` / `ExtractMode` / 任务/运行/对账类型。
- **导航** `App.tsx`：新增「抽取任务」与 `/bi/extract` 深链。

### auth（`whale-service-auth-starter`）

- `V63__bi_extract_menu_permission.sql`：新增权限 2475（`sys:bi:extract:list`，GET `/bi/v1/extract*`），
  授权 `bi_admin` / `bi_developer`，平台与存量租户下发 `/bi/extract` 菜单（`visible=1`）。

## 三、真实环境联调（MySQL 8.0.45 + Memurai/Redis 6379）

本地 `whale-bi`（9013）按真实链路执行 `bi-m5-smoke.ps1`，**49 项断言全部 PASS**：

1. 建 `EXTRACT` 数据集（源视图带 `updated_at`）：自动生成宽表名、自动创建 `INCREMENT` 任务、宽表建表成功；
2. 首次运行：写入 3 行（仅当前租户），水位推进到 `2026-02-10 08:00:00`，合计 450；
   对账行数 3/3、合计一致；
3. 源库新增 1 行后运行：重读边界行 + 新行共 2 行，宽表 4 行且无重复，水位推进到 `2026-03-01 08:00:00`；
4. 立即重跑：宽表仍 4 行（幂等），运行记录 3 条、对账记录 2 条；
5. 数据集预览走宽表：返回 4 行（不再打业务库）；
6. `FULL` 模式数据集：连跑两次均为 4 行且无重复，对账一致；
7. 鉴权：仅带数据集权限访问 `/bi/v1/extract` 返回 403；
8. 生命周期：数据集切回 `DIRECT` 后任务与宽表均删除；删除数据集同样级联删除任务与宽表；
9. 二次切换：`EXTRACT → DIRECT → EXTRACT → DIRECT` 两轮后仍能正常重建任务并运行
   （任务物理删除，绕开 `uk_bi_extract_task(tenant_id, dataset_id, deleted)` 的软删累积撞键）；
10. 清理：测试数据集、运行/对账记录、宽表与源库新增行全部清理。

> 联调注意：清理脚本里 `LIKE 'bi_ext_%'` 会把 `bi_extract_task` 也匹配进去（`_` 是通配符），
> 已改为 `REGEXP '^bi_ext_[0-9]'`；这是脚本问题，不影响服务端行为。

## 四、验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -o -q -pl :whale-bi -am test` | 69 个测试全绿（新增 15：命名/类型 6、抽取用例 7、编译 2），Checkstyle 0 违规 |
| `pnpm --filter whale-bi lint` | 通过，0 error / 0 warning |
| `pnpm --filter whale-bi test` | 52 passed（新增 4） |
| `pnpm --filter whale-bi build` | 通过 |
| `check-api-path-drift.py` | PASS（1769 处前端调用全部命中后端端点，跳过 32 处模板） |
| `check-frontend-perm-mapping.py` | 通过 1042 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS（7501 个文件无违规） |
| `check-permission-id-ranges.ps1` | PASS（最大权限 ID 2475） |
| `check-redis-connection-binding.py` | PASS（11 个使用方，10 处编排校验通过） |
| `check-multi-ctor-beans.py` / `check-yaml-duplicate-keys.py` | PASS |
| M5a 端到端联调脚本 | 49 项断言全 PASS（见 §三） |

## 五、已知边界与待做项

1. **调度未接入**：`cron` 与 `status` 已落库，但 M5a 只支持手动运行；定时调度放到 M5b，
   届时由 `whale-job` 触发（触发方式已预留 `CRON`，运行记录会区分）。
2. **预聚合与订阅推送未做**：M5b 范围，按方案 §12 继续。
3. **边界行会重读一次**：增量口径为 `>= last_watermark`，每次运行会重读上一批最大水位所在行；
   这是幂等与「同水位多行」不漏数的取舍，代价是每批多写 1 行左右。
4. **同水位超批量会失败**：整批停在同一水位且达到 `batch_size` 时返回 `EXTRACT_WATERMARK_STALLED`，
   需要调大批量或换更细粒度水位字段；这是显式失败，不是静默漏数。
5. **宽表结构变化即重置水位**：数据集 SQL 的列集合变化会触发宽表重建并清空 `last_watermark`，
   需要重新执行一次抽取；重建会丢弃历史抽取数据（宽表是派生数据，不承载业务主数据）。
6. **建表 DDL 会隐式提交**：`ensureTable` 在数据集保存事务内执行 DDL，MySQL 会隐式提交当前事务；
   字段名与水位字段已在落库前校验，正常路径不会留下半成品数据集。
7. **对账只比一个度量**：取数据集内第一个数值型 `MEASURE` 字段做合计；多度量或加权口径的
   精细对账留给 M5b 与业务侧口径约定。
8. **宽表无主键**：仅建租户与水位索引，按窗口删除保证幂等；后续如需行级更新（非追加型源表）
   需引入业务主键与 upsert 策略。
9. **任务物理删除、运行与对账日志保留**：任务与数据集是一对一（`uk_bi_extract_task` 含 `deleted`），
   逻辑删除会在第二次重建任务时撞唯一键，因此任务走物理删除；`bi_extract_run` /
   `bi_extract_check` 是仅追加的历史日志，不随任务删除，任务删除后不再展示。
