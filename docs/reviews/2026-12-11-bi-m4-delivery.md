# whale-bi M4 交付记录（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M4：查询审计落库与慢查询榜、主题管理、文件夹树、已发布渲染缓存、Redis 滑动窗口限流、嵌入 JS SDK、菜单可见性 |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §5 / §6 / §11 / §12 |
| 前置 | [2026-12-11-bi-m3-delivery.md](2026-12-11-bi-m3-delivery.md) |
| 结论 | M4 代码、迁移与门禁已落地；可进入 M5（抽取与订阅） |

## 一、需求项

1. **查询审计**：`bi_query_log` 落库，覆盖三条取数链路（`ADMIN` / `EMBED` / `OPENAPI`），
   **被拦截请求也写**（`blocked_reason` 非空）；只存 SQL 与参数的 SHA-256 摘要。
2. **审计查询**：`/bi/v1/query-log/page`、`/slow`、`/summary`，权限 `sys:bi:querylog:list`（2472）。
3. **主题管理**：`/bi/v1/theme/**` CRUD + 默认主题唯一 + 引用保护；主题 token 只接受 JSON 对象。
4. **文件夹树**：`/bi/v1/folder/**` CRUD + 最多 5 层 + 移动防环 + 子目录/大屏引用保护；
   大屏分页支持 `folderId` 过滤，大屏更新支持绑定 `themeId` / `folderId`。
5. **渲染缓存**：已发布快照的组件取数结果按「租户 + 大屏 + 版本 + 图表」缓存，
   Redis TTL 默认 30s，缓存故障降级为未命中。
6. **滑动窗口限流**：Redis ZSET 实现，替换固定分钟窗口。
7. **JS SDK**：嵌入页通过 `postMessage` 上报高度、接收主题 token 与刷新指令；
   `public/whale-bi-sdk.js` 提供 `WhaleBI.mount / setTheme / refresh / destroy`。
8. **菜单**：`V62__bi_theme_querylog_menu_visible.sql` 将 `/bi/theme` 与 `/bi/query-log` 置为可见。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- **审计写入** `BiQueryAuditService` / `BiQueryAuditServiceImpl`：
  - 入口：图表预览（ADMIN）、已发布渲染（ADMIN / EMBED，逐组件）、开放 API 取数（OPENAPI）；
  - 摘要：`sql_digest` / `params_digest` 为 SHA-256（64 hex），`scope_digest` 为 `范围类型:tenant=ID` 的摘要；
  - 被拦截：嵌入票据无效、匿名签名失败、开放 API 签名/白名单/限流等，写 `blocked_reason`；
  - **审计不阻断业务**：写库异常只记应用日志；租户无法确定（未通过身份校验）时只记日志，不写脏数据。
- **审计查询** `BiQueryLogService`：分页（渠道 / 是否拦截 / 数据集 / 关键字）、慢查询榜（仅放行记录）、
  按渠道汇总（总数 / 拦截数 / 加权平均耗时，窗口默认 24h，上限 720h）。
- **主题** `BiTheme` / `BiThemeRepository` / `BiThemeService`：
  - 默认主题唯一（切换默认时清除其他标记）；默认主题不可停用、不可直接删除；
  - token 必须是 JSON 对象，未知 key 保留但不参与渲染；
  - 删除前统计引用大屏数量，被引用返回 `43069`。
- **目录** `BiFolder` / `BiFolderRepository` / `BiFolderService`：
  - 最多 5 层；父目录必须存在；移动时沿新父目录回溯，自身或后代作为父目录返回 `43072`；
  - 删除先查子目录（`43075`）再查大屏引用（`43074`），不级联删除。
- **大屏集成** `BiDashboardServiceImpl`：
  - 更新命令支持 `themeId` / `folderId`，校验主题启用、目录存在；
  - 发布快照内联 `themeTokens`；`published` / `published-data` / `detail` 输出 `themeTokensJson`；
  - 已发布渲染增加缓存与审计；缓存命中标记 `cached=true`、`costMs=0`。
  - **联调修正**：MyBatis-Plus 默认忽略 null 字段，导致「解绑主题/目录」写不进库；
    对 `themeId` / `folderId` 显式 `FieldStrategy.ALWAYS`。
- **限流** `RedisBiTicketStore.increaseRate`：`ZREMRANGEBYSCORE` 清理窗口外请求 + `ZADD` 记录本次 +
  `ZCARD` 计数，键 `whale:bi:rate:sliding:{scope}`，窗口 +1s 过期。
- **配置**：`whale.bi.cache.render-enabled` / `render-ttl-seconds`（默认 30s）。
- **错误码**：扩展 43065–43075（主题不存在/编码冲突/配置非法/版本冲突/被引用，
  目录不存在/编码冲突/配置非法/版本冲突/被引用/有子目录）。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- **主题管理页** `pages/ThemePage.tsx`：分页、搜索、新建/编辑（编码、名称、token JSON、默认、启停、
  说明）、色板预览、删除确认；默认主题标记与状态标签。
- **查询审计页** `pages/QueryLogPage.tsx`：24h 汇总卡片（总数/拦截/平均耗时/分渠道）、
  明细页（渠道、只看拦截、分享编码/IP 搜索、耗时排序、SQL 摘要、拦截原因）、慢查询榜。
- **大屏列表** `pages/DashboardPage.tsx`：目录树（全部/选择/新建/编辑/删除）、按目录过滤；
  新增「归类」弹窗，绑定主题与目录。
- **嵌入页** `pages/EmbedPage.tsx`：`ResizeObserver` 上报高度、`whale-bi:ready`、
  接收 `whale-bi:theme`（合并主题 token 为 CSS 变量）与 `whale-bi:refresh`。
- **SDK** `public/whale-bi-sdk.js`：创建 iframe、按上报高度自适应、主题透传、刷新、销毁；
  协议只传高度/编码/token，不传票据。
- **接口层** `api/bi.ts`：主题 6 个方法、目录 4 个方法、审计 3 个方法；`PageQuery.folderId`。
- **导航** `App.tsx`：新增「主题管理」「查询审计」与 `/bi/theme`、`/bi/query-log` 深链。

## 三、真实环境联调（MySQL 8.0.45 + Memurai/Redis 6379）

本地 `whale-bi`（9013）按真实链路执行 `bi-m4-smoke.ps1`，**61 项断言全部 PASS**：

1. 主题：新建默认主题（库内仅 1 条默认）、编码冲突 `43066`、非对象 token `43067`、
   默认主题删除拒绝 `43067`、编辑成功、旧版本 CAS `43068`；
2. 目录：根/子目录创建、列表包含子目录、移动成环 `43072`、有子目录删除拒绝 `43075`；
3. 大屏：绑定主题/目录、详情返回主题 token、发布快照内联 token、快照 `themeId` 一致；
   非默认主题被引用删除 `43069`、目录被引用删除 `43074`；
4. 审计：图表预览写入 ADMIN 行（SQL/参数摘要均 64 hex、租户 1）；
5. 嵌入：分享 + 票据取数成功、第二次命中渲染缓存（`cached=true`）、写入 EMBED 行（分享编码一致）、
   伪造票据 `43046` 且落库拦截原因「嵌入票据无效」；
6. 开放 API：签名取数成功并写 OPENAPI 行；限流 1 次/分钟的新应用首次放行、第二次 `43056`；
   开放 API 拦截落库；
7. 审计查询：分页总数、只看拦截、渠道汇总 3 个渠道、慢查询榜均正常；
8. 菜单：V62 在本库执行后 `/bi/theme`、`/bi/query-log` 均 `visible=1`；
9. 清理：解绑大屏、清除默认标记后删除主题/目录/开放应用/分享全部成功。

## 四、验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -o -q -pl :whale-bi -am test` | 54 个测试全绿（新增 13：审计 4 / 目录 4 / 主题 5），Checkstyle 0 违规 |
| `pnpm --filter whale-bi lint` | 通过，0 error / 0 warning |
| `pnpm --filter whale-bi test` | 48 passed |
| `pnpm --filter whale-bi build` | 通过 |
| `check-api-path-drift.py` | PASS（1760 处前端调用全部命中后端端点，跳过 32 处模板） |
| `check-frontend-perm-mapping.py` | 通过 1041 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS（7473 个文件无违规） |
| `check-permission-id-ranges.ps1` | PASS（BI 权限 2460–2474，最大 ID 2474） |
| `check-redis-connection-binding.py` | PASS（11 个使用方，10 处编排校验通过） |
| `check-doc-consistency.ps1` / `check-yaml-duplicate-keys.py` / `check-multi-ctor-beans.py` | PASS |
| M4 端到端联调脚本 | 61 项断言全 PASS（见 §三） |

## 五、已知边界与待做项

1. **行级范围 SELF/DEPT 未开放**：业务视图尚未暴露 `owner_user_id` / `dept_id`，M4 仍只启用
   `TENANT` / `ALL`；补齐视图范围列后再放开，并同步越权矩阵。
2. **CSP `frame-ancestors` 未下发**：仓库内无 Nginx 配置，部署时需在 `/bi/embed/` 响应头补
   `Content-Security-Policy: frame-ancestors <白名单>` 与 `Referrer-Policy: no-referrer`。
3. **AppKey 换票未开放**：外部系统仍使用匿名签名链接或平台内票据；`/query` 与 `/spec` 已可服务。
4. **审计写入为同步**：单次取数一条 insert，已用 try/catch 保证不阻断；量大时再改批量/异步队列。
5. **渲染缓存粒度为组件**：键含版本号，重新发布即天然失效；未做主动清理与命中率指标。
6. **主题默认值切换非事务串行**：并发切换默认可能短暂出现两条默认（无唯一约束），
   读取时按 `is_default DESC` 取第一条，后续可加租户级唯一索引。
