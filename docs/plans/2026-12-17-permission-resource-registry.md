# 权限资源化：接口资源管理（类 Swagger 扩展）+ 权限表受控/白名单 + ABAC 数据资源

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-17（v2，已记录 P0 决策） |
| 状态 | B0/B1/B2 已完成：全部 36 个业务服务已接入资源清单与资源驱动开关，OpenAPI 聚合接口与页面已上线；ABAC-M1–M3 在 CRM 客户档案单点试点；P0 前置收口完成（auth 资源驱动默认开启、资源清单支持注解退场后种子继承）；P1 观测接线与运行期实采、P2/P3 注解退场（批次 1–8，**main 源码 `@RequirePermission` 已全量清零：0 文件 / 0 处；`whale-i18n-sdk` 控制器按开启宿主归属资源清单**）、P4 注解 `@Deprecated` 与退场门禁（基线 0 文件 / 0 处）已落地 |
| 关联 | `RequirePermissionInterceptor`、`PermissionHeaderGlobalFilter`、`sys_gateway_whitelist`、`sys_permission`、`whale-service-auth`、`scripts/security/gen-perm-seeds.py` |
| 触发 | 评审「注解硬编码权限码 → 接口资源表 + 资源注解 + 启动期自动注册」 |

---

## 〇、P0 已决（2026-12-17）

1. **形态**：做成「像 Swagger、但要扩展」的接口资源管理体系——有接口资源管理页面（不止看文档），所有接口注册进资源表与权限表、受管控或进白名单。
2. **P4 做**：运行期资源驱动判权纳入范围（本地快照 + PathPattern + 广播刷新）。
3. **ABAC 也做**：不只 `@ApiResource`（接口资源），还要**数据资源注解**（数据对象/字段），作为 ABAC 的资源底座。
4. **改造节奏**：分服务、分批改造；**当前批次只改权限服务（whale-service-auth）**。控制器上的 `@RequirePermission` 完全去掉要等体系建立后，前期兼容保留。
5. **数据对象资源的消费方**：见 §四-5 说明；ABAC 引擎是主要消费方，权限树/管理页与审计是前两批消费方。
6. **`sys_permission.path/method` 两列**：资源表稳定后再决定是否删除；过渡期保留并明确为只读展示字段。
7. **接口文档两态（2026-12-17 追加）**：正式环境只展示「允许外部调用」的接口；内部环境（联调/测试）展示全部接口；管理员界面可设置（全局 `doc_mode` + 单资源 `visibility`），见 §3.3。
8. **数据权限（ABAC）先设计、后开发（2026-12-17 追加）**：模型/注解/策略/执行点/缓存/审计先在 §3.6 定稿，代码实现排到接口资源体系之后（M1–M3 延后排期）。

---

## 一、现状基线（实测）

| 维度 | 数值 | 位置 |
|---|---|---|
| 后端 `@RequirePermission` | 1755 处 / 298 个文件 / 812 个唯一码 | `whale-backend/**`（不含 test） |
| 其中以**常量**引用（`CrmPermissions.XXX` 等） | 220 处 / 91 个码，全部在 CRM | `whale-apps/whale-crm/**` |
| 前端硬编码 `sys:` 权限码 | 1761 处 / 822 个唯一码 / 285 个文件 | `whale-frontend/**` |
| Flyway 已登记权限种子 | 824 行（`V*.sql`） | `whale-service-auth-starter/.../db/migration` |
| 运行时判定 | 网关解析用户码串 → 头 `X-User-Permissions`；服务侧拦截器只做 `codes.contains(注解值)`，**不读表、不查路径** | `PermissionHeaderGlobalFilter` / `RequirePermissionInterceptor` |
| 既有白名单 | `sys_gateway_whitelist`（`path_pattern`+`http_method`+`scope`，网关每 60s 拉取）+ 网关 yml 兜底 | `V13__gateway_whitelist.sql` |
| `sys_permission.path/method` | 已存在，`V67` 种子已按注解+映射注解反推填充（多端点逗号串）；**仅展示，不参与鉴权** | `V1__baseline.sql:135`、`V67` |
| springdoc | 已在父 pom 管理（3.1.1），仅 5 个模块引入（starter/auth/file/message + 父 pom） | 需在接口文档聚合阶段补齐 |
| 管理端前端 | `whale-frontend/admin/src/pages/permission`、`pages/system/*` | 新页面落 `pages/system/api-resource` 或 `pages/permission/resource` |

---

## 二、现状的真实缺陷

1. **双真源**：授权时认注解字符串；角色能拿到哪些码认库里 `sys_permission`。注解有库里无 → 超管也 403（`listAllCodes()` 只列库里已有码）。已靠 `V67` + `gen-perm-seeds.py --check` 兜底，但门禁有盲点。
2. **门禁正则盲点（实测）**：`gen-perm-seeds.py` 只认 `@RequirePermission("...")` 字面量单行，**220 处常量引用（91 个 CRM 码）扫不到**；`--report` 报「799 码、缺失 0」是假绿，实际引用 812 个码。
3. **CRM 91 码种子只在手工脚本**：`db/migration-5.83-crm-m6-analytics.sql`（不在 Flyway），门禁口径外黑洞。
4. **路径元数据无校验**：控制器路径版本化（`V31`~`V46`）靠一批迁移手追 `sys_permission.path`，改漏只能排障发现。
5. **一接口 ↔ 一权限码**：表达不了「一接口多权限」「多接口一权限」「同路径不同 method 不同权限」「有资源但公开/白名单」。

---

## 三、目标体系

### 3.1 三层模型

```
资源（被保护对象）                          权限（可授予）              主体
sys_resource  ──<  sys_resource_permission  >──  sys_permission  ──< sys_role_permission <── sys_user_role
  │  type: API / DATA_OBJECT / FIELD / MENU / BUTTON          （角色授权主链不变）
  │  access_mode: PERMISSION / WHITELIST / INTERNAL / UNGOVERNED
  ├── 白名单关联：命中 sys_gateway_whitelist(path_pattern, method) → WHITELIST
  └── ABAC：sys_abac_policy(subject, resource_key/pattern, action, condition_json) ← 数据资源配置
```

- **资源表**是「被保护对象」的清单与治理面；**权限表**仍是可授予权限点；角色授权不动。
- 治理要求：**每个 API 资源必须落到 PERMISSION（已绑定权限）或 WHITELIST（已进白名单）或 INTERNAL（内网令牌接口）；落不进 = UNGOVERNED，门禁失败 / 页面红标**。
- 控制台里可直接把 `UNGOVERNED` 资源改绑权限或一键加白名单（写 `sys_gateway_whitelist`，带 `source=MANUAL` 与 `remark` 必填原因），均走 `@AuditLog`。

### 3.2 资源注解

- **`@ApiResource`**（接口）：可选。默认由扫描器从类级/方法级映射注解 + `@RequirePermission` 自动派生资源键；需要覆盖（一方法多权限、显式公开、自定义资源名/分组/标签）时手写：
  ```java
  @ApiResource(key = "auth:user:detail", name = "查询用户详情", group = "用户管理", mode = AccessMode.PERMISSION)
  ```
- **`@DataResource` / `@DataField`**（ABAC 数据资源，ABAC 里程碑落地）：
  ```java
  @DataResource(key = "crm:customer", name = "客户档案", actions = {READ, UPDATE, EXPORT})
  public class CustomerDTO { @DataField(key = "amount", name = "合同金额", sensitive = true) private BigDecimal amount; }
  ```
- 资源键规范：API `{service}:{METHOD}:{pathPattern}`；数据对象 `data:{domain}:{object}`；字段 `data:{domain}:{object}:{field}`；菜单/按钮沿用 `perm_code`。
- 兼容期：`@RequirePermission` 保留为判权兜底与一致性断言（见 3.4）。

### 3.3 接口资源管理页面（类 Swagger 扩展）

页面内容（`whale-frontend/admin`，菜单挂系统管理下）：

1. **资源总览**：按服务、资源类型、治理状态（UNGOVERNED/PERMISSION/WHITELIST/INTERNAL）、来源（清单/手写/上报）筛选；列：`METHOD 路径`、服务名、控制器.方法、资源名称、绑定权限码、治理状态、最近上报时间、状态。
2. **资源详情**：方法/路径/参数/请求响应结构（聚合各服务 `/v3/api-docs` 后渲染，见下）、绑定权限列表（可编辑）、命中的白名单规则（可跳转/新增）、上报实例与版本、变更记录（审计）。
3. **治理操作**：绑定/解绑权限（写 `sys_resource_permission`，`MANUAL` 覆盖标注 `source`）、加入白名单（写 `sys_gateway_whitelist`，必填原因）、标记 INTERNAL、停用资源；均需权限码 + `@AuditLog`。
4. **差异视图**：清单有库无（未跑迁移/漏上报）、库有清单无（脏数据/旧版本）、上报有清单无（服务跑了未登记路径）、未治理资源数。
5. **Swagger 能力与文档两态**：
   - `sys_resource.visibility ∈ {INTERNAL, EXTERNAL}`：`EXTERNAL` = 允许外部调用，正式环境文档展示；默认 `INTERNAL`（仅内部联调可见）。
   - `sys_api_doc_setting` 全局键 `doc_mode ∈ {AUTO, EXTERNAL_ONLY, ALL}`（管理员界面可设）：`AUTO` 按部署环境判定（prod → EXTERNAL_ONLY，其余 → ALL）；`EXTERNAL_ONLY` 只出 `visibility=EXTERNAL` 的资源；`ALL` 全量。
   - 文档查询/页面按生效模式过滤：正式环境只出现 `EXTERNAL` 接口（可按服务过滤），内部环境（联调）展示全部（含 `INTERNAL` 与未治理提示）。
   - 按服务聚合 `/v3/api-docs`（auth 代理或网关聚合，按需缓存）；未引入 springdoc 的服务在批次里逐个补 starter 依赖；在线调试（Try it out）复用现有网关 + 当前登录会话，首版可以不开放或仅对平台超管开放。

管理接口权限种子（V68 同批）：`sys:auth:resource:list`、`sys:auth:resource:edit`、`sys:auth:resource:whitelist`、`sys:auth:resource:sync`（触发清单/上报对账），附菜单种子；号段按 `MAX(id)+ROW_NUMBER` 取号。

### 3.4 判权与兼容

- **构建期清单 = 真源**：扫描器（语法级，替换正则）产出资源清单 JSON（入库评审）+ Flyway SQL（`sys_resource` / `sys_resource_permission` / `sys_permission` 种子）。
- **启动期上报 = inventory 对账**：`ResourceReporter` 异步批量上报，带实例/版本/checksum，超时退避、失败仅 WARN、不阻塞启动；auth 只刷新 `last_seen_at` 不删行。默认开、可关。
- **运行期（P4）**：auth 自己先切。本地快照 `(service, method, pathPattern) → resource + required perm codes`，Spring `PathPattern` 匹配；刷新靠启动加载 + Redisson 广播（已有 `AuthPermissionCacheInvalidator` 模式）。
- **兼容规则（灰度期，与实现对齐）**：开关 `whale.permission.resource-driven.enabled` 在 35 个业务服务默认开、auth 自证后也默认开（环境变量可回退）。业务服务（starter）判权顺序：快照未加载成功 → 回落注解路径（仅业务服务；auth 用本地库快照，无回落）；快照已加载 → 命中资源行则按治理状态判权，若方法上仍有 `@RequirePermission` 则校验其值与快照绑定一致（不一致 → 403 + WARN + 指标 `mismatch`，防双真源漂移）；带注解但缺资源行 → fail-closed 403（`missing`）；无注解且无资源行 → 放行（仅框架端点，门禁约束已接入服务不得出现）；`UNGOVERNED` → 403。
- **注解退场前置（P0）**：`gen-resource-manifest.py` 在源码无 `@RequirePermission` 时继承既有 Flyway 资源行（`sys_resource` + `sys_resource_permission`，`classifiedBy=manifest-inherited`），资源表成为真源；`check-resource-coverage.py` 改为要求已接入服务**全部接口**有资源行、校验运行期首条命中不被模板行遮蔽、禁止残留已删除接口的资源行；`gen-perm-seeds.py` 权限码来源取「注解 ∪ 资源绑定」，删注解后门禁不假红。
- **注解退场**：P0 通过后按「先业务域、后鉴权域」分批删 `@RequirePermission`；退场前它仍是兜底与一致性哨兵。**`whale-service-auth` 不先退场**：它是资源清单/快照源、拦截器与 `sys_resource` 种子的宿主，也是判权兜底的最后一道哨兵，且含 125 个 `sys:auth:*` 高敏端点（用户/角色/权限/租户/网关黑白名单），须待业务域全部退场并完成运行期自证后单独作为最后批次处理。

### 3.5 分服务批次

| 批次 | 范围 | 内容 | 退出条件 |
|---|---|---|---|
| **B0（当前）** | 基础设施 + `whale-service-auth` | V68 建表+种子；auth 资源聚合/仓储/内部上报与查询接口；构建期清单生成器（修常量盲点、收编 CRM 手工种子）；`ResourceReporter`；auth 管理接口 + admin 管理页（总览/详情/治理/差异）；auth 自身开资源驱动开关（灰度自证） | auth 自身所有受保护接口均有资源且治理状态非 UNGOVERNED；单测+门禁+管理页可用 |
| **B1** | 选 2–3 个试点服务（建议 gateway、audit、file） | 补清单与资源行、开 `ResourceReporter`、按需补 springdoc、OpenAPI 聚合上线 | 试点服务资源驱动判权开且链路冒烟全绿 |
| **B2…Bn** | 其余业务应用按域分批（oa/pdm/workflow → crm/erp/mes → 其余） | 每批：清单生成 → 迁移 → 上报 → 开关灰度 → 回归链路 | 每批 `check-resource-coverage` 绿 + 对应链路冒烟绿 |
| **ABAC-M1（设计已定，开发延后）** | 公共 SDK | `@DataResource`/`@DataField`、数据资源登记进 `sys_resource`、对象级判权（服务方法切面） | 对象级授权可用、权限树可见 |
| **ABAC-M2（设计已定，开发延后）** | 公共 SDK + 试点域 | 字段级：出参按字段权限脱敏/裁剪；`sys_abac_policy` + 管理页 | 试点域字段级生效、单测覆盖 |
| **ABAC-M3（设计已定，开发延后）** | 按域逐批 | 行级：MyBatis 拦截器按策略注入条件（condition JSON），逐域开白名单式接入 | 每域单独评审后开启，默认关 |

### 3.6 数据权限（ABAC）设计稿（先设计，开发延后）

**定位**：ABAC 消费 `sys_resource` 的数据对象/字段资源与 `sys_abac_policy` 策略，执行点在业务服务（PEP），判权数据（策略快照）从 auth 下发。

1. **资源声明（对象 + 字段）**
   - `@DataResource(key="data:crm:customer", name="客户档案", domain="crm", actions={READ,UPDATE,EXPORT,DELETE})` 标注在聚合/DTO/服务方法上；`@DataField(key="amount", name="合同金额", sensitive=true, mask="***")` 标注在字段/DTO 属性上；字段资源 `parent_key` 指向对象资源键。
   - 构建期扫描器把注解产出到资源清单 JSON + Flyway 种子（与 API 资源同一管线、同一门禁：未登记/未治理即失败）。`resource_type=DATA_OBJECT/FIELD`，`service_name` 记声明方服务。
2. **策略模型 `sys_abac_policy`**
   - 字段：`policy_code`(唯一)、`resource_pattern`（`data:crm:customer`、`data:crm:customer:amount`、`data:crm:*`）、`action`（READ/UPDATE/EXPORT/DELETE…）、`subject_type`（ROLE/USER/DEPT/ATTR）、`subject_value`、`effect`（ALLOW/DENY，DENY 优先）、`condition_json`（行过滤/字段规则：`{"field":"dept_id","op":"IN","value":"$user.deptId"}`、`{"mask":"amount"}`）、`priority`、`status`、审计列。
   - 判定：`(resource_key, action, subject集合)` 匹配 → 优先级 + DENY 覆盖 → 默认拒绝（字段级默认原样但对象级必须显式放行；字段敏感项默认脱敏，白名单式开放）。缓存键 `whale:{tenantId}:cache:auth:abac:{userId}`，变更走现有 Redisson 广播失效（复用 `AuthPermissionCacheInvalidator` 模式）。
3. **执行点 PEP（业务服务内，SDK 提供）**
   - 对象级：服务方法切面读 `@DataResource`/参数，调 auth-sdk `AbacDecision`（本地策略快照 + 缓存），无权限抛统一 403；批量查询可按集合一次判定。
   - 字段级：出参序列化阶段（Jackson `BeanSerializerModifier` / `ResponseBodyAdvice`）按策略对 `@DataField` 做脱敏（`mask`）或字段裁剪；`@JsonView` 不动，避免与既有接口序列化冲突。
   - 行级：MyBatis `Interceptor` 解析 SQL 表 ↔ `resource_key` 映射（清单显式声明 `table_name`），注入 `AND dept_id IN (...)` 类条件；只对开启行级策略的域生效，默认关，可回滚。
4. **管理面**：授权树挂数据对象/字段节点；策略 CRUD 页面 + 命中预览（选用户/角色看可见对象/字段）；接口资源页数据资源 Tab。
5. **审计与可观测**：对象级拒绝/字段级脱敏/行级注入计数打点；审计日志带 `resource_key`、`action`、`policy`。
6. **排期**：本节仅设计定稿，开发延后到接口资源体系（B0–B1）稳定后按 ABAC-M1→M2→M3 逐里程碑排期。

---

## 四、关键设计与评审结论

### 4.1 资源表为什么独立建

`sys_permission` 是「可被授予的权限点」，`sys_resource` 是「被保护对象」，不是一一对应（一码多路径、一路径多码、公开/白名单资源无权限码）。独立建表 + 多对多关联，才能表达上述所有组合。

```sql
CREATE TABLE sys_resource (
    id            BIGINT       NOT NULL,
    resource_key  VARCHAR(191) NOT NULL COMMENT '{service}:{METHOD}:{pathPattern} / data:{domain}:{object}[:{field}]',
    resource_type VARCHAR(16)  NOT NULL COMMENT 'API / DATA_OBJECT / FIELD / MENU / BUTTON',
    parent_key    VARCHAR(191) DEFAULT NULL COMMENT '字段→数据对象 / 子资源',
    service_name  VARCHAR(64)  NOT NULL,
    http_method   VARCHAR(8)   DEFAULT NULL,
    path_pattern  VARCHAR(512) DEFAULT NULL,
    resource_name VARCHAR(128) NOT NULL,
    source        VARCHAR(16)  NOT NULL DEFAULT 'MANIFEST' COMMENT 'MANIFEST / ANNOTATION / MANUAL / REPORT',
    access_mode   VARCHAR(16)  NOT NULL DEFAULT 'UNGOVERNED' COMMENT 'PERMISSION / WHITELIST / INTERNAL / UNGOVERNED',
    status        TINYINT      NOT NULL DEFAULT 1,
    last_seen_at  DATETIME     DEFAULT NULL,
    last_seen_ver VARCHAR(64)  DEFAULT NULL,
    create_time / update_time / deleted ...,
    UNIQUE KEY uk_resource_key (resource_key)
);

CREATE TABLE sys_resource_permission (
    resource_id BIGINT       NOT NULL,
    perm_code   VARCHAR(128) NOT NULL COMMENT '逻辑关联 sys_permission.perm_code',
    PRIMARY KEY (resource_id, perm_code)
);

CREATE TABLE sys_abac_policy (            -- ABAC-M2 用，先规划
    id BIGINT NOT NULL,
    policy_code VARCHAR(64) NOT NULL,
    resource_pattern VARCHAR(191) NOT NULL COMMENT '支持 data:crm:customer:*',
    action VARCHAR(32) NOT NULL COMMENT 'READ/UPDATE/EXPORT/DELETE...',
    subject_type VARCHAR(16) NOT NULL COMMENT 'ROLE/USER/DEPT/ATTR',
    subject_value VARCHAR(128) NOT NULL,
    effect VARCHAR(8) NOT NULL DEFAULT 'ALLOW',
    condition_json JSON DEFAULT NULL COMMENT '行过滤/字段脱敏条件',
    status TINYINT NOT NULL DEFAULT 1,
    ...,
    UNIQUE KEY uk_abac_policy (policy_code)
);
```

约束：全局表不分租户（与 `sys_permission` 一致）；不硬编码 id（`MAX(id)+ROW_NUMBER()` 执行期取号）；迁移进 Flyway `V*.sql`。

### 4.2 启动期自动注册：上报可以，真源不行

真源放构建期清单（私有化交付先迁移后起服、auth 未起/抖动、多实例与滚动发布、删除语义、34 服务写 auth 库、本地巡检污染、PR 无 diff 不可评审）。启动期 `ResourceReporter` 只做 inventory 对账：异步、批量、超时退避、失败 WARN、不阻塞；auth 只刷 `last_seen_at` 不删行；走 `http://whale-service-auth/...` + `resolveOutboundToken()`。

### 4.3 运行期三档

| 档位 | 做法 | 结论 |
|---|---|---|
| 1 现状 | 注解码 → 头码 → `contains` | 兼容期兜底保留 |
| 2 资源驱动（**P4 采用**） | 本地快照 + `PathPattern` + Redisson 广播刷新，缺资源 fail-closed | 做，auth 先行 |
| 3 网关按路径统一判权 | 版本化路径/通配/白名单/`/internal` 冲突 | 不做 |

### 4.4 白名单治理

- 复用 `sys_gateway_whitelist`，不另建表；资源 `access_mode=WHITELIST` 的判定 = 存在启用且 `(path_pattern, http_method)` 命中资源的白名单行。
- 管理页新增白名单必须 `remark` 非空 + `@AuditLog`；白名单变更沿用网关 60s 拉取节奏（可加立即刷新内部接口）。
- `INTERNAL` = `/internal/**` 或显式标记，走内网令牌（沿用 `check-internal-token-clients.py` 口径），网关不放行外部直访。

### 4.5 「数据对象资源的消费方」是什么意思

「消费方」= **谁会读这份数据资源登记来做决定或展示**。如果没有任何代码/页面/引擎读它，登记进表就只是死元数据（做了也白做）。数据资源至少要有下面几类消费方之一：

1. **ABAC 策略引擎（真正的主力消费方）**：判权时按 `resource_key`（`data:crm:customer:amount`）查 `sys_abac_policy`，决定某用户/角色/部门能否读该对象、看该字段、导出；这是数据资源登记存在的根本理由。
2. **ABAC 执行点 PEP（第二消费方，挂在业务服务里）**：对象级 = 服务方法切面校验；字段级 = 出参序列化时按策略脱敏/裁剪；行级 = SQL 拦截器注入过滤条件。没有 PEP，策略配了也不生效。
3. **权限管理与授权页面**：角色授权树把数据对象/字段作为可勾选资源展示（与 API 权限同一套页面）。
4. **管理端接口资源页**：做数据资源清单、字段血缘、敏感字段标识展示。
5. **审计/前端动态渲染**：审计记录操作对象键；前端按数据字段权限显隐列。

所以本次拍板的 ABAC 顺序是：先让登记（`@DataResource`/`@DataField` → `sys_resource`）+ 管理页/授权树可见落地（ABAC-M1），再接对象级执行点（M1 末）、字段级（M2）、行级（M3，逐域开）。**每加一类执行点必须同时有对应消费方和回归用例，不做无人读的表。**

### 4.6 明确不做

- 不做「auth 不可用服务起不来」的强注册；不自动删资源（只置停用/告警，离线治理）。
- 不让业务服务直连 auth 库写资源表；不一次性删 1755 处注解。
- 不在资源表稳定前删 `sys_permission.path/method`。

---

## 五、批次 B0 任务卡（whale-service-auth 先行）

| # | 任务 | 产出 / 位置 | 验收 |
|---|---|---|---|
| 1 | `V68__api_resource_registry.sql` | `sys_resource`、`sys_resource_permission`、`sys_abac_policy`(预留)、权限点/菜单种子、把 `migration-5.83-crm-m6-analytics.sql` 等手工 CRM 种子收编入 `V*.sql` | 空库/金仓迁移回归通过；幂等；不硬编码 id |
| 2 | auth 资源领域与仓储 | `domain/aggregate/ResourceAggregate`、`ResourceRepository`、infra PO/Mapper/assembler | 单测（不变量、key 唯一、access_mode 状态机） |
| 3 | auth 内部接口 | `POST /auth/internal/resources/report`（批量幂等 upsert，只刷 `last_seen_*`）；`GET /auth/internal/resources/snapshot?service=`（运行期快照） | 内网令牌校验；重复上报幂等；单测 |
| 4 | 管理接口 | 资源分页/详情/绑定权限/加白名单/标记 INTERNAL/差异统计；每接口带 `@RequirePermission("sys:auth:resource:*")` + `@AuditLog` | 接口测试 + checkstyle |
| 5 | 管理页面 | `whale-frontend/admin` 新接口资源页（总览/详情/治理/差异）；按 i18n 规范 | lint/build 绿；真实点验 |
| 6 | 清单生成器升级 | `scripts/security/gen-perm-seeds.py` 改语法级扫描（修 CRM 常量 220 处盲点），emit 资源清单 JSON + 资源/权限种子 SQL；新增 `check-resource-coverage.py`（含 UNGOVERNED 禁入 CI；扫描 0 对象 rc=1；负向验证） | 门禁负向验证 rc=1；`--check` 全绿；812 码一致 |
| 7 | `ResourceReporter` | `whale-spring-boot-starter` 新增 `security/resource` 包（`ApplicationRunner` 异步、退避、可关） | auth 不来时启动不变慢；重复上报幂等 |
| 8 | auth 自证资源驱动 | auth 自身拦截器接本地快照 + 开关（默认关），auth 23 个 controller 文件资源行齐全 | 开关开/关两条路径单测；链路冒烟全绿 |

---

## 六、风险与回滚

| 风险 | 缓解 |
|---|---|
| 资源键/路径与真实版本化路径不一致 | 清单复用 `gen-perm-seeds.py` 既有 class-level + `version=` 解析；门禁比对 |
| 扫描器漏写法 | 改语法级解析；0 对象 rc=1；负向验证 |
| 资源驱动切换后缺行 | 启动对账 + fail-closed 只影响该接口 + 开关回退注解码 |
| 白名单被滥用放行 | 白名单新增必填原因 + 审计 + 管理页差异视图持续暴露豁免面 |
| ABAC 字段级误脱敏/漏脱敏 | 默认不脱敏，按域开启；试点域全量回归；敏感字段清单门禁 |
| 手工种子未进 Flyway | B0 #1 一次性收编并纳入真源口径 |
| 双写 `sys_permission.path` 漂移 | 同批生成器产出；`path/method` 明确只读展示，稳定后再议删列 |

---

## 七、遗留待定

- `sys_permission.path/method` 是否删除：资源表稳定后再定（用户已明确）。
- OpenAPI 聚合是否开放在线调试（Try it out）：B1 页面成型时定。
- ABAC 行级拦截的接入范围与性能预算：M3 按域评审。

---

## 八、实施进度

### 2026-12-17（B0 完成）

- V68 建表 + 权限点/菜单种子、V69 收编手工 CRM 种子、V70 auth 资源清单（153 条）、V71 菜单。
- 资源领域/仓储/内部上报/管理接口/管理页；扫描器语法级（`perm_scan.py`）、清单生成器与覆盖门禁；`ResourceReporter`；auth 资源驱动自证。
- 接口文档两态：`doc_mode` 设置接口 + `ApiDocVisibilityCustomizer` 裁剪 auth `/v3/api-docs`。

### 2026-12-18（B1 试点：whale-ops-audit / whale-service-file）

- V72 试点资源清单 61 条（audit 13 + file 48）：audit 2 个日志上报接口归类 WHITELIST（匹配版本化白名单），`/audit/v1/log/ingest` 与 `/audit/internal/mq/**` 归类 INTERNAL；file 分享访问/下载为 AUTHENTICATED（需登录主体）。
- 扫描器修正：白名单匹配兼容 `v{n}` 版本段；内网令牌默认保护路径纳入 INTERNAL 归类。
- 公共 starter 资源驱动判权：`ResourceSnapshotHolder`（auth 内网快照拉取 + 定时/广播刷新 + 失败保留旧快照）、`RequirePermissionInterceptor` 资源驱动分支（PERMISSION/AUTHENTICATED/WHITELIST/INTERNAL/UNGOVERNED + 注解一致性 fail-closed）；快照从未加载成功时回落注解路径，避免 auth 不可用导致业务全量 403。
- 试点服务开启 `whale.permission.resource-driven.enabled=true`、`whale.resource.report.enabled=true`、`whale.api-doc.filter.enabled=true`（均可由环境变量覆盖）。
- 通用接口文档两态过滤：auth 新增内网 `GET /auth/v1/internal/resource/doc-setting`（V73 登记 INTERNAL 资源），starter `ApiDocVisibilityCustomizer` 按生效模式 + 快照 visibility 裁剪试点服务 `/v3/api-docs`。
- **待做**：OpenAPI 聚合接口/页面（按服务聚合 `/v3/api-docs` 渲染资源详情、在线调试）；gateway 为 WebFlux 无 `@RequirePermission` 端点，不纳入资源清单；B2 其余服务分批接入。

### 2026-12-18（B1 收尾：OpenAPI 聚合接口与页面）

- auth 新增管理接口（V74 登记 2 条资源，绑定 `sys:auth:resource:list`）：
  - `GET /auth/v1/resource/openapi/services`：按服务统计已登记启用 API 资源数量；
  - `GET /auth/v1/resource/openapi/{serviceName}`：按服务聚合 `/v3/api-docs`，按生效文档模式裁剪（`EXTERNAL_ONLY` 仅保留 `visibility=EXTERNAL` 的启用 API 资源，fail-closed；`ALL` 全量）。
- 拉取器 `DiscoveryOpenApiDocFetcher`：地址优先级 显式 `base-urls` → 本服务 `127.0.0.1:${server.port}` → `DiscoveryClient` 实例；原始文档短时缓存（默认 30s，裁剪每次按最新资源计算）；配置 `whale.api-doc.aggregate.*`。
- 管理端新增 `OpenApiDocDrawer`：服务下拉、关键字过滤、按资源行定位接口、参数/请求体/响应结构渲染；资源表新增「查看文档」与工具栏「接口文档」入口。首版不开放 Try it out。
- 验证：auth 相关单测 22 项全绿；`check-resource-coverage.py` 通过（217 条资源，3 个服务）；admin lint/build 通过、单测 75 项全绿。
- **待做**：B2 其余服务分批接入；OpenAPI 在线调试（Try it out）是否开放待定。

### 2026-12-18（B2-1：OA / PDM / Workflow / Form）

- V75 域资源清单 488 条：whale-oa 262（PERMISSION 261 + INTERNAL 1）、whale-pdm 139（134 + 5）、whale-service-workflow 51（25 + 26）、whale-service-form 36（34 + 2）。
- 四个服务 application.yml 开启 `resource-driven.enabled`、`resource.report.enabled`、`api-doc.filter.enabled`（均可环境变量覆盖）。
- 验证：四模块单测全绿（workflow/form/pdm/oa 均 BUILD SUCCESS）；覆盖门禁通过（705 条资源，7 个服务）；权限种子门禁通过。
- **待做**：B2-2 CRM / ERP / MES；B2-3 其余服务。

### 2026-12-18（B2-2：CRM / ERP / MES）

- V76 核心业务资源清单 703 条：whale-erp 364（PERMISSION 349 + INTERNAL 15）、whale-crm 193（179 + 14）、whale-mes 146（141 + 5）。
- 三服务 application.yml 开启 `resource-driven.enabled`、`resource.report.enabled`、`api-doc.filter.enabled`（均可环境变量覆盖）。
- 验证：CRM / ERP / MES 单测全绿（均 BUILD SUCCESS）；覆盖门禁通过（1408 条资源，10 个服务）。
- **待做**：B2-3 其余服务分批接入。

### 2026-12-18（B2-3：内容与协同域 8 个服务）

- 扫描器修正：网关本地兜底 `white-list`（application.yml）纳入白名单匹配，`/pay/v1/callback/**` 归 WHITELIST；`/assistant/openapi/**` 归 INTERNAL（内网令牌）；`/agent/mcp`（自带 MCP Token）归 WHITELIST（classifiedBy=self-auth）。
- V77 资源清单 646 条：whale-party 95、whale-lms 94、whale-bi 92、whale-video 90、whale-doc 74、whale-mall 73、whale-music 68、whale-pm 60。
- 八服务 application.yml 开启 `resource-driven.enabled`、`resource.report.enabled`、`api-doc.filter.enabled`（均可环境变量覆盖）。
- 验证：八模块单测全绿（均 BUILD SUCCESS）；覆盖门禁通过（2054 条资源，18 个服务）。
- **待做**：B2-4 其余 18 个服务（forum/twin/contract/mail/iot/job/map/pay/message/assistant/im/agent/farm/scene/archive/ops-alert/monitor/config）。

### 2026-12-18（B2-4：平台与剩余 18 个服务）

- V78 资源清单 442 条：forum 56、twin 42、contract 35、iot 31、im 30、agent 30、mail 29、pay 26、job 24、archive 22、assistant 20、map 20、message 19、farm 16、scene 16、ops-alert 15、config 7、monitor 4。
- 十八服务 application.yml 开启 `resource-driven.enabled`、`resource.report.enabled`、`api-doc.filter.enabled`（均可环境变量覆盖）。
- 门禁修复：`unescape_sql` 还原 MySQL 字符串字面量的 `\\` 转义（支付接口 `{id:\d+}` 正则路径键此前误报缺失）；公共 SDK 模块（i18n/overview/starter）不再计入待接入服务。
- 验证：十八模块单测全绿（均 BUILD SUCCESS）；覆盖门禁通过（2496 条资源，36 个服务，无待接入）；权限种子门禁通过；auth 迁移脚本测试通过。
- **B2 收尾**：全部 36 个可部署业务服务已接入资源清单与资源驱动开关；后续可选：auth 资源驱动默认开灰度、注解退场、ABAC-M1。

### 2026-12-18（ABAC-M1：数据资源登记 + 数据策略 + 对象级判权试点）

- 公共 SDK：`@DataResource`（类级声明数据对象 / 方法级对象级判权 PEP，支持 `READ/UPDATE/EXPORT/DELETE` 与 `tableName` 预留）、`@DataField`（字段级敏感元数据，资源键 `{对象键}:{字段键}`）。
- 扫描器与门禁：`perm_scan.py` 支持类级 `@DataResource`（DATA_OBJECT）、字段级 `@DataField`（FIELD）与方法级执行点（`DataPointDecl`）；修复 `FIELD_SIG_RE` 的 `^` 锚点导致字段永不命中的缺陷；`gen-resource-manifest.py` 支持 `--kind {all,api,data}` 与 v2 资源行（`parent_key`、数据资源 `http_method/path_pattern` 为 NULL、`access_mode=ABAC`）；`check-resource-coverage.py` 校验数据资源治理状态必须 ABAC、FIELD 必须有 DATA_OBJECT 父资源、方法级执行点必须指向已声明对象且动作在声明动作集内。
- auth：`AbacPolicyAggregate`（ALLOW/DENY、USER/ROLE/DEPT/ALL、优先级、启停）与 `sys_abac_policy`（V79）全套分层（domain/infrastructure/application/interfaces/starter）；管理接口 `/auth/v1/abac/policy`（`sys:auth:abac:list/edit`，带审计）；内网快照接口 `GET /auth/v1/internal/abac/snapshot?serviceName=` 按本服务登记的数据资源裁剪策略；策略变更发布 `AbacPolicyDomainEvent` 并经 Redisson RTopic `auth:abac-policy:refresh` 广播；`ResourceAggregate` 治理状态新增 `ABAC`。
- starter：`AbacProperties`（`whale.abac.*`，默认关闭）、`AbacSnapshotHolder`（启动加载 + 60s 定时 + 广播 + 失败保留旧快照 + 懒加载最小重试间隔）、`AbacDecider`（super_admin 放行 → 未加载快照拒绝 → DENY 优先 → ALLOW → 默认拒绝；指标 `whale.abac.decision`）、`DataResourceAspect`（拦截 `@DataResource` 服务方法，非 HTTP 上下文放行，拒绝抛 403）；`AbacAutoConfiguration` 注册到 `AutoConfiguration.imports`。
- CRM 试点：`CustomerView` 声明 `data:crm:customer`（READ/UPDATE/EXPORT/DELETE）与敏感字段 `data:crm:customer:taxNo`；`CustomerAppServiceImpl#page/detail`（READ）、`#update`（UPDATE）、`CustomerImportExportAppServiceImpl#export`（EXPORT）落对象级判权；CRM `application.yml` 开启 `whale.abac.enabled`（`WHALE_ABAC_ENABLED` 可回退）；V80 生成 CRM 数据资源清单 2 条（DATA_OBJECT 1 + FIELD 1）；V79 附 8 条客户档案试点策略。
- 管理端：新增 `src/api/abacPolicy.ts`、`system/abac-policy` 数据策略页（分页/关键字/主体类型/效果筛选 + 新增/编辑/删除，权限码 `sys:auth:abac:list/edit`），`dynamicRoutes.tsx` 注册 `system/abac-policy`；资源页治理状态增加 `ABAC`（数据策略）标签与筛选项；中英文案模块 `abacPolicy.ts` 聚合进 `messages/index.ts`。
- 验证：starter 单测 248 全绿（新增 ABAC 4 个测试类 16 项）、auth starter 874 全绿、CRM 404 全绿；checkstyle 0 违规；`check-resource-coverage.py` 通过（2512 端点 / 2504 资源 / DATA_OBJECT 1 / FIELD 1 / 执行点 4）、`gen-perm-seeds.py --check` 通过（1022 权限码）；admin lint/test(75)/build 全绿。
- **待做**：ABAC-M2 字段级脱敏/裁剪消费 `@DataField` 元数据；M3 行级策略；按域扩大 `@DataResource` 覆盖；auth 资源驱动默认开关灰度与注解退场。

### 2026-12-18（ABAC-M2：字段级脱敏执行点 + 字段白名单策略）

- 公共 starter：新增 `AbacRequestContext`（对象级切面与字段级脱敏共用同一套请求主体解析口径）；`AbacDecider` 新增 `decideField(fieldResourceKey, sensitive, user)`（无 HTTP 上下文原样 → `super_admin` 原样 → 快照未加载时敏感字段脱敏/非敏感原样 → DENY 脱敏 → ALLOW 原样 → 无策略时敏感字段默认脱敏、非敏感原样），字段级指标 `whale.abac.field`（tag result 记判定分支）。
- 序列化执行点：新增 `AbacFieldMaskingModule` / `AbacFieldSerializerModifier`（Jackson 3 `ValueSerializerModifier#changeProperties`，仅对「类上 `@DataResource` + 属性上 `@DataField`」的属性替换为 `MaskingBeanPropertyWriter`，命中脱敏时输出 `@DataField.mask()` 字符串，空值/空白串保持原样；策略判定按每次序列化实时计算，快照热刷新即时生效）；`AbacAutoConfiguration` 注册 `JsonMapperBuilderCustomizer` 把模块挂到 Spring MVC 的 JsonMapper。
- auth：新增 `V81__abac_field_policies.sql`，为 `data:crm:customer:taxNo` 增加 4 条字段级 READ ALLOW 白名单策略（tenant_admin / crm_admin / crm_sales_manager / crm_analyst，与 V79 对象级 READ 角色集合一致）；业务层 `sys:crm:sensitive:view` 脱敏仍为兜底，ABAC 字段层只做进一步收紧（DENY/默认脱敏）或按白名单放行。
- 验证：starter 全量单测 255 全绿（新增 `AbacDeciderTest` 字段级 2 项、`AbacFieldMaskingModuleTest` 5 项）、checkstyle 0 违规；auth starter 全量 874 全绿（含 Flyway 迁移脚本测试 7 项）；`check-resource-coverage.py` 通过（2512 端点 / 2504 资源 / DATA_OBJECT 1 / FIELD 1 / 执行点 4）；`gen-perm-seeds.py --check` 通过（1022 权限码）。
- **待做**：ABAC-M3 行级策略（`conditionJson` 行过滤 + MyBatis 拦截器，逐域评审开启）；字段级裁剪（隐藏字段）；按域扩大 `@DataResource` 覆盖；auth 资源驱动默认开关灰度与注解退场。

### 2026-12-18（ABAC-M3：MyBatis 行级过滤执行点 + 销售本人客户行策略）

- 公共 starter：`AbacProperties` 新增 `whale.abac.row.enabled`（默认 `false`）与 `whale.abac.row.tables`（表名 → 数据资源键映射）；`AbacRowCondition` 解析策略 `conditionJson`（`{"field":"owner_id","op":"EQ","value":"$user.userId"}`，支持 `EQ/NE/IN` 与 `$user.userId/$user.deptId/$user.tenantId` 占位符，字段名/操作符白名单 + 字面量转义）；`AbacRowFilter` 计算行过滤判定（无上下文/super_admin 不过滤 → 快照未加载 `1=0` fail-closed → DENY 拒绝 → 无条件 ALLOW 不过滤 → 条件 ALLOW 按 OR 合并谓词 → 无匹配策略不过滤 no-policy，条件全部不成立则拒绝 no-scope）；`AbacRowInterceptor` 拦截 `StatementHandler#prepare`，用 JSqlParser 5.2 改写顶层 `PlainSelect`（含 JOIN 基表与 MyBatis-Plus 分页 COUNT 查询）注入 WHERE，既有 OR 条件整体加括号；非 HTTP 上下文不注入、非登记表/非查询/解析失败保持原 SQL（fail-open，对象级 PEP 兜底）；指标 `whale.abac.row`（result 分支计数）；`AbacAutoConfiguration` 在 `whale.abac.row.enabled=true` 时注册拦截器 Bean。
- CRM 试点：`CustomerView` 的 `@DataResource` 补 `tableName = "crm_customer"`；`application.yml` 开启 `whale.abac.row.enabled`（`WHALE_ABAC_ROW_ENABLED` 可回退）并登记 `crm_customer → data:crm:customer`；V82 新增行级策略 `crm_customer_read_sales_own`（ROLE crm_sales，READ，`owner_id = $user.userId`）。
- 验证：starter 全量单测 272 全绿（新增 `AbacRowConditionTest` 4 项、`AbacRowFilterTest` 5 项、`AbacRowInterceptorTest` 8 项）、checkstyle 0 违规；CRM 全量 404 全绿、checkstyle 0 违规；auth starter Flyway 迁移脚本测试 7 项全绿、checkstyle 0 违规；`check-resource-coverage.py` 与 `gen-perm-seeds.py --check` 通过。
- **待做**：M3 行级过滤向其他域推广（需逐域评审并在 `whale.abac.row.tables` 登记表映射，注意子查询/UNION 暂不注入）；字段级裁剪（隐藏字段）；按域扩大 `@DataResource` 覆盖；auth 资源驱动默认开关灰度与注解退场。

### 2026-12-18（P0 前置收口：auth 资源驱动自证 + 注解退场准备，未开始推广）

- **auth 资源驱动自证**：`whale-service-auth-starter/application.yml` 的 `whale.permission.resource-driven.enabled` 默认值 `false` → `true`（`WHALE_RESOURCE_DRIVEN_ENABLED=false` 可紧急回退）。自证核对：auth 162 个端点全部有资源行（PERMISSION 123 / INTERNAL 18 / AUTHENTICATED 11 / WHITELIST 10，无 UNGOVERNED），125 个带 `@RequirePermission` 端点的运行期首条命中均为自身资源行且治理状态/权限码与注解一致（0 missing / 0 mismatch / 0 遮蔽）。
- **资源清单支持注解退场（种子继承）**：`perm_scan.py` 收口 Flyway 资源种子解析（`scan_resource_seeds`，v2 优先兼容 v1；`gen-resource-manifest.py` 与 `check-resource-coverage.py` 共用同一口径）。`gen-resource-manifest.py` 的 `classify` 在源码无 `@RequirePermission` 时优先继承既有资源行（治理状态 + 绑定权限码 + 名称/可见性，`classifiedBy=manifest-inherited`）；`UNGOVERNED` 或无绑定的 `PERMISSION` 不继承，回落路径/白名单规则。
- **门禁收紧**：`check-resource-coverage.py` 对已接入服务要求**全部接口**有资源行（注解可选，有注解时仍校验一致）、资源行不得对应已不存在的接口、并模拟运行期按 `resource_key` 升序首条命中（防止 `{id}` 模板行遮蔽静态路径行，全量 2502 接口 0 问题）。`gen-perm-seeds.py` 权限码来源改为「`@RequirePermission` 注解 ∪ 资源清单 `sys_resource_permission` 绑定」，删注解后扫描对象不会归零。
- **文档修正**：§3.4 兼容规则按实现对齐（快照未加载回落仅业务服务 starter；auth 无回落；缺资源行 fail-closed 403）。
- 验证：auth starter 全量 874 单测全绿；`check-resource-coverage.py` 通过（2512 端点 / 2504 资源 / 已校验接口 2502 / 运行期首条命中 2502）；`gen-perm-seeds.py --check` 通过（1022 权限码）；生成器种子继承逻辑自测通过（继承 / 注解优先 / 未登记回落 / UNGOVERNED 不继承 / 无绑定不继承）。
- **未做（按要求先不推广）**：未删除任何 `@RequirePermission`、未开始分服务退场、未扩大 ABAC 覆盖；下一步按 P1（指标观测）→ P2（单服务试点退场）推进，需另行确认。

### 2026-12-18（P1 观测：指标接线补齐 + 观测门禁 + 告警，仍未开始推广）

静态审计 36 个已接入服务的 `whale.permission.resource` 指标链路（actuator 暴露 / micrometer 注册表 / Prometheus 抓取作业与端口 / 开关默认 / 告警规则），发现并修复 3 类断链：

- **actuator 暴露缺失**：`whale-service-mail` 未配 `management.endpoints.web.exposure.include`，`/actuator/prometheus` 恒 404（抓取作业存在但指标永远为空）；补 `health,info,prometheus` 与 `metrics.tags.application`。
- **抓取作业缺失**：`deploy/monitoring/prometheus.yml` 缺 11 个服务作业（assistant/bi/contract/crm/farm/iot/lms/party/pm/scene/twin），`infrastructure/prometheus/prometheus-docker.yml` 缺 14 个（另含 doc/mall/mail/map）；均按各服务 `server.port` 默认值补齐，两份配置统一为 39 个作业（36 服务 + gateway + nacos + rabbitmq）。
- **告警规则缺失**：`deploy/monitoring/prometheus-rules.yml` 新增 `bluewhale-permission-resource` 规则组：`PermissionResourceDrift`（missing/mismatch/ungoverned 15 分钟内 >0，critical）与 `PermissionResourceDenySpike`（deny 占比 >50% 持续 10 分钟，warning）。
- **观测门禁**：新增 `scripts/security/check-resource-observability.py`，对 36 个服务逐项校验上述 5 项接线（含端口与 `server.port` 一致、指标埋点在业务 starter 与 auth 拦截器均存在、告警规则引用指标）；负向验证（删 mail exposure / 删 crm 抓取作业）可准确拦截，恢复后通过。
- **CI 接入**：`.github/workflows/code-quality.yml` 新增 `resource-governance` 作业，同时运行 `check-resource-coverage.py`（此前未接入 CI）与 `check-resource-observability.py`。
- **采集脚本**：新增 `scripts/security/collect-permission-resource-metrics.py`，抓取各服务 `/actuator/prometheus` 输出 allow/deny/missing/mismatch/ungoverned 表，漂移即非 0 退出（`--require-all` 可把不可达也判失败）；已自测指标解析与 36 服务端口发现。
- 验证：`check-resource-coverage.py` 通过（2512 端点 / 2504 资源 / 2502 接口运行期首条命中）；`check-resource-observability.py` 通过；`gen-perm-seeds.py --check` 通过（1022 码）；三份 Prometheus/告警 YAML 与 CI 工作流语法解析通过。
- **未做**：本机未拉起完整栈（MySQL/Redis/Nacos 与服务均未运行），**未做线上/运行期 36 服务指标实采与核心链路冒烟**；待栈启动后执行 `python3 scripts/security/collect-permission-resource-metrics.py` 采集基线。仍未删除任何 `@RequirePermission`。

### 2026-12-18（P1 运行期实采：auth + CRM 核心链路冒烟与观测基线）

- 本地栈：Docker 起 MySQL 8.4 / Redis 7 / Nacos 3.2.4 / Prometheus 2.54（`bw-*`），宿主起 gateway(8080)、auth(8081)、CRM(9007)；空库 Flyway 迁移至 V82。
- **指标实采**（`collect-permission-resource-metrics.py --service whale-service-auth --service whale-crm`）：
  - `whale_permission_resource_total`：auth allow 34 / deny 0；CRM allow 5 / deny 1；missing / mismatch / ungoverned 全为 0（无漂移）。
  - ABAC 指标：`whale_abac_decision_total`（allow 1、super-admin 4）、`whale_abac_field_total`（default-mask 1、super-admin 3）、`whale_abac_row_total`（restricted 3、super-admin 8）。
  - Prometheus：39 个抓取目标中已起 3 服务全部 up；`bluewhale-permission-resource` 规则组（PermissionResourceDrift / PermissionResourceDenySpike）加载成功；`whale_permission_resource_total` 可查询。
- **链路冒烟**：QA 超管经网关登录 → CRM `/crm/v1/customer/page` 返回 2 条，`taxNo` 脱敏为 `9131****A001` / `9131****B002`；`crm_sales` 角色用户分页仅返回本人负责的 1 条（ABAC-M3 行级过滤生效），`taxNo` 默认脱敏为 `***`（ABAC-M2 生效）；无权限用户 CRM 分页 403（CRM `deny` 计数 +1）；auth `/auth/v1/me` 200。
- **运行期发现并修复的启动/观测阻塞（本次提交）**：
  1. auth `DiscoveryOpenApiDocFetcher` 多构造器缺 `@Autowired` → Spring 报 `No default constructor found`（auth 无法启动）。
  2. starter `AbacSnapshotHolder` / `ResourceSnapshotHolder` 硬引用 optional 的 `RedissonClient` → 未引入 Redisson 的 CRM 启动 `TypeNotPresentException`；抽出 `SnapshotBroadcast`（接口 + Redisson 实现 + `@ConditionalOnClass(name=...)` 自动配置 `SnapshotBroadcastConfiguration`），无 Redisson 时退化为定时刷新。
  3. `AbacSnapshotHolder` 直接注入 `ObjectMapper`，与 `abacFieldMaskingCustomizer → AbacDecider` 形成循环依赖（Spring 6 默认禁止）→ 改为延迟 `ObjectProvider<ObjectMapper>`。
  4. auth `SysResourcePo.lastSeenVersion` 未映射表列 `last_seen_ver` → 资源/ABAC 快照接口 500 `Unknown column 'last_seen_version'`；补 `@TableField("last_seen_ver")`。
  5. auth `application.yml` 的 `whale.permission.resource-driven` 段缺 `auth-url: ${WHALE_SERVICE_AUTH_URL:http://whale-service-auth}`（与 CRM 不一致），auth 自身快照只能打默认主机名；补齐映射。
- **本地环境备注（未改仓库迁移）**：空库 Flyway 全量迁移在 V69（`sys_permission.method` 拼接多方法 19 字符 > VARCHAR(16)）与 V74/V79（`sys_resource_permission.id` 无自增且 INSERT 未带 id）失败，本地手工扩列/补自增后迁移至 V82；空库全量迁移缺陷待后续单独立项修复（改历史迁移有 checksum 风险）。（2026-12-19 已修 V68/V69 并完成空库全量迁移验证，见下）
- 验证：starter 全量 272 单测全绿；auth 874 单测全绿；`check-resource-observability.py` 通过；运行期采集脚本通过（无漂移）。
- **未做**：其余 33 个服务的运行期实采（需完整栈，`--require-all` 全量 36 服务采集待后续）；仍未删除任何 `@RequirePermission`、未推广。

### 2026-12-18（P2 单服务试点退场：whale-ops-audit 移除 @RequirePermission）

- **试点选择**：`whale-ops-audit`（B1 试点服务，资源行在 V72 已落地、`whale.permission.resource-driven.enabled` 默认 `true`，仅 2 个控制器 9 个注解，变更面最小）。
- **注解退场**：`AuditLogController` 删除 5 处、`LogIngestController` 删除 4 处 `@RequirePermission("sys:audit:log:list")` 及导入；类注释改为说明权限码由 `sys_resource` / `sys_resource_permission` 绑定、由资源驱动快照判权（`/audit/v1/log/ingest` 仍为 `INTERNAL`，不绑定用户权限码）。
- **种子继承自证**：`gen-resource-manifest.py --service whale-ops-audit` 输出 13 条资源，全部 `classifiedBy=manifest-inherited`：9 条 `PERMISSION`（仍绑定 `sys:audit:log:list`）、2 条 `INTERNAL`、2 条 `WHITELIST`；无注解后重生成清单不丢绑定。
- **门禁**：`check-resource-coverage.py` 通过（受注解保护端点 2263 → 2254，恰好减少 9；资源 2504 / 接口 2502 / 运行期首条命中 2502 均通过）；`gen-perm-seeds.py --check` 通过（1022 码）；`check-internal-boundary.py` 通过（138 条内网端点）；`check-frontend-perm-mapping.py` 通过（1050 项）。
- **单测/构建**：`mvn -o -B -pl whale-ops/whale-ops-audit test` 142 个单测全绿；`package` 产出 `whale-ops-audit.jar`。
- **运行期冒烟**（本地 gateway 8080 + auth 8081 + audit 9101，Docker MySQL/Redis/Nacos）：
  - 启动日志 `[ResourceSnapshot] 资源判权快照已加载: service=whale-ops-audit, rules=15`（无「回落注解判权」）。
  - QA 超管经网关调用 `/audit/v1/log/page`、`/frontend/page`、`/api/page` → 业务 `code=0`（200）；`qa_noperm` 无权限用户调用同三接口 → 业务 `code=403`「无权限」。
  - audit 指标：`whale_permission_resource_total{result="allow"}=5`、`{result="deny"}=3`；missing / mismatch / ungoverned 均为 0（无漂移）。
- **本地环境备注（未改仓库）**：`bluewhale_audit` 空库迁移 V2（`audit_log` 追加写触发器）需 `SET GLOBAL log_bin_trust_function_creators=1`，且 MySQL 8.4 对 `whale_user` 仅 schema 级 `TRIGGER` 授权不生效，需补表级 `GRANT TRIGGER ON bluewhale_audit.audit_log`；均为本地库权限/环境处理。
- **运行期观察（既有，不在本次改动范围）**：快照中 `/audit/overview` 与 `/audit/overview/nodes` 两条资源为 `UNGOVERNED`（共享概览组件运行时上报生成），资源驱动下会被 fail-closed 403，后续可在资源清单中补治理状态。
- **未做**：其余 35 个服务退场、CI 禁止新增 `@RequirePermission`、注解标记 `@Deprecated` 均未开始；仍需逐服务确认后推进。

### 2026-12-18（P4 退场门禁：`@RequirePermission` 标记 `@Deprecated` + 存量只减不增门禁）

- **注解废弃**：`RequirePermission`（`whale-auth-sdk`）加 `@Deprecated(since = "2026-12-18")` 与 Javadoc 说明（权限唯一真源已迁至 `sys_resource` / `sys_resource_permission`，本注解仅退场期兜底与一致性哨兵，禁止新增）；checkstyle 0 违规，`whale-auth-sdk` 与 `whale-spring-boot-starter` 编译通过。
- **退场门禁**：新增 `scripts/security/check-require-permission-retirement.py` + 基线 `scripts/security/require-permission-baseline.json`（386 个 main 源文件 / 2261 处）。口径：只扫 `src/main`（测试可用注解验证兜底）；与基线按「后端根相对路径 → 处数」比对，新文件出现注解或文件处数大于基线即失败（禁止新增），处数减少/清零通过（退场进度），退场一批后 `--update` 收缩基线；基线缺失/非法失败；注解声明文件存在时必须带 `@Deprecated`；扫描不到 Java 源文件失败。扫描复用 `perm_scan.strip_comments` + `iter_annotations`，排除字符串/注释中的同名文本（如 `EndpointFactCollector` 的正则字面量）。
- **CI 接入**：`.github/workflows/code-quality.yml` 的 `resource-governance` 作业新增 `RequirePermission Retirement Scan` 步骤（紧随 `Resource Coverage Scan`）。
- **验证**：门禁正负向验证通过（新文件加注失败、存量文件处数增加失败、处数减少通过、基线缺失失败）；`check-resource-coverage.py` 通过（2512 端点 / 2504 资源 / 2502 接口）；`gen-perm-seeds.py --check` 通过（1022 码）；工作流 YAML 解析通过（resource-governance 四步顺序正确）。
- **未做**：其余 35 个服务（含 auth）尚未删除注解（P3）；下一步按服务逐批退场并用 `--update` 收缩基线。

### 2026-12-18（P3 退场批次 1：whale-service-file 移除 @RequirePermission）

- **注解退场**：`whale-service-file-web` 8 个控制器（`FileController`、`FileBatchController`、`FileChunkUploadController`、`FileShareController`、`FileUploadPolicyController`、`FileVersionController`、`StorageMigrationController`、`StoragePluginController`）删除 35 处 `@RequirePermission` 及导入；`FileUploadPolicyController` 删除仅被注解引用的 `PERM_FILE_MANAGE` 常量；`FileController` / `FileApi` / `FileUploadPolicyController` 类注释改为资源清单绑定说明。
- **测试适配**：删除 3 个控制器测试中已废弃的注解反射断言（`FileUploadPolicyControllerTest`、`FileVersionControllerTest`、`StorageMigrationControllerTest`）及无用导入；资源绑定由 `check-resource-coverage.py` 门禁守护。
- **种子继承自证**：`gen-resource-manifest.py --service whale-service-file` 退场前后 48 条资源逐字段对比 0 差异（PERMISSION 35 / INTERNAL 11 / AUTHENTICATED 2），退场后全部 `classifiedBy=manifest-inherited`。
- **门禁**：`check-resource-coverage.py` 通过（受注解保护端点 2254 → 2219，恰好减少 35；资源 2504 / 接口 2502 / 运行期首条命中 2502）；`gen-perm-seeds.py --check` 通过（1022 码）；退场门禁基线 `--update` 收缩为 378 文件 / 2226 处并通过。
- **单测/构建**：`mvn -o -B -ntp -pl whale-services/whale-service-file/whale-service-file-web,whale-services/whale-service-file/whale-service-file-interfaces,whale-services/whale-service-file/whale-service-file-architecture-test test` 全绿（web 107 单测），checkstyle 0 违规。
- **未做**：其余 34 个服务尚未退场；下一步继续按服务逐批删除注解并收缩基线。

### 2026-12-18（P3 退场批次 2：whale-monitor / whale-farm / whale-config）

- **注解退场**：`MonitorServiceController` 删 2 处、`FarmAdminController` 删 5 处、`ConfigItemController` 删 7 处 `@RequirePermission` 及导入（共 14 处）；`MonitorServiceController` / `ConfigItemController` 类注释改为资源清单绑定说明，`HubOverviewController` 注释由「不设 `@RequirePermission`」改为「不绑定权限码（AUTHENTICATED，仅要求登录）」。
- **种子继承自证**：3 服务资源清单退场后 27 条全部 `classifiedBy=manifest-inherited`（farm PERMISSION 5 / AUTHENTICATED 11；monitor PERMISSION 2 / AUTHENTICATED 2；config PERMISSION 7），权限绑定保持不变。
- **门禁**：受注解保护端点 2219 → 2205（恰好 -14）；资源覆盖 / 权限种子门禁通过；退场基线收缩为 375 文件 / 2212 处。
- **单测/构建**：`whale-monitor`、`whale-farm`、`whale-config` 三模块 `mvn test` 全绿（config 24 单测），checkstyle 0 违规。
- **既有隐患记录（待处理）**：全仓存在类级 `@RequirePermission`（`whale-service-im` 3 个控制器、`whale-agent` 4 个控制器）；`perm_scan` 只扫描方法级注解，导致这些服务的资源种子把类级受保护端点标为 `AUTHENTICATED`，资源驱动下会触发 `mismatch` fail-closed。退场这两服务前需先修扫描口径并补资源迁移。
- **未做**：其余 31 个服务尚未退场。

### 2026-12-18（P3 退场批次 3：类级注解口径修复 + whale-service-im 退场）

- **类级注解口径修复**：`perm_scan.py` 之前只识别方法级/接口方法级 `@RequirePermission`，而运行期 `RequirePermissionInterceptor` 在方法级缺失时会回落实现类的类级注解。导致 `whale-service-im`（3 个控制器）与 `whale-agent`（4 个控制器）的 37 个类级受保护端点被资源种子标为 `AUTHENTICATED`，资源驱动判权下触发 `mismatch` fail-closed 403。修复：`perm_scan` 在方法/接口注解均缺失时继承类级注解（与方法级优先、类级兜底的运行期语义一致）；`scan_resource_seeds` 支持解析 `UPDATE sys_resource SET access_mode=... WHERE resource_key IN (...)` 治理状态补丁。
- **资源迁移 V83**：新增 `V83__class_permission_resource_bindings.sql`，将上述 37 个端点（im 27 / agent 10）改为 `PERMISSION` 并绑定类级权限码（`sys:im:chat` 27、`sys:ai:data:read` 5、`sys:agent:chat` 5）；幂等可重复执行。
- **im 注解退场**：`ImAgentRunController`（类级 + `pending` 方法级 2 处）、`ImConversationController`、`ImWsController` 删除 4 处 `@RequirePermission` 及导入；类注释改为资源清单绑定说明；删除 2 个测试中的类级注解反射断言。退场后 `whale-service-im` 30 条资源全部 `manifest-inherited`：PERMISSION 28（`sys:im:chat` 27 + `sys:im:admin` 1）、AUTHENTICATED 1（ping）、INTERNAL 1。
- **门禁**：`check-resource-coverage.py` 通过（受注解保护端点 2214、PERMISSION 2293 / AUTHENTICATED 51）；`gen-perm-seeds.py --check` 通过（1024 码，类级权限码纳入扫描后 +2）；退场基线收缩为 372 文件 / 2208 处。
- **单测/构建**：`whale-service-im` 290 单测全绿、`whale-service-auth-starter` 874 单测全绿（含迁移脚本校验），checkstyle 0 违规。
- **未做**：`whale-agent` 注解尚未删除——其 `EndpointFactCollector` 通过正则扫描控制器源码的 `@RequirePermission` 生成「接口-权限」事实，需先改为从资源清单读取再退场；其余 29 个服务尚未退场。

### 2026-12-18（P3 退场批次 4：whale-scene / whale-service-message / whale-ops-alert）

- **顺序说明**：`whale-service-auth` 不先退场——它是资源清单/快照源、`sys_resource` 种子宿主与判权兜底哨兵，且含 125 个 `sys:auth:*` 高敏端点，须待业务域全部退场并完成运行期自证后作为最后批次单独处理。本批继续按业务域小服务推进。
- **注解退场**：`SceneController` 删 11 处、`MessageAnnouncementController` 4 处、`MessageRecordController` 4 处、`MessageTemplateController` 5 处、`AlertMetaController` 1 处、`AlertRecordController` 3 处、`AlertRuleController` 6 处、`AlertSilenceController` 3 处，共 37 处及导入；`AlertRecordController` / `AlertRuleController` 类注释改为资源清单绑定说明。
- **种子继承自证**：3 服务资源清单退场前后 50 条逐字段 0 差异（PERMISSION 37 / AUTHENTICATED 8 / INTERNAL 5），退场后全部 `classifiedBy=manifest-inherited`。
- **门禁**：受注解保护端点 2214 → 2177（恰好 -37）；资源覆盖 / 权限种子门禁通过；退场基线收缩为 364 文件 / 2171 处。
- **单测/构建**：`whale-service-message` 171、`whale-scene` 68、`whale-ops-alert` 71 单测全绿，checkstyle 0 违规。
- **说明**：`whale-i18n-sdk` 的 5 处注解在 SDK 模块（`I18nLocalMessageController`），不在 36 个已接入服务内且资源种子无对应行，退场会导致资源驱动下 `UNGOVERNED` fail-closed，暂不退场，待单独确认其资源归属。
- **未做**：其余 28 个服务（含 auth 与 whale-agent）尚未退场。

### 2026-12-18（P3 退场批次 5：whale-archive / whale-assistant / whale-iot / whale-service-job）

- **注解退场**：`ArchiveCategoryController` 删 4 处、`ArchiveItemController` 8 处、`ArchiveRuleController` 4 处、`ArchiveSyncController` 2 处、`AsstDefinitionController` 10 处、`AsstSessionController` 5 处、`AsstToolController` 1 处、`AsstUsageController` 1 处、`IotCommandController` 2 处、`IotDeviceController` 6 处、`IotProductController` 7 处、`IotRuleController` 6 处、`IotTelemetryController` 3 处、`IotThingModelController` 2 处、`JobController` 20 处，共 81 处及导入（15 个控制器，均为方法级字面量注解，无类级注解/常量引用）；`JobController` 类注释改为资源清单绑定说明。
- **种子继承自证**：4 服务资源清单退场前后 97 条逐字段 0 差异（PERMISSION 81 / INTERNAL 13 / AUTHENTICATED 3），退场后全部 `classifiedBy=manifest-inherited`。
- **门禁**：受注解保护端点 2177 → 2096（恰好 -81）；`check-resource-coverage.py` 通过（资源 2504 / 接口 2502 / 运行期首条命中 2502）；`gen-perm-seeds.py --check` 通过（1024 码）；`check-internal-boundary.py`、`check-frontend-perm-mapping.py`、`check-internal-token-clients.py` 通过；退场基线收缩为 349 文件 / 2090 处。
- **单测/构建**：`whale-archive` 92、`whale-assistant` 29、`whale-iot` 92、`whale-service-job` 162 单测全绿（共 375），checkstyle 0 违规。
- **未做**：其余 24 个服务（含 `whale-service-auth` 与 `whale-agent`，后者需先改 `EndpointFactCollector` 从资源清单读取）尚未退场。

### 2026-12-18（P3 退场批次 6：whale-service-map / pay / workflow / mail / form / whale-contract）

- **注解退场**：29 个控制器共 156 处及导入——`map` 4 控制器 20 处（`MapFenceController` 6 / `MapGeoController` 6 / `MapLocationController` 4 / `MapSettingsController` 4）、`pay` 4 控制器 20 处（`PayChannelController` 1 / `PayOrderController` 9 / `PayReconcileController` 4 / `PayRefundController` 6）、`workflow` 4 控制器 25 处（`ProcessInstanceController` 4 / `ProcessModelController` 4 / `ProcessTaskController` 9 / `WorkflowController` 8）、`mail` 10 控制器 28 处（`MailAccountController` 5 / `MailAttachmentController` 1 / `MailDeliveryReportController` 1 / `MailDraftController` 4 / `MailFolderController` 2 / `MailMessageController` 6 / `MailRuleController` 5 / `MailSearchController` 2 / `MailSendController` 1 / `MailSyncController` 1）、`whale-contract` 3 控制器 29 处（`ContractController` 12 / `ContractSealController` 9 / `ContractSignController` 8）、`form` 4 控制器 34 处（`FormController` 10 / `FormDataController` 11 / `FormReconcileController` 3 / `FormTableDefinitionController` 10）。全部为方法级字面量注解，无类级注解/常量引用。
- **注释与测试适配**：`PayOrderController`、`ProcessInstanceController`、`ProcessModelController`、`ProcessTaskController`、`WorkflowController`、`FormController`、`FormDataController`、`FormReconcileController`、`FormTableDefinitionController` 类注释改为资源清单绑定说明；`MailInternalController` 注释改为「不绑定用户权限码，资源清单登记为 INTERNAL」；`ContractSealControllerDownloadTest` 删除已废弃的 `@RequirePermission` 反射断言（保留 `@AuditLog` 断言并更名 `downloadWritesAuditLog`，移除无用导入）。
- **种子继承自证**：6 服务资源清单退场前后 197 条逐字段 0 差异（PERMISSION 156 / INTERNAL 39 / WHITELIST 2），退场后全部 `classifiedBy=manifest-inherited`。
- **门禁**：受注解保护端点 2096 → 1940（恰好 -156）；`check-resource-coverage.py` 通过（资源 2504 / 接口 2502 / 运行期首条命中 2502）；`gen-perm-seeds.py --check` 通过（1024 码）；`check-internal-boundary.py`、`check-frontend-perm-mapping.py`、`check-internal-token-clients.py` 通过；退场基线收缩为 320 文件 / 1934 处。
- **单测/构建**：`whale-service-map` 111、`whale-service-pay` 144（5 项 skipped：Docker 不可用的集成测试）、`whale-service-workflow` 259、`whale-service-mail` 97、`whale-contract` 120、`whale-service-form` 267，共 998 全绿，checkstyle 0 违规。
- **未做**：其余 17 个已接入服务（含 `whale-service-auth` 与 `whale-agent`，后者需先改 `EndpointFactCollector` 从资源清单读取）及 `whale-i18n-sdk` 5 处尚未退场。

### 2026-12-18（P3 退场批次 7 收尾：剩余 17 个已接入服务全量退场）

- **注解退场**：17 个服务共 319 个控制器、**1929 处** `@RequirePermission` 及导入全部删除——whale-erp 349 / whale-oa 261 / whale-crm 179 / whale-mes 141 / whale-pdm 134 / whale-service-auth 125 / whale-party 95 / whale-lms 94 / whale-bi 88 / whale-video 83 / whale-mall 69 / whale-doc 69 / whale-music 67 / whale-pm 60 / whale-forum 56 / whale-twin 41 / whale-agent 18。含字面量单行 1415 处、常量引用 512 处（CRM 178 / Lms 93 / Mall 69 / Party 95 / Mes 17 / Pm 4 / Forum 56，同步清理因此失效的权限常量导入）、多行无参注解 2 处（`AuthController` 的 `/auth/v1/me` 与租户列表 `listTenants`，默认空权限码仅需登录）、类级注解 4 处（`whale-agent` 四个控制器）。
- **测试适配**：auth 9 个控制器测试删除 `@RequirePermission` 反射断言与 `assertPermission` 辅助（`AuthControllerTest` 的 `/me` 用例更名为 `meShouldReturnCurrentUser`、`BrandControllerTest` / `OAuthClientControllerTest` / `TenantControllerTest` 保留审计断言、其余 5 个契约测试保留 `@AuditLog` / `@Idempotent` 断言）；`PermissionInterceptorTest` / `PermissionInterceptorResourceDrivenTest` 的测试夹具注解保留（验证注解兜底路径）。主源码清理无效导入 404 行、测试 10 行。
- **`whale-agent` 事实采集改为读资源清单**：`EndpointFactCollector` 不再用正则抓 `@RequirePermission`，新增 `EndpointPermissionIndex` 解析 auth Flyway 资源种子（v1/v2 `sys_resource` 行 + `sys_resource_permission` + `UPDATE sys_resource SET access_mode` 补丁），按「服务 + 方法 + 归一化路径（`v{version}`→`v1`、`{id:\d+}`→`{id}`）」查询绑定权限码（多码逗号连接，非 PERMISSION 为空串）；同时修正 `module` 字段为真实服务名。新增 `EndpointFactCollectorTest` 2 项（v1/路径变量/非 PERMISSION 空串、v2 + 治理状态补丁）；实仓抽检：`whale-agent` facts→`sys:agent:search`、chat→`sys:agent:chat`、tools/data-query→`sys:ai:data:read`，`whale-crm` customer/page→`sys:crm:customer:list`，`whale-service-pay` order/`{id:\d+}`→`sys:pay:list`。
- **种子继承自证**：17 服务资源清单退场前后各 2042 条；2040 条逐字段 0 差异，仅 2 条 auth ABAC 资源的 `resourceName` 文案不同（`whale-service-auth:DELETE/PUT /auth/v1/abac/policy/{id}` 退场后继承既有种子名「删除数据策略」/「更新数据策略」，权限码/治理状态/路径/方法完全一致）；退场后 2040 条 `manifest-inherited` + 2 条 ABAC 数据资源不变（PERMISSION 1933 / INTERNAL 67 / AUTHENTICATED 24 / WHITELIST 16 / ABAC 2）。
- **门禁**：退场门禁基线 1934 → **1 文件 / 5 处**；`check-resource-coverage.py` 通过（受注解保护端点 1940 → 5，资源 2504 / 接口 2502 / 运行期首条命中 2502）；`gen-perm-seeds.py --check` 通过（1024 码）；`check-resource-observability.py` 通过（36 服务接线完整）；`check-internal-boundary.py`、`check-internal-token-clients.py`、`check-gateway-route-drift.py` 通过。
- **门禁修复**：`check-frontend-perm-mapping.py` 的后端权限码全集原先 = auth 种子 ∪ `@RequirePermission` 字面量，退场后漏掉 6 个仅由注解提供的码（`sys:auth:abac:edit`、`sys:auth:resource:edit/sync/whitelist`、`sys:login:history:list/export`）导致 2 项 FAIL；已改为 auth 种子 ∪ Flyway 资源绑定（复用 `perm_scan.scan_resource_seeds`）∪ 注解字面量，复跑 1051 码 / 通过 1050 项 / FAIL 0。
- **单测/构建**：17 服务共 **5478 单测全绿**、checkstyle 0 违规——erp 1067 / oa 299 / crm 404 / mes 192 / pdm 240 / auth-starter 874 / party 167 / lms 251 / mall 306 / bi 150 / video 165 / doc 431 / music 212 / pm 147 / forum 181 / twin 228 / agent 164。
- **残留（未做）**：`whale-i18n-sdk` 的 `I18nLocalMessageController` 5 处注解保留——该模块是 SDK 而非 36 个已接入服务之一，控制器仅在 `whale.i18n.admin.enabled=true` 时装配（全仓服务均未开启），且 `sys_resource` 无对应种子行、`sys:i18n:*` 归属服务未定；若删除注解，启用方将进入 `UNGOVERNED` fail-closed 403。基线保留该 1 文件 / 5 处防新增，建议单独立项决定「补资源清单归属登记」或「下线该本地管理接口」。
- **未做**：本轮未起完整栈做 36 服务运行期指标实采与链路冒烟（上一轮 P1 实采基线为退场前状态）。

### 2026-12-18（P3 退场批次 8：whale-i18n-sdk 归属收口，`@RequirePermission` 全量清零）

- **归属核实**：`whale-i18n-sdk` 的 `I18nLocalMessageController` 并非未装配——auth starter `application.yml` 显式开启 `whale.i18n.admin.enabled=true`、`whale.i18n.admin.path=/auth/i18n/message`（批次 7「全仓服务均未开启」的记录有误）；5 个端点运行期挂载于 `whale-service-auth` 的 `/auth/i18n/message/**`。
- **SDK 宿主归属机制**：`scripts/security/perm_scan.py` 新增 `SDK_MODULES` / `SDK_HOST_FEATURES` / `sdk_host_bindings` / `resolve_placeholders`——扫描各服务 `src/main/resources/application*.yml`，宿主显式开启功能开关时把 SDK 控制器接口按宿主 `spring.application.name` 归属、路径占位符按宿主配置展开；未开启/无宿主绑定的 SDK 控制器仍保留在 SDK 模块名下、不计入已接入服务覆盖率。`gen-resource-manifest.py` / `check-resource-coverage.py` 的 `SDK_MODULES` 统一引用共享库。
- **资源种子 `V84__auth_i18n_local_message_resources.sql`**：登记 `whale-service-auth` 的 5 条 i18n 本地文案管理资源（GET/POST `/auth/i18n/message`、GET/PUT/DELETE `/auth/i18n/message/{id}`、GET `/auth/i18n/message/page`，PERMISSION / INTERNAL），并绑定 `sys:i18n:list`×2 / `sys:i18n:add` / `sys:i18n:edit` / `sys:i18n:delete`；执行期 `MAX(id)+ROW_NUMBER()` 取号，按 `resource_key` 幂等。
- **注解退场**：`I18nLocalMessageController` 删除 5 处 `@RequirePermission` 及导入，类注释改为资源清单绑定说明；main 源码注解清零。
- **验证**：auth 资源清单 167 条（含 5 条 i18n，全部 `classifiedBy=manifest-inherited`、PERMISSION、绑定权限码与注解一致）；`check-resource-coverage.py` 通过（端点 2512 / 资源 2509 / 已接入 36 服务 / 已校验接口 2507 / 运行期首条命中 2507；PERMISSION 2298 / AUTHENTICATED 51 / INTERNAL 138 / WHITELIST 20 / ABAC 2）；`gen-perm-seeds.py --check` 通过（1024 码）；退场门禁基线 `--update` 收缩为 **0 文件 / 0 处** 并通过；`check-resource-observability.py`、`check-frontend-perm-mapping.py`（1051 码 / 通过 1050 项 / FAIL 0）、`check-internal-boundary.py`（138 端点）、`check-internal-token-clients.py`、`check-discovery-service-names.py` 通过。
- **负向验证**：临时迁移副本去掉 V84 后 `check-resource-coverage.py` rc=1（10 项：5 条接口缺失资源行 + 5 条运行期无资源行命中），证明宿主归属已纳入覆盖门禁。
- **单测/构建**：`whale-i18n-sdk` 36、`whale-service-auth-starter` 874 全绿，checkstyle 0 违规。
- **完成**：`@RequirePermission` 退场全量收口（main 源码 0 文件 / 0 处，基线 0）；注解类（`@Deprecated`）与拦截器注解兜底路径保留并继续由 `PermissionInterceptorTest` 验证，main 源码不再新增。

### 2026-12-19（空库迁移缺陷修复 + 概览 SDK 资源治理 + mall 手工种子收编）

- **空库 Flyway 全量迁移修复（V68 / V69）**：
  - `V68__api_resource_registry.sql`：`sys_resource_permission.id` 补 `AUTO_INCREMENT`（V74/V79 的 `INSERT ... (resource_id, perm_code) ...` 不带 id，空库报 `Field 'id' doesn't have a default value`）。
  - `V69__consolidate_manual_permission_seeds.sql`：头部补 `ALTER TABLE sys_permission MODIFY COLUMN method VARCHAR(64)`（V1 为 VARCHAR(16)，V69 多方法拼接最长 20 字符如 `DELETE,GET,POST,PUT`，空库在行 94 报 `Data too long`）。
  - **checksum 口径（需评审确认）**：改动会改变 V68/V69 checksum，`validate-on-migrate=true` 下已迁过 V68/V69 的环境会校验失败。已核查本机无此类环境（`bluewhale_auth` 停 V67、`bluewhale_auth_verify` 无历史表），私有化空库为一次性 V1→V86 全量迁移；若后续出现已迁到 V68+ 的存量库，需先在迁移前执行 Flyway `repair` 刷新 V68/V69 的 checksum（两项改动仅为列属性/前置扩列，不改已落库数据）再升级。
  - 验证（Flyway 11.14.1 + MySQL 本机探针库）：空库重建 V1→V86 `OK migrations=86`；V67 存量库续迁至 V86 通过；V84 存量库 V85+V86 两步通过；全量重跑幂等 `migrations=0`。
- **概览 SDK 端点资源治理（V85 + `perm_scan.py`）**：
  - `whale-overview-sdk` 的 `OverviewController`（`GET {base-path}` / `GET {base-path}/nodes`）由 SDK 统一提供、挂载在 30 个宿主服务；`perm_scan.py` 的 `SDK_HOST_FEATURES` 增加第 4 元「未配置开关是否视为开启」，`whale-overview-sdk` 按 `@ConditionalOnProperty(matchIfMissing=true)` 语义仅显式 `false` 关闭，且要求宿主显式配置 `whale.overview.base-path`（未配置不算宿主），路径占位符展开为各宿主配置值；`whale-i18n-sdk` 仍要求 `enabled=true`。
  - 新增 `V85__overview_sdk_resources.sql`：登记 30 个宿主 × 2 端点 = 60 条资源（`access_mode=AUTHENTICATED`、`visibility=INTERNAL`；端点权限由控制器内 provider 动态判定，资源层仅要求登录），并对既有启动上报生成的 `source=REPORT / access_mode=UNGOVERNED` 行执行 `UPDATE` 升级为 `MANIFEST / AUTHENTICATED`。
  - 验证：覆盖门禁 2570 端点 / 资源种子 2569 条 / 已校验接口 2567 / 运行期首条命中 2567（PERMISSION 2298、AUTHENTICATED 111、INTERNAL 138、WHITELIST 20、ABAC 2）；V84 存量库升级后 `UNGOVERNED` 0 行；负向验证（临时迁移副本去掉 V85）覆盖门禁 rc=1（120 项失败：60 缺失资源行 + 60 运行期无命中）。
- **mall 手工种子收编进 Flyway（V86）与种子门禁假绿修复**：
  - 根因：商城 29 个 `sys:mall:*` 权限点只在手工脚本 `db/migration-5.94 ~ 5.100-mall*.sql`（不在迁移链，私有化不执行），V10 仅补 4 个活动/会员码、V69 仅补 7 个维护类码，其余 18 个仅作为字面量出现在 V10 授权清单与 V77 资源绑定中；`sys_resource_permission` 按 `perm_code` 逻辑关联 `sys_permission`，空库实测 34 行绑定（17 个码）悬空 → 资源驱动判权时绑定码不在权限全集，超管也无法命中 → 商城 17 个端点全员 403。同时 V10 的 `mall_admin`（`LIKE 'sys:mall:%'`）/ `mall_operator`（IN 清单）授权执行时多数 mall 码尚未入库（空库 0 行），且 15 条商城菜单（DIR 491 + 子菜单 492–505）从未入库。
  - 门禁修复 `scripts/security/gen-perm-seeds.py`：`scan_seeds` 由「全文正则抓 `'(sys:...)'`」收紧为「只认真实 `INSERT [IGNORE] INTO sys_permission` 语句内字面量」（先剥离 `--` 行注释，感知单引号），避免角色授权/资源绑定里被引用的未入库权限码造成假绿；`INTEGRATION_RE` 兼容 `INSERT IGNORE`。负向验证：去掉 V86 的副本 rc=1（17 个码缺失，全部 `sys:mall:*`）；空迁移目录 / 空 backend 目录 rc=1（扫描对象为 0）；全仓通过 `[OK] 1024 个权限码与迁移种子一致`。
  - 新增 `V86__mall_manual_seeds.sql`：① 29 个权限点（执行期 `MAX(id)+ROW_NUMBER()` 取号、按 `perm_code` 判重；空库新增 18 条，`sys_permission` 1011 → 1029）；② 角色授权（`tenant_admin` 全量 29、`mall_admin` 全量 `sys:mall:%`=29、`mall_operator` 运营子集 20，按 `(role_id, permission_id)` + MD5 派生主键幂等，覆盖所有租户同名角色）；③ 15 条管理端菜单（DIR「商城」`/mall` + 14 条子菜单，主键 MD5 派生、按 `(tenant_id, path)` 判重，平台租户 1 与存量业务租户各一份，子菜单父目录按 `(tenant_id, path='/mall', menu_type='DIR')` 查得，不硬编码 491）。
  - 验证：空库 V1→V86 后 `sys:mall:*` 29 条、悬空资源绑定 34 → **0**、商城授权 78 行（29/29/20）、平台租户菜单 15 条（14 子菜单均挂同一 DIR，2 条详情路由 `visible=0`）；手工脚本已执行环境模拟（权限按旧固定 id 2200–2228 入库、平台仅旧 id 491/492 菜单、新增业务租户 id=2）：升级后权限仍 29 条无重复、平台补齐 13 条子菜单且全部挂旧目录 491、业务租户各自生成 15 条挂自有目录；V86 六条语句重复执行全部 `affected 0`（幂等）。
- **门禁与单测复跑**：`check-resource-coverage.py` 通过（端点 2570 / 资源 2569 / 校验 2567 / 运行期命中 2567）；`gen-perm-seeds.py --check` 通过（1024 码）；`check-require-permission-retirement.py` 通过（0 文件 / 0 处）；`check-resource-observability.py` 通过（36 服务接线完整）；`check-internal-boundary.py` PASS（138 条 / 26 前缀，1 项既有 `alert` 告警）；`check-internal-token-clients.py` PASS（88 文件）；`check-frontend-perm-mapping.py` 通过（1051 码 / 709 前端引用 / 1051 项通过 0 FAIL）；`check-seed-coverage.py` PASS；`FlywayMigrationScriptTest` 7/7 绿（命名/版本严格递增/无破坏性语句/基线一致）；`gen-perm-seeds.py --check` 负向验证通过。
- **遗留**：以上改动未触发 Java 业务逻辑变更（仅 SQL 迁移 + 扫描/门禁脚本），未起完整栈做运行期链路冒烟；`sys:mall:order:manage` 未在 V77 资源绑定中出现（仅种子与角色授权），是否为遗留死码待后续资源清单审查（已由下方「死码审查」收口：判为死码并 V87 清理）。
- **运行期验证（2026-12-19，Docker 栈 + 本地 MySQL）**：
  - 环境：`bw-auth / bw-pdm / bw-oa / bw-workflow / bw-message / bw-job / bw-gateway / bw-redis / bw-rabbitmq` 启动后因宿主 Nacos 未运行崩溃循环，用 `scripts/dev/start-nacos.ps1` 拉起 Nacos 后 9 容器全部 healthy；auth 原镜像（12-13 构建）仅含 V1–V67，按「改迁移必须重建镜像」重打 auth-starter jar（140MB，jar 内 86 个迁移含 V85/V86）并 `--force-recreate auth`。
  - auth 启动日志：`Successfully validated 86 migrations`、`Current version: 67` → `Successfully applied 19 migrations to schema bluewhale_auth, now at version v86`（V68–V86 全量在存量库通过，无 checksum/列宽/主键报错）。
  - 实库 `bluewhale_auth` 核对：`flyway_schema_history` 86 成功 0 失败；`sys_permission` 1029、`sys:mall:*` 29（无重复）；资源绑定悬空 0；mall 授权 `tenant_admin` 29 / `mall_admin` 29 / `mall_operator` 20；平台租户商城菜单 15 条（DIR 1 + 子菜单 14）；`sys_resource` `UNGOVERNED` 0。
  - 接口冒烟：`auth-admin-pages-smoke.py` 9/9 通过（`/auth/v1/me` 权限码 1029 个，含 29 个 `sys:mall:*`）；`oa-pdm-chain-smoke.py` 20 PASS / 0 FAIL（OA 待办 SENT、PDM 通知日志 SUCCESS）。
  - 资源快照实测：`GET /auth/v1/internal/resource/snapshot?serviceName=whale-mall` 75 行（PERMISSION 69 / AUTHENTICATED 2 / INTERNAL 4），原悬空 17 码对应的 34 行绑定全部为新快照中的 `permCodes` 且 17 码全部存在、无 `UNGOVERNED`；`whale-pdm` / `whale-oa` 快照均含两条 `AUTHENTICATED` 概览资源，经网关实测 `GET /pdm/overview`、`/pdm/overview/nodes`、`/oa/overview`、`/oa/overview/nodes` 全部 HTTP 200 `code=0`（V85 治理前为 UNGOVERNED fail-closed 403）。
  - 环境说明：本机宿主机空闲内存仅 ~0.76GB（16GB，vmmem/IDE 占用），容器单请求耗时 70–180s，默认 30s 超时的链路冒烟会超时；放大超时后 20/20 全过，属宿主机资源压力非功能失败。
  - 注：本次 `mvn clean package` 期间 Maven 自动格式化了 5 个 auth-starter 源文件（与任务无关），已用反向补丁还原，工作区干净。
- **死码审查与历史悬空绑定复核（2026-12-19 后续）**：
  - **未绑定权限码全量审查**：空库 V1→V87 后 1028 个权限码中未被任何 `sys_resource_permission` 引用的共 5 个——`sys:agent:runtime:read`（`AgentChatController` / `AgentFactController` 经 `UserContext` 做运行时事实数据级判权）、`sys:ai:ops:form`（`PlatformOpService` 平台写操作确认校验）、`sys:archive:secret:read`（`ArchiveItemService` 秘密级档案密级裁权）、`sys:world:browse`（`whale-platform` 菜单/路由入口 + V16 菜单种子）均在用，保留；仅 `sys:mall:order:manage` 为死码：原路径 `/mall/order/{id}/ship` 无对应接口，`MallPermissions.ORDER_MANAGE` 无任何 Java 引用、也无资源绑定，真实发货入口为 `POST /mall/v1/shipment`（V77 绑定 `sys:mall:shipment:manage`）。
  - **死码清理**：新增 `V87__retire_mall_order_manage_permission.sql`（WHERE 谓词锁定单码：先删 `sys_role_permission` 授权、再删 `sys_permission` 单行；已在 `FlywayMigrationScriptTest.ALLOWED_DELETE_SCRIPTS` 登记理由）；删除 `MallPermissions.ORDER_MANAGE` 常量；管理端 `whale-mall` 订单列表/详情 `canManage` 改判 `sys:mall:shipment:manage`（`tenant_admin` / `mall_admin` / `mall_operator` 两码同持，前端可见性不变且与后端真实校验一致），`App.test.tsx` 权限夹具移除旧码。
  - **验证**：空库重建 V1→V87 `Successfully applied 87 migrations`，`sys_permission` 1028、`sys:mall:*` 28、悬空绑定 0、死码授权 0、`mall_admin/tenant_admin` 28 / `mall_operator` 19，重跑 `No migration necessary`；V86 存量库 V86→V87 通过；`FlywayMigrationScriptTest` 7/7 绿；`whale-mall` 前端单测 16/16、lint 0、Maven 编译通过；`gen-perm-seeds.py --check` 1024 OK；`check-frontend-perm-mapping.py` 1051 码 / 708 前端引用 / 0 FAIL；`check-seed-coverage.py` PASS；`check-require-permission-retirement.py` 0 文件 / 0 处。
  - **`sys:loginhistory:*` 悬空绑定复核**：`bluewhale_auth`、`bluewhale_auth_verify` 与全新 V1→V87 库的 `sys_permission` / `sys_resource_permission` / `sys_role_permission` / `sys_menu` 中 `loginhistory` 残留均为 0（V29 已就地 UPDATE 为 `sys:login:history:*`，保留 id 与既有授权；其后 V70 绑定使用新码），无 17 条历史悬空行可清理，无需迁移。
  - **运行期验证（Docker 恢复后，2026-12-19 13:32）**：Docker 重启后停掉无关的 mailcow 容器释放内存（宿主空闲 0.76GB → 5.9GB），先启动 `bw-redis` / `bw-rabbitmq`，`build-service-images.sh auth` 重建镜像（迁移预检 87 个文件），`compose up -d --force-recreate --no-deps auth` 并拉起 `gateway / oa / pdm / workflow / message / job`；9 个容器全部 healthy。auth 日志 `Successfully validated 87 migrations`、`Current version: 86` → `Successfully applied 1 migration to schema bluewhale_auth, now at version v87`（V87 在实库通过）。实库核对：`flyway_schema_history` 87 成功 0 失败；`sys_permission` 1028、`sys:mall:*` 28、`sys:mall:order:manage` 权限行 0 / 授权 0 / 菜单引用 0；悬空绑定 0；mall 授权 28/28/19；`UNGOVERNED` 0。接口冒烟：`auth-admin-pages-smoke.py` 9/9；`/auth/v1/me` 权限 1028、含 mall 28 且无死码；`oa-pdm-chain-smoke.py` 20/20（5.5s，内存释放后不再需要放大超时）。
