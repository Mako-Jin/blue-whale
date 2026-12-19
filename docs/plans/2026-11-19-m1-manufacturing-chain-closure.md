# M1 制造链闭环执行计划（P0）

> 立项：2026-11-19 ｜ 依据：[bluewhale-blueprint-2026Q4.md](bluewhale-blueprint-2026Q4.md) §六 M1、[roadmap.md](roadmap.md) Phase 15
> 执行原则：文档先行 → 编码 → 单测/构建 → 精确暂存 → 提交推送。

## 一、验收口径（蓝图原文）

- [ ] 销售订单（鲸客 CRM）→ 生产订单（鲸造 MES）→ 排产报工 → 质检 → 入库（鲸营 ERP）→ 3D 看板（鲸城）
- [ ] 5 个环节全在系统内完成，全程只点页面，不碰 SQL
- [ ] 一张订单从下达到入库，状态机每步有留痕（谁、何时、改了什么）
- [ ] 3D 看板数量 == 数据库数量（对账脚本可验证）
- [ ] 压测基线：权限判定 P95 / 订单列表分页 P95 / 并发报工 3 组数据写进文档
- [ ] 一条链 ≥3 个自动化冒烟用例进 CI

## 二、现状盘点（2026-11-19 代码核对）

| 环节 | 现状 | 证据 | 缺口 |
|---|---|---|---|
| CRM 销售订单 | 已实现：建单/提交审批/outbox 下发 ERP，`crmOrderNo` 幂等 | `whale-crm/.../commerce/domain/model/SalesOrder.java`、`.../infrastructure/client/ErpOrderInternalClient.java` | 无 |
| ERP 销售订单 | 已实现：`/erp/scm/sales-order` 内网接入 + 台账 | `whale-erp/.../scm/interfaces/controller/SalesOrderController.java` | 无 |
| ERP 生产订单 | 已实现：建单/下达/领料/完工入库/结案/取消，下达后事件下发 MES | `whale-erp/.../mfg/interfaces/controller/ProductionOrderController.java`、`.../MesIntegrationAppServiceImpl.java` | **建单无来源销售订单字段/转单入口**，"订单从哪里来"不可追溯 |
| ERP→MES 下发 | 已实现：`MesWorkOrderGateway` → `POST /mes/internal/work-order`，`erpOrderNo` 幂等 | `whale-erp/.../mfg/infrastructure/client/MesWorkOrderGatewayImpl.java`、`whale-mes/.../dispatch/controller/MesInternalWorkOrderController.java` | 无 |
| MES 派工/报工 | 已实现：拆分派工、开工/暂停/恢复/完工/报废、扫码报工、在制品 | `MesDispatchController`、`MesExecutionController` | 无 |
| MES 质检 | 已实现：首件/IPQC 检验任务、结果录入、判定、首件门禁 | `MesInspectionController` | 无 |
| MES 完工→ERP | 已实现：outbox → `POST /erp/internal/production-order/{no}/completion` → `complete()` 入库并生成凭证 | `whale-mes/.../common/outbox/MesOutboxDispatcher.java`、`MesIntegrationAppServiceImpl#handleCompletion` | 无 |
| 3D 看板 | **静态布景**：城市坐标/建筑写死在 `city-layout.json`，3D 页面只渲测试立方体 | `whale-frontend/platform-apps/whale-world/src/world/city-layout.json`、`whale-scene/src/pages/Scene3DPage.tsx` | **无真实数量数据源** |
| 对账 | ERP 侧有 MES 对账页/明细（已完工数量 vs MES 累计） | `whale-erp/.../mfg/interfaces/controller/MesReconcileController.java` | 缺「3D 看板数量 vs 库存/产量」对账脚本 |
| 链上冒烟 | 无跨 CRM→ERP→MES 的自动化用例 | `scripts/smoke/` 仅有单服务冒烟 | 缺 3 条链上冒烟 + CI 接入 |
| 压测基线 | 无 | - | 三组数据缺失 |

**结论**：后端主链路已具备，P0 的真实缺口集中在「转单可追溯」「3D 看板真实数据 + 对账」「链上冒烟与压测」。

## 三、里程碑

### M-A 转单可追溯（后端 + 前端）
1. `mfg_production_order` 增加来源单据字段（`source_type` / `source_order_no` / `source_order_id`），迁移脚本幂等。
2. 新增 `POST /erp/mfg/production/from-sales-order/{salesOrderId}`：按销售订单行生成生产订单（一行一单或合并，取已确认数量），校验销售订单状态与重复转单。
3. ERP 生产订单列表/详情展示来源单号；销售订单页增加「转生产」入口（权限 `sys:erp:production:add`）。
4. 单测：转单幂等、状态校验、数量校验、权限。

### M-B 链上冒烟（3 条进 CI）
1. `crm-order-to-erp`：CRM 建单→审批通过→ERP 销售订单落地（幂等重推）。
2. `erp-to-mes-to-erp`：ERP 生产订单下达→MES 收单→报工完工→ERP 完工入库数量一致。
3. `chain-status-audit`：全链状态与 `audit_log`/回调流水留痕可查。
4. 接入现有 smoke 目录与 CI workflow（无中间件时跳过并显式标注）。

### M-C 3D 看板真实数据 + 对账
1. 后端新增聚合接口（scene 或 ERP）：按仓库/物料/生产订单返回实时数量，内网 token + 权限双控。
2. 3D 场景从接口取数并渲染数量标签，接口不可用时显式降级提示（不得静默显示假数据）。
3. `scripts/verify/chain-reconcile.ps1`：3D 接口数量 vs ERP 库存/完工数量，差异非零即失败。

### M-D 压测基线
1. 权限判定 P95、订单列表分页 P95、并发报工三组脚本与结果写进 `docs/ops/`。

## 四、约束与风险

- 网关不剥前缀，新增接口路径必须以服务名开头（`/erp/...`、`/mes/...`）。
- 内网接口必须挂 `X-Internal-Token`，网关 `internal-deny` 不放行。
- 迁移脚本幂等，按版本号数值升序。
- 3D 真实数据依赖 ERP/MES 内网可达；不可达时接口明确返回降级标识，而不是返回 0。
- 压测需本机中间件与多服务起服，环境不满足时先落脚本与口径，数据后补并标注。

## 五、执行记录

### 2026-11-19 立项

- 完成代码级现状盘点；按 M-A → M-B → M-C → M-D 顺序推进。

### 2026-11-19 M-A 完成（销售订单 → 生产订单可追溯）

- **需求项**：生产订单能记录来源销售订单与行号；同一销售订单行只能转一张生产订单；转单入口在页面完成，不碰 SQL。
- **完成项**：
  - 迁移 `V19__mfg_production_source.sql`：`erp_mfg_production_order` 新增 `source_type/source_order_id/source_order_no/source_line_no` 与唯一键。
  - 领域/实体/视图/仓储全链路补齐来源字段，新增 `findBySource`。
  - 新增接口 `POST /erp/mfg/production/from-sales-order/{salesOrderId}/lines/{lineNo}`：校验销售订单状态（仅已审核/部分发货）、行存在、重复转单；产出物料与数量取自订单行；写审计。
  - 前端销售订单页新增「转生产」弹窗（订单行、领/完工仓、计划日期、用料），生产订单列表新增「来源单号」列。
- **验证**：ERP 模块 `mvn -o test` 524 用例全通过 + BUILD SUCCESS；前端 `pnpm lint` 0 告警、`vitest` 15 用例通过。
- **待做项**：M-B 链上冒烟、M-C 3D 看板真实数据与对账、M-D 压测基线。
- **已修正问题项**：无。

### 2026-11-19 M-B 完成（3 条链上冒烟进 CI）

- **需求项**：一条链至少 3 个自动化冒烟用例，覆盖 CRM 下单 → ERP 落地、ERP → MES → ERP 完工入库、全链状态与留痕；接入 CI 且环境缺失时显式标注而不是静默通过。
- **完成项**：
  - `scripts/smoke/lib/common.ps1` 新增 `Wait-SmokeUntil`（异步轮询）、`Skip-Smoke`（显式跳过并写 Step Summary）、链路状态文件读写三个工具。
  - 新增 `scripts/smoke/bw-chain-1-crm-to-erp.ps1`：自动准备 ERP 仓库/物料/客户 → CRM 建单 → 提交审批 → workflow 逐级通过 → 等审批对账回填 APPROVED → 等 outbox 下发 → 核对 ERP 销售订单 `crmOrderNo`/物料/数量 → 重推幂等。
  - 新增 `scripts/smoke/bw-chain-2-erp-mes-erp.ps1`：准备物料/库存 → ERP 建生产订单 → 下达（自动下发 MES）→ 领料 → MES 拆分/派工/开工/报工 → 质检（IPQC 计划/任务/结果/判定）→ 完工 → 等完工回传 ERP → 核对完工数量与产成品库存余额。
  - 新增 `scripts/smoke/bw-chain-3-status-audit.ps1`：读取状态文件，核对 CRM 状态机时间戳顺序、ERP 生产订单 COMPLETED、MES 工单 COMPLETED，并按 `whale-crm / whale-erp / whale-mes` 模块在 `/audit/log/page` 校验关键操作与操作人留痕。
  - 新增 `.github/workflows/chain-smoke.yml`：`workflow_dispatch` 或 `vars.CHAIN_SMOKE_ENABLED=true` 触发；Preflight 检查网关地址与 `SMOKE_PASSWORD`，缺失时写 `SKIP` 到 Step Summary 并跳过，其余情况失败即红。
- **环境前置**：CRM `WHALE_CRM_ORDER_DEFINITION_ID` 与 `WHALE_CRM_ERP_ENABLED=true`；MES `WHALE_MES_OUTBOX_ENABLED=true` 且 `WHALE_ERP_URL` 可达；各服务审计转发开启、whale-audit 在线。
- **验证**：四个 PowerShell 文件通过 `Parser::ParseFile` 语法校验；CI 需在具备完整环境的网关地址上手动触发（本机当前未同时起服全部服务）。
- **待做项**：M-C 3D 看板真实数据与对账、M-D 压测基线；链路冒烟在真实环境首次跑通后回填结果。
- **已修正问题项**：无。

### 2026-11-19 M-C 完成（3D 看板真实数据 + 对账脚本）

- **需求项**：3D 看板数量必须来自数据库并可对账；数据源不可用时显式降级，不得显示假数据。
- **完成项**：
  - ERP 新增内网只读接口 `GET /erp/internal/mfg/board`（`MfgBoardAppService`）：直接复用生产订单与库存余额查询，返回订单计划/完工数量、状态、MES 工单号与仓库库存数量。
  - whale-scene 新增 `GET /scene/board/manufacturing`（登录即可）：
    `ErpManufacturingBoardClient` 按内网令牌 + `X-Tenant-Id` 取数；网络/业务码/解析失败统一返回 `degraded=true` + 原因，
    不补 0、不返回假数量。
  - 3D 页面改造：柱体高度按生产订单完工占比渲染（颜色区分终态），下方表格展示订单与库存实时数量；
    降级时展示告警与空态，不渲染柱体。
  - 新增 `scripts/verify/chain-reconcile.ps1`：看板逐张订单比对 ERP 计划/完工数量与状态、逐条比对库存余额，
    任一不一致或看板降级即退出码 1。
  - compose 注入 `WHALE_SCENE_ERP_BASE_URL=http://bw-erp:9001`。
- **验证**：ERP + scene 模块 `mvn -o -q -pl ... -am -DskipTests compile` 通过；whale-scene `tsc -b` 与 `eslint --max-warnings 0` 通过；
  对账脚本通过 PowerShell 语法校验，需在完整环境执行。
- **待做项**：M-D 压测基线；对账脚本在真实环境首次执行后回填结果。
- **已修正问题项**：无。

### 2026-11-19 M-D 完成（三组压测脚本与基线口径）

- **需求项**：权限判定 P95、订单列表分页 P95、并发报工三组数据写进文档。
- **完成项**：
  - 新增 `scripts/perf/lib/perf.ps1`：统一延迟采样与 nearest-rank P50/P95/P99，失败样本不进入延迟统计。
  - `scripts/perf/perm-decision.ps1`：带 `@RequirePermission` 的 ERP 读接口，默认 200 次、10 次预热，输出 Markdown 行。
  - `scripts/perf/order-paging.ps1`：销售订单分页 10/50/100 条、页码 1~5 轮转，各 100 次。
  - `scripts/perf/report-concurrent.ps1`：同一已派工任务按并发 1/5/20、每并发 20 次调用报工接口；未提供任务 ID 时显式跳过。
  - 新增 `docs/ops/m1-perf-baseline.md`：三组口径、前置、执行步骤与结果表（数据待完整环境回填，明确标注，不填假数）。
- **验证**：四个脚本通过 PowerShell 语法校验；本机未同时起服全部服务，基线数据按文档流程在目标环境执行后回填。
- **待做项**：在完整环境执行三组压测并回填 `docs/ops/m1-perf-baseline.md`；链路冒烟与对账脚本首次真实执行回填。
- **已修正问题项**：无。

### 2026-11-19 M-C 加固（单测 + 脚本契约核对）

- **需求项**：M-C 新增的看板聚合与降级逻辑需要单测锁定；链上冒烟脚本的接口路径必须与后端实际契约一致，避免首次真实执行才发现 404。
- **完成项**：
  - `MfgBoardAppServiceImplTest`（3 项）：订单/库存字段逐项映射、默认上限 50、超上限收敛 200、非正数回落 50、空数据返回空列表而非 null。
  - `SceneBoardAppServiceImplTest`（3 项）：端口有数据时透传并清除降级标识；端口返回 empty 时 `degraded=true` 且不返回任何数量；上限收敛 200/50。
  - 静态核对 CRM / ERP / MES / workflow / audit 控制器与请求 DTO，修正 chain-1 中 4 处 workflow 路径：补 `/v1` 版本段
    （`/workflow/v1/definition/page`、`/workflow/v1/task/page`、`/workflow/v1/task/{id}/approve`、`/workflow/v1/instance/{id}`）。
  - 核对结论：CRM 建单/提交/重试、ERP 销售订单/生产订单/领料/库存调整/余额分页、MES 工单/拆分/派工/开工/报工/完工、
    audit 分页与字段均与脚本一致；对账脚本两个看板接口与 ERP 分页排序口径一致。
- **验证**：
  - ERP `mvn -o test -Dtest=MfgBoardAppServiceImplTest` → 3 项零失败；scene 同法 → 3 项零失败。
  - 四个 PowerShell 脚本（chain-1/2/3 + chain-reconcile）通过 `Parser::ParseFile` 语法校验。
- **待做项**：链路冒烟、对账、压测仍需在完整环境执行并回填数据。
- **已修正问题项**：chain-1 workflow 路径缺少 `/v1` 版本段（真实服务映射为 `/workflow/v{version}/...`），已补齐。

### 2026-11-19 M-B 加固（质检环节纳入链上冒烟）

- **需求项**：蓝图五环节含「质检」，原 chain-2 只覆盖报工与完工入库，质检仅靠页面手工验证，自动化缺口明显。
- **完成项**：
  - `bw-chain-2-erp-mes-erp.ps1` 在报工与完工之间新增 IPQC 质检：创建检验计划（1 个检验项）→ 创建检验任务
    （关联工单/工序任务）→ 录入 OK 结果 → 判定合格并断言 `PASSED`。
  - `bw-chain-3-status-audit.ps1` 的 MES 留痕期望补充「MES 检验计划保存 / 检验任务创建 / 检验结果录入 / 检验判定」。
- **验证**：两个脚本通过 `Parser::ParseFile` 语法校验；接口路径与字段按 `MesInspectionPlanController`、
  `MesInspectionController` 及四个 DTO 逐项核对。
- **待做项**：需在完整环境首次执行确认检验计划自动编号与判定结果。
- **已修正问题项**：无。

### 2026-11-19 真实环境首次全量执行（M1 闭环验证）

- **需求项**：在完整环境实际跑通三条链上冒烟、3D 看板对账与三组压测，回填真实数据。
- **环境**：按当前源码重建 `erp / mes / crm / workflow / scene` 镜像并重建容器（原镜像停留在 11-08/11-09，
  不含 M-A 转单、M-C 看板与 workflow `/v1` 契约）；scene 以 `aiot` profile 启动。
- **验证结果**：
  - `bw-chain-1-crm-to-erp.ps1` → PASSED：CRM 建单 → workflow 审批 → 回填 APPROVED → outbox 下发 ERP，
    `SO-20261119-0002` 的 `crmOrderNo`、物料、数量一致。
  - `bw-chain-2-erp-mes-erp.ps1` → PASSED：ERP 建单/下达/领料 → MES 拆分/派工/开工/报工/IPQC/判定/完工
    → 完工回传 ERP，完工数量 10 == 计划 10，产成品库存余额 10。
  - `bw-chain-3-status-audit.ps1` → PASSED：CRM 状态机时间戳顺序、ERP 生产订单与 MES 工单终态、
    `whale-crm / whale-erp / whale-mes` 关键操作留痕（含操作人与对象类型）。
  - `chain-reconcile.ps1` → PASSED：看板 4 张生产订单、6 条库存余额与 ERP 逐项一致，`degraded=false`。
  - 压测结果已回填 [m1-perf-baseline.md](../ops/m1-perf-baseline.md)：权限判定 P95 108.6ms；
    分页 P95 80.6/93.3/79.3ms；并发报工 P95 125.4/401.4/739.9ms（并发档失败均为乐观锁冲突 400）。
- **待做项**：
  - CI 在完整环境 Runner 上触发 `chain-smoke.yml`。
- **已修正问题项**：
  - ~~网关 3000ms 熔断阈值对审计冷查询（约 4.1s）偏紧~~ → 2026-11-26 已改为按路由覆盖超时，见文末「网关熔断超时按路由覆盖」；
  - ~~并发报工的冲突重试策略（同任务并发 20 档成功率约 26%）~~ → 2026-11-26 已从根上消除冲突，见下条；
  - 脚本重复 UTF-8 BOM 导致 PS 5.1 解析失败；
  - 登录路径修正为 `/auth/v1/login`（旧 `/auth/login` 返回 401）；
  - `param` 默认值中的 `$(if ...)` 改为函数体解析；
  - `Invoke-SmokeApi` 显式 UTF-8 解码，修复中文断言乱码；
  - compose 为 auth/erp/crm/mes/workflow 注入审计转发开关与 `http://bw-audit:9101`。

### 2026-11-26 并发报工冲突消除（不靠重试）

- **需求项**：同一任务多人多终端并发报工不再大面积报「任务已被其他用户修改」，数量口径（累计报工 ≤ 已派工）必须依旧成立。
- **原方案的问题**：`report()` 是「读任务 → 内存累加 → `updateById`」，走 `@Version` 乐观锁。并发下除一个事务外全部失败，压测并发 20 档成功率仅 26%，且失败与「用户操作错误」无法区分。
- **定调**：不做服务端盲目重试（重试风暴只会把行锁排队放大），直接把冲突从根上消除——数量改库内原子累加：
  - `MesWorkOrderTaskMapper#accumulateReport`：`reported/qualified/defect` 增量自增、`version + 1`，并把两条业务约束下沉到同一条 SQL 的 `WHERE`：`status IN ('IN_PROGRESS','PAUSED')`、`reported_quantity + ? <= dispatched_quantity`。返回 0 行即代表约束未通过，不再有「先查后改」的空档。
  - `MesExecutionServiceImpl#report`：先做数量口径与不良明细校验，再原子累加；累加被拒时回读任务区分「超派工 / 状态已变 / 其他冲突」，用户看到的仍是可解释的业务提示。
  - 在制品快照：首次报工的并发插入会撞 `uk_mes_ex_wip_task`，把已成功的报工一起回滚。改为唯一键冲突时退化为按已有行更新——快照是派生数据，不该成为报工的单点。
- **验证**：
  - 单测 17 项（新增 5 项：库内累加、被拒后超派工/状态/兜底三种归因、快照冲突退化更新），whale-mes 全模块 163 项通过 + checkstyle 0。
  - 负向验证两次：①去掉「累加返回 0 就报错」→ 3 项断言精确报红 rc=1；②去掉快照唯一键兜底 → 冲突用例报红 rc=1；均 cp 备份回拷还原后复跑全绿。
  - 真实 MySQL 8 语义验证（临时库建同名结构，验完即删）：`90+10<=100` → 影响 1 行；再来一次 `100+10>100` → 0 行；`DISPATCHED` 状态 → 0 行；行值 `100/9/1/version=2` 与预期一致。
  - 并发 A/B（20 并发 × 20 次、每次 1 件、已派工 400）：旧「读-改-写 + 乐观锁」成功 22/400（5.5%），新原子累加 400/400（100%）。SQL 层探针，**不替代 HTTP 全链路压测**。
- ~~**待做项**：在完整环境用 `scripts/perf/report-concurrent.ps1` 复测并发档并回填 [m1-perf-baseline.md](../ops/m1-perf-baseline.md)（旧数据 48%/26% 是修复前口径，保留作对照）。~~ → **2026-12-19 已完成**：新建 700 件已派工任务（`scripts/perf/prepare-report-task.ps1`）跑并发 1/5/20 三档，**520/520 全成功、0 失败**（库内 `mes_ex_production_report` 520 行 / 累计 520 件），P95 **63.5 / 166.3 / 739.5ms**；顺带修脚本两处缺陷——报工路径缺 `/v1`（旧路径 0/520 全 404「资源不存在」）、前置容量按最大档 400 而非各档之和 520（500 件任务产生 22 个假失败）。
- **已修正问题项**：同上条（并发报工成功率）。

### 2026-11-26 网关熔断超时按路由覆盖（审计冷查询）

- **需求项**：审计查询在冷态（约 4.1s）不再被 3000ms 全局熔断超时判成失败，进而误熔断整条审计路由。
- **取舍**：不采用「启动预热」。预热要往审计库打合成查询，命中率取决于数据量与缓冲池，无法证明「已经热了」，还把冷启动复杂度转移到启动流程；改为**按路由覆盖超时**，显式、可审、有界。
- **实现**：
  - `CircuitBreakerProperties#routeTimeoutMillis`（`whale.gateway.circuit-breaker.route-timeout-millis`，键为路由 id）+ `resolveTimeoutMillis(routeId)`：路由级优先，未配置回落全局；覆盖值为 `null`/非正数视为误配回落全局（否则一次 `0` 的笔误会让该路由所有调用立即超时，被熔断放大成整路由不可用）；返回值恒 ≥ 1ms。
  - `CircuitBreakerGlobalFilter` 的超时从 `getTimeoutMillis()` 改为 `resolveTimeoutMillis(routeId)`。
  - `application.yml`：`whale-ops-audit: 8000`（实测冷态 4.1s 的 2 倍余量，可用 `WHALE_GATEWAY_CIRCUIT_BREAKER_AUDIT_TIMEOUT_MILLIS` 覆盖）；其余路由仍 3000ms。
- **验证**：
  - 单测 19 项（新增 3 项：路由级放宽后 150ms 调用在全局 40ms 下放行、路由级收紧后 503、未覆盖路由仍用全局值；配置侧新增覆盖值非法回落用例），whale-service-gateway 全模块 221 项通过 + checkstyle 0。
  - 真实 `application.yml` 绑定校验（临时测试跑完即删）：`timeoutMillis=3000`、`routeTimeoutMillis={whale-ops-audit=8000}`、`resolve(whale-ops-audit)=8000`、`resolve(whale-service-auth)=3000`。
  - 负向验证两次：①过滤器退回全局超时 → `shouldUseRouteTimeoutOverrideWhenSlowerThanGlobal` 报红（expected null, got 503）；②去掉非正数保护 → `shouldFallbackWhenRouteTimeoutIsInvalid` 报红；均 cp 备份回拷还原后复跑全绿。
- **待做项**：完整环境下用 `bw-gateway-circuit-breaker-smoke.ps1` 复跑一次，确认审计路由在服务不可用时仍能按连接失败快速 503（与超时阈值无关）。
- **已修正问题项**：同上（M1 遗留①）。
