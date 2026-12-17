# 权限资源化评审：从 `@RequirePermission("码")` 到「资源表 + 资源注解」

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-17 |
| 状态 | 待拍板（P0 未决，见 §八） |
| 关联 | `RequirePermissionInterceptor`、`PermissionHeaderGlobalFilter`、`whale-service-auth`、`scripts/security/gen-perm-seeds.py` |
| 触发 | 评审「注解硬编码权限码 → 接口资源表 + 资源注解 + 启动期自动注册」的设想 |

---

## 一、现状基线（实测）

| 维度 | 数值 | 位置 |
|---|---|---|
| 后端 `@RequirePermission` | 1755 处 / 298 个文件 / 812 个唯一码 | `whale-backend/**`（不含 test） |
| 其中以**常量**引用（`CrmPermissions.XXX` 等） | 220 处 / 91 个码，全部在 CRM | `whale-apps/whale-crm/**` |
| 前端硬编码 `sys:` 权限码 | 1761 处 / 822 个唯一码 / 285 个文件 | `whale-frontend/**` |
| Flyway 已登记权限种子 | 824 行（`V*.sql`） | `whale-service-auth-starter/.../db/migration` |
| 运行时判定 | 网关 `PermissionHeaderGlobalFilter` 解析用户码串 → 头 `X-User-Permissions`；服务侧 `RequirePermissionInterceptor` 只做 `codes.contains(注解值)`，**不读表、不查路径** | 见上 |
| `sys_permission` 的 `path`/`method` 列 | 已存在，且 `V67` 种子已按「注解+映射注解」反推填好（含多端点逗号串）；**仅展示/审计用，不参与鉴权** | `V1__baseline.sql:135`、`V67__permission_seed_coverage.sql` |

结论：**「接口地址—权限码」的数据其实已经有了，只是它是构建期脚本从注解反推写进 `sys_permission.path` 的派生字段，没有独立身份，也没有门禁保证它和代码一致。**

---

## 二、现状的真实缺陷（不是「有字符串」本身）

1. **双真源**：授权时认的是注解里的字符串；角色能拿到哪些码认的是库里 `sys_permission`。「注解有、库里无」→ 超管也拿不到（`listAllCodes()` 只列库里已有码），接口 200 + 全员 403。这条已靠 `V67` + `gen-perm-seeds.py --check` 兜底，但门禁本身有盲点（见 2、3）。
2. **门禁正则盲点（实测）**：`gen-perm-seeds.py` 的 `PERM_RE = @RequirePermission\(\s*"([^"]+)"\s*\)` 只认字面量单行写法，**220 处常量引用（91 个 CRM 码）完全扫不到**；`check-perm-coverage.py` 扫描的是 `"sys:..."` 字面量，同样漏。`--report` 报「799 码、缺失 0」是假安心：实际代码引用 812 个码。
3. **CRM 91 个码的种子只在手工脚本里**：`db/migration-5.83-crm-m6-analytics.sql`（不在 Flyway `db/migration/` 下，按项目既有结论「手工脚本至今没被执行过」），意味着这些码在被扫到的门禁口径里是「已登记之外」的黑洞。
4. **路径元数据靠人肉/脚本反推且无人校验**：控制器路径版本化（`V31`~`V46` 一批 `*_api_path_versioning.sql`）要靠迁移脚本一批批追着改 `sys_permission.path`，改漏了只能靠排障发现。
5. **一个接口 ↔ 一个权限码**：无法表达「一个接口需要多个权限之一」「多个接口共用一个权限码」「同一路径不同 method 不同权限」「资源存在但无需权限（公开/内部）」。权限码与接口地址被绑死在同一个注解上。

---

## 三、你的设想拆解

| 设想 | 评价 | 结论 |
|---|---|---|
| A. 建接口资源表，存各接口地址 | 方向正确，且与现有 `sys_permission.perm_type=API` + `path/method` 语义一致 | **做**，但要独立建 `sys_resource` + `sys_resource_permission`，**不要**继续把地址塞在 `sys_permission.path` 里当唯一载体 |
| B. 资源表关联权限表 | 正确，且是多对多 | **做**，`sys_resource_permission(resource_id, perm_code)`，角色授权仍只认 `sys_permission`，不动 RBAC 主链 |
| C. 接口用资源注解声明，不再在注解里写权限码 | 方向对，但「注解里完全不写码」意味着判权要改成**运行期查表**，这是真正的成本点 | **分两步**：先让资源注解只承载元数据、鉴权仍认码；确认需要动态改绑后再切运行期解析（见 §四-4） |
| D. 服务启动时自动调权限服务注册资源 | 作为**清单发现/对账**有价值；作为**授权真源**不可接受 | **改造后做**：构建期清单为真源（进 Flyway），启动期上报只做 inventory 对账、best-effort、可关 |
| E. 资源不限于接口，还有数据对象 | 与 `sys_permission.perm_type` 的 `DATA/ATTR` 对齐，预留 `resource_type` 即可 | **预留模型，延后落地**；先只登记/展示，不接行/列级数据权限引擎 |

---

## 四、逐点评审

### 4.1 资源表：为什么独立建表，而不是复用 `sys_permission.path`

`sys_permission` 是「可被授予的权限点」，`sys_resource` 是「被保护的对象」。二者不是一一对应：一个 `perm` 对应多条路径（`V67` 里已有逗号拼多路径的写法，如 `sys:agent:knowledge:manage` 7 条）；一个资源可能被多个权限点覆盖（读写分离、管理员与普通用户同接口）；也存在无需权限的资源（公开/内部/登出）。继续用 `path` 逗号串表达，查询、唯一约束、路径匹配、版本化都对不齐。

建议模型（草案，最终以 Flyway 迁移为准）：

```sql
CREATE TABLE sys_resource (
    id            BIGINT       NOT NULL COMMENT '主键（执行期 MAX(id)+ROW_NUMBER 取号，不硬编码）',
    resource_key  VARCHAR(191) NOT NULL COMMENT '稳定资源键：{service}:{METHOD}:{pathPattern}',
    resource_type VARCHAR(16)  NOT NULL COMMENT 'API / DATA_OBJECT / FIELD / MENU / BUTTON',
    service_name  VARCHAR(64)  NOT NULL COMMENT 'spring.application.name',
    http_method   VARCHAR(8)   DEFAULT NULL COMMENT 'GET/POST/...；非 API 为空',
    path_pattern  VARCHAR(512) DEFAULT NULL COMMENT '{id} 占位，与代码映射注解一致',
    resource_name VARCHAR(128) NOT NULL,
    source        VARCHAR(16)  NOT NULL DEFAULT 'ANNOTATION' COMMENT 'ANNOTATION / MANUAL',
    status        TINYINT      NOT NULL DEFAULT 1,
    last_seen_at  DATETIME     DEFAULT NULL COMMENT '启动上报刷新；构建期清单为 NULL',
    create_time / update_time / deleted ...
    UNIQUE KEY uk_resource_key (resource_key)
);

CREATE TABLE sys_resource_permission (
    resource_id BIGINT      NOT NULL,
    perm_code   VARCHAR(128) NOT NULL COMMENT '逻辑关联 sys_permission.perm_code',
    PRIMARY KEY (resource_id, perm_code)
);
```

- 全局表、不按租户分（与 `sys_permission` 一致）；`perm_code` 不以自增 id 关联，避免跨环境号段不同。
- 与 `sys_permission.path/method` 并存期：明确「`sys_permission.path` 降级为展示字段，鉴权/门禁只认 `sys_resource`」，两者由同一生成器产出，避免双写漂移；后续再评估是否删列。

### 4.2 资源注解：承载什么

- **不要一次替换 1755 处注解**。建议新增 `@ApiResource`（或扩展 `@RequirePermission` 加 `name/type/tags` 可选属性），由构建期扫描器从「类级+方法级映射注解 + `@RequirePermission`」自动派生资源键；只有需要覆盖默认值（一个方法多权限、公开接口显式标注、资源名不想取 Javadoc 首句）时才手写 `@ApiResource`。
- 扫描器不要用正则：现有门禁已在常量引用上漏了 220 处。P2 换成**编译期注解处理器**（或基于 JavaParser 的独立扫描脚本），要求能解析常量引用/多行注解/`value =` 写法；并加「每个带映射注解的方法要么有资源、要么显式 `@PublicApi`/白名单」的完整性门禁（扫描对象为 0 时 rc=1，按项目红线做负向验证）。
- 权限码仍留在 `@RequirePermission` 里到 P4 之前不动，保证已全绿的 8 条业务链路冒烟零回归。

### 4.3 启动期自动注册：可以上报，不能当真源

反对把「服务启动调用 auth 写表」作为授权真源，理由都是本项目已经踩过的坑：

1. **交付口径**：私有化是「先跑 Flyway 迁移、后起服务」，迁移才是唯一可复现真源（`gen-perm-seeds.py` 文档已立此口径）。启动期副作用注册出的行在交付包里不存在，且每次部署结果依赖 34 个服务的启动顺序。
2. **启动顺序/可用性**：auth 未起来或抖动时服务起不起？强依赖会把 auth 变成全站启动单点；弱依赖则首次启动缺行，首访 403。
3. **多实例与滚动发布**：同服务多副本并发 upsert、新旧版本同时在跑时「旧路径是否删除」无解；自动删会误删蓝绿实例仍在用的行，不删则残余越积越多。
4. **权限归属**：34 个服务都直连 auth 库或拿写接口，权限模型被 34 个上游耦合；auth 也没有现成的内部资源写入接口与令牌口径。
5. **噪声**：本地起单个服务、测试容器、`--all-default` 巡检都会写生产结构，清单不可评审、diff 不可见。
6. **门禁反向**：没有 PR diff 就看不到「新增/删除/改绑了哪些资源」，出事故无法在合并前拦住。

**推荐形态**：构建期清单（`gen-perm-seeds.py` 升级产出 JSON + Flyway SQL 迁移）= 真源；启动期 **`ResourceReporter`**（放进 `whale-spring-boot-starter` 或 auth-sdk）：`ApplicationRunner` 异步批量上报，带 `instanceId`/应用版本/清单 checksum，超时+退避+失败仅 WARN、绝不阻塞启动，auth 端 upsert 只刷 `last_seen_at` 不删行；用途是巡检/治理页回答「哪些服务上报了清单外的路径」「哪些资源太久没被看见」，默认只告警、配置可关。上报走 `http://whale-service-auth/...` 内网地址 + `resolveOutboundToken()`（`resolveToken()` 在 issuers 模式返回空串，静默不发头）。

### 4.4 运行期判权：三档，建议停在第 2 档

| 档位 | 做法 | 评价 |
|---|---|---|
| 1（现状） | 注解码 → 网关头码 → `contains` | 最快、无新增依赖；缺点是「注解码 vs 库」双真源仍在，且改绑必须改代码发版 |
| 2（推荐中期） | 服务启动/刷新时从 auth 拉「`service + method + pathPattern → requiredCodes`」快照到本地内存，拦截器用 Spring `PathPattern` 匹配后判码；Redis 广播（auth 已有 `AuthPermissionCacheInvalidator` / Redisson RTopic）触发刷新 | 支持后台改绑、单接口多权限、公开资源；新增的是**本地内存查表**而非每请求远程调用；需 fail-closed 并有「缺资源」启动对账告警 |
| 3（不推荐） | 网关按路径表统一判权 | 版本化路径（`/x/v1/...`）、通配、白名单、`/internal/**`、网关不剥前缀等既有约定会和匹配器打架；网关匹配失败必须全拒，一点漏配就是全站 403 或越权放行 |

档位 1→2 必须带开关 `whale.permission.resource-driven.enabled`（默认关），按服务灰度（先 auth 自身 + audit），保留注解码兜底回退。

### 4.5 数据对象资源

- 先只定 `resource_type ∈ {DATA_OBJECT, FIELD}` 与命名规范（如 `data:{domain}:{object}`、`data:{domain}:{object}:{field}`），支持注解登记 + 清单展示 + 角色授权树可见；**不接**数据权限执行引擎（行级/列级是 ABAC 策略域，`sys_permission_strategy` 已有雏形，另立项）。
- 没有消费方（前端权限树/审计报表/数据权限）之前不做，避免为「可能会用」加一层无人读的表。

### 4.6 明确不做

- 不做启动期「auth 不可用则服务起不来」的强注册；
- 不做自动删除资源（只置 `status=0`/告警，离线清理走人工/定时治理）；
- 不让 34 个服务直连 auth 库写 `sys_resource`；
- 不在本次改动里顺手把 `@RequirePermission` 全删/全改（812 码、8/8 链路冒烟刚全绿，风险收益不匹配）。

---

## 五、目标形态

```
代码（@RequirePermission + 映射注解 [+ @ApiResource]）
        │  构建期扫描（P2，替换正则，支持常量/多行）
        ▼
资源清单 JSON（入库评审）──► 生成 Flyway SQL（sys_resource / sys_resource_permission / sys_permission 种子）
        │                                   │
        │（P3 可选）启动上报 checksum       ▼
        └──────────────► auth 资源表（唯一真源之一）──► 本地快照（P4）──► 拦截器判权
                                                            │
前端按钮/菜单 ← sys_permission（不变）                        └─ 广播失效（复用 Redisson）
```

---

## 六、分阶段计划

| 阶段 | 内容 | 主要产出 / 涉及文件 | 验收 / 门禁 |
|---|---|---|---|
| **P0 拍板** | 回答 §八 四问，定运行期档位（默认 P0→P2 落地，P4 待确认再开） | 本文件补「已决」段 | 四问有明确结论 |
| **P1 数据模型 + 内部接口** | `V68__resource_registry.sql` 建两表；auth 增加 `Resource` 聚合/仓储/内部 upsert 接口（`POST /auth/internal/resources/report`，幂等批量，校验内网令牌）；治理查询接口（资源分页、按服务/类型过滤、缺清单告警数） | `whale-service-auth` 四层 + `db/migration/V68`；`whale-auth-sdk` 契约 | 迁移在空库/金仓回归通过；单测覆盖幂等/部分失败；不硬编码 id（`MAX(id)+ROW_NUMBER`） |
| **P2 构建期清单 + 门禁** | 升级 `scripts/security/gen-perm-seeds.py`：解析常量引用（先修 CRM 91 码盲点，把 `migration-5.83-*` 等手工 CRM 种子收编进 `V*.sql`）；同时 emit 资源清单与资源种子 SQL；新增门禁 `check-resource-coverage.py`（每个映射方法必须挂资源或显式公开；扫描 0 对象 rc=1；负向验证）接 CI | `scripts/security/*`、`.github/workflows`、auth 迁移 | 门禁在删掉一条修复对象后 rc=1；`--check` 全绿；812 码 + 资源清单一致 |
| **P3 启动上报（可关）** | `ResourceReporter` 放 starter：异步、批量、超时退避、失败 WARN、不影响启动；上报清单 checksum + 应用版本；auth 只刷新 `last_seen_at`，不删行；治理页/脚本给「库里有清单无」「清单有库里无」两类差异 | `whale-spring-boot-starter` 新增 `security/resource` 包；巡检脚本扩展 | 杀掉 auth 时业务服务启动耗时不变、日志可见降级；重复上报幂等；`service-fleet-smoke` 34/34 仍全绿 |
| **P4 运行期资源驱动（灰度，待定）** | 服务侧本地快照加载 + `PathPattern` 匹配 + 广播刷新；开关默认关；按服务灰度；注解码兜底 | 拦截器改造、缓存/广播、配置 | 单测覆盖匹配优先级/版本路径/通配；灰度服务链路冒烟全绿；回切开关一分钟内生效 |
| **P5 数据对象资源** | `DATA_OBJECT/FIELD` 命名规范 + 示例登记 + 权限树展示；不接执行引擎 | auth 查询接口、管理端页面 | 仅在 P0 确认有消费方后启动 |
| **P6 收口** | 文档（`docs/design/ddd-whale-auth.md`、本计划）、`sys_permission.path` 降级说明、镜像重建 + 34 巡检 + 8 条业务链路冒烟 | 文档、验证记录 | `git status` 干净、`origin/main..HEAD=0`；全链路无回归 |

工作量粗估：P1 约 1–2 天，P2 约 2–3 天（常量解析 + 收编 CRM 种子是重点），P3 约 1–2 天，P4 约 3–5 天（含灰度与回归），P5/P6 视拍板。

---

## 七、风险与回滚

| 风险 | 缓解 |
|---|---|
| 资源键与真实路径不一致（版本化前缀、`@RequestMapping(version=)`） | 清单生成直接复用 `gen-perm-seeds.py` 已有 class-level + version 解析，不另写一套；门禁比对 `path_pattern` 与代码 |
| 常量解析器漏写法 | 改为语法级解析（注解处理器/JavaParser）而非正则；扫描 0 对象 rc=1；负向验证 |
| P4 切资源驱动后「缺行」静默 403/放行 | 启动期对账 + 缺资源 fail-closed 且只影响该接口；开关回退到注解码判定 |
| 与既有 `sys_permission.path` 双写漂移 | 同一生成器同批产出；P6 前明确其只读展示定位 |
| 手工脚本种子（CRM 等）未进 Flyway | P2 一次性收编进 `V*.sql` 并纳入 `gen-perm-seeds` 真源口径 |

---

## 八、待拍板（P0）

1. **运行期判权档位**：只做到 P2/P3（资源表作为治理与清单，鉴权仍按注解码），还是明确要 P4（后台改绑即时生效、接口上不写码也能判权）？
2. **注解形态**：保留 `@RequirePermission("码")` 只新增 `@ApiResource` 派生资源，还是允许资源注解完全取代权限码（后者必须同时上 P4）？
3. **数据对象资源的消费方**：P5 是否现在就要（权限树展示/数据权限），还是先只预留 `resource_type` 枚举？
4. **`sys_permission.path/method` 的归宿**：保留为展示字段（推荐），还是资源表稳定后删除该两列？
