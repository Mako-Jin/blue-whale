# 南郊农庄后端化：服务端权威农场、联机准备与作物管理

| 项 | 内容 |
| --- | --- |
| 状态 | 已完成（后端 + whale-world + 管理端 MVP） |
| 决策来源 | 用户 2026-12-09：不能纯前端存档；需要后端；为联机做准备；管理员可上传新作物 |
| 已确认选择 | 每人独立农场；新建 `whale-farm` 微服务；本轮交付「后端 + whale-world + 管理端」 |
| 前置 | 城外农庄 F0–F5（本地玩法）已落地，提交 `2f061de07` |

## 1. 目标与边界

### 目标

1. 农场状态以**服务端为权威**：作物目录、32 块菜畦、粮仓、农事册都落库。
2. 生长由**服务端时间**判定，客户端只做表现；改本地时间/改存档不能催熟。
3. 为联机做准备：状态带版本号、动作幂等/冲突可恢复；写操作经 SSE 推送版本号，轮询兜底。
4. 管理员可新增/编辑/上下架作物，玩家端动态读取新作物，无需发版。

### 本轮不做

- 不做货币、交易、玩家间偷菜/买卖。
- 不做全服共享田与地块租用；本轮每人独立 32 块，别人只能看见人、不能动田。
- 不做跨玩家作物实时广播（只预留 `stateVersion` 与事件契约）。
- 不做农舍内景、独立 `whale-games-core` 复用。

## 2. 领域模型（Domain Modeling 结果）

### 限界上下文

- **农庄（Farm）**：作物目录 + 玩家农场生命周期。拥有种植规则、生长规则、收成规则。
- **世界在场（Presence）**：现有 `whale-service-im` 的 `/im/world`，只负责人和喊话，不拥有农场状态。
- **场景（Scene）**：现有 `whale-scene`，只拥有布局与入口，不存游戏业务数据。

三者通过 ID/坐标弱关联，不互相读库。

### 聚合与不变量

**聚合根：`PlayerFarm`（租户 + 用户唯一）**

- 内含固定 32 个 `Plot` 与一个 `Granary`、一个 `FarmAlbum`。
- 不变量：
  - 一块地同一时刻只能有一株作物。
  - 播种必须是「空地 + 作物存在 + 作物已启用 + 作物当季」。
  - 浇水一块地一生一次，且必须有作物。
  - 收获必须已成熟；收获后地块回空，粮仓累加 `yield`，农事册首次收录。
  - 每次写操作 `version + 1`，客户端携带 `expectedVersion`，不匹配返回 409。
- 生长（读模型计算，不逐秒写库）：
  - `fm_plot` 存 `growth_ms`（已累计生长）与 `last_grow_at`。
  - 每次读/动作：`growth_ms += (now - last_grow_at) * factor(crop, 当前季)`，封顶 `grow_seconds * 1000`。
  - `factor`：当季 1；冬季萝卜 0.5；非当季 0（暂停，不清零）。
  - 浇水一次后所需总时长乘 `1 - water_boost`。

**实体/值对象**

- `Crop`（目录实体，管理员维护）：`cropCode`、中英文名、季、生长秒、浇水缩短比例、产量、叶色、熟色、图标 URL、启用、排序。
- `Plot`（聚合内实体）：下标 0–31、作物、播种时间、浇水时间、累计生长、版本。
- `Granary`（值对象）：`Map<cropCode, count>`。
- `FarmAlbum`（值对象）：已收作物 code 列表。
- `Season`（值对象）：0 春 / 1 夏 / 2 秋 / 3 冬；服务端按月划分（3–5 春、6–8 夏、9–11 秋、12–2 冬）。

**命令**

- `PlantCrop(farmId, plotIndex, cropCode, expectedVersion)`
- `WaterPlot(farmId, plotIndex, expectedVersion)`
- `HarvestPlot(farmId, plotIndex, expectedVersion)`
- 管理端：`CreateCrop` / `UpdateCrop` / `ChangeCropEnabled`

**领域事件（本轮只落返回值，不投递）**

- `CropPlanted(plotIndex, cropCode)`
- `PlotWatered(plotIndex)`
- `PlotHarvested(plotIndex, cropCode, amount, firstTime)`
- 预留给后续 WS：`farm.state-changed { userId, stateVersion }`。

### 统一语言

| 词 | 含义 |
| --- | --- |
| 农场 / farm | 一个用户的一组 32 块田与粮仓、农事册 |
| 菜畦 / plot | 农场内的固定地块，下标 0–31 |
| 作物 / crop | 管理员维护的作物目录项 |
| 粮仓 / granary | 用户收获计数，按作物累计 |
| 农事册 / album | 用户首次收获过的作物集合 |

## 3. 架构（Architecture Guidance 结果）

采用与 `whale-scene` 一致的 DDD 分层，依赖朝内：

```
interfaces(controller/support)
  → application(service/command/view)
    → domain(model/repository/exception)
infrastructure(persistence/client) 实现 domain.repository
```

- Controller 只做鉴权头解析、参数校验、调用 application service。
- 领域规则全部在 `domain/model`（`PlayerFarm`、`Plot`、`GrowthRule`），不依赖 MyBatis/Spring。
- 仓储接口在 domain，MyBatis-Plus 实现在 infrastructure。
- 一个用例一个短事务：加载聚合 → 领域行为 → 保存；不跨服务调用。
- 管理员作物目录是独立聚合 `CropCatalog` 的条目，读写走应用服务。

## 4. 服务落点与工程配置

新模块：`whale-backend/whale-services/whale-farm`

需同步：

1. `whale-services/pom.xml` 增加 `<module>whale-farm</module>`。
2. `deploy/nacos/whale-gateway-routes.yaml` 增加 `/farm/** → lb://whale-farm`。
3. 端口：选一个未占用端口（实施时先全局检索 `${SERVER_PORT:`，建议 8102）。
4. `application.yml` 复制 `whale-scene` 结构，库名 `bluewhale_farm`，Flyway 开启。
5. Nacos/部署脚本中补 `bluewhale_farm` 建库与 `MYSQL_PASSWORD` 透传（检索 `bluewhale_scene` 的全部出现处）。
6. 权限/菜单种子放 `whale-service-auth-starter/src/main/resources/db/migration/`：
   - `sys:farm:crop:view`、`sys:farm:crop:manage`
   - 管理端菜单 `/farm/crops`，component `farm/crops`
   - 授权给 `tenant_admin` / `system_admin`，参考 `V52__map_permission_bootstrap.sql`。

## 5. 数据库（Flyway V1）

库 `bluewhale_farm`，MySQL 8，utf8mb4，InnoDB，公共字段 `id/tenant_id/create_time/update_time/deleted`。

### `fm_crop` 作物目录（平台级）

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| crop_code | VARCHAR(32) | 唯一，如 `qingcai` |
| name_zh / name_en | VARCHAR(64) | 展示名 |
| season | TINYINT | 0–3 |
| grow_seconds | INT | 全熟秒数（未浇水） |
| water_boost | DECIMAL(3,2) | 0.40 |
| yield | INT | 一次收成 |
| leaf_color / ripe_color | VARCHAR(7) | `#RRGGBB` |
| plant_height / stem_width | DECIMAL(4,2) | 株高 / 茎粗（米） |
| leaf_count | TINYINT | 叶片数量 1–8 |
| leaf_width / leaf_length | DECIMAL(4,2) | 叶宽 / 叶长（米） |
| fruit_size | DECIMAL(4,2) | 果实直径（米，0=无果实） |
| icon_url | VARCHAR(512) | 可空 |
| enabled | TINYINT | 1/0 |
| sort_no | INT | 排序 |
| description | VARCHAR(500) | 可空 |

> 目录为平台级：Mapper 使用租户忽略，避免各租户各建一份；`tenant_id` 仅作审计留痕。

### `fm_plot` 菜畦

`UNIQUE(tenant_id, user_id, plot_index)`；字段：
`user_id BIGINT`、`plot_index TINYINT`、`crop_code VARCHAR(32)`、`planted_at DATETIME`、
`watered_at DATETIME NULL`、`growth_ms BIGINT DEFAULT 0`、`last_grow_at DATETIME`、
`version BIGINT DEFAULT 1`。

### `fm_profile` 粮仓与农事册

`UNIQUE(tenant_id, user_id)`；字段：
`granary_json JSON`、`album_json JSON`、`version BIGINT DEFAULT 1`。

### 种子

4 条现有作物（青菜/西瓜/稻谷/萝卜），参数与 `farm-crops.ts` 对齐。

## 6. API 契约

统一 `Result<T>`；时间用 ISO 字符串；Long 用字符串序列化（与现有服务一致）。

### 玩家端（需登录，除作物目录）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/farm/v1/crops` | 已启用作物目录（可按季过滤） |
| GET | `/farm/v1/state` | 当前用户农场：`serverTime/season/stateVersion/plots[32]/granary/album/crops` |
| POST | `/farm/v1/plots/{index}/plant` | body `{cropCode, expectedVersion}` |
| POST | `/farm/v1/plots/{index}/water` | body `{expectedVersion}` |
| POST | `/farm/v1/plots/{index}/harvest` | body `{expectedVersion}`，返回 `{cropCode, amount, firstTime, state}` |
| POST | `/farm/v1/state/import` | 一次性导入本地旧存档（仅空白农场可用，版本须为 1） |
| GET | `/farm/v1/events` | SSE：`ready` + 写操作后的 `state-changed {stateVersion, serverTime}` |

错误码：
- `FARM_PLOT_NOT_EMPTY` / `FARM_CROP_UNKNOWN` / `FARM_CROP_DISABLED` / `FARM_CROP_OUT_OF_SEASON`
- `FARM_PLOT_EMPTY` / `FARM_ALREADY_WATERED` / `FARM_NOT_RIPE` / `FARM_VERSION_CONFLICT`（409）
- `FARM_IMPORT_NOT_ALLOWED`（农场已有进度，不能重复导入本地存档）

### 管理端

| 方法 | 路径 | 权限 |
| --- | --- | --- |
| GET | `/farm/v1/admin/crops` | `sys:farm:crop:view` |
| POST | `/farm/v1/admin/crops` | `sys:farm:crop:manage` |
| PUT | `/farm/v1/admin/crops/{id}` | `sys:farm:crop:manage` |
| POST | `/farm/v1/admin/crops/{id}/enabled` | `sys:farm:crop:manage` |
| DELETE | `/farm/v1/admin/crops/{id}` | `sys:farm:crop:manage`（逻辑删） |

## 7. whale-world 接入

新增 `src/world/farm-api.ts`：

- 用 `WorldOptions.getToken()` 取 token；`fetch('/farm/v1/...')`，解析 `{code,message,data}`。
- 无 token（游客）→ 保持现有 `bww-farm` 本地模式，功能不退化。
- 有 token → 启动时拉 `/farm/v1/crops` + `/farm/v1/state`；动作改调后端，409 自动重拉。
- 轮询：15 秒 + `visibilitychange`/`focus` 时刷新；页面隐藏不轮询。
- 实时：登录后建立 `/farm/v1/events` SSE（fetch 流式读取，带 Bearer token），收到高于本地版本的 `state-changed` 才重拉；断线 3 秒退避重连，轮询继续兜底。
- 作物目录动态合并：服务端 `cropCode` 取代本地 `FARM_CROPS`，颜色/名称/生长参数/形态参数来自服务端；未知旧作物回退本地表。
- 参数化 3D：`farm.ts` 按 `plantHeight/stemWidth/leafCount/leafWidth/leafLength` 生成每作物一份几何并各自实例化，`fruitSize>0` 的作物成熟时挂共享果实实例；新增作物无需发版。
- 本地区块状态仅作离线降级，登录后不再作为权威。

需要改的点：
- `city.ts`：`farmStore` 改为异步加载；`handleFarmAct` 改为 `await farmApi.plant/water/harvest`；失败 toast。
- `farm.ts`：`cropOf` 改为从注入的目录查（保留默认表兜底）。
- `farm-plots.ts`：服务端模式下直接用服务端返回的 `stage/progress/growthMs`，不在前端重算。

## 8. 管理端

新增 `whale-frontend/admin/src/api/farm.ts` + `src/pages/farm/CropList.tsx`：

- ProTable：作物编码、中英文名、季、生长秒、产量、启用、排序、更新时间。
- 新增/编辑弹窗：表单校验（编码 `[a-z][a-z0-9_]{1,31}`、颜色 `#RRGGBB`、waterBoost 0–0.9）与植株形态参数（株高/茎粗/叶数/叶宽/叶长/果实直径）。
- 图标：在表单内直接上传图片（≤512KB，PNG/JPG/WebP），成功后回填 `/file/v1/{id}/preview`；文件预览接口要 `Authorization`，管理端用带 token 的 fetch 转 blob 展示，表格列同步显示缩略图。世界端仍按形态参数渲染 3D。
- 启用/停用开关；删除为逻辑删。
- `dynamicRoutes.tsx` 的 `COMPONENT_MAP` 增加 `'farm/crops'`。

## 9. 任务拆解与验收

### P0 后端骨架

- [x] 新模块 pom / Application / application.yml / ApiVersionConfig
- [x] 加入 `whale-services/pom.xml`
- [x] 网关 `/farm/**`
- [x] `bluewhale_farm` 建库与 Flyway 配置

### P1 领域与持久化

- [x] `domain/model`：Crop/Plot/PlayerFarm/GrowthRule/Season
- [x] `domain/repository`：PlayerFarmRepository/CropRepository
- [x] `infrastructure`：entity/mapper/repository impl
- [x] Flyway V1 建表 + 4 条种子
- [x] 领域单测：播种/浇水/收获/跨季暂停/版本冲突

### P2 应用与接口

- [x] 玩家状态查询、播种、浇水、收获
- [x] 管理端作物 CRUD/上下架
- [x] 权限注解、审计、错误码/i18n
- [x] Controller 单测（MockMvc 或 service 单测）

### P3 权限与菜单

- [x] auth 迁移：两枚权限 + 菜单 + 角色授权
- [x] 管理端路由 component key

### P4 whale-world 接入

- [x] `farm-api.ts` + 游客回退
- [x] `city.ts` 动作改服务端、409 重拉、轮询
- [x] 写操作 SSE 推送 `stateVersion`：登录态建立长连接、断线退避重连，轮询兜底
- [x] 动态作物目录渲染
- [x] e2e：登录态播种→刷新仍在；换浏览器仍读到同一农场

### P5 管理端

- [x] `api/farm.ts`
- [x] `CropList.tsx`（列表/表单/图标/启停）
- [x] 管理端构建与组件测试

### P6 验证与交付

- [x] 后端：`mvn -pl whale-services/whale-farm -am test`（含 checkstyle）
- [x] 前端：`tsc -b`、`eslint --max-warnings 0`、全量 vitest、build、check:assets/overview
- [x] 文档：本计划状态、devlog、API 概览
- [x] 只暂存本任务文件，提交推送 `origin/main`

## 10. 风险与对策

| 风险 | 对策 |
| --- | --- |
| 新服务端口/建库漏配 | 实施前全局检索 `${SERVER_PORT:` 与 `bluewhale_scene` 出现处，逐项补齐 |
| 租户插件过滤作物目录 | 目录按平台级处理，Mapper 显式忽略租户；玩家数据仍走租户隔离 |
| 前端季节与服务端不一致 | 服务端以月划分季节；`/state` 返回 `season` 与每块地 `stage`，前端不再自行判定 |
| 双写期本地/服务端状态打架 | 登录即服务端权威；本地存档只在无 token 时使用；首次登录把本地作物迁入服务端（可选，后续） |
| 管理员上传图标在 3D 端鉴权 | 本轮 3D 用叶色/熟色渲染；图标 URL 仅管理端预览，后续接公开资源域 |
| 并发点同一块地 | `version` 乐观锁 + 409；客户端重拉后提示“这块地刚被人动过” |

## 11. 待确认（不阻塞本轮）

- [x] 首次登录把本地 `bww-farm` 进度一次性迁移到服务端：`POST /farm/v1/state/import`，仅空白农场可用；服务端按当前季节折算生长，未知/停用作物与非法下标跳过，成功后写本地标记避免重复导入。
- 是否需要跨玩家围观作物（建议 v2 通过 WS 只读广播）。
