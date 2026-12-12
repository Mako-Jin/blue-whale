# BI M6a 行级范围（SELF/DEPT）交付记录

> 日期：2026-12-12
> 范围：补齐 M4 遗留的「数据集行级范围」能力：保存期契约、查询期注入、前端配置与真实链路验证。
> 结论：**SELF/DEPT 已交付**；无登录身份、auth 不可用、粒度无法映射的场景一律失败关闭，不放行全量。

## 一、契约

### 1.1 数据集声明

| 字段 | 取值 | 说明 |
| --- | --- | --- |
| `scope_type` | `TENANT`（默认）/ `ALL` / `SELF` / `DEPT` | `CUSTOM` 需要映射表，本期继续失败关闭 |
| `scope_column` | 合法标识符 | `SELF` 填用户 ID 列，`DEPT` 填部门 ID 列；**必须是 SQL 结果列** |

保存/刷新字段时校验：`SELF/DEPT` 缺列返回 `43105`，非法标识符返回 `43106`，结果列不含该列返回 `43107`；
`TENANT/ALL` 强制清空 `scope_column`，避免旧配置被后续查询误用。实现见
`whale-backend/whale-services/whale-bi/src/main/java/com/bluewhale/bi/domain/scope/BiScopeRules.java`。

### 1.2 查询期组合口径

| 数据集范围 | 用户 auth 范围 | 注入条件 |
| --- | --- | --- |
| `TENANT` / `ALL` | 不查询 auth | 仅租户条件 |
| `SELF` | 不查询 auth | `${scope_column} = 当前用户ID` |
| `DEPT` | `ALL` | 仅租户条件 |
| `DEPT` | `DEPT` | `${scope_column} IN (本人部门)` |
| `DEPT` | `DEPT_AND_CHILD` | `${scope_column} IN (本部门 + 下级)` |
| `DEPT` | `SELF` / 无部门归属 | `1 = 0`（粒度无法收窄，恒假） |
| 任意行级 | 无登录身份（定时/开放 API/匿名嵌入） | 拒绝，错误码 `43109` |
| 任意行级 | auth 不可用 / 响应串号 | 拒绝，错误码 `43108` |

绑定顺序固定为「租户参数 → 范围参数 → 图表过滤参数」，由
`BiScopeFilter` 与 `BiChartQueryCompiler` 共同保证，避免参数错位把部门 ID 当租户查。

## 二、后端实现

- 领域模型：`domain/scope/BiUserScope`（层级与部门集合归一化）、`BiScopeFilter`（SQL 片段 + 绑定值 + 缓存摘要）、
  `BiScopeRules`（保存期契约）、`BiScopeResolver`（解析端口）。
- 解析实现：`infrastructure/scope/AuthBiScopeResolver` 调用 auth 内网
  `/user/v1/internal/{id}/data-scope`，成功结果按 `whale.bi.scope.cache-ttl-seconds`（默认 300s）缓存，
  失败做 `failure-cache-ttl-seconds`（默认 30s）负缓存；未知层级按 `SELF` 处理。
  服务地址优先取 `whale.bi.scope.auth-base-url`，留空走 Nacos 服务发现。
- 组合入口：`application/support/BiScopeSupport`，统一把「数据集声明 × 用户范围」转成条件。
- 取数链路：
  - 数据集预览：`BiDatasetServiceImpl#preview` → `BiQueryRouter#preview(..., BiScopeFilter)`（含 EXTRACT 宽表分支）；
  - 图表预览与大屏组件：`BiChartServiceImpl#previewData(id, userId)`、
    `BiDashboardServiceImpl` 渲染组件；大屏渲染缓存键加入范围摘要，避免不同用户共用缓存；
  - 导出：数据集导出与图表导出均按发起人收窄；
  - 开放 API：无登录身份，行级范围数据集直接返回 `OPEN_API_SCOPE_FORBIDDEN`；
  - 预聚合：行级范围数据集禁止创建/更新，命中判定也不改读汇总表（汇总会抹掉范围列）；
  - 订阅：定时推送没有登录身份，行级范围数据集按 `43109` 失败并留痕，不静默发全量。
- 审计：`bi_query_log.scope_digest` 改为对「范围类型 + 租户 + 范围摘要」取 SHA-256，
  同一租户不同用户/部门条件的摘要是不同的，可回溯到行级范围。
- 错误码新增：`43105`–`43110`（详见 `BiErrorCode`）。

## 三、前端

- `ScopeType` 扩为 `TENANT | ALL | SELF | DEPT`，数据集类型增加 `scopeColumn`；
- 数据集页：范围下拉增加「仅本人 / 按部门」，选择后出现「范围列」输入并做必填校验，
  `TENANT/ALL` 提交时自动省略范围列；
- 文案：`messages.ts` 新增 `dtScopeSelf`、`dtScopeDept`、`dtFormScopeColumn`、`dtFormScopeColumnHint`。

## 四、验证

### 4.1 自动化

| 项 | 结果 |
| --- | --- |
| `mvn -o -pl :whale-bi test` | 123 个用例 / 20 个测试类，0 失败 0 错误 |
| 新增单测 | 范围条件渲染与参数顺序、范围契约、组合口径、auth 响应解析 |
| 前端 `pnpm --filter whale-bi lint/test/build` | 全部通过 |
| 门禁 | API 漂移、前端权限映射、qiankun、长 ID、JSON 长 ID、Redis 绑定、YAML 重复键、多构造器 Bean、权限号段、文档一致性全部 PASS |

### 4.2 真实链路（本地 MySQL + 真实 whale-service-file + auth HTTP 桩）

测试视图：`bluewhale_bi_smoke.v_bi_scope_demo`（3 行：用户 1/部门 11、用户 2/部门 11、用户 3/部门 12）。
auth 使用本地 HTTP 桩（`18081`）返回：用户 1 = `DEPT`（部门 11）、用户 2 = `SELF`、用户 3 = `ALL`；
桩校验内网令牌与租户头，20 项断言全部 PASS：

- 保存期：未知范围列 `43107`、缺范围列 `43105`、`TENANT` 清空范围列；
- 数据集预览：SELF 用户只看到本人行；DEPT 用户看到 2 行；SELF 用户查 DEPT 数据集 0 行；
  ALL 用户 3 行；TENANT 数据集不受影响；
- 图表预览：DEPT 用户 2 行 / 合计 300，ALL 用户 3 行 / 合计 600；
- 导出：任务 `SUCCESS`、`row_count=2`、CSV 表头 + 2 行、保留 UTF-8 BOM；
- 审计：同一数据集出现 2 种范围摘要（部门条件 / 无范围），行数可回溯；
- auth 桩日志确认收到 `X-Internal-Token` 与 `X-Tenant-Id`。

> 本地未启动真实 `whale-service-auth`（未构建/未起库），因此 DEPT 的跨服务解析用同契约 HTTP 桩验证；
> 生产走 Nacos 服务发现或 `whale.bi.scope.auth-base-url`，响应解析（状态码、串号、层级归一化）已由单测覆盖。

## 五、已知边界

1. `CUSTOM` 范围（自定义映射表）未开放，继续返回 `43103`；
2. 订阅推送、开放 API、匿名嵌入对行级范围数据集一律失败关闭，尚未提供「按接收人分别取数」；
3. 数据集预览不写查询审计（沿用 M0 行为），审计以图表/大屏取数为准；
4. EXTRACT 抽取任务仍按租户整表抽取，范围条件只作用于查询侧；范围列需随视图进入宽表；
5. 大屏快照新增 `scopeColumn` 字段，旧快照缺少该字段时按 `TENANT` 处理。
