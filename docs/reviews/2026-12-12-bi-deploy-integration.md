# BI 部署接入缺口修复（路由制品 / 白名单 / 镜像清单 / 前端容器 / 浏览器验收）

> 日期：2026-12-12
> 范围：`whale-bi` 在「部署侧」的接入——网关路由 Nacos 制品漂移、开放 API 白名单缺失、
> CI 镜像清单缺 BI、按改动筛选镜像的后端口径失效、网关单测长期红灯；
> `docker-compose.services.yml` 的 `bi` 服务段、Nginx 前端三路分流（含 `/bi/embed` 的 CSP）、
> 前端镜像 `bluewhale/whale-fe-bi`，以及 §13 场景 2/3 的真机（浏览器）验收。
> 结论：九处**全部落盘并验证**——BI 容器 healthy、Flyway 真跑通 V60–V66、网关放行矩阵与
> Nginx 三路分流符合预期、前端镜像可构建且页面可用、360px 卡片与外部宿主嵌入在真实浏览器中
> 逐个断言通过（8/8）。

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
| `deploy/backend/docker-compose.services.yml` | 新增 `bi` 服务段（`bw-bi`、9013、`profiles ["biz","ext"]`、700m、容器名直连 auth/message/file、健康检查） |
| `infrastructure/docker/nginx/conf.d/micro-frontend.conf` | 新增 `whale_gateway_mf` upstream；`/bi/(v1|open)(/|$)` → 网关；`/bi/embed(/|$)` → `whale-fe-bi` 并单独下发 CSP；`fe_app` 正则加 `bi` |

设计取舍：

- **白名单只放 `/bi/open/**`**：管理端 `/bi/v1/**` 必须带登录态与 `sys:bi:*`；嵌入页 `/bi/embed/**`
  是前端（Nginx，base `/bi`）承接的静态路由，不该登记进 API 白名单，否则等于给页面路径开 API 口子。
- **不把路由写成 `/bi/v1/**` + `/bi/open/**` 两条**：网关只负责 `/bi/**` → `whale-bi` 服务；
  「接口段 vs 页面段」的分流在 Nginx（前置）做，后端路由粒度过细反而会让新增 `/bi/v2/**` 时漏配。
- **迁移用 `MAX(id)+1` 而非写死 id**：后续白名单迁移不会撞主键（V34 曾写死 16–24，V55 起改动态）。
- **断言「含 whale-bi」而不只是条数**：条数断言只能发现「数目变了」，发现不了「换了一条」；
  而 BI 路由缺失恰好不会改变条数以外的信息。
- **Nginx 分流靠 location 顺序而非路径改写**：正则 location 先匹配先赢，`/bi/(v1|open)` 必须排在
  `fe_app` 前缀规则**之前**；接口和页面同域（前端 `createHttpClient` 的 baseUrl 为空），
  只有按前缀拆 location 才能既让页面进容器、又让接口进网关。
- **`/bi/embed` 要显式重写全部安全头**：nginx 的 `add_header` 不继承——子 location 一旦声明
  就丢掉 server 级的头，因此这里把 HSTS / nosniff / Referrer-Policy / CSP 逐条重写，
  并**故意不下发 `X-Frame-Options`**（它与 `frame-ancestors` 冲突，且浏览器对它的支持面更宽，
  留着会把外部宿主嵌入直接挡死）。默认 `frame-ancestors 'self'` 是 fail-closed 基线，
  允许外部宿主时按分享的域名白名单在部署侧改写本行。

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

### 3.1 部署形态（真实 Docker，2026-12-12 19:4x）

| 项 | 结果 |
| --- | --- |
| `docker compose config` | PASS（`--profile biz` 下解析出 `container_name: bw-bi` 与 `SERVER_PORT: 9013`） |
| `build-service-images.sh bi` | 成功（`bluewhale/whale-bi:dev` 109M）；脚本改动前 `bi` 会被判「未知服务」 |
| `build-service-images.sh gateway auth` | 成功（86M / 134M，迁移预检「66 个文件，无同版本冲突」） |
| `up -d --profile biz bi` | 容器 `bw-bi` **healthy**，`http://127.0.0.1:9013/actuator/health` → 200 |
| auth 起服跑 Flyway | 库内从 V59 直接补齐 **V60–V66 全部 success**（此前本地库落后 7 个迁移） |
| `V66` 幂等 | 手动执行两次 + Flyway 执行一次，`/bi/open/**` 始终 1 行（`id 5802`，`MAX(id)+1` 未撞主键） |

### 3.2 网关放行矩阵（真实网关 8080）

| 用例 | 结果 |
| --- | --- |
| `POST /bi/open/v1/query` 无任何签名头 | **200** + `{"code":43052,"message":"缺少开放 API 签名头"}` —— 穿过 JWT 层抵达 BI 签名闸门 |
| `GET /bi/v1/dataset/page` 无 token | **401** + `{"code":401,"message":"未认证"}` —— 管理端未因白名单被放开 |

### 3.3 Nginx 三路分流（真实 Nginx + 真实网关）

| 用例 | 结果 |
| --- | --- |
| `https://app.localhost/bi/v1/dataset/page` | **401 未认证**（Nginx → 网关 → BI，证明接口段走网关而非前端容器） |
| `https://app.localhost/bi/open/v1/query` | **200 + 43052**（开放段放行） |
| `https://app.localhost/bi/dataset` | **200**，返回 1432 字节的 SPA 外壳（前端容器 `bw-fe-bi` 就位后） |
| `https://app.localhost/bi/assets/index-CwPTullI.js` | **200** `application/javascript`（产物按 `/bi` 前缀托管，静态资源没 404） |
| `https://app.localhost/bi/embed/abc` | **200**，带 `Referrer-Policy: strict-origin` + `Content-Security-Policy: frame-ancestors *`，且**无 `X-Frame-Options`** |

对照：`/bi/dataset`（server 级头）仍为 `X-Frame-Options: SAMEORIGIN` + `Referrer-Policy: strict-origin-when-cross-origin`，
说明嵌入页的例外没有扩散到其他页面。

### 3.4 前端镜像 `bluewhale/whale-fe-bi`（2026-12-12 20:1x）

| 项 | 结果 |
| --- | --- |
| `docker build -f deploy/frontend/Dockerfile`（`APP_NAME=whale-bi`、`APP_DIR=platform-apps/whale-bi`、`APP_BASE=/bi`） | 成功，`bluewhale/whale-fe-bi:dev` **108MB**；`pnpm install --frozen-lockfile` + `turbo run build --filter=whale-bi...` 全过 |
| 镜像内产物 | `/usr/share/nginx/html/bi/{index.html,assets/,whale-bi-sdk.js}`，`index.html` 引 `/bi/assets/index-*.js`（base 正确） |
| 子应用站点配置 | `location /bi/ { try_files $uri $uri/ /bi/index.html; }`，`location = /bi` 301 到 `/bi/` |
| 容器 | `bw-fe-bi`，网络别名 `whale-fe-bi`（Nginx 按 `whale-fe-$fe_app` 拼名） |

**构建坑（必须记住）**：Git Bash/MSYS 会把 `--build-arg APP_BASE=/bi` 里的 `/bi` 当成路径
转换成 `D:/WorkBuddy/.../bi`，镜像照样「构建成功」，但产物落到
`/usr/share/nginx/htmlD:/WorkBuddy/.../bi`，站点 404。首次构建就中招，第二次加 `MSYS_NO_PATHCONV=1` 才正确。
PowerShell / cmd / CI 不受影响，只有 Git Bash 需要这个前缀。

另：`deploy/frontend/Dockerfile` 原来没有依赖源入口，容器内走 npmjs.org（本机直连超时）。
已加 `ARG NPM_REGISTRY`（留空沿用 `whale-frontend/.npmrc`，非空则**追加** `registry=` 行，
不覆盖 `strict-peer-dependencies` 等既有设置）：
`--build-arg NPM_REGISTRY=https://registry.npmmirror.com`。

### 3.5 §13 场景 2/3 浏览器验收（2026-12-12 20:3x）

数据准备：`scripts/bi-embed-grid-setup.py --links 2` 幂等建出 GRID 大屏 `embed_card_board`
（12 栅格满宽的「标题 + 图表」两卡）、发布 v6、建匿名分享 `embed_card_share`
（`domain_whitelist=127.0.0.1,localhost`，24h 过期），并生成两条一次性链接。
量测：`whale-frontend/e2e/tools/bi-embed-360.mjs`（本机 Edge，`--host-resolver-rules` 把
`app.localhost`/`evil.localhost` 指到 127.0.0.1，宿主页面由内置 http server 提供）。

| 断言 | 结果 |
| --- | --- |
| 嵌入页无横向溢出 | **scrollWidth 360 = clientWidth 360** |
| body 无横向溢出 | **body 344 ≤ iframe 360** |
| 最小字号 ≥ 11px | **minFont 12px** |
| 图表真的画出来 | **canvas 324px 宽**（不是空壳；此前曾因数据源密码解不开显示「组件加载失败」） |
| 卡片标题可见 | 文本含「今日经营」 |
| 换宿主 `evil.localhost` 后无图表数据 | **hasCanvas=false** |
| 换宿主给出可读提示 | 「嵌入来源域名不在白名单内：evil.localhost」 |
| 嵌入页可被跨域框架读取 | `title=鲸眼 BI` |

接口层另有 `scripts/bi-embed-chain-smoke.py` **16/16**（详见 3.6）。

### 3.6 嵌入链路冒烟（16/16）

| 组 | 用例 | 结果 |
| --- | --- | --- |
| 链接 | 生成匿名链接 / 含 ts+nonce+sign / 前缀为 `/bi/embed/` | 3/3（`validSeconds=300`） |
| 正向 | 白名单宿主 + 合法签名取数 | 200，components=1 |
| 负向 | 换宿主 43045 / 错签 43061 / 过期 43062 / nonce 重放 43063 / 缺来源 43045 | 5/5 |
| 票据 | 签发票据 / 票据取数 / 伪造票据 43046 | 3/3 |
| 网关 | 开放 API 无签名 43052 / 管理端 401 / 嵌入无凭证 43046 / 嵌入页自身来源通过 CORS | 4/4 |

**口径要点**：请求头 `Origin` 是「嵌入页自己」的来源（网关 CORS 按它判），body 里的 `origin`
是「宿主页面」的来源（BI 域名白名单按它判）。两者混用会把「换域名 403」验成 CORS 拦截，
得到「看起来通过了但其实没验业务白名单」的假绿。

## 四、本轮新发现并修掉的三处部署缺陷

1. **网关 CORS 默认只放行 `http://`**：`allowed-origins` 原为
   `http://localhost:*,http://127.0.0.1:*`。浏览器对**同源 POST 也会带 `Origin`**，
   而 Nginx 前置的本地站点是 **https**（`app.localhost`）→ `CorsWebFilter` 判未命中白名单，
   直接 403 且**响应体为空**。表现为「嵌入页白屏/取数失败，日志里只有一句 403」。
   已把 dev 兜底补成 http/https 双协议 + `https://app.localhost`；生产仍由
   `WHALE_GATEWAY_CORS_ALLOWED_ORIGINS` 覆盖成真实域名。
2. **`WHALE_BI_SECRET_KEY` 为空导致匿名链接 43006**：`.env` 里只有 compose 的
   `${WHALE_BI_SECRET_KEY:-}` 占位，从没赋过值 → `生成匿名嵌入链接` 直接报
   「未配置数据源密码加密密钥」。补了一个 Base64 32 字节密钥。**副作用值得记**：
   换密钥后旧的数据源密码密文解不开，图表报「数据源密码解密失败」——必须用 API
   重新保存数据源（脚本化：PUT `/bi/v1/datasource/{id}` 传入明文密码，服务端重新加密）。
3. **`Referrer-Policy: no-referrer` 与 `frame-ancestors 'self'` 让场景 3 不可能成立**：
   - 嵌入页靠 `document.referrer` / `ancestorOrigins` 判定宿主来源；`no-referrer` 会掐死
     非 Chromium 引擎的回退通道 → 合法宿主也被判「不在白名单」；
   - `frame-ancestors 'self'` 直接禁止外部宿主 iframe。
   已改为 `strict-origin` + `frame-ancestors *`：**「谁能框」与「谁能取数」拆成两层**，
   取数层仍由签名 + 域名白名单 + 审计（43045）把关，页面无登录态、无写操作，
   被框住最多看到一张拿不到数据的错误态。若某部署要求更严，按实际宿主域名改这一行即可。

**容器内数据源的额外坑**：`bi_datasource` 的 host 原为 `127.0.0.1`，在容器里指向它自己，
必须改成 `host.docker.internal`，并把该主机加进 `WHALE_BI_ALLOWED_HOSTS`（SSRF 白名单）。
只改 host 不改白名单会被 43108/白名单拒；只改白名单不重存密码会报「解密失败」。

## 五、剩余（都是非阻塞项）

1. **`frame-ancestors` 与分享域名白名单的联动**：现在「允许谁框」是部署侧静态值（`*`），
   「允许谁取数」是分享级白名单。要做到页面级也按分享白名单收紧，需要 Nginx 模板渲染（envsubst）
   或由后端下发 HTML（`<meta http-equiv>` 无法设置 `frame-ancestors`，只能靠响应头）。
   **已于 2026-12-19 收口**：后端新增 `BiFrameAncestors.policyOf(whitelist)`（恒含 `'self'`，域名展开
   `http(s)://<domain>:*`、支持 `*.` 通配，非法条目丢弃，空名单 `'self'`，缺失/停用/过期/匿名空名单失败关闭 `'none'`）
   与 `GET /bi/open/v1/embed/frame-ancestors`（`V88` 登记 `WHITELIST/INTERNAL` 资源行，返回 `X-Bi-Frame-Ancestors`）；
   Nginx `micro-frontend.conf` 内部子请求 `/_bi_embed_frame_ancestors` 透传 `$request_uri`，`/bi/embed` 用
   `auth_request` + `auth_request_set $upstream_http_x_bi_frame_ancestors`（空值映射 `'none'`）动态 `add_header`。
   实测：合法分享 `'self' http://127.0.0.1:* https://127.0.0.1:* http://localhost:* https://localhost:*`，
   未知/停用/过期 → `'none'`，白名单改 `*.example.com` 即时生效；`bi-embed-chain-smoke.py` 16/16、`bi-embed-360.mjs` 8/8。
2. **`build_nacos_routes.py --check` 只验结构不验漂移**：已于 2026-12-12 收口——
   `--check` 补了「兜底 vs 制品 id 集合 + uri」断言，并新增 CI 门禁
   `scripts/check-gateway-route-drift.py`（纯标准库，含零对象守卫）。
   见 [2026-12-12-qa-account-and-route-drift-gates.md](2026-12-12-qa-account-and-route-drift-gates.md)。
3. **`qa_admin` 未随种子下发**：已于 2026-12-12 收口——新增幂等供给命令
   `python scripts/dev/provision-qa-account.py`（口令只从环境读、BCrypt cost=12、经网关登录自检），
   并把冒烟脚本的 401 提示改为可执行提示（区分「口令错」与「账号不存在」）。
   见 [2026-12-12-qa-account-and-route-drift-gates.md](2026-12-12-qa-account-and-route-drift-gates.md)。

## 六、教训

- 「服务自身全绿」不等于「部署侧可用」：M0–M7a 的单测、门禁、真实链路都只覆盖 9013 直连，
  网关路由制品、白名单、镜像清单三处一直是空的，却没有任何门禁会报警。
- **手工生成的制品必须有漂移检测**：`build_nacos_routes.py --check` 只校验结构合法性，不比对
  「兜底 vs 制品」是否一致。
- **`git diff` 路径前缀要在筛选脚本里显式处理**：`under(file, entry.match)` 这种写法在本地手工输入时
  通过、在 CI 里永远 false，属于「只在真实链路暴露」的一类缺陷。
- **旧镜像会让「配置已改」的结论失真**：`/bi/open/**` 白名单同时依赖「auth 库里的远程条目」与
  「auth 镜像里的迁移」；只 `up -d` 不重建镜像时，Flyway 停在 V59，白名单条目不存在，
  而容器照样 healthy。部署类改动必须 `build-service-images.sh` + `--force-recreate` 才能算验过。
- **CORS 与业务白名单是两条独立的门**：写成「换域名被拒」的用例如果只过了 CORS 那层，
  业务白名单可能一次都没被触发。脚本必须显式区分「请求头 Origin（页面自身）」与
  「body.origin（宿主页面）」，并用另一条一次性链接做负向（nonce 一次性，复用会得到 43063 假红）。
- **`Referrer-Policy` / `X-Frame-Options` / `frame-ancestors` 三者互相牵制**：嵌入场景里任意一个
  配错都会让功能「静默不可用」，而且现象是白屏或一句笼统错误。改嵌入策略必须同时核对三行。
- **MSYS 路径转换会悄悄改坏 `--build-arg`**：`/bi` → `D:/.../bi`，镜像构建成功但站点 404。
  Git Bash 下凡是以 `/` 开头的构建参数都要 `MSYS_NO_PATHCONV=1`。
