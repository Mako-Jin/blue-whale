# whale-bi M1 交付记录（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M1：图表引擎（14 个组件、槽位映射、聚合/排序/TOP N、样式面板、图表库页） |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §7 / §12 / §20 |
| 前置 | [2026-12-11-bi-m0-delivery.md](2026-12-11-bi-m0-delivery.md)（commit `713b90ca7`） |
| 结论 | M1 代码与门禁已落地；可进入 M2（大屏编辑器） |

## 一、需求项

1. 图表 CRUD：`/bi/v1/chart/**`，落表 `bi_chart`。
2. 取数接口：`POST /bi/v1/chart/{id}/preview-data`，返回列元数据 + 行数据 + 耗时。
3. 14 个组件注册表：line/bar/stackedBar/pie/donut/scatter/radar/funnel/gauge/heatmap/map/table/metric/progress。
4. 槽位映射：维度进 `GROUP BY`，度量进聚合；排序、方向、TOP N 可配。
5. 样式面板：色板、标题、图例、平滑曲线；样式 JSON 只接受对象。
6. 图表库页 `/bi/chart`：列表、新建/编辑、预览；菜单从隐藏改为可见。
7. 安全：字段白名单、聚合白名单、过滤操作符白名单、参数绑定、租户条件固定注入。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- **领域模型**：`ChartType`（14 类型 + 槽位上下限）、`AggregateType`（6 个聚合）、`ChartSlot` / `ChartMeasure` / `ChartFilter` / `BiChart`。
- **查询编译器** `BiChartQueryCompiler`：
  - 字段键必须命中 `bi_dataset_field`，标识符按 `[A-Za-z_][A-Za-z0-9_]{0,63}` 校验；
  - SQL 模板固定 `SELECT ... FROM (<dataset_sql>) bi_ds WHERE bi_ds.<tenantColumn> = ?`，租户参数排第一位；
  - 聚合函数、过滤操作符、排序方向全部枚举白名单；过滤值全部 `?` 绑定，数字转 `BigDecimal`；
  - 维度/度量数量按图表类型校验；TOP N 1–1000，默认行数上限 500，且不超过 `whale.bi.query.max-rows`；
  - MySQL 用反引号、PostgreSQL/Kingbase 用双引号引用标识符。
- **接口**：图表分页/详情/新建/编辑/删除/`preview-data`；`preview-data` 挂 `sys:bi:chart:manage`。
- **保存链路**：槽位与过滤 JSON 解析 → 白名单校验 → 规范化序列化落库；样式 JSON 必须是对象。
- **引用保护**：数据集删除前检查 `bi_chart` 引用，被引用返回 `43030`。
- **契约补充**：数据集详情接口返回 `fields`，供图表编辑回填字段。
- **错误码**：43020–43031（图表/数据集引用/租户列）。
- **迁移**：`V59__bi_chart_menu_visible.sql` 将 `/bi/chart` 菜单 `visible` 置 1（幂等、覆盖存量租户）。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- **图表注册表** `charts/registry.ts`：14 个类型元数据、聚合白名单、3 套色板、槽位/样式解析。
- **Option 构建** `charts/buildOption.ts`：纯函数覆盖折线/柱状/堆叠/饼/环/散点/雷达/漏斗/仪表/热力/地图回落；
  表格、指标卡、进度排行由 React 组件渲染。
- **ECharts 按需加载** `charts/runtime.ts`：只注册实际使用的图表与组件；`ChartCanvas` 动态 `import`，
  首屏不加载 ECharts；`ResizeObserver` 触发 `resize`，卸载时 `dispose`。
- **图表库页** `pages/ChartPage.tsx`：列表、新建/编辑（数据集 → 字段 → 维度/度量/聚合/排序/TOP N → 样式）、
  取数预览；`map` 明确提示「M1 未内置底图，按区域排行呈现」。
- **导航**：`App.tsx` 增加「图表库」，`/bi/chart` 可直达。
- **依赖**：`echarts@^5.6.0`（仅 whale-bi 子应用）。

### 验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -pl :whale-bi -am test` | BUILD SUCCESS；whale-bi 30 个测试全绿（ArchUnit 4 / 编译器 12 / SQL 守卫 11 / 加密 3）；Checkstyle 0 违规 |
| `pnpm --filter whale-bi lint` | 通过，0 error / 0 warning |
| `pnpm --filter whale-bi test` | 30 passed（API 21 + option 构建 9） |
| `pnpm --filter whale-bi build` | 通过；首屏 `index` gzip 393.75 KB（< 400 KB），ECharts 独立 chunk gzip 204.71 KB 按需加载 |
| `check-api-path-drift.py` | PASS（1724 处前端调用全部命中后端端点） |
| `check-frontend-perm-mapping.py` | 通过 1041 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS |
| `check-discovery-service-names.py` / `check-yaml-duplicate-keys.py` | PASS |
| `check-role-coverage.py` | 缺失 0 |
| `scan-id-ranges.py` | BI 权限 15 个，2460–2474，无撞号 |
| `check-audit-append-only.py` / `check-exception-lists.py` / `check-internal-boundary.py` / `check-seed-coverage.py` | 全部通过 |

## 三、真实库联调（MySQL 8.0.45）

本地 `D:\mysql8` 实例上完成：

1. `bluewhale_bi` 建库并执行 `V1__baseline.sql`，12 张表与 `flyway_schema_history` 全部创建；
2. `bluewhale_auth` 从 V55 迁移到 V59（含 V56/V57/V58/V59），15 个 `sys:bi:*` 权限、4 个角色、7 个菜单、
   2 条网关白名单均落库，`/bi/chart` 菜单 `visible=1`；
3. 用只读账号 `bi_ro`（仅 VIEW SELECT）完成端到端：试连成功 → 建数据源 → 建数据集（4 字段）→
   前 50 行预览 → 建折线图 → `preview-data` 返回 `2026-01=300`、`2026-02=150`；
   视图共 4 行，租户 1 只取到 3 行，证明租户条件真实生效；
4. 反例验证：跨租户访问图表返回 `43020`；槽位字段夹带 `amount; DROP TABLE bi_chart` 返回 `43024`；
   数据集 SQL 多语句返回 `43011`；删除被图表引用的数据集返回 `43030`；
5. 服务启动后 Flyway 校验通过，说明文件校验和与库内记录一致。

联调中修正的两个问题：

| 问题 | 修正 |
| --- | --- |
| `sensitive` 是 MySQL 8.0 保留字，`V1__baseline.sql` 建表失败 | 列名改为 `sensitive_flag`，PO 字段改为 `sensitiveFlag` |
| `BiChartServiceImpl` 注入 `ObjectMapper`，运行时无该 Bean，服务启动失败 | 服务内自持 `new ObjectMapper()`，不依赖外部 Jackson 配置 |

本地联调夹具：`bluewhale_bi_smoke.v_bi_sales_demo` + 只读账号 `bi_ro`（仅用于验证，不进入仓库）。

## 四、待做项

1. **地图底图**：M1 未内置地理数据包，`map` 以横向排行兜底；M2 接入省市 GeoJSON 后切换为真地图。
2. **过滤面板**：后端已支持 `filterJson`（EQ/NE/GT/GE/LT/LE/IN/NOT_IN/LIKE/IS_NULL/IS_NOT_NULL），
   前端编辑面板暂未开放，M2 与大屏联动一起做。
3. **运行配置**：本地已用 `WHALE_BI_SECRET_KEY`、`WHALE_BI_ALLOWED_HOSTS` 启动验证；生产仍需按环境注入，
   并确认 Nacos 注册与网关动态路由。
4. **缓存与审计**：图表取数未接缓存，`bi_query_log` 尚未写入（表已建）。
5. **M2**：`CANVAS` / `GRID` 双布局、拖拽吸附、主题三级覆盖、发布快照与回滚、全屏查看。
