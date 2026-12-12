# BI 部署接入缺口修复（路由制品 / 开放 API 白名单 / 镜像清单）

> 日期：2026-12-12
> 范围：`whale-bi` 在「部署侧」的接入缺口——网关路由 Nacos 制品漂移、开放 API 白名单缺失、
> CI 镜像清单缺 BI、按改动筛选镜像的后端口径失效、网关单测长期红灯。
> 结论：路由制品 / 白名单 / 镜像清单 / 筛选口径 / 单测五处**已修复并验证**；
> **`docker-compose.services.yml` 的 `bi` 服务段与 Nginx 前端接入（含 `/bi/embed` 的 CSP）
> 未落盘**——改动触发环境审批超时，且本机 Docker 未运行无法 `nginx -t` / `compose config` 验证，
> 留作下一轮（方案见 §五）。

## 一、问题

BI 的 M0–M7a 十一个里程碑都在「服务自身」范围内完成，`docs/plans/2026-12-11-self-hosted-bi-platform.md`
§19 M0 清单第 6、7 项与 §18「交付」门禁涉及的部署侧接入一直没有闭环。逐项核对后发现五处：

| # | 缺口 | 后果 |
| --- | --- | --- |
| 1 | `deploy/nacos/whale-gateway-routes.yaml`（Nacos 权威制品）停在 56 条，缺 `whale-bi` | Nacos 是权威源，靠「按 id 合并兜底」才没 404；一旦兜底文件被精简或 Nacos 单独下发，`/bi/**` 直接 404 |
| 2 | 网关本地 `white-list` 与 auth 远程白名单都没有 `/bi/open/**` | 开放 API 是 AppKey + HMAC，调用方无登录态 → 网关在 JWT 层 401，签名校验永远走不到 |
| 3 | `deploy/ci/images.json` 无 `whale-bi`（后端 + 前端两条） | CI 矩阵永远不构建 BI 镜像；前端镜像也没人按 `base=/bi` 构建 |
| 4 | `scripts/ci/changed-images.mjs` 后端匹配口径错误 | `git diff --name-only` 给的是 `whale-backend/...`，清单里 `match` 是 `whale-services/...`，`under()` 永远 false → **任何后端服务改动都算出空矩阵**，部署继续跑旧镜像 |
| 5 | 网关单测 `NacosRouteDefinitionRepositoryTest#shouldParseProductionFallback` 断言 56 条 | M0 提交（`713b90ca7`）加了 BI 路由却没改断言 → 网关单测自那天起就是红的 |

第 4 项不是 BI 专属缺陷，是全局性的：它让「只构建变更服务」这条 R8 约定在 CI 里实际上从未生效
（只有改动共享模块或手动/tag 触发时才走全量）。第 5 项同理——红灯在本地跑 `mvn test` 就能看到，
但此前各轮只跑单模块 `-DskipTests` 的构建，所以没暴露。

## 二、修复

| 文件 | 改动 |
| --- | --- |
| `deploy/nacos/whale-gateway-routes.yaml` | 用 `scripts/gateway/build_nacos_routes.py` 重新生成（56 → 57 条，只新增 `whale-bi`，其余 order 不变） |
| `whale-service-gateway/src/main/resources/application.yml` | 本地 `white-list` 加 `/bi/open/**`，注释写明「只跳过 JWT 一层，服务内六道闸门仍在」 |
| `whale-service-auth-starter/.../V66__bi_open_api_whitelist.sql` | 新增平台级白名单 `/bi/open/**`（判重键 path+method+scope+tenant，`MAX(id)/MAX(sort_no)+1`，幂等） |
| `deploy/ci/images.json` | 后端加 `whale-bi`（9013，module `whale-services/whale-bi`）；前端加 `whale-bi`（`platform-apps/whale-bi`，`base=/bi`，`namespace=frontend`） |
| `scripts/dev/build-service-images.sh` | `SERVICE_JAR_DIRS` 加 `bi:whale-backend/whale-services/whale-bi` |
| `scripts/ci/changed-images.mjs` | 后端匹配同时接受 `whale-backend/${entry.match}` 与裸模块路径 |
| `NacosRouteDefinitionRepositoryTest` | 断言 57 条 + 新增「必须含 `whale-bi`」语义断言 |

设计取舍：

- **白名单只放 `/bi/open/**`**：管理端 `/bi/v1/**` 必须带登录态与 `sys:bi:*`；嵌入页 `/bi/embed/**`
  是前端（Nginx，base `/bi`）承接的静态路由，不该登记进 API 白名单，否则等于给页面路径开 API 口子。
- **不把路由写成 `/bi/v1/**` + `/bi/open/**` 两条**：网关只负责 `/bi/**` → `whale-bi` 服务；
  「接口段 vs 页面段」的分流在 Nginx（前置）做，后端路由粒度过细反而会让新增 `/bi/v2/**` 时漏配。
- **迁移用 `MAX(id)+1` 而非写死 id**：后续白名单迁移不会撞主键（V34 曾写死 16–24，V55 起改动态）。
- **断言「含 whale-bi」而不只是条数**：条数断言只能发现「数目变了」，发现不了「换了一条」；
  而 BI 路由缺失恰好不会改变条数以外的信息。

## 三、验证

| 项 | 结果 |
| --- | --- |
| `build_nacos_routes.py --check` | PASS（兜底 57 条结构合法）；生成后制品 57 条，diff 仅新增 6 行 `whale-bi` |
| `mvn -pl :whale-service-gateway test` | **227/227 通过**（修前 1 红：期望 56 实际 57） |
| `mvn -pl :whale-service-auth-starter -am -Dtest=FlywayMigrationScriptTest` | 7/7 通过（V66 命名/版本递增/无破坏性语句均合规） |
| `mvn -pl :whale-service-gateway,:whale-service-auth-starter -am package` | BUILD SUCCESS（auth starter 含新迁移打进 jar） |
| `check-yaml-duplicate-keys.py` | PASS（71 个 YAML，无重复键） |
| `check-api-path-drift.py` | PASS（2490 端点 / 1788 处调用） |
| `changed-images.mjs` 四组输入 | `bi` 源文件 → backend `[whale-bi]`；`erp` 源文件 → `[whale-erp]`；`docs/*` → 空；裸模块路径 → `[whale-bi]` |

未验证：`V66` 在真实 MySQL 上执行（本机 `deploy/backend/.env` 读取被环境审批拦截，且无 mysql 客户端）；
仅做了 Flyway 守卫静态校验。发布前需在迁移环境跑一次并回读 `sys_gateway_whitelist`。

## 四、遗留（需环境/审批）

1. **`docker-compose.services.yml` 增 `bi` 服务段**：`image bluewhale/whale-bi:dev`、`container_name bw-bi`、
   `profiles ["biz","ext"]`、`SERVER_PORT 9013`、`mem_limit 700m`、容器名直连
   `WHALE_BI_SCOPE_AUTH_BASE_URL=http://bw-auth:8081`、`WHALE_BI_MESSAGE_BASE_URL=http://bw-message:8094`、
   `WHALE_BI_FILE_BASE_URL=http://bw-file:8085`、`WHALE_BI_SECRET_KEY`/`WHALE_BI_ALLOWED_HOSTS` 走 env 注入，
   健康检查 `/actuator/health`。**改 compose 后必须 `--force-recreate`**（镜像标签与模块名不同名，`up -d` 检测不到）。
2. **Nginx `micro-frontend.conf`**：
   - 在 `~ ^/(?<fe_app>...)` 之前插 `location ~ ^/bi/(v1|open)(/|$)` → `http://whale_gateway`（接口走网关）；
   - `fe_app` 正则加 `bi`（页面与静态资源走 `whale-fe-bi:80`）；
   - `/bi/embed/` 单列 location：`Referrer-Policy: no-referrer` + `Content-Security-Policy: frame-ancestors <分享域名白名单>`，
     且**不要**下发 `X-Frame-Options`（`add_header` 不继承，子 location 必须把要保留的头全部重写）。
3. **前端镜像构建**：`docker build -f deploy/frontend/Dockerfile --build-arg APP_NAME=whale-bi --build-arg APP_DIR=platform-apps/whale-bi --build-arg APP_BASE=/bi -t bluewhale/whale-fe-bi .`。
4. **验收**：§13 场景 2/3（嵌入基座 360px 不溢出、外部系统匿名嵌入 + 换域名 403）需要在真实 Nginx + 前端容器下跑。

## 五、教训

- 「服务自身全绿」不等于「部署侧可用」：M0–M7a 的单测、门禁、真实链路都只覆盖 9013 直连，
  网关路由制品、白名单、镜像清单三处一直是空的，却没有任何门禁会报警。
- **手工生成的制品必须有漂移检测**：`build_nacos_routes.py --check` 只校验结构合法性，不比对
  「兜底 vs 制品」是否一致。已建议后续给 `--check` 增加「条数与 id 集合一致」的断言（本轮未做，
  因为会让所有未重跑的制品立刻红，需与运维同步节奏）。
- **`git diff` 路径前缀要在筛选脚本里显式处理**：`under(file, entry.match)` 这种写法在本地手工输入时
  通过、在 CI 里永远 false，属于「只在真实链路暴露」的一类缺陷。
