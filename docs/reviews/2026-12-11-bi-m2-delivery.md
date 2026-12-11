# whale-bi M2 交付记录（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M2：大屏编辑器（CANVAS/GRID 双布局、拖拽吸附、层级、锁定、主题、发布版本与回滚、全屏查看） |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §5 / §6 / §7.3 / §12 / §21 |
| 前置 | [2026-12-11-bi-m1-delivery.md](2026-12-11-bi-m1-delivery.md) |
| 结论 | M2 代码与门禁已落地；可进入 M3（分享/嵌入/开放 API） |

## 一、需求项

1. 大屏 CRUD：`/bi/v1/dashboard/**`，落表 `bi_dashboard`。
2. 布局保存：`PUT /bi/v1/dashboard/{id}/save-layout`，服务端归一化 + 行版本 CAS。
3. 发布：`POST /{id}/publish`，把「布局 + 图表 spec + 数据集字段快照」内联进 `bi_dashboard_version`。
4. 版本：`GET /{id}/versions`；回滚 = 复制旧快照**新建版本**，历史版本只增不改。
5. 已发布查看：`GET /published/{code}`、`POST /published/{code}/data`，按快照取数。
6. 双布局：`CANVAS` 设计稿绝对坐标 + 等比缩放；`GRID` 12 栅格。
7. 编辑器：拖拽/缩放/8px 吸附、层级、锁定、组件级样式、主题三级覆盖。
8. 视图：`/bi/dashboard` 列表、`/bi/dashboard/{id}/edit` 三栏编辑器、`/bi/dashboard/{code}/view` 全屏查看。
9. 菜单：`V60__bi_dashboard_menu_visible.sql` 将 `/bi/dashboard` 置为可见。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- **领域与仓储**：`BiDashboard` / `BiDashboardVersion` + 仓储端口/实现，`BiDashboardPo` 标注 `@Version`
  走 MyBatis-Plus 乐观锁；版本表按 `(dashboard_id, version_no)` 唯一。
- **布局校验** `DashboardLayoutSupport`：
  - 组件数 ≤100，ID 唯一且符合 `[A-Za-z0-9_-]{1,64}`；
  - 类型只允许 `chart` / `text`；`chartId` 必须为数字字符串（雪花 ID 以字符串传递，避免 JS 精度丢失）；
  - CANVAS：x/y≥0、宽高≥40、不得超出设计稿；GRID：x 0–11、w 1–12、x+w≤12；
  - 层级 0–9999；`style` 只保留 background/titleColor/borderColor/borderRadius/padding/fontSize/opacity/showTitle，
    颜色只接受十六进制或 rgb/rgba；文本 props 只保留 text/align/fontSize/color，text ≤2000；
  - 归一化后的 JSON 才落库，前端多传的未知字段不会入库。
- **`zIndex` 契约修正**：Jackson 默认把 `getZIndex()` 序列化成 `zindex`，导致前端层级读成 0；
  在字段上显式 `@JsonProperty("zIndex")` 并补单测钉死。
- **发布链路**：校验图表/数据集存在且启用 → 收集字段 → 快照内联（布局 + 图表 spec + 数据集字段）→
  版本号取当前最大 +1 插入 → 草稿置为已发布；并发撞唯一键返回 `43035`。
- **回滚链路**：读取目标版本快照 → 复制为新版本（remark `回滚至 vN`）→ 恢复草稿布局/尺寸/模式 →
  CAS 更新草稿；历史版本不变。
- **已发布渲染**：从快照读图表 spec 与字段快照重新编译 SQL，逐组件执行；单个组件失败只写该组件的
  `error`，不影响其它组件，禁止 0/假数据兜底；返回 `styleJson` 供前端渲染色板/标题。
- **接口**：`/bi/v1/dashboard/**` 共 12 个端点；权限沿用 `sys:bi:dashboard:list/manage/publish`。
- **错误码**：扩展 43032–43038（大屏不存在/编码冲突/布局非法/版本冲突/未发布/版本不存在/引用图表失效）。
- **迁移**：`V60__bi_dashboard_menu_visible.sql`（幂等 UPDATE，覆盖存量租户）。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- **布局模型** `dashboard/layout.ts`：
  - 内置 default/dark/tech/light 四套主题 token（背景/面板/边框/标题/文字/色板）；
  - `parseDashboardLayout` 容错解析、`layoutToJson` 白名单序列化、`clampComponent` 边界收敛、
    `createChartComponent` / `createTextComponent` 默认摆放；
  - 三级覆盖：组件样式 > 主题 token > 系统默认。
- **列表页** `pages/DashboardPage.tsx`：搜索、新建（编码/名称/布局/设计尺寸）、发布（备注）、
  版本抽屉与回滚、复制、删除。
- **编辑器** `pages/DashboardEditorPage.tsx`：
  - 三栏：组件库（主题、图表选择、文本、组件列表）/ 画布 / 样式面板；
  - CANVAS 用 `ResizeObserver` 计算 scale，GRID 按 12 列与 44px 行高换算；
  - 指针事件拖拽与右下角缩放，CANVAS 8px 吸附、GRID 整格移动；锁定组件不可拖拽；
  - 层级/锁定/坐标/尺寸/背景/边框/圆角/内边距/标题显隐/文本属性；保存走 `version` CAS。
- **查看页** `pages/DashboardViewPage.tsx`：只读快照渲染、组件级错误态、60s 自动刷新、全屏布局。
- **导航** `App.tsx`：新增「大屏看板」，支持 `/bi/dashboard/{id}/edit` 与 `/bi/dashboard/{code}/view` 深链；
  编辑器/查看页不渲染侧边栏，返回列表写回 `/bi/dashboard`。
- **样式** `index.css`：`bi-editor-*`、`bi-db-*`、`bi-viewer-*` 命名空间，避免与基座串样式。

## 三、真实库联调（MySQL 8.0.45）

本地 `D:\mysql8` 上按真实链路跑通（夹具：`bluewhale_bi_smoke.v_bi_sales_demo` + 只读账号 `bi_ro`）：

1. 新建数据源 → 新建数据集（4 字段）→ 字段发现 4 个 → 新建柱状图 → `preview-data` 返回 2 行
   （租户 1 的 3 条明细按月份聚合为 2026-01/2026-02，证明租户条件生效）；
2. 新建大屏 → 保存布局（图表 + 文本，含样式/锁定/层级）→ 发布 v1 → 查看快照 → 渲染数据 2 行，
   图表名称来自快照而非实时配置；
3. 再发布 v2 → 回滚到 v1 生成 v3 → 版本列表 `3,2,1`（历史版本未被修改）；
4. 反例：旧版本号保存返回 `43035`；跨租户读取返回 `43032`；非法 chartId 布局返回 `43034`；
5. `V60` 已在本库执行，`/bi/dashboard` 菜单 `visible` 由 0 变 1。

联调中定位并修正的两件事：

| 现象 | 根因 | 处理 |
| --- | --- | --- |
| 数据源池 10s 超时、`total=0` | 本地只读账号为 `caching_sha2_password`，而 JDBC URL 固定 `useSSL=false&allowPublicKeyRetrieval=false` | 本地夹具账号改为 `mysql_native_password`；**生产只读账号须使用 native password 或启用 TLS**，这是安全基线带来的部署约束 |
| 前端层级全部为 0 | Jackson 把 `getZIndex()` 序列化为 `zindex`，反序列化也不认 `zIndex` | 字段加 `@JsonProperty("zIndex")`，并补「序列化必须出现 zIndex」单测 |

## 四、验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -o -q -pl :whale-bi -am -DskipTests package` | BUILD SUCCESS；Checkstyle 0 违规 |
| `mvn -o -q -pl :whale-bi test` | 37 个测试全绿（ArchUnit 4 / 布局 7 / 编译器 12 / SQL 守卫 11 / 加密 3） |
| `pnpm lint` | 通过，0 error / 0 warning |
| `pnpm test` | 48 passed（API 33 + option 构建 9 + 布局模型 6） |
| `pnpm build` | 通过；`index` gzip 406.24 KB，ECharts 运行时独立 chunk gzip 204.71 KB 仍按需加载 |
| `check-api-path-drift.py` | PASS（1736 处前端调用全部命中后端端点） |
| `check-frontend-perm-mapping.py` | 通过 1041 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS |
| `check-role-coverage.py` | 缺失 0 |
| `scan-id-ranges.py` | BI 权限 15 个，2460–2474，无撞号 |
| M2 端到端联调脚本 | 18 项断言全 PASS（见 §三） |

## 五、待做项

1. **M3 分享与嵌入**：`bi_share`、签名票据（300s）、iframe/JS SDK、OpenAPI AppKey；免登录默认关闭 + 域名白名单。
2. **组件联动**：点击跳转 URL、组件级过滤面板（后端 `filterJson` 已支持）、按组件刷新间隔。
3. **文件夹树**：`bi_folder` 表已建，列表页尚未接入目录选择。
4. **主题管理页**：当前为前端内置 token；`bi_theme` CRUD 与主题管理菜单（`/bi/theme`）留到 M4。
5. **查询审计**：`bi_query_log` 仍未写入；发布快照渲染路径是接入审计与缓存的优先点。
6. **地图**：`map` 仍按排行兜底，待地理数据包。
