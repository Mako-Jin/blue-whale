# 农庄联机互动（围观 / 帮忙浇水 / 偷菜）实施计划

> 日期：2026-12-09
> 状态：P1–P4 已落地，P5 收尾（2026-12-09）
> 关联：`2026-12-09-farm-backend-service.md`（服务端权威农庄 MVP 已完成）

## 1. 结论先行

**现状是「连围观都还没有」**：目前只有同一账号多端之间的 SSE 状态同步
（播种/浇水/收获后推 `stateVersion`），不存在跨玩家读取或跨玩家写操作。
偷菜、帮忙浇水、参观都需要新增接口与规则，不能只靠前端。

本计划按「先围观、再互助、最后偷菜」推进，每一步都可独立上线：

1. **P1 围观**：只读查看同租户其他玩家农庄（不暴露粮仓/农事册）。
2. **P2 帮忙浇水**：访客给生长中的菜畦额外浇一次水，加速主人收获。
3. **P3 偷菜**：访客从成熟菜畦拿走 1 份，主人收获数量相应减少。
4. **P4 世界交互**：院门牌进入「去邻居家」，参观模式下交互提示与返回。
5. **P5 防滥用与运营**：每日限额、审计日志、管理端可查。

## 2. 现状与缺口

已有：
- `PlayerFarm` 聚合固定 32 块 `Plot`，版本号乐观锁（`expectedVersion`，冲突 `41901`）。
- 浇水：`Plot.wateredAt` 一次性把总时长乘 `1 - waterBoost`（`GrowthRule.totalMs`）。
- 收获：成熟后清空菜畦、粮仓累加、农事册首次入库。
- SSE：每个用户一条 `/farm/v1/events`，写操作后推版本号（单实例内存广播）。
- 身份：网关注入 `X-User-Id` / `X-Tenant-Id`；农庄表带租户行级隔离。

缺口：
- 没有按玩家 ID 读取农场的接口，也没有邻居列表。
- `Plot` 没有「被偷」「被帮浇」状态，跨玩家事务与限额不存在。
- whale-world 没有参观模式，交互全部作用于自己的农场。

## 3. 规则设计（推荐默认值）

### 3.1 围观

| 规则 | 推荐值 |
| --- | --- |
| 可访问范围 | 同租户任意玩家（先不做好友关系） |
| 可见内容 | 玩家 ID、季节、32 块菜畦的作物/阶段/进度 |
| 不可见 | 粮仓、农事册、版本号仅用于写操作校验 |
| 对方未建档 | 返回 `41402 对方还没有农庄` |
| 自己的农场 | 走原有 `/state`，访问接口拒绝自己（`41012`） |

### 3.2 帮忙浇水

- 仅生长中（未成熟）的菜畦；访客不能给自己浇水。
- 每块地每次种植**只接受一次帮浇（先到先得）**，与主人自己是否浇过无关；
  日志唯一键仍按访客记录，用于助人次数与防重复提交。
- 效果：在主人浇水之外再乘 `1 - waterBoost / 2`（帮忙力度减半，避免一次浇水直接催熟）。
- 主人收获不受影响；访客获得「助人次数」（先进审计日志，后续再做社交奖励）。
- 成熟后帮浇返回 `41009 已经成熟，直接收获吧`。

### 3.3 偷菜

- 仅成熟菜畦；不能偷自己。
- 每块地每次种植**每个访客最多偷 1 份**；同一访客对同一块地重复偷返回 `41014`。
- 单次数量固定 **1**，且保证主人至少剩 1 份：
  `偷取量 = min(1, yieldAmount - stolenAmount - 1)`；结果为 0 时返回 `41013 没有可偷的收成`
  （`yieldAmount = 1` 的作物不可偷）。
- 访客所得进入访客粮仓；**不计入访客农事册**（农事册仍只记自己种收）。
- 主人收获时实得 `yieldAmount - stolenAmount`。
- 每日偷菜上限 **20 次/访客**，超限 `41016`（限额可配置）。

### 3.4 写操作与并发

- 偷菜/帮浇请求携带从围观接口拿到的**主人农场 `expectedVersion`**；
  版本过期返回 `41901`，前端重拉后再操作。
- 服务端在一个事务里：加载主人农场 → 领域校验/变更 → 按 `expectedVersion` 保存主人；
  再加载访客农场（刚读的版本）→ 加粮仓/记账 → 保存访客。
- 访客保存冲突时整个事务回滚并返回 `41901`，避免「主人被偷了、访客没收到」。
- 成功后向相关玩家推 `state-changed`：帮浇只推主人（访客农场不变，用响应更新围观画面）；
  偷菜推主人与访客（访客粮仓变化）。

## 4. 数据模型（Flyway V3）

### 4.1 `fm_plot` 增列

| 列 | 类型 | 说明 |
| --- | --- | --- |
| `stolen_amount` | INT NOT NULL DEFAULT 0 | 本次种植累计被偷份数 |
| `stolen_by` | BIGINT NULL | 最近偷取者（展示/排查；唯一性靠日志表） |
| `helped_watered_at` | DATETIME NULL | 访客帮浇时间；非空表示已帮浇 |
| `helped_watered_by` | BIGINT NULL | 帮浇访客 ID |

### 4.2 新增日志表

`fm_steal_log`：`id / tenant_id / owner_id / visitor_id / plot_index / crop_code / amount / planted_at / create_time`
- 唯一键 `(tenant_id, owner_id, visitor_id, plot_index, planted_at)` → 天然限制「每次种植每人偷一次」；
- 索引 `(tenant_id, visitor_id, create_time)` → 每日限额统计。

`fm_help_log`：同结构（`amount` 省略），唯一键同上，用于「每人每块地帮浇一次」与助人统计。

> 迁移只做 `ALTER TABLE` / `CREATE TABLE`，不写 `DELETE/DROP/TRUNCATE`，
> 满足 `FarmFlywayMigrationScriptTest` 的非破坏性门禁。

## 5. 领域模型改动

`Plot` 新增字段与方法：
- `stolenAmount`、`stolenBy`、`helpedWateredAt`、`helpedWateredBy`；
- `harvestable(Crop)`：`yieldAmount - stolenAmount`；
- `stealable(Crop, visitorId)`：成熟且未达偷取上限且访客未偷过（访客维度由日志表保证）；
- `steal(Crop, visitorId, now)`：校验成熟、可偷，`stolenAmount += 1`，返回作物编码；
- `helpWater(visitorId, now)`：校验未成熟、未帮浇，写入帮浇信息；
- 生长总时长改为 `GrowthRule.totalMs(crop, watered, helpedWatered)`：
  `growMs × (1 - boost)（主人浇） × (1 - boost/2)（帮浇）`；
- `plant()` / `clear()` 重置偷取与帮浇状态。

`PlotStateView` 增加 `stolenAmount`、`helpedWatered`（只读给对方与主人看）；
`FarmStateView` 不变；新增 `PublicFarmStateView`（不含粮仓/农事册）。

## 6. 接口设计

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/farm/v1/neighbors` | 同租户邻居（最多 8 个，排除自己；按 `update_time` 倒序） |
| GET | `/farm/v1/players/{playerId}/state` | 只读围观：`playerId/season/serverTime/stateVersion/plots/crops` |
| POST | `/farm/v1/players/{playerId}/plots/{index}/water` | body `{expectedVersion}`，帮浇 |
| POST | `/farm/v1/players/{playerId}/plots/{index}/steal` | body `{expectedVersion}`，偷 1 份，返回 `{cropCode, amount, state}` |

新增错误码（`410xx` 业务校验 / `414xx` 资源）：
- `41012` 不能操作自己的农庄
- `41013` 没有可偷的收成
- `41014` 这块地你已经偷过了
- `41015` 这块地你已经帮浇过了
- `41016` 今日偷菜次数已用完
- `41402` 对方还没有农庄

## 7. whale-world 交互

- 院门牌 `E` 菜单新增「去邻居家」：弹层展示 `/neighbors`，选中后进入**参观模式**。
- 参观模式复用现有农场场景与 32 块菜畦渲染：
  - 顶部横幅「正在参观 邻居 #1234 的农庄」，提供「回家」；
  - 自己农场状态暂停交互，但 SSE 与轮询继续，回家后立即重拉；
  - 靠近成熟菜畦提示「偷菜」，靠近生长中菜畦提示「帮忙浇水」；
  - 成功后 toast（偷到 X / 已帮浇），并按返回的 `stateVersion` 更新参观画面。
- 游客（无 token）不显示邻居入口，本地农场功能不变。
- 若对方版本变化（主人在家操作），偷/浇返回 `41901` 后自动重拉围观状态。

## 8. 安全与防滥用

- 所有跨玩家接口要求登录态，租户由网关注入，禁止跨租户读取（MyBatis 租户插件兜底）。
- 写操作数量全部服务端计算，客户端只传 `expectedVersion`，不传作物/数量。
- 唯一键 + 每日限额双层约束；限额放 `application.yml`：
  `whale.farm.visit.steal-daily-limit=20`、`help-water-daily-limit=50`。
- 每次偷/帮浇写日志；管理端后续可加「异常访问」查询。
- 复用平台限流能力（网关/`@RateLimit`，以现有 starter 为准），防脚本刷接口。

## 9. 测试与验收

- 领域：偷取量（含 `yieldAmount=1` 不可偷）、每次种植只能偷一次、主人收获实得减少、
  帮浇减半加速、播种/清空重置状态。
- 应用：跨玩家事务（主人版本冲突回滚）、自己操作拒绝、每日限额、访客粮仓增加、
  双方 SSE 事件。
- 持久化：V3 迁移脚本命名/非破坏性；日志唯一键冲突转 `41014/41015`。
- 前端：参观模式状态切换、交互路由、409 自动重拉、回家恢复；
  单元测试 + `tsc -b` / lint / build。
- 实机：两个用户（1001/1002）互相围观、帮浇、偷菜；验证限额与重复操作错误码；
  SSE 双端收到版本变化。

## 10. 任务清单

### P1 围观（可独立上线）✅ 2026-12-09
- [x] V3 迁移：`fm_plot` 增列 + 两张日志表
- [x] `Plot` / 实体 / 仓储映射偷取与帮浇字段（`restore` 同步重置）
- [x] `PublicFarmStateView` + `GET /players/{id}/state` + `GET /neighbors`
- [x] 错误码 `41012/41402`
- [x] 单测 + 文档
- [ ] `GrowthRule` 双浇水系数（随 P2 帮浇一起启用）

### P2 帮忙浇水 ✅ 后端
- [x] `helpWater` 领域方法 + 日志表唯一约束
- [x] `POST /players/{id}/plots/{index}/water`（事务、每日 50 次、主人 SSE）
- [ ] 前端参观模式「帮忙浇水」交互
- [x] 单测
- [ ] 实机双用户验证

### P3 偷菜 ✅ 后端
- [x] `steal` 领域方法 + 主人收获扣减
- [x] `POST /players/{id}/plots/{index}/steal`（事务、每日 20 次、双端 SSE）
- [ ] 前端「偷菜」交互与提示
- [x] 单测
- [ ] 实机双用户验证

### P4 世界入口与体验 ✅ 2026-12-09
- [x] 院门牌菜单「去邻居家」+ 邻居列表弹层
- [x] 参观横幅 / 交互提示 / 回家重拉
- [x] 参观中自己的农场 SSE 与轮询不中断

### P5 防滥用与运营
- [x] 每日限额配置化（`whale.farm.visit.*`，支持环境变量覆盖）
- [ ] 管理端访问日志（可选，本期不做）
- [x] 全量门禁与提交推送

## 11. 待确认的产品决策

1. **偷菜力度**：固定 1 份（推荐，简单公平）／按产量 30%（最少 1）／整块偷走。
2. **邻居范围**：同租户任意玩家（推荐）／仅好友（需先做好友系统）／只能输入玩家 ID。
3. **帮浇奖励**：仅记助人次数（推荐）／给访客少量作物／提升好友度（需社交系统）。

确认后按 P1 → P5 执行；P1 可先上线，偷菜与帮浇互不阻塞。

## 12. 落地记录（2026-12-09）

### P4 参观模式

- 前端新增 `farm-visit.ts`（动作判定：成熟偷菜 / 生长中帮浇 / 已帮浇等待 / 空地看看）
  与 `farm-visit-panel.ts`（木牌面板 + 顶部参观横幅，文案跟随中英切换）。
- 院门内侧木牌按 E 展开面板：上半是粮仓与农事册摘要，下半是邻居列表；
  选中邻居后拉取 `GET /players/{id}/state`，复用 32 块菜畦渲染参观画面。
- 参观中按 E 走 `POST .../water` 或 `.../steal`，成功后用返回的围观状态就地刷新；
  `41901` 自动重拉对方农场并提示再按一次，面板横幅常驻「回家」。
- 回家恢复自家地块并立刻补拉一次；参观期间自家 SSE 与 15 秒轮询照常推进，
  只在 `applyServerFarm` 里跳过画面重绘，避免把邻居的菜畦覆盖成自家的。
- 游客无 token 时面板只提示「登录后才能拜访邻居」，单机玩法不受影响。

### P5 限额配置化

- 新增 `FarmVisitProperties`（前缀 `whale.farm.visit`），默认帮浇 50 次/日、
  偷菜 20 次/日；`application.yml` 提供 `FARM_HELP_WATER_DAILY_LIMIT` /
  `FARM_STEAL_DAILY_LIMIT` 环境变量覆盖，服务层不再使用固定常量。
- 管理端访问日志属可选项，本期不新增表与管理页，留待运营侧提出查询需求。

### 验证

- 后端 `mvn -pl whale-services/whale-farm -am test` 通过（含 checkstyle / ArchUnit /
  Flyway 非破坏性校验；新增「限额按配置项生效」用例）。
- 前端 `tsc -b --force`、`eslint src --max-warnings 0`、`vitest run` 全绿
  （152 文件 / 1,219 例；新增 `farm-visit` 与联机接口用例）。
- 实机双用户互访仍需真机环境（本机无第二个登录态），脚本级验证留待后续。
