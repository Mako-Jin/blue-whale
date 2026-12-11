# whale-bi M3 交付记录（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M3：分享配置、一次性嵌入票据、匿名签名嵌入、开放 API（AppKey 签名 + 限流 + 数据集白名单） |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §5 / §8 / §9 / §11 / §12 / §17 / §18 / §22 |
| 前置 | [2026-12-11-bi-m2-delivery.md](2026-12-11-bi-m2-delivery.md) |
| 结论 | M3 代码、迁移与门禁已落地；可进入 M4（审计 / 缓存 / 主题管理 / 文件夹） |

## 一、需求项

1. 分享配置：`/bi/v1/share/**`，落表 `bi_share`，支持新建、编辑（行版本 CAS）、撤销。
2. 嵌入票据：登录态换取，Redis `whale:bi:ticket:{uuid}`，TTL 300s，绑定
   `dashboardId + tenantId + userId + 范围快照 + audience`。
3. 匿名嵌入：**默认关闭**；开启必须同时具备 `anonymous=1 + 域名白名单 + 过期时间`，
   链接带 `ts + nonce + sign`，时间窗 ±5 分钟、nonce 一次性、来源域名白名单校验。
4. 嵌入页：`/bi/embed/{code}?ticket=...` 或 `?ts=&nonce=&sign=`，复用 `DashboardStage` 渲染已发布快照。
5. 开放应用：`/bi/v1/open-app/**`，AppKey + AppSecret（AES-256-GCM 密文落库），
   最大数据范围、数据集白名单、限流（次/分钟）、启停、密钥轮换。
6. 开放 API：`POST /bi/open/v1/query`、`GET /bi/open/v1/dashboard/{code}/spec`；
   签名 `HMAC-SHA256(secret, appKey|ts|nonce|sha256(body))`，常量时间比较。
7. 安全基线：`/bi/open/**` 不走 JWT；失败一律关闭，不做「降级放行」；spec **不输出数据集 SQL**。
8. 菜单：`V61__bi_share_menu_visible.sql` 将 `/bi/share` 置为可见（不新增权限号段）。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- **分享配置** `BiShare` / `BiSharePo` / `BiShareRepository`：分页、详情、新建、编辑（`@Version` CAS）、
  撤销（`status=0`，立即失效，不再等待票据 TTL）。域名白名单在保存时归一化
  （去协议/端口/路径、转小写、去重、最多 20 条，支持 `*.example.com`）。
- **票据** `BiTicketStore` 端口 + `RedisBiTicketStore`：`put/get` 票据、`SETNX` 占 nonce、
  `INCR` 限流；Redis 异常统一转 `43048`（失败关闭）。票据载荷 `TicketPayload` 绑定
  `dashboardId/dashboardCode/tenantId/userId/scopeType/audience/shareCode`。
- **匿名签名** `BiHmacSigner`：`sign = HMAC-SHA256(masterKey, shareCode|ts|nonce)`，
  主密钥来自 `WHALE_BI_SECRET_KEY`（Base64 32 字节），不落库；比较走 `MessageDigest.isEqual`。
- **嵌入取数** `POST /bi/open/v1/embed/{code}/data`：
  - 票据通道：Redis 校验 → audience 与大屏匹配 → 以票据租户渲染已发布快照；
  - 匿名通道：分享状态/过期 → 三项齐全 → 时间窗 → 来源域名 → 签名 → nonce；
  - 两条通道都只读 `bi_dashboard_version` 快照，绝不读草稿。
- **开放应用** `BiOpenApp`：AppKey `bi_` + 随机串；Secret 32 字节 Base64URL；
  Secret 只写不读，创建/轮换响应返回一次；支持 `TENANT/ALL` 最大范围、数据集白名单（数字 ID）、限流。
- **开放 API 闸门**：AppKey → 应用启停 → 时间窗（±300s，兼容秒/毫秒）→ HMAC 常量时间比较 →
  nonce 去重 → 限流 → 数据集白名单 / 最大范围。签名基于**原始 body**，解析同一份文本，避免
  「验签用 A、执信用 B」。
- **spec 脱敏**：开放 API 只输出布局、图表 spec 与字段元数据，`datasets[*].sqlText` 被移除；
  外部取数必须走 `/query`，数据集 SQL 永不出服务。
- **接口**：分享 7 个端点、开放应用 6 个端点、开放通道 3 个端点；权限沿用
  `sys:bi:dashboard:share`（2469）与 `sys:bi:openapp:manage`（2471）。
- **错误码**：扩展 43039–43064（分享/票据/开放应用/签名/时间窗/nonce/限流/白名单/范围/版本冲突）。
- **配置**：新增 `spring.data.redis`、`whale.bi.embed.*`（base-url / ticket TTL / 匿名时间窗）、
  `whale.bi.open-api.*`（时间窗 / 默认限流）；`pom.xml` 引入 `spring-boot-starter-data-redis`。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- **分享与开放页** `pages/SharePage.tsx`：
  - 「分享配置」：按大屏新建分享、匿名开关（开启时白名单/过期时间必填）、编辑、撤销、
    获取票据（展示带 ticket 的嵌入地址）、生成匿名链接（展示带 ts/nonce/sign 的地址），
    `Typography.Paragraph copyable` 一键复制；
  - 「开放应用」：新建（返回一次性 AppSecret）、编辑、轮换密钥、删除；列表展示 AppKey、
    最大范围、数据集白名单、限流与状态。
- **嵌入页** `pages/EmbedPage.tsx`：解析 `/bi/embed/{code}` 查询参数，票据通道支持 60s 自动刷新，
  匿名通道不自动刷新（nonce 一次性，刷新会因重放被拒）；组件级错误态沿用已发布查看页样式。
- **导航** `App.tsx`：新增「分享与开放」`/bi/share`；`/bi/embed/{code}` 走独立全屏视图，不渲染侧边栏。
- **接口层** `api/bi.ts`：分享/开放应用/嵌入凭证类型与 13 个方法；`messages.ts` 补齐 M3 文案。

## 三、真实环境联调（MySQL 8.0.45 + Memurai/Redis 6379）

本地 `whale-bi`（9013）按真实链路执行 `bi-m3-smoke.ps1`，**38 项断言全部 PASS**：

1. 分享新建：编码自动生成、`anonymousReady=true`、域名白名单归一化为 `127.0.0.1,localhost`；
2. 票据：签发 `expiresIn=300` → 嵌入取数成功（组件 1 个、发布版本 v3）；
3. 票据反例：伪造 UUID 返回 `43046`；
4. 匿名：生成链接 → 嵌入取数成功；nonce 重放 `43063`；篡改签名 `43061`；来源非白名单 `43045`；
5. 匿名关闭：编辑 `anonymous=false` 后生成链接返回 `43044`；
6. 撤销：撤销后新票据 `43042`，**已签发票据立即失效**（比「最多存活 300s」更严格）；
7. 开放应用：创建返回一次性 AppSecret → 签名取数 2 行；nonce 重放 `43055`；错误签名 `43053`；
   缺签名头 `43052`；spec 可读布局且 `datasets` 无 `sqlText`；
8. 白名单：改为其他数据集 ID 后取数 `43057`；限流改为 1 次/分钟后第二次 `43056`；停用应用 `43051`；
9. `V61` 在本库执行两次，`/bi/share` 菜单 `visible` 由 0 变 1，幂等无副作用。

联调中定位并修正的两件事：

| 现象 | 根因 | 处理 |
| --- | --- | --- |
| Redis 票据写入报 `43048` | 本地 Memurai 进程随启动命令会话结束被回收 | 联调时用长驻后台会话运行 Memurai；生产由容器编排保证 Redis 常驻 |
| `BiShareMapper` / `BiOpenAppMapper` 启动告警「Bean already defined」 | 新 Mapper 误加 `@Mapper`，与 `@MapperScan` 重复注册 | 去掉 `@Mapper`，与既有 Mapper 保持一致 |

## 四、验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -o -q -pl :whale-bi test` | 41 个测试全绿（ArchUnit 4 / 布局 7 / 编译器 12 / SQL 守卫 11 / 加密 3 / HMAC 4），Checkstyle 0 违规 |
| `pnpm --filter whale-bi lint` | 通过，0 error / 0 warning |
| `pnpm --filter whale-bi test` | 48 passed |
| `pnpm --filter whale-bi build` | 通过 |
| `check-api-path-drift.py` | PASS（1748 处前端调用全部命中后端端点，跳过 32 处模板） |
| `check-frontend-perm-mapping.py` | 通过 1041 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS |
| `check-permission-id-ranges.ps1` | PASS（BI 权限仍为 2460–2474；地图 2114/2116 为 V52 互斥候选，已登记基线假阳性） |
| `check-redis-connection-binding.py` | PASS（whale-bi 尚未进入编排，未纳入 Redis 绑定扫描） |
| `check-doc-consistency.ps1` / `check-yaml-duplicate-keys.py` / `check-multi-ctor-beans.py` | PASS |
| M3 端到端联调脚本 | 38 项断言全 PASS（见 §三） |

## 五、已知边界与待做项

1. **查询审计**：`bi_query_log` 仍未写入；M3 嵌入/开放取数只落应用日志与配置侧 `@AuditLog`。
   审计落库（含被拦截请求的 `blocked_reason`）是 M4 首要项。
2. **CSP `frame-ancestors`**：当前匿名嵌入靠「来源域名 + ts + nonce + sign」校验；生产还需在
   Nginx 对 `/bi/embed/` 响应头下发 `Content-Security-Policy: frame-ancestors <白名单>` 与
   `Referrer-Policy: no-referrer`，仓库内暂无 Nginx 配置，部署时补齐。
3. **外部系统 AppKey 换票**：方案 §8.1 提到的「AppKey 换取 audience 受限票据」未开放；
   外部系统当前使用匿名签名链接或平台内票据。`/bi/open/v1/query` 与 `/spec` 已可服务后端取数。
4. **限流为单机分钟窗口**：基于 Redis `INCR` 的固定分钟窗口，未做滑动窗口与按接口分桶。
5. **JS SDK**：`postMessage` 高度自适应与主题透传未实现，留到 M4 与嵌入联调一起做。
6. **数据集白名单用 ID**：开放应用配置数据集白名单时填数据集 ID；管理页尚未提供数据集下拉，
   后续可在开放应用表单接入数据集选择器。
