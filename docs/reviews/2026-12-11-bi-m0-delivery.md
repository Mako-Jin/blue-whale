# whale-bi M0 交付记录（2026-12-11）

| 项 | 内容 |
| --- | --- |
| 范围 | 自建 BI 平台 M0：后端骨架 + 数据源/数据集接入 + 前端壳 + 权限/网关/迁移 |
| 方案 | [2026-12-11-self-hosted-bi-platform.md](../plans/2026-12-11-self-hosted-bi-platform.md) §12 / §19 |
| 评审 | [2026-12-11-bi-platform-plan-review.md](2026-12-11-bi-platform-plan-review.md) |
| 结论 | M0 代码与门禁已落地；可进入 M1（图表引擎） |

## 一、需求项

1. 新建独立服务 `whale-bi`：9013 / `/bi/v1/**` / `bluewhale_bi` / 表前缀 `bi_`。
2. 数据源：平台级 CRUD、测试连接、AES-256-GCM 密码密文、只写不读、主机白名单。
3. 数据集：CRUD、SQL AST 白名单、字段发现、前 50 行预览、租户强制注入。
4. 权限与菜单：权限 2460 起、角色 26007–26010、M0 只显示数据源/数据集菜单。
5. 网关：`/bi/**` 路由；`/bi/embed/**`、`/bi/open/**` 免 JWT 白名单。
6. 前端：`platform-apps/whale-bi`（8126），数据源/数据集页面，qiankun 双跑。
7. 门禁：后端单测 + Checkstyle；前端 lint/test/build；权限/角色/路径/长 ID 等仓库检查。

## 二、完成项

### 后端（`whale-backend/whale-services/whale-bi`）

- 四层结构：`interfaces / application / domain / infrastructure / config`，持久化实体 `*Po` 后缀。
- `V1__baseline.sql`：12 张表（数据源、数据集、字段、图表、大屏、版本、分享、主题、开放应用、查询日志、目录、抽取任务），统一 `tenant_id` + 审计字段 + `deleted` + `version`。
- 数据源 API：分页/详情/新建/编辑/删除/试连；密码只写不读；平台租户限定；连接参数变更后关闭旧池。
- 数据集 API：分页/详情/新建/编辑/删除/校验/字段发现/预览；保存前强制 AST 白名单 + 字段发现 + 租户列校验。
- SQL 守卫：JSqlParser 单条 SELECT；拒绝 DML/DDL、多语句、`?` 占位、`INTO OUTFILE`、`LOAD_FILE`、`FOR UPDATE`、系统库、`SLEEP/BENCHMARK`、顶层 `ORDER BY/LIMIT/OFFSET`；补充拒绝 MySQL 可执行注释 `/*!` 与反引号包裹的绕过写法。
- JDBC：URL 服务端拼装；host 白名单；拒绝链路本地/云元数据；固定 MySQL 参数；连接/读取超时；Hikari 连接池按数据源隔离；`SET SESSION TRANSACTION READ ONLY`。
- 加密：`AES/GCM/NoPadding`，Base64 32 字节主密钥，随机 12 字节 IV，密文 `base64(iv):base64(ciphertext)`；密钥缺失/长度错误直接失败。
- 权限迁移 `V58__bi_permission_menu.sql`：权限 2460–2474；角色 26007–26010；7 个菜单 path/component（M0 仅数据源/数据集可见）；网关白名单 5801/5802。
- 网关 `gateway-routes-fallback.yaml` 增加 `/bi/**` → `lb://whale-bi`。

### 前端（`whale-frontend/platform-apps/whale-bi`）

- Vite 8126、base `/bi`、qiankun 生命周期、独立模式双跑。
- 数据源页：分页、增删改、试连、密码留空不改。
- 数据集页：分页、增删改、SQL 校验、字段发现、前 50 行预览。
- API 层与后端契约对齐：分页 `current/size`；数据源 `code/name/databaseName/hasPassword`；数据集 `code/name/datasourceId/sqlText/tenantColumn/scopeType`；字段发现返回 `{valid,message,fields}`。
- 平台基座注册 `whale-bi`（8126，activeRule `/bi`），`.env.example` 增加 `VITE_SUBAPP_ENTRY_BI`。
- 打包入口 gzip 379.03 KB（低于 400 KB 目标）。

### 验证结果

| 检查 | 结果 |
| --- | --- |
| `mvn -pl :whale-bi -am test` | BUILD SUCCESS；whale-bi 18 个测试全绿（ArchUnit 4 / SQL 守卫 11 / 加密 3）；Checkstyle 0 违规 |
| `pnpm --filter whale-bi lint` | 通过，0 error / 0 warning |
| `pnpm --filter whale-bi test` | 14 passed |
| `pnpm --filter whale-bi build` | 通过 |
| `check-api-path-drift.py` | PASS（1718 处前端调用全部命中后端端点） |
| `check-frontend-perm-mapping.py` | 通过 1041 项，FAIL 0 |
| `check-qiankun-lifecycle.py` | 23 个子应用，FAIL 0，基座注册 23 |
| `check-long-id-typing.py` / `check-json-id-parsing.py` | PASS |
| `check-discovery-service-names.py` / `check-yaml-duplicate-keys.py` | PASS |
| `check-role-coverage.py` | 缺失 0 |
| `scan-id-ranges.py` | BI 权限 15 个，2460–2474，无撞号 |

## 三、待做项

1. **真实库联调**：已在本地 MySQL 8.0.45 执行 `V1` 与 auth `V58/V59`，端到端结果见
   [2026-12-11-bi-m1-delivery.md](2026-12-11-bi-m1-delivery.md) §三。
2. **M0 契约视图**：ERP 补 `v_erp_bi_hr_headcount`，PM 补 `v_pm_bi_project_fact`；SELF/DEPT 范围列按 §4.4 补齐后才能开放。
3. **运行配置**：设置 `WHALE_BI_SECRET_KEY`（Base64 32 字节）、`WHALE_BI_ALLOWED_HOSTS`、Nacos 注册与网关动态路由。
4. **M1**：已交付 14 个图表组件、槽位映射、样式面板、图表库页，见 [2026-12-11-bi-m1-delivery.md](2026-12-11-bi-m1-delivery.md)。
5. **后续安全**：OpenAPI 签名/AppKey 租户绑定、分享票据、CSP、行级范围、导出脱敏、查询审计落表（表已建，M0 未写日志）。
6. **工程化**：Docker Compose/K8s、CI 构建与迁移流水线、Grafana 看板、i18n 资源包。

## 四、已修正问题项

| 问题 | 修正 |
| --- | --- |
| V58 白名单 INSERT 带了 `sys_gateway_whitelist.tenant_id`，在仅执行 V13 的库上会失败 | 去掉该列；V26 后该列有默认值 0，两种迁移链均兼容 |
| SQL 守卫可被 MySQL 可执行注释 `/*! ... */` 绕过 | 归一化前直接拒绝 `/*!` |
| SQL 守卫可被反引号包裹的 `SLEEP` / `information_schema` 绕过 | 归一化时去掉反引号保留内容并转大写，`SLEEP(3)` / `SYS.TABLES` 可命中黑名单 |
| `normalize` 圈复杂度 19 超过 Checkstyle 上限 15 | 拆分为字面量/标识符/行注释/块注释/空白 5 个辅助方法 |
| 前端 `discoverFields` 期望数组，后端返回 `{valid,message,fields}` | 前端改为读取 `result.fields`，并同步单测 |
| 前端状态标签只认字符串，后端返回 1/0 | `StatusTag` 与 `BiStatus` 兼容 number / 字符串 |
| 前端 `pnpm-lock.yaml` 被整体重排并夹带无关 importer | 还原 lock，仅插入 `whale-bi` importer；`pnpm install --frozen-lockfile --filter whale-bi --offline` 通过 |
| 前端声明了未使用的 `@bluewhale/whale-auth` | 移除依赖，重跑 install/lint/test/build |
