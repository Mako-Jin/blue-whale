# 工作空间待办总账（任务 / 阻塞 / Bug）

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-13 |
| 定位 | **当前未收口事项的唯一汇总入口**。各服务主题计划的细节仍以原计划为准，本表只做横向汇总与状态追踪。 |
| 口径 | 只登记「现在仍存在」的事项；已闭环项进入 §六 已修正问题项或原计划，不在本表重复维护。 |
| 数据来源 | [roadmap.md](roadmap.md) Phase 15、[bluewhale-blueprint-2026Q4.md](bluewhale-blueprint-2026Q4.md)、[risk-register.md](../risk-register.md)、[2026-11-19-3d-capital-master-plan.md](2026-11-19-3d-capital-master-plan.md)、[2026-12-11-self-hosted-bi-platform.md](2026-12-11-self-hosted-bi-platform.md)、[pay-real-channel-readiness.md](../design/pay-real-channel-readiness.md)、[whale-file-extension-batch7.md](whale-file-extension-batch7.md)、[2026-11-06-five-services-backlog-stepwise.md](2026-11-06-five-services-backlog-stepwise.md)、[2026-11-19-three-admin-backlog.md](2026-11-19-three-admin-backlog.md)、[whale-gateway-backlog.md](whale-gateway-backlog.md)、[2026-11-19-i18n-remediation.md](2026-11-19-i18n-remediation.md)、[2026-12-05-3d-standalone-login-and-tenant-registration.md](2026-12-05-3d-standalone-login-and-tenant-registration.md)、[2026-12-05-role-group-default-roles.md](2026-12-05-role-group-default-roles.md)、`docs/devlog/2026-12-06.md`～`2026-12-13.md`、`git status`（2026-12-13，HEAD `663cd5a3e`；12-06 之后增量在 §1.2.7 回填） |
| 维护规则 | 每周一更新一次；处理完成即在本表划掉并回填对应主题计划；新增事项必须写来源链接与验收口径。 |

---

## 〇、总览

| 类别 | 数量 | 说明 |
|---|---|---|
| 进行中主线 | 0 | 3D 王城 S0–S9、支付阶段 1–6、自建 BI M0–M7a 均已收官（2026-12-13 复核） |
| 待做事项 | 按条目见 §一 | 3D 0、支付 0、文件 0、ERP 0、**BI 0**（M0–M7a 与部署侧接入均已实测）；其余：制造线 1（CI 触发）、PDM 4（外部依赖）、CRM 浏览器联调（视频逐页点检 12-20 已完成 43/43，见 §八第 41 条）、OA M6 运营验证、达梦实机验证。**12-06～12-13 增量见 §1.2.7**（im/mail 全量重命名、王城 P5.x 拆分与视觉主题双线、i18n 27 应用全绿、12-13 CI 三处存量红灯收口） |
| 阻塞 | 3 项开放（B6/B7/B8） | B1–B5、B9 已收口；B8 已由 12-09 真机门禁大幅缓解，**2026-12-19 Nginx/真实网关下 WS 升级重测已通过（`world-ws.mjs` 14/14 × 2 路径）**，只剩「1080p/独显档 ≥30fps 实测」 |
| 已知 Bug / 缺陷 | 0 项已知未修 + 2 项长期限制（L1/L4） | D4/D5 已于 12-07/12-08 修复（总账漏回填，2026-12-19 复核销账，见 §八 第 38 条）；D6（`world-perf-gate` 四项红）已于 12-09 收口；L2/L3/L5 均已核实 |
| 工作区未提交 | 0（2026-12-13 复核） | HEAD `663cd5a3e`，`origin/main..HEAD`=0；12-06～12-13 重命名批次、王城拆分、BI 接入、CI 收口均已成批提交推送 |

---

## 一、任务

### 1.1 进行中主线

| 主线 | 当前进度 | 下一步 | 来源 |
|---|---|---|---|
| 3D 王城 | S0–S9 全部收官；**2026-12-02 补收 T8.5 真机首屏（中位 1677ms）与 T8.7 全城 22 处视觉走查（0 pageerror）** | 仅 T8.8 埋点已交付，无剩余主线项 | [3D 总纲 §S8](2026-11-19-3d-capital-master-plan.md#L1502) |
| 支付服务 | 阶段 1–6 全部完成并通过单测与 Checkstyle | 2 项收尾（部署侧、集成测试，见 1.2.2；`queryResult`、多币种统计、归档容量与告警 2026-11-26 已收） | [支付接入设计 §7](../design/pay-real-channel-readiness.md#L414-L424) |

### 1.2 待做事项

#### 1.2.1 3D 王城（10 项）

> **2026-11-28 逐项核代码收口**：下表原先 8 项全写「待做」，与记忆里「S8 两批已收口 + S9/P0–P8
> 全收官」对不上。逐条核代码后确认：**3 项已交付（口径变更）、1 项架构变更后不适用、
> 2 项判定不做、1 项本轮补齐可量化口径、1 项仍缺真机验收**。原验收值（DC 降 50% / ≥45fps）
> 隐含独显，2026-11-25 用户已定调「以集显/CPU 为目标环境」，故验收口径统一改为
> **集显真机门禁**（`whale-frontend/e2e/tools/world-perf-gate.mjs`：tri ≤ 60 万、
> DC ≤ 基线×1.08、静止 fps ≥ 14、22 个 GLB 逐个在 `__bwwScene().assets` 留证）。

| 编号 | 任务 | 服务 | 状态 |
|---|---|---|---|
| ~~T7.7~~ | ~~观星台（3D 场景嵌入）~~ | twin | **已交付（2026-11-23）** |
| ~~T7.8~~ | ~~智囊院（对话，贴脸模式）~~ | agent + assistant | **已交付（2026-11-23）** |
| ~~T7.9~~ | ~~文库（归档目录）~~ | archive | **已交付（2026-11-23），S7 收官** |
| ~~T8.1~~ | ~~建筑改 InstancedMesh（绘制调用降 50%）~~ | 前端 | **已收口（口径变更）**：静态合批 `batchStaticContainer`（Mesh 1486→863、DC 1165→400-500）+ `loadModelBatch` 按材质合并（8 配殿 6 DC、4 门楼 7 DC）+ 传送门 48→4 DC + 灯笼 ~120→≤5 + 牌坊柱梁 84→23 mesh。**全量建筑 InstancedMesh 经 A/B 判定不做**：角色族占一半 DC（277/554）却只值 0.7fps，GPU-bound 下先压采样/填充 |
| ~~T8.2~~ | ~~城外子树进殿时卸载~~ | 前端 | **不适用（架构变更）**：进厅不切独立场景——屏风页叠在城景上（红线 1「不跳出 3D」），室外必须继续渲染。等价优化已做：`onHallEngaged` 进厅停城池 60s 采集、出厅停契约概览，两套定时器不并行 |
| ~~T8.3~~ | ~~纹理图集合并（显存降 30%）~~ | 前端 | **判定不做**：材质数经合并后极少（22 个 GLB 共用材质），tri 31 万、纹理数在 HD630 上不是瓶颈；图集减的是纹理切换与显存，不减填充率，P8 剖面已确认停在填充/采样平台期 |
| ~~T8.4~~ | ~~LOD 远处建筑降模~~ | 前端 | **判定不做**：需要为每类建筑出多套模型，资产成本远大于收益；整档降负已由 autoTune 四档（renderScale/阴影/bloom）覆盖 |
| ~~T8.5~~ | 首屏加载优化（≤3s 可操作） | 前端 | **已完成（2026-12-02 真机复采）**：Intel Iris Xe / 1440×900 连跑 5 次，`interactiveMs` 中位 **1677ms**（3334/1677/1648/1680/1604），达标；浏览器/驱动完全冷启动首访曾 7353ms（着色器编译），复访与常态 ≤3s。方法固化在 `world-first-screen.mjs` |
| ~~T8.6~~ | ~~低档画质路径（≥45fps）~~ | 前端 | **已交付（口径变更）**：autoTune 四档自适应（TUNE_LEVELS：renderScale 1→0.65 / 阴影 1024→512 / env 6→18s / bloom 关），P6 把冷却改成真实秒。集显下 ≥45fps 不成立，验收改为门禁 fps≥14 |
| ~~T8.7~~ | 全城走查与穿模修复 | 前端 | **已完成（2026-12-02）**：`world-city-smoke` 27 项 + `collision.ts` 12 例单测之外，新增 `world-portal-walkthrough.mjs` 对 22 个传送门逐处瞬移截图；本轮实跑 **22/22 张、0 pageerror**，contact sheet 复核无空场景、几何缺失或明显穿模 |
| ~~T8.8~~ | ~~错误兜底与埋点~~ | 前端 | **已完成（2026-11-30）**：根级 `ErrorBoundary` 原已存在；WebGL 上下文丢失兜底（`preventDefault` + 丢失/恢复提示 + 整帧跳过 + `__bwwPerf().contextLost`）此前已补；本轮补**埋点出口**——首帧 `world.first_frame`、可操作 `world.interactive`、上下文 `world.context_lost/restored` 经 `whale-log-sdk` 行为通道上送 `behavior_log`，`world-city-smoke` 新增 2 项断言（27 项全过） |


#### 1.2.2 支付服务（2 项，2026-12-02 已交付配置与 CI 基座）

| # | 待做项 | 验收口径 |
|---|---|---|
| ~~1~~ | ~~部署侧下发 `issuer-id`/`issuer-secret`、租户白名单、K8s NetworkPolicy~~ | **配置已落地（2026-12-02）**：pay/mall `application-issuer.yml`（profile `issuer`）+ `docker-compose.pay-issuer.yml`（密钥缺失即启动失败）+ `k8s/pay-network-policy.yaml`（仅 mall/监控可达 8086）+ `scripts/bw-pay-internal-boundary-smoke.py`。令牌层 403 口径由 `InternalTokenFilterTest` 覆盖；**实机 403/200 已取证（2026-12-03）**：Docker 可用后起 MySQL 8.4 + issuer profile 的 pay，`bw-pay-internal-boundary-smoke.py` **5/5 通过**——无令牌 / 共享令牌 / 跨租户 / 缺租户头四类均 403，白名单租户 200 且业务码 0；库中仅多出那一张 `B5-OK-*` 待支付单，被拒请求零落库。取证过程还修掉脚本自身缺陷（原成功路径打错路由，见 §八 第 11 条） |
| ~~2~~ | ~~并发/幂等/故障注入集成测试~~ | **CI 基座已交付（2026-12-02）**：`PayConcurrencyIntegrationTest` 用 Testcontainers MySQL 复刻 `pay-concurrency-smoke.py` 断言（并发支付只 1 成功、流水/通知各 1、并发退款只 1 成功且金额不翻倍、重复退款被拒）；无 Docker 环境自动跳过，GitHub Actions runner 随 `mvn test` 回归 |
| ~~3~~ | ~~归档容量与保留期按合规调整，接入运维告警~~ | **已交付（2026-11-26）**：热表保留期与 5 年合规保留期拆成两个数并由启动期校验守住关系；6 个 `pay.archive.*` 指标 + 度支殿两条告警 + Prometheus 三条规则 + `V9` 四张表 `idx_create_time`；超期数据不自动删（资金证据）。~~`V9` 与索引命中待真实 MySQL 验证~~ → **2026-11-28 已真库取证（支付设计 §7.7），2026-12-03 固化为自动化用例** `PayArchiveIndexPlanTest`：每表造 1000 行 + `ANALYZE TABLE`，用 `EXPLAIN` 断言四条归档/监控查询均为 `type=range` 且命中 `idx_create_time`；顺带查清 `idx_tenant_create_time` 在跨租户谓词下仍会出现在 `possible_keys`（退化为全索引扫描），故判断依据取访问类型而非候选列表 |
| ~~4~~ | ~~`Money` 值对象 + 统计 SQL 按币种分组~~ | **已交付（2026-11-26）**：收款/退款/趋势/渠道四处聚合全部按 `currency` 分组，牌面与两张图只取展示币种、其余币种在口径说明里交代，`SUM` 不再混算；`Money` 值对象评估后不做（见支付设计 §8 待做项 3） |
| ~~5~~ | ~~auth 补 `sys:pay:reconcile:handle` / `sys:pay:reconcile:run` 权限种子~~ | **已交付（2026-11-26）**：V48（id 2426/2427）授予 `tenant_admin`；同批还补了告警静默/确认 4 个漏建权限码（V49） |
| ~~6~~ | ~~`queryStatus` 扩展为 `queryResult`~~ | **已交付（2026-11-26）**：`PayChannelAdapter#query` 返回 `PayChannelQueryResult(status, providerTradeNo)`，停留单收敛与手工对账都优先本地、为空才用渠道值，`channel_trade_no` 不再落空 |

#### 1.2.3 whale-file 批次 7 收尾（4 项，2026-11-26 全部收口）

| # | 待做项 | 状态 |
|---|---|---|
| 1 | 多维配额用量查询接口（个人/租户/桶）与租户管理员视图 | **已交付**：`/file/v1/quota` 三维扩展 + `/quota/buckets` + admin「配额用量」页 + V47 权限菜单 |
| 2 | 按租户差异化配额（配额表 + 管理接口），替代全局默认值 | **已交付**：V10 覆盖表 + `GET/PUT /quota/settings`，覆盖优先、异常回落全局 |
| 3 | 配额告警（阈值 80%/95%）与用量趋势指标 | **已交付**：概览 80% WARNING / 95% CRITICAL + `file.quota.*` Gauge/Counter |
| 4 | 路线图其余项：文件版本、存储迁移、CDN、领域事件、多段 Range、加密、策略热更新 | **已核实无需重做**：均已在批次 8–16/27 落地，仅剩各批次记录的受限边界 |

#### 1.2.4 其他服务

| 服务 | 待做项 |
|---|---|
| 制造线 M1（最高优先级） | **①–⑤ 已于 2026-11-19 完整环境实跑通过**（三条链上冒烟 PASSED、看板对账 PASSED、三组压测数据回填）；2026-11-26 又消除并发报工冲突（SQL 层 A/B 22/400 → 400/400）、网关熔断超时改按路由覆盖（`whale-ops-audit` 8s，其余 3s）。**遗留 1 项**：`chain-smoke.yml` 待完整环境 Runner 触发；`report-concurrent.ps1` 并发档复测已于 2026-12-19 完成回填（并发 1/5/20 三档 **520/520 全成功、0 失败**，P95 63.5 / 166.3 / 739.5ms；并修脚本报工路径缺 `/v1` 与前置容量按 400 而非 520 两处缺陷，见 §八 第 40 条）。熔断冒烟已于 2026-12-04 本机实跑 PASS（连续 20 次下游失败 → OPEN → 短路 503 → 半开探测 → 再 OPEN，指标同步） |
| 三员分立 | ~~① 三员账号双人复核启用~~ → **2026-12-03 已交付**：`UserEnableRequest` 聚合 + V50 迁移 + 申请/批准/驳回/分页 API + `whale.auth.enable-approval.enforced` 闸门（申请人不可自批，DB 唯一约束防重复待审）；~~② 应用 DB 账号按表收权~~ → **2026-12-03 已交付**：`scripts/verify/three-admin-db-grants.sql` 专用审计账号仅 `SELECT, INSERT ON audit_log`，附全库级写权限为 0 的验证断言；③ 历史归档批次补签（不可追溯，只能哈希与链值校验）；~~④ `super_admin` 技术硬旁路无法在线拦截~~ → **2026-12-03 已收口**：`whale.auth.super-admin.enabled` + 网关 `whale.gateway.super-admin-enabled` 双开关，关闭后超管登录与存量令牌即时失效，网关同时剥离角色头 |
| CRM | ~~跟进记录编辑/删除~~ → **不实施（后端 `CustomerFollowUpController` 明确 append-only，跟进记录是客户审计证据，只分页与新增、无改删接口）**；~~公海释放免手填 ID~~ → **已收口（2026-11-30）**：公海页的手填客户 ID 释放弹窗删除，释放统一走客户列表行操作（`customer/index.tsx` 的 `handleRelease`）；~~日期字段改 DatePicker~~ → **已收口（2026-11-30）**：线索/商机（含两处筛选）/报价/回款/营销/客户跟进共 15 处自由文本日期改为 `DateInput`/`DateTimeInput`（内部 antd DatePicker，表单值与提交仍为字符串）；实机联调待环境 |
| ERP | ~~M3 剩余 MRP 计划订单转单~~ → **已收口（2026-11-30）**：`PLANNED` 计划订单可按建议类型转采购申请/生产订单，回写目标单号并以条件更新防并发（计划 §13.9）。~~预测准确率回算（R6）~~ → **已收口（2026-11-30）**：按期间取最新已发布版本预测，对比实际发货出库数量，逐物料回算偏差与准确率（计划 §13.10）。~~联产品/副产品~~ → **已收口（2026-11-30）**：生产订单可定义联产品/副产品，完工按比例入库、按比例分摊材料成本并单独生成入库凭证（计划 §13.11）。MRP 一期、CRP/工作中心、生产增强、MES 下发回传均已在 2026-11-06/07 落地，**M3 全部完成**。~~库存批次追溯~~ → **已收口（2026-11-30）**：库存流水追加批次维度、新增批次登记表，收货/完工登记批次、发货按批次校验扣减，提供批次分页与正反向只读追溯（计划 §12.12）。~~M2 财务扩展·固定资产~~ → **已收口（2026-11-30）**：资产卡片、直线法折旧计提（同期间一次、尾差提足）、处置与自动凭证（计划 §12.13）。~~M2 财务扩展·成本核算~~ → **已收口（2026-11-30）**：期间/成本中心归集（材料/人工/制造费用）、按完工数量权重分摊（末行吸收尾差）、标准成本差异（计划 §12.14）。~~M2 财务扩展·预算~~ → **已收口（2026-11-30）**：按期间 + 科目 + 部门编制预算，与已记账凭证发生额做执行对比并标记超支（计划 §12.15）。~~M2 财务扩展·资金~~ → **已收口（2026-11-30）**：银行账户主数据与启停、期间资金计划（账户 + 方向 + 类别）、现金流预测（计划 + 未结应收应付按到期日归集）（计划 §12.16）。~~票据管理第一期~~ → **已收口（2026-11-30）**：应收/应付票据台账，票号租户内唯一，持有态可背书/贴现/兑付，非法流转拒绝（计划 §12.17）。~~劳动合同第一期~~ → **已收口（2026-11-30）**：劳动合同签订（固定期限/无固定期限/实习）、续签、终止与 30 天到期提醒，合同编号租户内唯一、员工姓名落快照（计划 §14.5）。~~招聘与入职第一期~~ → **已收口（2026-11-30）**：候选人建档与状态机、面试登记、Offer 创建/发送/接受/拒绝、接受后一键入职创建员工档案（计划 §14.6）。~~考勤增强第一期（班次与排班）~~ → **已收口（2026-11-30）**：班次建档与启停（编码租户内唯一、上下班时间与工时校验）、按员工 + 日期排班 upsert、停用班次拒绝排班（计划 §14.7）。~~薪资增强第一期（累计预扣 + 专项附加扣除）~~ → **已收口（2026-11-30）**：个税改为累计预扣法（累计收入 − 累计减除费用 − 累计专项扣除 − 累计专项附加扣除，本年度累计已预扣税额抵扣且下限 0），新增专项附加扣除台账（员工 + 类型唯一、启停），工资条记录本月专项附加扣除与本年累计收入/应纳税所得额/税额（计划 §14.8）。~~薪资增强第二期（年终奖）~~ → **已收口（2026-11-30）**：新增年终奖台账，按全年一次性奖金单独计税（奖金 ÷ 12 确定月度税率与速算扣除数，税额 = 奖金 × 税率 − 速算扣除数），支持发放（生成计提与发放凭证）与取消（仅未发放），同一员工同一纳税年度唯一（计划 §14.9）。~~薪资增强第三期（自定义薪资项）~~ → **已收口（2026-11-30）**：新增薪资项主数据（编码租户唯一、收入/扣减类型、默认金额、启停），工资条按启用薪资项生成明细快照，收入项计入应发与计税、扣减项税前抵减，工资条保存其他收入/其他扣减合计（计划 §14.10）。~~薪资增强第四期（多币种）~~ → **已收口（2026-11-30）**：薪资批次记录结算币种与本币兑结算币种汇率（默认 CNY/1，币种 3 位字母、汇率大于 0），工资条按批次汇率把实发折算为发放币种金额，计薪/计税与凭证金额保持本币（计划 §14.11）。~~薪资增强第五期（银行代发文件）~~ → **已收口（2026-11-30）**：员工档案维护开户银行与银行账号（须同时填写、账号 8–32 位数字），已审批批次可导出 UTF-8 CSV 代发文件（员工编号/姓名/开户银行/账号/发放金额/币种），缺账号整体拒绝，导出审计留痕，权限仅授 `tenant_admin/erp_manager/erp_hr`（计划 §14.12）。~~组织增强第一期（编制管理）~~ → **已收口（2026-11-30）**：按「组织 + 岗位」维护计划编制（租户内唯一、编制数为正整数、支持启停），按在职员工实时统计在职人数与空缺、超编标红；不阻断入职。~~组织增强第二期（岗位职级）~~ → **已收口（2026-11-30）**：岗位主数据（编码租户内唯一、职级必填、序列与组织可空、启停），组织非空时校验存在，员工档案岗位仍为文本快照（计划 §14.14）。~~组织增强第三期（组织树级联停用）~~ → **已收口（2026-11-30）**：停用组织按 `parentCode` 级联停用全部下级组织，子树内存在在职员工时整体拒绝；启用仅恢复当前组织并要求上级已启用；编辑时禁止把上级设为自身下级（计划 §14.15）；组织历史版本仍待排期。**M2 财务扩展全部完成**（对账为后续明确边界） |
| MES | ~~数据范围上下文过滤（依赖 auth `data-scope`）~~ → **2026-12-03 已交付**：映射口径定为「车间是部门在 MES 的唯一映射点」（`mes_md_workshop.dept_id`，V12 迁移；产线/工作中心/班组经 `workshop_id` 派生，不逐层加部门字段）。`common.scope` 六个类落地（`MesDataScope`、`AuthDataScopeResolver` 带 TTL/负缓存、`MesDataScopeFilter`、`MesScopeQuery`、`MesScopeHolder`、`MesOrgScopeProvider`）+ `masterdata` 侧 `MesOrgScopeProviderImpl`（部门→车间→下级，租户级 TTL 缓存、主数据变更显式失效）。**20 处列表/看板收口**：工单、任务、生产看板、报工、在制品、检验计划/任务、NCR、返工、设备台账与状态/停机/保养/维修/OEE、线边库存/流水/叫料、排程计划、班组成员/排班/交接/工时/绩效；派工写入校验目标产线与班组在范围内。未绑定部门的车间只对全量角色可见（失败关闭）；前端车间主数据加「归属部门」下拉（auth `/dept/v1/tree`）。MES 单测 163 → **185 项**全绿。**运行期验证（2026-12-03，Docker 可用后补做）**：真实 MySQL 8.4 上 `V1`–`V12` 十二个迁移一次全通（含 `V12` 车间归属部门），服务 13.9s 启动；实测失败关闭——不带用户身份时工单列表不过滤（返回样本行），带 `X-User-Id` 且 auth 不可达时返回 0 条并打 WARN「降级为无可见车间」，不是 500 也不是放大权限。**已知边界**：~~① 明细与写操作仍按功能权限控制；② `MesDashboardService` 与主数据列表仍为租户级口径~~ → **2026-12-03 已收口**：综合看板设备域（台账/停机/OEE）与人员域（报工/工时/排班/交接/绩效）全部经 `MesScopeQuery` 按可见车间收口；主数据列表/选项对车间树相关类型（车间/产线/工作中心/工位/班组）按范围过滤，明细与上下级校验按「不可见即 404」处理，共享字典（班次/工序/缺陷码/原因码）保持租户级。MES 188 项测试全绿。归档物理清理（依赖 D14 分区/对象存储）不变 |
| OA | ~~M1A-6 移动端适配~~ → **2026-12-02 已完成**（375/768 抽屉导航、表格横向滚动、表单/详情弹层自适应，Playwright 实测无横向溢出、弹层 345px 内）；M6 安全/性能加固与试点部门验证仍为运营事项 |
| PDM | 6 项外部依赖中 **下载票据、DEPT ACL 已收口（2026-12-03）**：下载改为登录态绑定的无状态 HMAC 短时票据（前端先取票再下载，绑定用户/文档/版本），DEPT 主体 ACL 复用 auth 内网数据范围（`PdmDeptScopeFilter`，失败降级为不命中）。剩余真实外部依赖：CAD 插件本体、3D/Office 转换、ngram/OCR、真实联调（均需外部工程或部署单元） |
| whale-video | ~~建库与迁移实跑~~ → **2026-12-03 已实跑**（MySQL 8.4，Flyway V1–V5 全部 success，20 张表，含 `flyway_schema_history` 核对）；~~实机起服与 M1–M5 冒烟~~ → **2026-12-03 已实跑全绿**：本机 MySQL 8.0.26（3306）+ Redis + Nacos 上起服，Flyway V1–V5 重放至 21 张表；`bw-video-m1..m5` 五条功能脚本 + `bw-video-m5-load` 全部 `SMOKE-ALL-PASS`（M2 带真实文件与内容补跑票据 / 批量票据 / 互动 / 流式 Range / 私密作品 / 运营下架闭环；M3/M4 带造数文件跑系列加集与电影/片单闭环；M5 覆盖上传白名单、越权矩阵、指标直方图与清理；负载 50 并发 P95：home 11.3ms、detail 113.8ms、stream TTFB 305.7ms，均低于阈值）；~~浏览器联调~~ → **2026-12-20 已完成**（`e2e/tools/video-ui-check.mjs` 逐页点检 43/43，覆盖 11 页 + 交互；修复详情页雪花 ID 丢精度、计数 NaN 两处真缺陷，见 §八第 41 条）；~~授权到期任务~~ → **2026-12-03 已实测**：造一条授权已过期的已发布电影，经受管任务端点触发 `video.license-expiry.offline`，返回 `scanned=1, offline=1, failed=0`，内容由 `PUBLISHED` 转 `OFFLINE`，重跑 `scanned=0`（幂等），播放票据随即返回 40303；~~备份恢复实测~~ → **2026-12-03 已演练 PASSED**（mysqldump `--single-transaction` → 独立校验库恢复 → 表数/索引/关键列/行数校验，校验库自动删除）；~~429 限流~~ → **2026-12-03 已实机取证**：修复限流器 Integer 参数与规则路径缺 `/v1` 两处缺陷后，`/music/stream/**` 121、`/music/v1/song/*/comment` 21、`/music/v1/play/ticket` 61、`/music/v1/song/*/like` 31 及视频侧同口径均首个越界即 429，规则键隔离有效；~~海报封面、流式网关鉴权方案~~ → **2026-12-02 已收口**：图片改为登录态取 blob（不放开匿名白名单），流式沿用 V13 `/video/stream/**` 白名单 + 播放票据 + 120/60s 独立限流 |
| whale-music | ~~起服与 M2–M5 冒烟~~ → **2026-12-03 已实跑全绿**：本机 MySQL 8.0.26（3306）+ Redis + Nacos 起服，Flyway V1–V2 重放至 16 张表；`bw-music-m2..m5` 四条功能脚本 + `bw-music-m5-load` 全部 `SMOKE-ALL-PASS`（M2 票据绑定 + 200/206/416 + 进度与收藏 + 版权下架；M3 首页/榜单/搜索/歌单；M4 评论审核；M5 上传白名单/协议前置/越权矩阵/申诉闭环；负载 50 并发 P95：home 10.6ms、detail 34.2ms、stream TTFB 169.1ms）。浏览器逐页点检 B-09、`comment-pre-audit` 先审后发切换；~~备份恢复演练~~ → **2026-12-03 已演练 PASSED**（备份 → 独立库恢复 → 14 表 / `idx_mu_history_played` / 申诉列 3 / `mu_song` 行数校验）；~~建库与迁移~~ → **2026-12-03 已实跑**（MySQL 8.4，Flyway V1–V2 全部 success，15 张表）；~~通知链路实机验证 B-10~~ → **2026-11-29 已打通**：修掉服务名 `whale-message`→`whale-service-message` 与渠道码 `IN_APP`→`INAPP` 两个静默缺陷，`msg_record`/`msg_delivery` 实机可见（见第 24 条），并补两道门禁 |
| whale-gateway | ① ~~38 条静态路由迁入 Nacos（需运维协调发布，本机做不了）~~ → **2026-12-03 已实测发布**：`deploy/nacos/whale-gateway-routes.yaml`（实际 **55 条**，order 按路径具体度补齐）、`scripts/gateway/build_nacos_routes.py`（结构校验/生成）、`scripts/gateway/publish_nacos_routes.py`（dry-run/发布/回读校验）；在临时 Nacos 2.4.0 上真实发布并回读 448 行一致，验证后已清理；② ~~DB 覆盖层「停用 ≤60s 生效」真机取证~~ → **已取证（2026-11-28）**：停用白名单条目 26s 生效（转 401）、恢复 52s 生效，均在 60s 快照周期内；取证过程还挖出代理层的真缺陷（见 §八 第 10 条） |
| i18n（跨服务） | ① 概览语义键：**P3b 已收口（2026-11-27）**——696 条语义键三包齐备、中文原文键与 `overview-dynamic-templates.txt` 全删、本地化只认语义键（过程见 `2026-11-19-i18n-remediation.md` §P3b）；② **通知按接收者语言渲染已收口（2026-11-28）**：`msg_template` 加 locale 维度（V10）、发送链路按接收者语言分组渲染、重试/补偿按落库语言重渲染、admin 模板页可维护中英文；已知边界：站内信多语言广播按记录层语言展示（逐人本地化需投递记录存正文快照，未做）；③ **语言偏好落库已收口（2026-11-28）**：`ui.locale` 闭环下沉共享包 `createLocalePreference`，admin / 基座 / mail 三处接入（唯三自带切换器的应用），其余 23 个子应用由基座一次切换广播全局、不复制落库代码 |

#### 1.2.5 ERP M5/M6 收口（2026-12-02 更新）

| 状态 | 内容 |
|---|---|
| 已完成（M5 质量） | SPC/CPK 过程能力（V57）、FMEA（V58）、质量追溯与召回、不合格品关闭审批（V59）、设备资产卡片与折旧（V60）、OEE MES/SCADA 批量采集（V61，表 103 → 104） |
| 已完成（M6 分析） | 多维期间维度（§16.7）、驾驶舱月度趋势（§16.8）、客户/物料/仓库/期间四维钻取（§16.9/§16.11/§16.12）、指标口径说明（§16.10）、预警事件指派（§16.13）、预警转计划建议（V63，§16.14）、预警规则模板（§16.15）、报表计划本地调度器（§16.16，默认关闭）、报表计划执行通知（§16.17，站内/邮件/IM）、报表 Excel 导出（§16.18）、报表 PDF 导出（§16.19）、报表异步大数据量导出（V64，§16.20）、报表计划调度分布式锁（§16.21）、报表计划精确 Cron（§16.22）、导出文件分片上传（续传/秒传）与过期清理（§16.23）、计划通知重试队列（V65，§16.24） |
| 外部 BI 接入 | **已转自建 `whale-bi`（REQ-FUNC-096），M0–M7a 已交付**（数据接入、图表、大屏、嵌入与开放 API、行级范围 SELF/DEPT/CUSTOM、抽取与预聚合、订阅与导出）；ERP `V67/V68` 只读契约继续作为数据集契约，不依赖外部 BI 工具选型 |
| M6 报表增强 | 已完成（异步导出任务表 + 独立线程池 + whale-file 内网存储 + 任务列表/失败重试 + 过期清理/分片上传 + 通知重试队列，§16.20/§16.23/§16.24） |
| 验证基线 | ERP 全量 **1067 项**（2026-12-03 复核，含 V68 守卫与租户上下文 2 例）+ whale-file web **110 项** 0 失败；API 漂移 PASS（**2353** 端点 / **1677** 调用）；前端 lint/tsc/vitest（57 项）通过；内网令牌与消息渠道码门禁 PASS；文档一致性 PASS；ERP 表 **107** 张 |

#### 1.2.6 角色组 / 自助注册 / 2D-3D 拆分（2026-12-05 增量）

| # | 待做项 | 状态 / 验收口径 |
|---|---|---|
| 1 | ~~角色组变更的领域审计事件~~ | **已完成（2026-12-05）**：新增 `RoleGroupDomainEvent` 并在创建/更新/删除/分配角色成功路径发布，复用 `AuthDomainEventAuditListener` 事件流；失败路径不发事件 |
| 2 | ~~默认角色组支持多组~~ | **已完成（2026-12-05）**：配置值逗号分隔多 ID，单值兼容；解析合并去重，删除保护按多组引用判定，admin 两个入口改多选 |
| 3 | ~~注册验证码 / 邮箱验证~~ | 注册验证码**已完成（2026-12-05）**：租户开关 + 算术题 + Redis 一次性消费 + 双端接入；邮箱验证仍受 B7 约束 |
| 4 | ops 端自助注册 | 运营账号仍由管理员创建；如需开放复用 `/auth/v1/register` |
| 5 | `/world/` 生产部署 | 反代与镜像矩阵已收口（2026-12-05）；部署时需实际起 `whale-fe-world` 容器 |

#### 1.2.7 2026-12-06 ～ 12-13 增量（本轮回填）

| # | 事项 | 状态 / 验收口径 |
|---|---|---|
| 1 | 自建 BI（REQ-FUNC-096）M0–M7a | **已交付（2026-12-11/12）**：数据接入、图表、大屏、嵌入与开放 API、行级范围 SELF/DEPT/CUSTOM、抽取与对账、预聚合与调度、订阅推送与导出、导出卡死回收、开放应用白名单。部署侧（Nacos 57 条路由、开放 API 白名单 V66、CI 镜像清单、compose `bi` 段、Nginx 三路分流、`whale-fe-bi`）已在真 Docker + 网关 + Nginx + 浏览器验证，§13 场景 2/3 实测通过；`bi-embed-chain-smoke.py` 16/16、`bi-embed-360.mjs` 8/8 |
| 2 | whale-im / whale-mail 全量重命名 | **已完成（2026-12-10/11）**：`whale-im`→`whale-service-im`（318 文件）、`whale-mail`→`whale-service-mail`；刻意保留三类旧名（URL 前缀 `/im/**`、compose 服务 `im`/容器 `bw-im`、已执行 Flyway 脚本注释）；qiankun 门禁加 `SLUG_OVERRIDES` |
| 3 | 王城 P5.x 拆分与视觉主题双线 | **已完成**：`city.ts` 3141→2425（债务门禁转绿），P5.3 逐片抽模块 + 单测；2D 指挥舱/3D 城池换纪主题（`whale-common-theme`、霓虹纪/古韵主题包、匾额与 31 块屏风换肤）；三条真页面 e2e（city-smoke / indoor-smoke 19 项 / plaque-lazy 19 项） |
| 4 | i18n 全量收口 | **已完成（2026-12-13）**：27 个应用全 PASS（whale-bi 643 键 / 18 模块、admin 农庄 67 处、蓝鲸城 138 条城民文案、王城屏风页）；`check_world_language` 61 项、`check_admin_language` 9 项、子应用 27 个、qiankun 23 个全绿 |
| 5 | 12-13 CI 三处存量红灯 | **已收口**：prettier 113 文件（拆独立 style 提交）、城池布局门禁改为「非 REGION 默认须城内、SCENERY+outer-city 豁免」、whale-bi 子应用语言完整迁移；World 3D Smoke 三条帧率断言改「按帧数预算判停滞」（不放宽阈值）。HEAD `663cd5a3e` 触发 5 个 workflow 全 success |
| 6 | `qa_admin` 账号供给 | **已完成（2026-12-13）**：不再依赖手工脚本——auth 启动期 `QaAccountInitializer` + `QaAccountProvisioner`，`WHALE_QA_ACCOUNT_ENABLED=true` 时按 `QA_ADMIN_USER`/`QA_ADMIN_PASSWORD` 幂等建号（prod profile 恒跳过、口令不落库）；`provision-qa-account.py` 保留为「只连库」兜底 |
| 7 | `world-perf-gate` 四项红 | **已收口（2026-12-09，`043c0461f`）**：树冠/树干降面 748k→640k、三角面门线并回 `performance-budget.json` 单一真源（700k）、`dianji-pavilion*` 三份流水线样板移出运行时期望清单；真机复跑 438 DC / 649,963 tri / 37.0fps 全绿 |
| 8 | Docker 部署侧路由漂移门禁 | **已完成（2026-12-12）**：`scripts/check-gateway-route-drift.py`（id 集合 + uri 比对 + 零对象守卫）+ `build_nacos_routes.py --check` 同断言 + CI 作业；负向五条全 rc=1 |

---

## 二、阻塞

| # | 阻塞 | 级别 | 受影响事项 | 解除条件 |
|---|---|---|---|---|
| B1 | ~~多数服务「实机待环境」~~ → **2026-11-28 已收口**：34 个服务全部实机巡检通过（见第 18 条）；**2026-11-29 五条业务链路全部实跑全绿**：CRM→ERP、ERP→MES→ERP、全链状态+审计留痕（见第 20 条）、forum→file 申诉材料、mall→pay→mall 支付通知（见第 21 条）；「支付→消息通知」经查证**代码里不存在**（无 MQ/HTTP 通道、无模板），转为功能缺口——**2026-11-29 已补齐站内信闭环（见第 26 条：mall 回调提交后发 `MALL_ORDER_PAID`，实跑 31/31）**，邮件/短信渠道仍待产品确认 | P0 → 低 | 上线前全部服务 | 仅剩「多渠道（邮件/短信）扩展」待产品确认，`channels` 数组已可加 |
| B2 | ~~国产数据库未实机验证~~ → **2026-12-02 金仓实机验证通过**：KingbaseES V9R1C10（MySQL 兼容模式）跑通 auth（登录/改密/me 186 权限）、mall（类目增删查）、CRM（客户新增/level 分页/分析分布）、ERP（66/66 迁移、主数据分页、overview、BI 预警规则 level 读写）、告警/档案/任务/孪生（迁移 + level 冒烟）、workflow/form（定义分页、发起→两级审批→实例通过、表单发布建物理表→提交→分页）、message/file/pay/doc/forum/im/iot 运行期冒烟；**全仓 25 个模块 334 个迁移全部可执行且对象数与 MySQL 一致**；运行期另修 `iot_device.online` 保留字与 iot/assistant/mail/map/alert 缺 `api_log`/`audit_log` 公共表（补幂等迁移）；**2026-12-03 续验**：contract/mes/pdm/pm/lms/party/mall/erp/archive/job/twin/config/ops-audit 分页冒烟通过，并修复金仓不支持的 `ON DUPLICATE KEY UPDATE`（OA/档案序列改方言分流为 `ON CONFLICT ... RETURNING`）、`DATE_ADD(..., INTERVAL n DAY)`（OA 报表改 `toExclusive`）、JSqlParser 保留字 `absent`（实体与报表 SQL 加反引号）；MySQL 对照结果一致；剩余厂商 DDL（T3）另列 | 中 | 私有化交付 | 至少 1 个国产库跑通 auth + 一个业务域（已满足） |
| B3 | ~~本机 Docker 未运行~~ → **2026-11-29 已收口（不依赖 Testcontainers）**；**2026-12-02 已补 CI 基座**：`PayConcurrencyIntegrationTest`（Testcontainers MySQL）复用同一套断言，随 `mvn test` 在 GitHub Actions 回归，无 Docker 环境自动跳过 | 中 → 低 | 支付并发/幂等 | 已收口 |
| B4 | ~~本机 Nacos 未启动~~ → **2026-11-28 已启动**（bw-nacos healthy）；**同日已收口**（见第 17 条） | 低 | `GET /erp/overview` 真实 HTTP 断言 | 已起 erp 实例，`/erp/overview` 200 且三 KPI 与 2D 驾驶舱逐值一致 |
| B5 | ~~支付部署侧身份与租户白名单未下发~~ → **2026-12-03 已收口**：2026-12-02 配置落地（pay/mall issuer profile、compose 叠加、NetworkPolicy、验收脚本），2026-12-03 Docker 可用后完成实机取证——MySQL 8.4 + `issuer` profile 起 pay，`bw-pay-internal-boundary-smoke.py` **5/5**：无令牌 / 共享令牌 / 跨租户 / 缺租户头全 403，白名单租户 200 且业务码 0；被拒请求零落库。**共享令牌在 issuer 档确实失效**、**跨租户租户头确实被拒**，两条安全边界由实跑而非注释保证 | 中 → 已收口 | 支付内网鉴权 | 已解除（本机 Docker 29.9.2 即可复现，脚本用法见支付设计 §7.8） |
| B6 | 蓝图 §十 五项待拍板 | 高 | M2 排期：目标形态、目标行业、移动端、试点客户、商城去留 | 产品/业务方决策 |
| B7 | 外部集成凭据缺失（RSK-13） | 中 | 邮箱、支付、电子签、短信凭据未下发。**地图已解除**（2026-12-04：高德 Key 已通过管理页写入并完成 health/geocode/regeo/POI/route 冒烟，配额计数生效） | 其余四项按统一预检作业单处理，无凭据时 mock/降级并显式标注；地图随共用凭据预检复验 |
| B8 | 3D 性能与真实联机无数据（R2/R3/RSK-02） | 中 → 低 | 3D M5 准入门槛（全城 30 处可进、1080p ≥30fps） | **2026-12-09 已大幅缓解**：集显真机门禁 `world-perf-gate` 全绿（438 DC / 649,963 tri / 37.0fps），首屏 `interactiveMs` 中位 1677ms（12-02 真机 5 次）；门禁口径已统一为 `performance-budget.json` 单一真源。**只剩**：1080p/独显档 ≥30fps 实测；Nginx/真实网关下 WS 升级重测已于 2026-12-19 通过（`world-ws.mjs` 直连网关 8080 与经 Nginx `wss://app.localhost` 各 14/14） |
| B9 | ~~ERP M6 收尾依赖外部能力：外部 BI 需 D14 拍板~~ → **2026-12-03 已收口（ERP 侧）**：交付只读数据集注册表 + 目录视图（V67）+ 5 个 `v_erp_bi_*` 数据集契约 + 只读账号收权模板；外部 BI 工具选型与连接改为实施阶段动作，不再阻塞 ERP 交付。报表定时推送已于 2026-12-02 收口。**2026-12-11 口径变更**：外部 BI 工具选型不再进行，改为**自建 `whale-bi`（9013 / `/bi/**` / `bluewhale_bi` / 前端 8124，REQ-FUNC-096）**，V67/V68 契约与收权模板原样复用为数据源接入标准；见 [自建 BI 平台计划](2026-12-11-self-hosted-bi-platform.md) | 中 | ~~外部 BI 接入~~ 已交付接入契约 | 工具选型由实施阶段决定 |

> 风险登记册中处于「缓解中/开放」的 RSK-01/03/04/06/07/08/09/10/14/15/16/17/18/19 仍在持续跟踪，不单列为阻塞。

---

## 三、Bug / 已知缺陷

| # | 问题 | 影响 | 状态 | 来源 |
|---|---|---|---|---|
| D1 | ~~`check-api-path-drift.py` FAIL 2 处：`POST /contract`（contract.ts）、`POST /scene`（scene.ts）~~ | API 路径漂移门禁无法全绿 | **已消除（2026-11-26 复核）：门禁 PASS**，2219 个后端端点 / 1577 处可判定调用全部命中，跳过 19 处模板调用 | 本轮实跑 |
| D2 | ~~`world-city-smoke` 断言曾失效：传送门 9→13、内城门外坐标随 S1 扩容失效~~ | 冒烟非全绿，易掩盖真实回归 | **已消除（2026-11-27 实跑）**：`world-city-smoke` **25 项全绿**（传送门 22/22、内城门正向穿行 + 贴墙负向、问话链路），连跑两次同绿；同轮 `world-perf-gate` 在 Intel HD 630 真机复跑通过（fps 15.8 / DC 464 / tri 313,632 / lvl3，基线 16.5/461）。证据 `logs/e2e-3d-20261127/` | 本轮实跑 |
| D3 | 3D e2e 音频断言缺少负向验证（已在本轮补） | 曾出现「无条件拉起也 PASS」的假绿 | 已修正（T7.1 乐坊） | devlog 2026-11-22 |
| L1 | 表单设计器 E6、工作流设计器 C4 拖拽手势自动化不可复现 | 需人工复核，非功能缺陷 | 长期限制 | roadmap Wave 5.30/5.32 |
| L2 | 源码内无真实 TODO/FIXME | — | 已核实：`whale-backend` 匹配项均为 PM 状态码/测试常量 | 本轮 grep |
| L3 | 报表计划调度为固定间隔扫描（默认 60s、默认关闭） | 触发精度受扫描间隔影响（≤60s 延迟） | **已收口（2026-12-02）**：Redisson 分布式锁（§16.21）+ 精确 Cron（§16.22） | ERP 计划 §16.16/§16.21/§16.22 |
| L4 | ~~多维仓库维度显示「仓库 #id」，未关联仓库主数据名称~~ → **已收口（2026-12-03）**：`V68__bi_fact_warehouse_name.sql` 为 `v_erp_bi_sales_fact` / `v_erp_bi_cost_fact` 末尾追加 `warehouse_name`（只读左连接 `erp_warehouse`，不建表、不改交易表），`AnalyticsAppServiceImpl` 仓库维度改展示仓库名称、未关联主数据回落「仓库 #id」；外部 BI 列契约同步。**剩余**：四维钻取仅前端跳转，无浏览器点击自动化用例 | 可读性已解决，回归覆盖不足（非功能缺陷） | 长期限制（仅剩浏览器点击自动化） | ERP 计划 §16.11/§16.12 |
| L5 | ~~报表计划通知无重试队列，失败仅告警~~ → **已收口（2026-12-02）**：V65 `erp_bi_report_notify_task` 落表重试队列（指数退避 30s→30min、次数耗尽置 FAILED、人工重投、Redisson 锁互斥、终态清理）。~~剩余：后台调度线程无租户上下文时回落平台默认租户~~ → **已收口（2026-12-03）**：计划与通知任务快照均携带 `tenant_id`，后台扫描/重试投递前按任务租户还原 `TenantContext`、结束后恢复，不再把其他租户的通知写进默认租户 | 多租户后台推送未按行隔离（已修复） | 已收口（2026-12-03） | ERP 计划 §16.17 / §16.24 |
| D4 | ~~whale-im 在线状态存在 ≤90s「幽灵在线」：推送失败路径已摘会话，但随后 `afterConnectionClosed` 拿不到 `true` 不清 presence~~ | 仅联机在线态展示可见；TTL 自愈，不影响投递 | **已修正（2026-12-08，`e7cff3f2e`）**：`WsSessionRegistry.unregister` 摘除最后连接时同步 `presenceService.offline(userId)`（推送失败与正常断开两条路径统一经此），单测 `sendFailureOnLastSessionShouldClearPresence` / `sendFailureWithOtherSessionShouldKeepPresence`（2026-12-19 复核 8/8 通过） | 12-07 devlog、12-08 devlog |
| D5 | ~~`ImNotifyService` 把 `receiptClient.reportDelivered` 放在投递 try 内~~ | 回执异常被记成「投递失败」，排查时日志误导 | **已修正（2026-12-07，`7fafaaadf`）**：回执移出投递 try、独立 catch 记「送达回执上报失败（消息已投递）」，单测「送达回执失败：不影响投递计数与后续接收人」（2026-12-19 复核 7/7 通过） | 12-07 devlog |
| D6 | ~~`world-perf-gate` 四项红：tri 742k>600k、DC 534>500、DC>基线×1.08、期望清单缺 `dianji-pavilion*`~~ | 3D 性能门禁无法全绿 | **已消除（2026-12-09，`043c0461f`）**：树冠/树干降面 748k→640k、门线并回 `performance-budget.json`（700k）、流水线样板移出运行时期望清单；真机复跑 438 DC / 649,963 tri / 37.0fps 全绿 | 12-09 devlog |

---

## 四、工作区未提交（2026-12-13 复核）

- 主仓 `git status --porcelain` 为空，`main` 与 `origin/main` 同步（2026-12-13，HEAD `663cd5a3e`，ahead=0）。
- 2026-12-13 本地 `git log` 已含 12-09～12-13 的 CI 收口批次（完整性修复：页面级 jsdom 超时、英文态回归、城池门禁、帧数预算判据）。
- `.toolchains/ci-repro` 历史 repro 工作树（406 项差异，均为已合入主线的旧格式/旧功能副本）已清理；`prettier-repro`、`push-repro` 两个干净工作树保留。
- C 盘 `~/.m2/repository/com/bluewhale` 项目构件已清理归零，本地构建统一走 `mvn` + `F:\respository\maven`。
- 部署类注意：`deploy/backend/.env` 与 compose 的读取/编辑偶发触发敏感审批（内容被扣下，不是拒绝）；遇拦截不要重试或换别名读取，直接留作遗留并说明。

---

## 五、需求项

1. 建立工作空间唯一的「任务 / 阻塞 / Bug」汇总入口，替代分散在各主题计划中的状态描述。
2. 每条事项必须可追溯到来源文档，并给出验收口径。
3. 阻塞项必须写明解除条件，Bug 项必须写明是否本轮引入。
4. 每周一更新，完成后回填原主题计划，避免双头维护。

## 六、完成项

| 项 | 状态 |
|---|---|
| 纵向状态盘点（3D / 支付 / 文件 / 五服务 / 三员 / 网关 / 风险） | 已完成（2026-11-22） |
| 阻塞与 P0 风险识别 | 已完成（B1–B8） |
| Bug / 已知缺陷核对 | 已完成（D1–D3、L1–L2） |
| 工作区未提交快照 | 已完成（8 改 + 12 新增） |
| i18n：admin 语言偏好落库 `ui.locale`（切换即写、登录以服务端为准） | 已完成（2026-11-24） |
| 概览语义键（I18N-01 P2/P4：30 个 provider + 数枢殿聚合器） | 已完成（2026-11-27：543 条语义键落库、未键化 0、白名单清零、门禁入 CI；`String.format`/三元/横轴变量三类解析盲区已补，并新增「未解析即报错」与交叉校验两道防漏网。剩 P3 删中文键，前置已满足） |
| 概览 subtitle 整体键化（I18N-01 P3a） | 已完成（2026-11-27：30 条副标题全部键化、语义键 543→573，推翻"subtitle 不可键化"旧结论；三包各新增 29 条零删除，`OverviewLocalizer` 无需改动；双门禁全绿、负向验证 rc=1、21 例单测 + checkstyle + 八项门禁全过） |
| whale-file 批次 7 收尾 4 项（三维配额查询 / 租户覆盖 / 阈值告警与指标 / 路线图其余项核查） | 已完成（2026-11-26） |
| 支付归档容量 / 合规保留期 / 运维告警（待做项 1） | 已完成（2026-11-26，见支付设计 7.7） |
| API 路径漂移门禁 D1（2 处 FAIL） | 已消除（2026-11-26 复核 PASS） |
| 王城冒烟 D2（旧断言失败） | 已消除（2026-11-27 实跑 25 项全绿，连跑两次） |
| 集显性能门禁复跑（S9 后回归确认） | 已通过（2026-11-27，fps 15.8 / DC 464 / tri 313,632，门禁全绿） |
| ERP M4/M5/M6 增量（组织历史、试用期、打卡明细、入职/合同材料、薪资年度汇算、绩效调薪联动、M5 质量/设备/计量增强、M6 多维/驾驶舱/预警指派、转计划建议与规则模板增强） | 已完成（2026-12-02，见 ERP 全景计划 §14.19–§16.15） |
| 本汇总文档 | 已完成 |
| Redis 连接绑定门禁（容器内回落 `localhost:6379` 盲区） | 已完成（2026-12-03：`scripts/check-redis-connection-binding.py` + CI `Deploy · Redis 连接绑定`；10 个使用方全覆盖，两条负向验证 rc=1） |
| L5 通知重试队列口径刷新（原描述「无重试队列」已过期） | 已完成（2026-12-03：§16.24 V65 队列已交付，L5 收敛为「后台调度线程无租户上下文」） |
| L5 后台调度租户上下文（报表计划通知） | 已完成（2026-12-03）：`ReportSchedule` / `ReportNotifyTask` 携带 `tenant_id`，后台扫描与重试投递前按任务租户还原 `TenantContext`、结束后恢复原值，不再回落平台默认租户；新增 2 例单测，ERP 全量 1067 项 0 失败、checkstyle 0 |
| `docker-compose.verify.yml` 纳入编排门禁 | 已完成（2026-12-03：URL 门禁支持多编排文件，纳入后抓出 crm-verify 4 处漏配并补齐） |
| MES 数据范围上下文过滤（部门树 ↔ 车间/产线/班组） | 已完成（2026-12-03）：映射点定为车间 `dept_id`（V12），`common.scope` + `MesOrgScopeProviderImpl` 落地，20 处列表/看板与派工写入收口，前端车间表单加归属部门；MES 185 项测试全绿 |
| 顺带修复：`AuthDataScopeResolver` 多构造器未标 `@Autowired` | 已完成（2026-12-03）：CRM/MES 两处均在启动期会抛 `NoSuchMethodException`，`check-multi-ctor-beans.py` 抓出后补注解，门禁 1754 个 Bean 全绿 |
| auth 数据范围内网接口（阻塞 MES/CRM 的前置） | 已完成（2026-12-03：`GET /user/v1/internal/{id}/data-scope`，部门子树 BFS + 角色 + ABAC 属性 + 默认范围；auth 774 测试 + 8 条 ArchUnit 全绿） |
| CRM 侧数据范围接入（D10 / M0-5） | 已完成（2026-12-03，分两轮）：①`AuthDataScopeResolver` 带 TTL + 负缓存直连 auth，`CrmDataScopeFilter` 按请求解析并注入 `CrmActor`；②**六个上下文全部收口**——客户、线索、商机、合同台账、报价、销售订单、开票申请、回款计划、应收快照、活动、触达、培育任务、伙伴、伙伴报单、退货申请、工单、行动项共 17 个聚合，`page/count/list` 显式接收 `CrmDataScope`，SQL 条件集中在 `CrmScopeQuery`（工单走 `applyWithAssignee`，保留「处理人可见」）；写操作一律只放宽到负责人本人，不随部门范围放宽。CRM 全量 404 项测试 + 9 条 ArchUnit + Checkstyle 0 违规 |
| 三员分立：应用 DB 账号按表收权 | 已完成（2026-12-03）：`scripts/verify/three-admin-db-grants.sql` 收权模板 + 表级/全库级两条验证断言，与代码门禁、数据库触发器构成三层防线 |
| 三员分立：`super_admin` 在线硬旁路拦截 | 已完成（2026-12-03）：auth `SuperAdminProperties`（`whale.auth.super-admin.enabled`）关闭后按停用拒绝登录与存量令牌，`PermissionInterceptor` 同步取消放行；网关 `whale.gateway.super-admin-enabled` 剥离角色头；auth/gateway 相关单测全绿 |
| 视频/音乐建库迁移实跑 | 已完成（2026-12-03）：MySQL 8.4 容器内 Flyway 实跑，video V1–V5 / 20 表、music V1–V2 / 15 表，`flyway_schema_history.success` 全为 1；验证后容器与数据已清理 |
| 三员账号启用双人复核 | 已完成（2026-12-03）：`UserEnableRequest` 聚合 + V50 迁移 + 申请/批准/驳回/分页 API + 强制闸门；领域单测 7 例、控制器契约 13 例，auth 全量回归通过；管理端用户页已接「申请启用 / 启用申请」入口与审批弹窗，中英文案齐全，admin build + 3 例组件测试通过 |
| 视频/音乐/CRM/OA 代码侧回归 | 已完成（2026-12-03）：`whale-video` 165、`whale-music` 212、`whale-crm` 404、`whale-oa` 299 项单测全绿（含各模块 Flyway 迁移守卫/架构测试）；运行期验证（建库迁移实跑、起服冒烟、B-09 逐页点检、浏览器联调）仍需 MySQL+Redis+Nacos 环境，未伪称已验证 |
| ERP 外部 BI 接入契约 | 已完成（2026-12-03）：V67 数据集注册表 + `v_erp_bi_catalog` + 库存视图补 `snapshot_at`，5 个只读数据集契约与收权模板（仅视图/无写/无基表三条断言）；ERP 迁移守卫 55 项全绿 |
| 网关 Nacos 路由迁移制品 | 已完成（2026-12-03）：55 条动态路由制品 + 生成/校验/发布/回读脚本；临时 Nacos 2.4.0 实测发布成功、回读 448 行一致。**2026-12-12 重新生成**：兜底路由已含 `whale-bi`（共 57 条，此前制品停在 56 条），制品同步重建以消除漂移 |
| PDM 下载票据与 DEPT ACL | 已完成（2026-12-03）：无状态 HMAC 短时票据（绑定用户/文档/版本，前端先取票再下载）+ DEPT 主体 ACL（复用 auth 数据范围，失败降级不命中）；PDM 240 项测试全绿 |
| MES 看板与主数据数据范围收口 | 已完成（2026-12-03）：综合看板设备/人员域按可见车间收口，主数据列表/选项/明细/上下级校验按范围过滤（不可见即 404），共享字典保持租户级；MES 188 项测试全绿 |
| ERP M5 质量增强 6 项（SPC/CPK、FMEA、追溯与召回、不合格品关闭审批、设备资产折旧、OEE 采集） | 已完成（2026-12-01，见 ERP 计划 §15.17–§15.24） |
| ERP M6 分析增强 9 项（期间维度、驾驶舱趋势、四维钻取、指标口径、预警指派/转计划/模板、报表本地调度器） | 已完成（2026-12-01/02，见 ERP 计划 §16.7–§16.16） |
| ERP M6 收尾：报表计划执行通知（端口 + 内网客户端 + 事务后监听 + V14 中英模板） | 已完成（2026-12-02，见 ERP 计划 §16.17） |
| ERP M6 增强：报表 Excel 导出（EasyExcel 端口/适配器 + xlsx 附件端点 + 前端下载） | 已完成（2026-12-02，见 ERP 计划 §16.18） |
| ERP M6 增强：报表 PDF 导出（PDFBox 端口/适配器 + 可配置中文字体 + pdf 附件端点） | 已完成（2026-12-02，见 ERP 计划 §16.19） |
| ERP M6 增强：报表计划通知重试队列（V65 任务表 + 指数退避重投 + 次数耗尽 FAILED + 人工重投/终态清理 + Redisson 锁互斥 + 前端通知任务卡片/分页/状态·渠道·关键字筛选（空格分词 + 拼音/首字母，匹配计划/报表编号与名称、接收人；存量任务定时回填）） | 已完成（2026-12-02，见 ERP 计划 §16.24） |
| ERP M6 增强：导出分片断点续传、秒传与并发上传（内网秒传探测 + 确定性 uploadId + 缺失分片并发补传） | 已完成（2026-12-02，见 ERP 计划 §16.23） |
| ERP M6 增强：导出文件分片上传（>20MB 走 whale-file 内网分片）与过期清理（保留 7 天，锁互斥） | 已完成（2026-12-02，见 ERP 计划 §16.23） |
| ERP M6 增强：报表计划精确 Cron（5 段 Unix Cron 补秒 + 新建/编辑/执行统一计算 nextRunTime） | 已完成（2026-12-02，见 ERP 计划 §16.22） |
| ERP M6 增强：报表计划调度分布式锁（Redisson，多实例互斥，锁冲突静默跳过） | 已完成（2026-12-02，见 ERP 计划 §16.21） |
| ERP M6 增强：报表异步大数据量导出（V64 任务表 + 独立线程池 + whale-file 内网存储 + 前端轮询下载 + 任务列表/失败重试） | 已完成（2026-12-02，见 ERP 计划 §16.20） |
| 王城视觉深化（殿宇/门楼资产城池化、屋顶起翘、城墙梯形断面 + 券门、屏风改告示亭） | 已完成（2026-12-03/04）：GLB 全量重做瓦垄/起翘/栏杆/斗拱/格扇，城墙与门楼城台换砖纹，屏风改为 WebGL 立亭承托 CSS3D 牌面；配套 `world-screen-hall-shot`、`world-screen-solid`、`world-gate-smoke` 断言同步 |
| 王城动线走查补强（绕城多机位实拍脚本） | 已完成（2026-12-03）：新增 `world-city-tour` 按玩家动线多机位截图，配合既有 22 传送门走查覆盖视觉回归 |
| 合同印章手写签名（个人签名免用章授权） | 已完成（2026-12-03）：新增 `SealImageProcessor`（照片去白底、统一透明 PNG）与手写签名板，个人签名作为印章类型、签署时跳过用章授权入口；配套 `SealImageProcessorTest` 与下载鉴权回归用例 |
| 地图供应商配置管理页（Key/月度配额/IP 白名单） | 已完成（2026-12-03）：`MapSettingsController` + 密文存储 + IP 白名单过滤器；配置快照延迟首次访问装载，规避 Flyway 建表时序 |
| 自建 Mailcow 应用侧参数模板与联调步骤 | 已完成（2026-12-03）：`deploy/mail/whale-service-mail.env.example` + `docs/ops/mail-service-ops.md` 补齐参数模板与联调顺序 |
| 地图供应商 Key 实配与冒烟 | 已完成（2026-12-04）：高德 Key 经管理页写入（DB 密文，服务端 `WHALE_MAP_SECRET_KEY` 存本地 `.env.local`）；`provider/health` 高德 `configured=true`，geocode / regeo / POI / route 全通过（route 3297m / 22min），月度配额计数生效。配套 V52 迁移把 2110/2113 地图权限纳入 Flyway，并避开与历史围栏脚本的 2114 撞号 |
| 网关熔断半开冒烟复跑（M1 残留） | 已完成（2026-12-04）：本机网关 8080 + `whale-ops-audit` 无实例注入真实失败，`bw-gateway-circuit-breaker-smoke.ps1` PASS——连续 20 次 503 → `CLOSED → OPEN` → 短路降级 → `OPEN → HALF_OPEN` → 探测失败 `HALF_OPEN → OPEN`，Prometheus 状态/短路计数同步 |
| 网关 Nacos 3.x 动态路由实机闭环 | 已完成（2026-12-04）：`publish_nacos_routes.py` 增加 v1→v3 回退（Nacos 3.x 管理接口 + accessToken），发布 55 条路由并回读 448 行一致；真实网关加载 Nacos 配置（请求日志 md5 匹配），`/actuator/routeGovernance` 返回 `currentCount=55 / rejectedCount=0`，登录与地图健康业务冒烟通过 |
| 管理端深链空白与面包屑缺失 | 已完成（2026-12-04）：补通配兜底路由 + menus 加载等待，未登录深链稳定跳登录页；AdminLayout 按菜单树回溯渲染面包屑；开发代理补 `/map` 前缀 |
| 租户自助注册与 3D 独立登录 | 已完成（2026-12-05）：`auth.register.self-service-enabled` 开关 + 免 JWT 注册策略/注册接口 + 网关白名单（V53）；2D 注册页与租户配置开关；3D 独立登录/注册页（StandaloneRoot + worldAuth） |
| 2D 与 3D 拆分为独立双入口 | 已完成（2026-12-05）：2D 移除 qiankun `/world/*` 注册，菜单与顶栏整页跳转 `worldEntryUrl()`；3D 移除 qiankun 生命周期与依赖，HUD/登录页提供「返回工作台」 |
| 角色组与注册/添加用户默认角色绑定 | 已完成（2026-12-05）：V54 角色组表 + `sys_role.group_id`；`DefaultRoleGroupResolver` 按租户配置解析并过滤三员；admin 角色组管理 + 租户默认组配置；admin vitest 75 项通过 |
| `/world/` 生产反代与镜像矩阵 | 已完成（2026-12-05）：`whale-world` 入 `deploy/ci/images.json`（base `/world`）+ 生产 Nginx 补 `world` 前缀转发 + 部署契约检查更新，`RESULT: PASSED` |
| 租户级注册验证码 | 已完成（2026-12-05）：`auth.register.captcha-enabled` 开关 + 算术题 + Redis 一次性消费（fail-closed）；`/auth/v1/register/captcha` 网关白名单 V55；admin 与 3D 注册页按策略展示 |
| 3D `city.ts` 语义诊断清零 | 已完成（2026-12-05）：剥离 `@ts-nocheck` 后语义诊断 **208 → 0**（TS7005×33、TS7034×8、TS7006×107、TS18047×29、TS2339×15 等全部消除），`world-undefined-baseline` 棘轮收缩到 0；文件行数 4466 → 4464，`check-world-debt` 基线同步下调；lint / vitest 335 例 / `tsc -b` + build 全绿 |

| 自建 BI（REQ-FUNC-096）M0–M7a + 部署侧接入 | 已完成（2026-12-11/12）：见 §1.2.7 第 1 条；Nacos 57 条路由、V66 开放 API 白名单、compose `bi` 段、Nginx 三路分流、`whale-fe-bi` 均真机验证 |
| whale-im / whale-mail 全量重命名 | 已完成（2026-12-10/11）：318 文件 + 引用/脚本/文档，保留 URL 前缀、compose 服务名与已执行迁移注释三类旧名 |
| i18n 27 应用全绿（whale-bi / admin 农庄 / 蓝鲸城城民文案 / 王城屏风） | 已完成（2026-12-13）：643 键 whale-bi、87 条城民词条、`check_world_language` 61 项与 `check_admin_language` 9 项全 PASS |
| `qa_admin` 启动期供给 | 已完成（2026-12-13）：`QaAccountInitializer` + `QaAccountProvisioner`，8 例单测；`WHALE_QA_ACCOUNT_ENABLED` 默认关闭、prod 跳过 |
| 12-13 CI 存量红灯与 `world-perf-gate` 四项红 | 已完成（2026-12-09～12-13）：见 §八 第 32/33 条；HEAD `663cd5a3e` 5 个 workflow 全 success |
| 网关路由漂移门禁 | 已完成（2026-12-12）：`check-gateway-route-drift.py` + CI 作业 `gateway-route-drift`，负向五条 rc=1 |

## 七、待做项

即 §一 全部条目，按以下顺序推进：

1. **制造线 M1 残留 1 项动作**：`chain-smoke.yml` 待完整环境 Runner 触发（并发档复测已于 2026-12-19 完成回填，见 §八 第 40 条）。熔断冒烟已于 2026-12-04 本机实跑 PASS。
2. **PDM 4 项外部依赖**：CAD 插件本体、3D/Office 转换、ngram/OCR、真实联调（均需外部工程或部署单元）。
3. **浏览器联调与运营验证**：~~whale-video 逐页点检~~（2026-12-20 已完成 43/43，见 §八第 41 条）、CRM 实机联调；OA M6 安全/性能加固与试点部门验证（音乐已逐页点检 + 先审后发切换）。
4. **ERP 外部 BI**：已转自建 `whale-bi`（REQ-FUNC-096），M0–M7a 与部署接入全部交付；`/bi/embed` 的 `frame-ancestors` 按分享级动态下发已于 2026-12-19 收口（网关 `/bi/open/v1/embed/frame-ancestors` + Nginx `auth_request` 子请求动态下发，见 §八 第 37 条），无剩余项。
5. **三员历史归档补签**：配签名密钥之前的历史批次不可追溯补签，审计时只做哈希与链值校验。
6. **3D 准入门槛（受 B8 约束，已降级）**：1080p/独显档 ≥30fps 实测（仍未取证）；Nginx/真实网关下 WS 升级重测已于 2026-12-19 完成（直连网关与 `wss://app.localhost` 各 14/14）；集显门禁与首屏预算已真机取证。
7. **业务决策类（受 B6/B7 约束）**：蓝图 §十 五项拍板；邮箱/支付/电子签/短信凭据预检（地图已于 2026-12-04 完成配置与冒烟）。
8. **国产库**：金仓已于 2026-12-02 实机跑通（25 模块 / 334 迁移）；**达梦仍未实机验证**（本机无环境）。
9. **CI 终态**：HEAD `663cd5a3e` 触发的 5 个 workflow 全 success；`M1 Chain Smoke` 仍为 `if: vars.CHAIN_SMOKE_ENABLED` 跳过（需外部环境），Backend/World/Deploy 由路径过滤未触发，后续改动相应路径时需单独确认。

## 八、已修正问题项

1. ~~支付阶段 1–6 遗留的三份状态推进逻辑重复~~ → 已由 `PaySettlementService` 收敛。
2. ~~支付 `PayChannelResult` 无法表达「受理中」~~ → 已增加 `PayChannelStatus`。
3. ~~网关熔断半开探测运行时未取证~~ → 已取证（2026-11-11，CLOSED→OPEN→HALF_OPEN→CLOSED 全链路）。
4. ~~网关镜像停在 11-07、缺 auth URL 版式白名单~~ → 重建镜像后恢复（部署时需注意同类漂移）。
5. ~~auth 台账全部 AUTH-xx 与风险项~~ → 2026-11-11 全量销账，转为历史台账。
6. ~~workflow backlog 全部 8 项~~ → 全部结案（加签/选路模拟/版本快照/BPMN-DI/画布能力/泳道/人工复核）。
7. ~~文件批次 1–7、表单扩展批次 1–5~~ → 已完成，剩余项见 §1.2.3。
8. ~~未登录/刷新进入动态路由深链时整页空白，且不跳登录~~ → 根因是无任何子路由匹配导致守卫未执行；已补通配兜底路由（menus 加载期显示等待，加载后仍无匹配才 404）（2026-12-04）。
9. ~~管理端全站无面包屑导航~~ → AdminLayout 按菜单树回溯祖先链渲染，静态路由回退固定标题（2026-12-04）。
10. ~~admin 开发代理白名单缺 `/map`，地图配置页请求 404~~ → 代理规则补齐（2026-12-04）。
8. ~~代码里引用、库里从未播种的 6 个权限码（对账处置/手动对账、告警静默三码、告警确认）~~ → 2026-11-26 补齐
   （auth `V48` / `V49`，id 2426–2431）。发现方式：`scripts/security/check-perm-coverage.py` 对现网库比对，
   当时共 9 个缺失，其中 3 个属 V40/V47 待应用迁移。教训：迁移写了不等于现网库有，门禁必须对着真库跑。
9. ~~支付归档结果只落日志、保留期无合规口径、失败无人知道~~ → 2026-11-26 已修（支付设计 7.7）：
   性能口径与 5 年合规口径拆成两个数并由启动期校验守住，6 个指标 + 概览两条告警 + Prometheus 三条规则 + `V9` 索引；
   超期数据不自动物理清理（资金证据），断流天数放内存不新建心跳表。

10. ~~网关内部 `WebClient` 用 `lb://` 调 auth，远程白名单/黑名单/路由覆盖层/权限码回落全部静默失效~~
    → 2026-11-28 修复。Spring Cloud 2025.x 的 `@LoadBalanced` 过滤器只解析「host 位是服务名」的 http 地址，
    `lb://` 原样交给连接器抛 `Invalid scheme [lb]`，而拉取失败按「保留上一份快照」降级，日志只有一行 WARN。
    证据：默认配置下 `网关白名单已刷新` 从未出现，网关加固冒烟 32 项里 11 项白名单路径被误拦 401
    （登录后前端上报、三方登录、IM 握手、文档协作、音视频流都在其中）；改 `http://whale-service-auth/...` 后
    24 条白名单加载、冒烟 29 PASS/3 SKIP/0 FAIL。改动：三处兜底 URI + `/auth/v1/me` 常量改 `http://`，
    新增 `GatewayServiceUri.normalize`（遗留 `lb://` 自动改写并告警），`@LoadBalanced` 保留（删掉会变 DNS 解析失败）。
11. ~~3D 聊天气泡 CSS 注释被 `**/` 提前闭合，导致 `.bww-chat-msg` 规则可能被丢弃~~ → 2026-12-05 修复：
    重写注释避免 `*/` 与反引号，构建不再出现 `Unexpected "`"` 警告。

11. ~~`bw-pay-internal-boundary-smoke.py` 的成功路径打错路由，`issuer.allowed` 从未被真正验证过~~
    → 2026-12-03 实测暴露并修复。脚本五条用例全部 `POST /pay/v1/internal/order/{orderNo}`，
    而建单端点是 `POST /pay/v1/internal/order`（单号在请求体），`/order/{orderNo}` 只有 GET 查询，
    于是带上合法身份时命中 405（业务码 405、HTTP 200）。
    前四条 403 断言在令牌过滤器就被拦下，永远走不到路由，所以脚本「4 通过」看起来一直是对的。
    修法：五条统一打建单端点，只改凭证与租户，让「能否越权」成为唯一变量。
    教训：验收脚本的**正向用例**必须至少跑通一次，否则它证明的只是「拒绝路径能拒绝」。
    复跑结果 5/5，白名单请求落库 1 单、四类越权请求零落库。
    同批修复部署缺配：`WHALE_MESSAGE_RECIPIENT_AUTH_BASE_URL` / `WHALE_MESSAGE_LOCALE_AUTH_BASE_URL` /
    `WHALE_FORUM_AUTH_BASE_URL` / `WORKFLOW_AUTH_BASE_URL`+`WORKFLOW_MESSAGE_BASE_URL` 在容器内会落到
    `127.0.0.1`（接收人组展开是直接拒绝发送，语言解析是静默回落中文）。

11. ~~其余未覆盖的内部地址逐个确认是否启用、容器名是什么~~ → 2026-11-28 一次性销账并**门禁化**。
    新脚本 `scripts/check-compose-internal-urls.py`（CI `Deploy · 编排内部地址覆盖`）用
    「yml `port: ${SERVER_PORT:N}` ↔ compose 服务块 `SERVER_PORT`」配对，不靠目录名猜；
    三类判定 = 占位符本机默认值未在所属服务块覆盖 / 覆盖值本身又是 `127.0.0.1` /
    `jdbc:mysql://127.0.0.1` 硬编码却没声明 `SPRING_DATASOURCE_URL`。豁免仅 5 项
    （OAuth issuer、三方登录回调 ×2、CORS Origin、OTLP 端点——本仓库未部署 collector），
    `scripts/compose-internal-url-exceptions.txt` 只减不增。
    本轮补 10 处，按「默认是否开启」排序：
    - **真实缺陷（默认开启，容器内直接打不通）**：contract `CONTRACT_APPROVAL_WORKFLOW_URL`（提交审批必失败）、
      `CONTRACT_FILE_URL`（正文下载/签章件上传，**无 enabled 开关**，直接 500）、`CONTRACT_ARCHIVE_URL`（终态归档推送）；
      crm `WHALE_FILE_URL`（分析导出上传/附件代理下载，无开关）；agent `WHALE_AGENT_IOT_BASE_URL` /
      `WHALE_AGENT_TWIN_BASE_URL`（三平台联动只读工具，无开关 → 永远「上游不可达」连自身）。
    - **关闭态预置（运维打开开关即踩坑）**：crm `WHALE_DOC_URL`（docs 默认 false）、`WHALE_CONTRACT_URL`（contract 投影默认 false）、
      agent `WHALE_AGENT_OPS_TARGET_FORM`（ops 默认 false）、message `WHALE_MESSAGE_ARCHIVE_FILE_SERVICE_URL`（archive 默认 false）、
      agent `WHALE_AI_BASE_URL`（qa.engine 默认 legacy）。
    - 顺带消除一处双轨：crm 营销 `message-url` 的 yml 占位符原名 `WHALE_MESSAGE_URL`，实际靠
      `WHALE_CRM_MARKETING_MESSAGE_URL` 的 relaxed binding 覆盖生效——两套名字并存，改 yml 的人会以为改的是生效路径，
      已把占位名对齐 compose 用的名字。
    - 负向验证四条（拆一处覆盖 / 把覆盖值写回 `127.0.0.1` / 删 auth 的 `SPRING_DATASOURCE_URL` /
      把扫描根指向不存在目录）均 rc=1；`docker compose config` 解析后 34 个服务块、
      50 个校验项全绿。注意 `docker compose config` **默认不输出 profile 服务**（`aiot`/`collab`/`ops`/`biz` 要带
      `--profile` 才看得到 agent/twin/forum 等）。
    - ~~各服务 Redis 是否有「无 yml 配置 → 回落 `localhost:6379`」的情形尚未机械核查~~ →
      **2026-12-03 已门禁化**：新增 `scripts/check-redis-connection-binding.py`（CI `Deploy · Redis 连接绑定`），
      按「源码真的会连 Redis」（`@DistributedLock(...)` / `RedissonClient` / `*RedisTemplate`）回溯服务目录，
      再按 `SERVER_PORT` 对齐 compose 服务块，三态判定 = ①yml 无 `spring.data.redis` 且服务块未注入
      `SPRING_DATA_REDIS_HOST`（Redisson 自动配置回落本机）②yml 占位符已声明但服务块未注入对应变量
      ③注入值按 `.env` 展开后仍是本机（配了等于没配）；扫描对象为 0 直接 rc=1。
      当前 **10 个使用方**（auth/gateway/erp/job/doc/im/video/music/pm/audit）全部命中且全覆盖；
      负向验证两条：删掉 audit 整条注入 → rc=1 精准命中该服务，注入值改 `127.0.0.1` → rc=1 命中 5 处，复原后 PASS。
    - ~~`docker-compose.verify.yml`（联调第二副本）不在门禁范围，起之前手工核对~~ → **2026-12-03 已纳入**：
      URL 门禁改为读多份编排（`COMPOSE_FILES`），verify 的 `crm-verify` / `oa-verify` 与常态同端口（9007/9004），
      按 `SERVER_PORT` 自然对齐、无需目录名猜。纳入后当场抓出 **crm-verify 4 处漏配**：
      `WHALE_DOC_URL`（默认 false，运维一开即踩）、`WHALE_ERP_URL`（两处，客户等级同步默认开启）、
      `WHALE_CRM_MARKETING_CALLBACK_URL`（回落 `127.0.0.1:9007`，本实例收不到投递回执）——已全部补齐，
      回调显式指向 `bw-crm-verify`（指 `bw-crm` 会把回执送到常态副本）。补齐后 36 个服务块全绿。

12. **同日第二轮：代码里的默认值（yml 门禁的盲区）** → 已收口。
    `@ConfigurationProperties` 字段上写死的 `= "http://127.0.0.1:xxxx"` 不在 yml 里，compose 覆盖无从下手、
    门禁也扫不到。按此口径补扫 53 处，9 处 yml 未镜像，其中**两处是真实故障**：
    - auth 用户导出：`whale.auth.export.file-service-url` 只有代码默认值 → 容器内导出上传打自己，
      用户列表导出直接失败；
    - agent 档案密级：`whale.agent.knowledge.archive-url` 同理，且 archive 桶在 `included-buckets`
      默认白名单内、`ArchiveSecurityClient` 构造即取该地址，失败只返回 null（密级未知，不报错）。
    修法统一为「yml 写 `${VAR:默认值}` + compose 注入容器名」；scene 的 `auth-base-url` 本靠 relaxed binding
    生效，补 yml 镜像与 `erp-base-url` 对齐。门禁升为四类判定（新增第 4 类「代码默认值未在 yml 镜像」），
    模块归属回溯到服务模块根（auth 属性类在 `-infrastructure`、yml 在 `-starter`，按子模块找会全误报），
    豁免支持 `java:<模块>::<字段>`。
    顺带清掉 crm `CrmAnalyticsProperties.fileServiceUrl/fileBucket` 两个从未被读取的死字段
    （导出实际走 `AnalyticsFilePortImpl → CrmFileProperties`），免得运维去配一个对导出毫无影响的键。
    `docker-compose.verify.yml` 也顺手修了：oa-verify 的 `WHALE_FILE_URL` 是死变量（OA 附件元数据走
    DiscoveryClient 解析 whale-file），crm-verify 补默认开启的 marketing/workflow 两项。

13. **CI 覆盖矩阵审计：6 个校验脚本从未进 CI，另有 1 个门禁「自指」而恒绿** → 2026-11-28 收口。
    逐个核对 `scripts/` 下的校验脚本与 `.github/workflows` 的引用关系，发现 6 个门禁只在本地手工跑过：
    `i18n/check_admin_language.py`、`i18n/check_app_language.py`、`i18n/check_world_language.py`、
    `i18n/check_result_messages.py`、`i18n/check_overview_format.py`、`check-city-layout.mjs`。
    共同点是「缺陷只在英文界面或玩家走到那里才看得见」，人工跑一次绿了不代表后面的提交还绿；
    11-27 记的「`scripts/i18n/*` 一个都没进 CI」实际只补了 `check_overview_keys.py` 一个。
    现已全部接入 `code-quality.yml`（作业：`i18n-admin-language` / `i18n-app-language` /
    `i18n-world-language` / `i18n-result-messages` / `i18n-overview-format` / `world-city-layout`），
    六项均在本机负向验证 rc=1（写死中文 / 译文含中文 / 中文兜底与词条不一致 / `1e3`→`1e4` / 坊压内城墙）。
    `check-permission-id-ranges.ps1` 与已在 CI 的 `security/scan-id-ranges.py` 同源，保留作本机工具，
    不再重复接入。

    审计中挖出 `check-city-layout.mjs` 的**自指缺陷**：脚本写死 `gateHalf = 4.5`、坊墙 `13 × 11`、
    墙厚 `0.6`，而真正被 `city.ts`（渲染）与 `collision.ts`（碰撞）读取的是 `layout.ts` 的
    `DISTRICT_WALL` / `DISTRICT_FOOTPRINT`。两份值分叉时脚本仍按旧值算，结论必然是「通过」；
    其中 `if (gateHalf * 2 < 4)` 更是恒假死条件——把门宽改成 1.5m（净宽 3m，角色根本过不去）照样绿。
    已改为从 `layout.ts` 解析常量，解析不到直接 rc=1（不允许在零基准上通过）；
    负向验证三条：`gateHalf` 4.5→1.5、`halfW` 13→20、常量改名 → 全部 rc=1，复原后 PASS。
    教训：**门禁不能拿被检对象的副本当基准**，常量必须单一来源。

    同批补上白名单机制的固有盲区：`check_app_language.py` 只扫 `MIGRATED` 里的目录，
    新起一个子应用（目录名没登记）就完全不在门禁范围内、写死中文也永远绿。现加「清单完整性」反向枚举：
    `platform-apps` 下每个带 `src` 的目录必须落到 `MIGRATED` 或 `PENDING`（`whale-world` → 由
    `check_world_language.py` 守），否则 rc=1 并提示该登记到哪。负向验证：临时建 `whale-newness/src` → rc=1，
    删除后 PASS。

    继续顺着同一条线核「零对象」：把仓库既有规则（**扫描对象为 0 必须 rc=1**）逐项套到 17 个门禁上，
    发现 6 个没有这道守卫，全部会输出「0 项 / FAIL 0 → 全绿」：
    `security/check-audit-append-only.py`（`--scan-dir` 写错即空扫，却打印「OK：未发现改写」）、
    `check-qiankun-lifecycle.py`（`apps.ts` 解析为 0 条时，所有子应用降级成 WARN 而非 FAIL）、
    `security/scan-id-ranges.py`（INSERT 写法一变就一条都解析不出，报「无撞号」）、
    `security/check-role-coverage.py`（注解写法一变 `used` 为空，报「缺失 0 个」）、
    `check-long-id-typing.py`（契约目录改名则全部 SKIP，报「0 个应用无 number 声明」）、
    `check-api-path-drift.py`（后端或前端任一解析为 0，报「全部命中」）。
    六处均加了零值守卫（`--json` 分支同时带 `gate_failed` / `reason` 字段），
    负向验证各一条：目录指向不存在 / 注册表置空 / apps 目录为空 / java 目录为空 / 扫描根不存在 /
    后端目录改名 → 全部 rc=1，恢复后 17 项全 PASS。

    同族最后一处：**触发路径与门禁读取的文件不一致**，门禁根本没跑也等于绿。
    `code-quality.yml` 的 `paths` 不含 `deploy/**`，而 `check-compose-internal-urls` 与 `scan-id-ranges`
    都要读 `deploy/backend/`——只改 compose（补一个环境变量是最常见的运维动作）不会触发任何检查；
    `deploy-contract-check.yml` 的 `paths` 不含 `deploy/ci/images.json`（镜像矩阵唯一来源）与
    `whale-backend/**/pom.xml`，改镜像清单或模块名同样不触发。两处均已补齐。
    逐条核对过其余工作流：`docker-deploy` 已含 `deploy/**`，`frontend-e2e` 含三端源码，
    `security-scan` 不限路径，`backend-ci`/`frontend-ci` 与其读取范围一致。

14. **门禁基准唯一来源（第四轮）+「死变量」判定** → 2026-11-28 收口。
    - `check-internal-boundary.py` 自带 `DEFAULT_GATEWAY_PATTERNS`（两条）与 `DEFAULT_TOKEN_PATTERNS`，
      而运行时生效的是 `InternalApiDenyProperties` 的字段初值（一条 `/*/internal/**`）。yml 一旦丢了
      `internal-deny.patterns`，运行时只剩单段通配、版本化端点 `/<service>/v1/internal/**` 外部可直达，
      门禁却按自己的两条判绿——实测该场景 **57 条端点失守仍报 PASS**。现改为未声明时读属性类初值，
      属性类解析不到即 FAIL；auth 白名单改为遍历全部 `requestMatchers().permitAll()`，解析为空即 FAIL；
      控制器前置过滤去掉「文件里必须有 `@RequestMapping`」（只写方法级映射的控制器曾整文件跳过）。
    - `check-compose-internal-urls.py` 的「键已声明」判定从 `^\s*key:` 改为**完整键路径**：
      同名键（两个属性类都有 `url`）不再把未声明字段洗成已声明。负向实证：把 agent 的 `archive-url`
      改名并在别处放一个同名诱饵键，旧版 PASS、新版 FAIL。
    - 新增第 4 类判定「注入的变量有没有人接收」。变量名拼错时 compose 照样干净启动，只有跑到那条链路才失败。
      本轮据此挖出**真实缺陷**：forum 的 compose 注入 `WHALE_FILE_URL`，而属性是 `whale.forum.file-base-url`
      （默认 `http://whale-file:8085`，容器内 DNS 解析不到 `whale-file`，只有 `bw-file`）→ 申诉材料的
      文件归属校验在容器内**恒失败**（`ForumFileMetadataClient` 抛 unavailable）。修法：yml 补
      `${WHALE_FORUM_FILE_BASE_URL:http://127.0.0.1:8085}`、compose 改同名变量、代码默认值改 127.0.0.1。
    - 顺带两处同族修正：auth 的「建用户代开邮箱」四个键写在 `whale.mail.*`，而属性前缀是
      `whale.auth.mail`——yml 里那份配置从未生效（一直走代码默认值）；已移入 `whale.auth.mail`，
      并给 compose 补 `WHALE_AUTH_MAIL_PROVISION_URL`（开关默认关闭，开启即用容器名）。
      `whale-pay-client` SDK 删掉默认 `http://whale-pay:8086`（库模块没有 yml 可镜像，给了默认值
      只会在容器里打自己），改为空值 + 构造期报错；该 SDK 目前零依赖方。
    - 负向验证：变量名拼错 / 删 compose 覆盖 / 删 yml 声明 / 模块列表为空 → 四条全 rc=1，复原后 PASS；
      18 项门禁全绿；forum / mail / auth-infrastructure 带 `-am`、pay-client 单模块编译，含 checkstyle 均通过。

15. **开发库迁移落后 60+ 版本 + V9 索引真库验证 + 权限码对真库复查** → 2026-11-28 收口（MySQL 8.0.45 + Docker）。
    - 环境解除后第一件事是核对「文件 vs 库」：**17 个模块落后、合计 70 个版本**未应用——auth 停 V41（磁盘 V49）、
      pay 停 V2（V9）、file 停 V2（V10）、form 停 V1（V17）、message 停 V2（V10）、mall 停 V6（V10）、audit 停 V1（V4）、
      mail/map 连 flyway 历史表都没有（全量 5 / 3 个版本才第一次应用）…
      其中 auth V48/V49 正是「代码引用、库里从未播种」的 11 个权限码。已用 Flyway 11.14.1（flyway-core + flyway-mysql）
      逐模块 migrate，70 个版本一次全通，无一条失败（config 只有 V1 且已被 baseline 覆盖，实际 0 个待应用）。
    - **反常但不意外的发现**：库落后会让旧镜像**起不来**——`validate-on-migrate` 会报
      「Detected applied migration not resolved locally」。所以「库先升、镜像后建」是错序，反过也一样卡死；
      本地联调必须 `mvn package` + 重建镜像，不能只 restart（与 §一 红线 3 同一件事）。
    - **V9 索引真库验证**（此前标注「本机无库未验证」）：四张表 `idx_create_time` 全部建出；克隆表按生产形态灌数
      （20 万行 / 3% 越过 180 天）后 EXPLAIN，归档与监控七条语句全部命中 `idx_create_time`（range，估 3,681 行）；
      `IGNORE INDEX` 对照退化为 `idx_tenant_create_time` skip scan（66,376 行，18×）与 `idx_status_retry` ref
      （99,361 行，27×）。V9 原文重放第二次，四条 `information_schema` 守卫全走「已存在，跳过」，幂等成立。
      数据放成「一半已过期」时通知积压会改走 `idx_status_retry`（99k vs 99k，优化器的合理选择），不算缺陷。
    - **权限码覆盖对真库复查**：导出 `sys_permission`（975 条未删除）跑 `check-perm-coverage.py` ——
      代码引用 959 个、缺失 0，rc=0。这是 11-26 那条「门禁必须对着真库跑」的首次正式复核。
    - **新增工具** `scripts/verify/MigrationDriftCheck.java`：把「迁移写了 ≠ 库里有」机械化，三类（pending /
      orphan / failed）全判 FAIL，零模块判 1；口径上把 `type=BASELINE` 行当「≤ 该版本已应用」而不是 orphan。
      负向验证：临时库 + 假模块同时报出 V2 pending / V99·V100 orphan / V100 failed（JSON 一致），
      零模块 rc=1、连不上 rc=2、缺凭据 rc=2；真库 33 个模块全 PASS。文档见 `docs/design/multi-database.md` §2.2.1。
    - 备份：动手前把 auth 的 `sys_permission`(967) / `sys_role_permission`(2856) / `sys_menu`(263) 整表拷到
      `bak_20261128_*`；迁移后权限 967 → 975（非删除），`sys:pay:reconcile:handle` 等 id 2426–2431 均在位、未回滚。
16. **whale-file 首次拉进常态栈 + 平台语言解析真故障** → 2026-11-28 收口（同一环境窗口内）。
    - whale-file 三个启动失败逐个修掉：Boot 4 只自动配置 Jackson 3（`com.fasterxml` → `tools.jackson`）、
      `FileApi` 与 `FileBatchApi` 重复声明 `/file/v{version}/batch/download`（删旧声明与写死 `files.zip` 的旧实现，
      审计注解迁到 `FileBatchController`）、`target/classes/db/migration` 残留改名前的 V0/V5/V8（clean package）。
    - **真故障：`X-Lang` 在控制器里从未生效，且无语言头的请求一律回英文**。直连任意 Servlet 服务，
      `X-Lang: zh-CN` 仍返回英文（只有 `Accept-Language` 有效）。根因不在过滤器：`LocaleContextFilter` 写完
      `LocaleContextHolder` 后，`DispatcherServlet` 会用 MVC 的 `LocaleResolver` 重算覆盖；平台没注册过
      `LocaleResolver`，于是用了 Boot 4 自带的那个（名为 `localeResolver` 的 `AcceptHeaderLocaleResolver`，
      默认语言 null → `request.getLocale()` → 容器 `LC_ALL=en_US`）。
      修法两处必须同时到位：新增 `WhaleLocaleResolver`（复用 `LocaleContextFilter.resolveLocale` 口径：
      `X-Lang` → `Accept-Language` → zh-CN，**bean 名必须是 `localeResolver`**，`FrameworkServlet` 按名字取）
      + `WebAutoConfiguration` 显式 `before = WebMvcAutoConfiguration.class`（后者带
      `@AutoConfigureOrder(HIGHEST_PRECEDENCE+10)`，永远先处理；只要它在先，它的
      `@ConditionalOnMissingBean(name="localeResolver")` 就会把平台解析器静默跳过）。
      只按类型注册、bean 名取 `whaleLocaleResolver`、不加顺序声明——三种半成品真机都试过，全部无效。
      回归测试 `WebAutoConfigurationLocaleTest` 把两个自动配置放进同一上下文比对，负向验证（改成 `after`）立刻红。
    - **回归测试补一条口径**：`MockHttpServletRequest.addPreferredLocale` 会顺带写 `Accept-Language` 头，
      想模拟「容器默认语言是 en 但请求没带头」必须覆写 `getLocale()`，否则测的是另一件事。
    - 真机冒烟（重建镜像后）：file **9/9**（含内网入口、负向契约，预签名按 local 插件配置跳过）、
      forum **188/188**、auth 管理页 **9/9**（`/auth/v1/me` 带回 953 个权限码）。语言链路五种组合全部符合口径：
      无头→中文、`X-Lang:zh`→中文、`X-Lang:en`→英文、`Accept-Language` 两档、`X-Lang` 优先于 `Accept-Language`。
    - **增量 package 不刷新 fat jar**：改了 starter 后只跑 `mvn package`（不 clean），`maven-jar-plugin`
      判定本模块类未变即跳过打 jar，嵌套的旧 starter 原样留着 → 镜像里还是旧代码，白查一小时。改 starter 必须 `clean package`。
    - 新增门禁 `scripts/check-yaml-duplicate-keys.py`（63 个 YAML 全 PASS，与 PyYAML 交叉校验一致），
      已接进 `code-quality.yml`：forum 的 `whale.forum` 写重过一次，症状是容器启动 `found duplicate key forum`。
    - 收尾门禁：**19 项全绿**（原有 18 + YAML 重复键），权限码对真库复查 975 / 缺失 0。

17. **B4 收口：erp 起实例 + `/erp/overview` 真实 HTTP 断言（2026-11-28）**。
    - erp 镜像重建后起来，**Tomcat 已就绪但容器恒 unhealthy**：`/actuator/health` 里 Redis 探活回
      `localhost:6379` 失败。erp 代码一行 Redis 都没用，是 `spring-data-redis` 经依赖传递进来
      （`dependency:tree` 可见 `spring-boot-starter-data-redis:jar:4.0.8:compile`，starter 里那份是 `optional`，
      另有一条非可选来源），Boot 的 `RedisProperties` 默认 host=localhost，于是健康端点永远 DOWN。
      同类缺口共 4 个服务（**erp / agent / archive / monitor**），compose 已补
      `SPRING_DATA_REDIS_HOST/PORT`（与既有 10 余个服务同写法）。
    - **已门禁化**：`scripts/dev/build-service-images.sh` 新增 `check_jar_redis()`——jar 里带
      `spring-data-redis` 而 compose 服务块没有任何 REDIS 键时，构建直接失败并给出修法。
      负向验证：删掉 erp 块两行 Redis 注入 → rc=1；还原 → rc=0。
    - **断言结果**：`GET /erp/overview`（直连 9001，注入可信身份头）→ 200，
      `kpis = 营收 2300 / 订单 2 / 预警 0`，`subtitle = 经营驾驶舱 · 202611`；
      同实例 `GET /erp/v1/bi/cockpit` 返回 `revenueAmount 2300 / orderCount 2 / alertCount 0 / periodCode 202611`，
      三项逐值一致（口径同源：`ErpOverviewProvider` 直接复用 `AnalyticsAppService#getCockpit`）。

18. **B1 收口：34 个服务全部实机巡检通过（2026-11-28）**。
    - 环境齐备后（MySQL/Docker/Redis/RabbitMQ/Nacos）新建 `scripts/service-fleet-smoke.py`，三项判据：
      容器 `healthy` + 直连 `/actuator/health` 返 200 且 `status=UP` + `/v3/api-docs` 有映射
      （证明 MVC 真注册了，不只是 Tomcat 起了壳）。结果 **34/34 PASS**（默认栈 20 + 带 profile 14），
      各服务映射数 6（monitor）～ 227（erp）。
    - **巡检前必须先重建 jar 与镜像**：34 个 jar 里有 23 个是 11-08～11-23 的，早于 starter 的
      Jackson 3 / locale resolver / springdoc 变更。首轮拿旧 jar 跑，oa 的 `/v3/api-docs` 报 `paths=0`——
      查下来是那版 jar 里根本没有 springdoc（构建于 starter 引入它之前），不是代码问题。
      本轮做了一次全量 `mvn clean package`（54 模块 / 21 分 35 秒）+ 全量镜像重建（34 个 / 14 分）。
    - **抓到并修掉三类真问题**：
      1. **18 个服务缺 Redis 注入**（pay/oa/workflow/mes/message/crm/lms/party/pdm/form/contract/
         map/alert/mail/assistant/iot/scene/twin）。`whale-i18n-sdk` 把 `spring-boot-starter-data-redis`
         作为**非 optional** 依赖，34 个 jar 全带；Boot 的 `RedisProperties` 默认 localhost → 容器内探活
         必失败 → `/actuator/health` 恒 DOWN → 永远 unhealthy。服务本身多不用 Redis（i18n 缓存/幂等/
         分布式锁才用，缺 Bean 会降级）。上一轮补了 erp/agent/archive/monitor 4 个并加了
         `check_jar_redis()`，本轮该门禁直接抓到 pay。
      2. **两个 Bean 多构造器未标 `@Autowired`**（`MessageArchiveClient`、`AuditExportTaskService`），
         都是「为单测注入替身多写了一个构造器」。Spring 多构造器时必须显式指定，否则退化为找无参
         构造 → 启动即 `NoSuchMethodException: X.<init>()`。单测发现不了、编译不管，只有真起容器才炸。
         新增门禁 `scripts/check-multi-ctor-beans.py`（7744 java / 1663 Bean，已进 CI，jobs 22→23）。
      3. **i18n-sdk 的注释与实现不符**：原文「无 Redis 环境时 SDK 自动降级，不缓存」读起来像依赖
         可选，实际硬传递。已改写注释说明「刻意不加 optional」及其代价与部署要求。
    - **巡检脚本自身的四个假绿/假红，已内建修正**（详见脚本 docstring）：
      - 镜像老化不能用时间比较——`docker build` 层全命中缓存时新镜像复用旧 `Created`，
        时间比时间会误判「需重建」。改 `sha256` 比对镜像内 `/app/app.jar`；
      - 普通 `up -d` 不重建已存在容器，跑的还是旧代码——一律 `--force-recreate`；
      - 端口不能读 `SERVER_PORT`：workflow 的 8083 落在 Windows 保留端口段、宿主映射 18083，首轮因此
        假红（容器 healthy 但宿主 8083 连接被拒）。改读 `ports` 段宿主端口，无映射则容器内 `wget` 自检；
      - `/v3/api-docs` 对 gateway 不适用（WebFlux 不走 starter springdoc，404 是预期），显式跳过。
    - ~~**联调栈的已知放宽**：`.env` 未配 `WHALE_INTERNAL_TOKEN`，`/internal/**` 实际未校验~~
      **2026-11-29 已收敛**（见第 25 条）：令牌已下发并实证 403/403/200 三态。

19. **业务链路联调开跑：ERP→MES→ERP 全绿（2026-11-29）**。
    - 前置修通：`qa_admin` 库内哈希与 `deploy/backend/.env` 的 `QA_ADMIN_PASSWORD` 不一致 → 网关登录
      401「用户名或密码错误」。按 cost=12 重算 BCrypt 写回库（旧哈希备份 `.workbuddy/tmp/qa_admin_pwd.bak`），
      登录返回 accessToken；冒烟脚本的 `SMOKE_USERNAME/SMOKE_PASSWORD` 直接取 `.env` 这两个键。
    - `scripts/smoke/bw-chain-2-erp-mes-erp.ps1` 实跑 **33 项全绿 / EXIT=0**：ERP 物料+仓库+期初库存 →
      生产订单 → 下达（自动下发 MES）→ 领料转 IN_PROGRESS → MES 拆单/派工/开工/报工 → IPQC 质检 PASSED →
      任务完工 → outbox 回传 ERP → ERP 完工 10/10 + 完工入库 10。链路跨 gateway / auth / erp / mes 四个容器，
      是**首次「业务链路级」而非「服务起得来」的实机证据**（B1 只证明了后者）。
    - 脚本在 Windows PowerShell 5.1 下即可跑（无 7.x 语法）；输出行尾多出的 `X` 来自 5.1 的进度流/换行差异，
      不影响断言，已在 `lib/common.ps1` 里对 5.1 关掉 `$ProgressPreference`。
    - **修掉一处 C 盘写入**：`Get-SmokeChainStatePath` 默认落 `$env:TEMP`（Windows 上就是
      `C:\Users\<user>\AppData\Local\Temp`），违反 AGENTS.md「项目数据不落 C 盘」。改为
      「`SMOKE_STATE_DIR` > 仓库 `.workbuddy\tmp` > `RUNNER_TEMP`（CI）」，残留文件已清。
    - **`bw-chain-1-crm-to-erp` 依赖 whale-workflow**：未起时脚本打印
      `SKIP whale-workflow 不可达：404`——退出码 0 但整条链路没验，属「假绿」，不能当通过。
    - **8G VM 装不下「nacos + mq + 9 个服务」**：起 mes/crm/workflow 之后 Docker Desktop 引擎整体退出
      （`com.docker.service` Stopped、`npipe` 消失），不是脚本问题。链路联调必须按批起服务（每批 ≤5 个），
      跑完 `stop` 再换下一批。

20. **三条业务链路全绿（2026-11-29，6G Docker 上限下实跑）**。
    - 最终结果：`chain-1`（CRM 销售订单 → 审批 → ERP 销售订单）**22 项 OK + 1 项按设计 SKIP**；
      `chain-2`（ERP 生产订单 → MES 派工报工质检 → outbox 回传 → ERP 完工入库）**35 项 OK**；
      `chain-3`（全链状态机 + 审计留痕核对）**34 项 OK**，三条全部 EXIT=0、共 91 项断言。
    - **链-1 卡死 300s 的真因：whale-job 不在线**。审批通过后 CRM 靠定时任务 `crm.approval.reconcile`
      （`0 */2 * * * ?`）拉 workflow 批量状态回填 APPROVED；容器里 `WHALE_SCHEDULE_LOCAL_ENABLED=false`
      且 `WHALE_SCHEDULE_EXECUTOR_SERVER_URL=http://bw-job:8082`，**调度中心不在则单据永远停在
      PENDING_APPROVAL**。起 `bw-job` 后 10:42 首次触发，两张单在 1 分钟内转 APPROVED，随后
      `crm.order.push` 每分钟下发 ERP。已把这条写进 chain-1 脚本头的前置第 2 条。
    - **chain-3 的老路径是错的（假绿）**：脚本查 `/audit/log/page`，而控制器是 `/audit/v1/log/page`，
      返回 `Result.code=404 资源不存在`，被脚本当成「whale-audit 不可用」直接 SKIP、EXIT=0——
      **留痕这一段从来没真验过**。已改路径。
    - **留痕核对必须用审计员账号**：`sys:audit:log:list` 按三员分立只授 `audit_admin`，`tenant_admin`
      查询 HTTP 403。chain-3 现在支持 `SMOKE_AUDIT_USERNAME/SMOKE_AUDIT_PASSWORD`，缺失时显式 SKIP
      并写明原因（不再伪装成服务不可用）。联调账号 `qa_auditor`（audit_admin 角色）建好后
      `/auth/v1/me` 权限码 `['sys:audit:log:list','sys:login:history:list']`、审计分页可查。
    - **两个「建号即踩」的坑**（都真机复现）：① 用户接口在 `/user/v1`（`UserApi` 的
      `@RequestMapping("/user/v{version}")`），不是 `/auth/v1/user`，写错是 404；② 新建用户
      `pwdChangeRequired=true`，网关 `JwtAuthGlobalFilter` 会对**所有业务接口**返 403
      （日志「令牌携带强制改密标记，拒绝访问业务接口」）——必须先走 `PUT /auth/v1/password`
      自助改密再拿着新令牌调用。
    - **审计转发在审计服务不在线时静默降级**：`AuditLogForwarder#forward` 失败只 `log.warn` 并回退
      本服务库（`whale-crm` 10:42/10:45 各有一次「审计日志转发失败，回退本地落库」）。也就是
      **集中审计可以悄悄缺记录**，只有翻各服务日志才看得到。审计服务拉起后重跑，`audit_log` 里
      whale-crm/erp/mes 的今日记录立刻齐全、转发失败计数归零。建议后续给 `forward` 加 Micrometer
      计数器 + 告警规则（本轮不动 starter，避免 54 模块重建）。
21. **forum→file 与支付链路实跑全绿（2026-11-29 下午，6G 上限下分批起服）**。
    - **forum→file（申诉材料）**：停 crm/mes/workflow/job/audit/erp 腾内存后起 `bw-file` + `bw-forum`，
      `forum-smoke` **188/188 全绿**。关键是取证到「不是本地兜底」：file 侧 `api_log` 在同一秒记录
      `GET /file/v1/internal/{id}` 与 `GET /file/v1/internal/{id}/content` 各 200，
      且 `ForumFileMetadataClient` 是 **fail-closed**（元数据取不到直接拒绝提交申诉），
      所以 `appeal.material.meta`（fileName/image+png）与 `appeal.preview`（真返回 PNG 字节）
      只能来自 whale-file。容器内 `getent hosts bw-file` → `172.18.0.4`，`WHALE_FORUM_FILE_BASE_URL`
      确实是 `http://bw-file:8085`。
    - **支付链路（mall→pay→mall）**：新脚本 `scripts/mall-pay-chain-smoke.py`，**24 项全绿**。它存在的理由：
      `mall-smoke` 里的「支付成功」是自己 `POST /mall/internal/order/paid` **伪造回调**，
      pay 服务全程没参与，那条链路等于没验。新脚本只调 `/mall/order/{id}/pay`，之后完全靠 pay 的
      通知任务把订单推成 PAID：类目/商品/上架/期初库存/运费/渠道 → 购物车 → 下单（PENDING_PAYMENT）→
      `mall→pay` 建单并支付（`payNo=MO2026...`）→ **3.1s 内订单变 PAID**（没手工回调）→
      pay 侧支付单 `PAID`、金额 199.0 与订单逐值一致 → 已支付订单重复支付被拒（45031）。
    - **pay→业务方通知是真的走服务发现**：`PayNotifyServiceImpl#doNotify` 把 `notifyUrl`
      （`whale-mall/mall/internal/order/paid`）拆成「服务名 + 路径」，用 `discoveryClient.getInstances`
      从 Nacos 取实例再 POST，不是写死地址。`bluewhale_pay.pay_notify_task` 落库
      `biz_order_no=MO20261129000001 / event=PAID / status=SUCCESS / last_error=NULL`。
    - **`mall-smoke.py` 此前全量失效**：脚本里 73 处路径都是 `/mall/xxx`，而商城已引入
      `@RequestMapping(path="/mall/v{version}/...")`，实际必须 `/mall/v1/xxx`，未带版本号一律
      `code=404 资源不存在`。已批量补 `/mall/v1/`（`/mall/internal/**` 无版本号，保持原样），
      修正后 **77/77 全绿**。
    - **「支付→消息通知」这条待办的口径要改**：代码里**没有** pay→message 的任何通道
      （无 `@RabbitListener`/`RabbitTemplate`/MQ、无 message 客户端），商城支付成功后也不发站内信；
      `whale_message.msg_template` 只有 `SYSTEM_NOTICE` 一条，没有支付类模板。也就是说这是
      **面向用户的通知能力缺口**（支付成功用户收不到任何消息），不是一条「待验证的链路」。
      是否补：加模板 + mall 支付成功后调 `POST /message/...` 或加 `PAY_PAID` 事件，需产品确认。
      pay 现有的「通知」只有对业务方的 HTTP 回调（含指数退避重试 + DEAD 人工重试）。
22. **B3 支付并发/幂等实机收口（2026-11-29，`scripts/pay-concurrency-smoke.py` 33/33）**。
    - **为什么不需要 Testcontainers**：幂等性的本质是「条件更新在真并发下只让一个事务命中」，
      真容器 + 真 MySQL 打并发即可证伪，Mock 单测反而证不了锁与隔离级别。脚本用
      `threading.Barrier` 让 N 个请求尽量同刻发出，业务成功按 `code==0` 统计。
    - **并发支付（16/32 两档都跑）**：同一支付单 `POST /pay/v1/internal/order/{orderNo}/pay`，
      **成功恒为 1**，其余全部 `code=400 只有待支付的支付单可以支付`（`CREATED → PAYING` 条件抢占，
      `PayOrderServiceImpl#claimTransition`），单轮耗时 0.34–0.41s。
    - **副作用只发生一次（跨服务核）**：`pay_transaction` 每单只有 1 条 PAY、1 条 REFUND
      （`MO20261129000005/06` 真值核对），`pay_notify_task` 只有 1 条 PAID 且 `status=SUCCESS`，
      商城订单只被推进一次且 `payNo` 与支付单一致——**32 并发也没有重复记账或重复通知**。
    - **并发退款**：两笔不同 `clientRequestId` 的全额退款同刻打，只成功 1 笔
      （`applyRefund` 原子累计 0 行即回滚），`refundAmount` 等于应付金额、**没有翻倍**；
      再退一次被拒「支付单已全额退款」。
    - **一个口径提醒**：`pay` 的 VO 字段叫 `refundAmount`（不是 `refundedAmount`），
      另有 `refundableAmount`；写断言时按 VO 实际字段取值，别照 DTO 猜。
23. **审计转发失败补上指标与告警（2026-11-29）**。
    - 问题：`AuditLogForwarder#forward` 失败只 `log.warn` 并回退本服务库，**集中审计可以悄悄缺记录**，
      只有翻各服务日志才看得见（第 20 条实测到 crm 有两条「转发失败，回退本地落库」）。
    - 改法：`AuditLogForwarder` 注入 `MeterRegistry`（`ObjectProvider` 取，拿不到就跳过计数），
      记录 `whale.audit.forward{result=success|fallback}`；非 2xx 但没抛异常的分支也计入 fallback
      （原来那条路径连 WARN 都没有）。starter pom 加 `micrometer-core`（`optional=true`，
      由使用方 actuator 提供运行时实现，不向下传递依赖）。保留两参构造，旧调用与单测不受影响。
    - **单测 + 负向验证**：`AuditLogForwarderMetricsTest`（3 项）用不可达地址 `127.0.0.1:1` 稳定造失败；
      把 `countFallback()` 改成空实现后 **2 项立刻红**，还原后绿——证明断言不是摆设。
    - **运行时双向取证**（crm 换新镜像，`/actuator/prometheus`）：
      审计服务离线时触发 `/crm/v1/analytics/snapshot` →
      `whale_audit_forward_total{application="whale-crm",result="fallback"} 1.0`，日志同时有 1 条 WARN；
      起 `bw-audit` 后再触发 → `result="success"} 1.0`（fallback 保持 1.0），
      `audit_log` 里 `11:22:17` 确实落了那条「生成指标快照」。
    - **告警规则**：`deploy/monitoring/prometheus-rules.yml` 新增组 `bluewhale-audit-forward`
      （注意不能与已有的 `bluewhale-audit` 组重名）：`AuditForwardFallback`（10 分钟内有回退即告警，
      warning/合规）与 `AuditForwardFallbackRatio`（回退占比 >20% 持续 10 分钟，critical）。
    - 口径提醒：crm 等服务的 actuator **只暴露 health/info/prometheus**，`/actuator/metrics` 是 404
      （平台异常处理器包成 `{"code":404}` 且 HTTP 200，容易误判为「端点可用」），看指标要走 `/actuator/prometheus`。
24. **whale-music 通知链路（B-10）打通：两个「不报错但永远发不出去」的缺陷（2026-11-29）**。
    - 起 `bw-message`(8094) + `bw-music`(8096) 后跑 `bw-music-m4-smoke.ps1`（评论/回复/审核）**全绿**，
      但消息库 `msg_record` 里一条音乐记录都没有，只有日志里几行
      `[MUSIC] 评论通知发送异常: … error=whale-message 不可用`。逐层扒出两个缺陷：
    - **缺陷 1 · 服务名错**：`MusicProperties.messageServiceName` 默认值 `whale-message`，
      而消息服务注册名是 `whale-service-message`；更关键的是 music 的 yml **根本没写**
      `message-service-name`，所以直接落到这个错默认值（doc/video 的同名项 yml 都写了，
      只是 Java 默认值同样是错的，属「被 yml 掩盖」）。修：yml 补
      `message-service-name: ${WHALE_MUSIC_MESSAGE_SERVICE:whale-service-message}`，
      同时把 doc/music/video 三个属性类的默认值全部改成真实注册名。
    - **缺陷 2 · 渠道码错**：修完服务名后消息服务回 `code=400 没有可识别的消息渠道`，
      日志 `忽略无法识别的消息渠道: raw=IN_APP`——music 写死 `IN_APP`，
      而 `MessageChannel` 枚举是 `INAPP`（forum/lms/oa/party 都写对了，只有它错）。
      修：`MusicMessageClient.CHANNELS = List.of("INAPP")`。
    - **验证**：重跑 M4 后 `msg_record` 出现 `music-comment-reply` / `music-comment-moderation`
      （`status=SENT`、`channels=INAPP`、`recipients_json` 指向被回复人/作者、`locale=zh-CN`），
      `msg_delivery` 四条 `INAPP SENT`，music 侧 `评论通知发送失败` 计数为 0。
      顺带印证 i18n 的「按接收者语言渲染」在真实链路成立（`locale` 落到投递记录）。
    - **新增两道门禁**（都做了负向验证 + 零对象守卫）：
      `scripts/check-discovery-service-names.py` —— 服务发现用的服务名必须等于某个
      `spring.application.name`（真源解析 35 个注册名，被检 15 处配置）；
      `scripts/check-message-channel-codes.py` —— 调 `/message/v1/internal/send` 的生产者
      渠道字面量必须落在 `MessageChannel` 枚举内（15 个生产者 / 8 处字面量）。
      负向：把 `whale-service-message` 改回 `whale-message`、把 `INAPP` 改回 `IN_APP`、
      指向空目录，三种情况都 rc=1；CI `code-quality.yml` 已挂上（现 **25 个作业**）。
    - **踩坑自证**：写第二个门禁时枚举路径写错（`whale-service-message/enums/...`），
      零对象守卫当场把脚本自己判 FAIL，而不是「解析不到就 PASS」——这条守卫是有用的。

25. **内网令牌首次真正生效 + 4 处「按服务签发模式会静默失灵」的写法（2026-11-29）**。
    - **背景**：服务侧 `InternalTokenFilter` 实现其实完整（常量时间比较、按服务签发 issuers、
      租户白名单、非 dev 缺令牌拒绝启动），但 `.env` 里 `WHALE_INTERNAL_TOKEN` 是**空值**，
      过滤器走 fail-open —— 相当于「配没配都一样，`/internal/**` 实际零校验」，
      而这条路径此前**从未被验证过**（一直是 200 正常，看不出差别）。
    - **下发**：`.env` 写入 64 位十六进制令牌（生成方式 `secrets.token_hex(32)`，`.env` 已被 git 忽略），
      compose 早已透传该变量，recreate 5 个服务即生效（无需改代码）。
    - **实证三态**（`POST`/`GET http://bw-file:8086/file/v1/internal/1`）：
      无令牌 → **403** `{"code":403,"message":"内网接口令牌缺失或不正确"}`；
      错误令牌 → **403**；正确令牌 → **200**。此前三者无差别。
    - **回归取证**：在令牌生效状态下跑 `scripts/forum-smoke.py` **188/188 通过、0 跳过**，
      file 侧 `内网接口` 拒绝日志**只有手工造的 2 次**，真实业务
      `/file/v1/internal/{id}/content`（申诉材料预览）全部放行 —— 证明 forum 的出站调用确实带了令牌，
      不是靠 fail-open 蒙过去的。
    - **修掉 4 处解析口径缺陷**：`resolveToken()` 只认共享令牌，一旦启用 issuers（按服务签发）
      就返回空串，代码里 `if (!token.isBlank())` 直接跳过不发头 —— 请求静默变无令牌、服务端 403，
      日志连一行提示都没有。改为 `resolveOutboundToken()`（issuers 模式返回 `<服务ID>.<密钥>`，
      否则回退共享令牌，共享模式行为等价）：
      `archive/FileArchiveClient`、`music/FileAudioContentClient`、
      `video/FileVideoContentClient`、`message/ImChannelSender`。
    - **新增门禁** `scripts/check-internal-token-clients.py`：扫描「出站 `/internal/**`」文件
      （含 HTTP 客户端标记、含真实请求调用、非入站 controller、非测试、非 Properties），
      判定三类 —— ① 误用 `resolveToken()`；② 裸 `RestClient.builder()/create()` 绕开拦截器；
      ③ 完全没有任何令牌头注入迹象。**真源**取 `InternalTokenSupport.java` 并校验头名声明，
      解析不到即 FAIL；**零对象守卫**：出站文件数为 0 → FAIL。
      实测 **77 个出站调用全部合规**；四个负向用例全部 rc=1（裸客户端+无令牌 / 命中两类；
      `resolveToken()` 误用；零对象；真源缺失）。CI 已挂上（`code-quality.yml` 现 **26 个作业**）。
    - **令牌解析口径统一**（2026-11-30）：`agent/PlatformToolClient` 原来读自建配置
      `whale.agent.platform.internal-token`，issuers（按服务签发）模式下不会升级为
      `<服务ID>.<密钥>`，会静默退化成无令牌请求。已改为 `InternalTokenSupport.token()/headerName()`，
      并删掉该配置项与 yml 行（agent 依赖 starter，自动配置已完成初始化）。
      **仍保留独立配置**：`gateway/CircuitAlertNotifier`（`GatewayContract.Headers.INTERNAL_TOKEN`）——
      网关是 WebFlux，**不能引 `whale-spring-boot-starter`**（会带进 `spring-boot-starter-web` 与
      springdoc-mvc，与 WebFlux 冲突），因此它继续读 `whale.gateway.circuit-breaker.internal-token`；
      共享令牌模式下行为一致，只有启用 issuers 时网关这条旁路仍用共享令牌。
    - **生产下发口径**：`deploy/backend/docker-compose.services.yml` 早已对全部 34 个服务透传
      `WHALE_INTERNAL_TOKEN`；`infrastructure/docker` 那套只编排中间件（mysql/redis/nacos/mq/监控），
      生产业务按 K8s 部署，**必须用同名环境变量/Secret 注入且全服务同值** —— 单点漏配的表现是
      该服务的全部 `/internal/**` 调用 403，且只在生产出现。
    - **顺带修掉两处冒烟假绿**（同一天）：
      ① `Skip-Smoke` 原先固定 `exit 0`，导致「环境不具备、一条断言没跑」与「测过且通过」在 CI
        和本地跑批里完全同形（`bw-chain-1` 在 workflow 缺席时打印 `SKIP` 仍 `EXIT=0`）。
        改为三态：`0` 通过 / `1` 断言失败 / **`2` 未验证**，仅 `SMOKE_ALLOW_SKIP=1` 才降级为 0。
        负向实测：跳过场景 rc=2、放行后 rc=0。
      ② `.github/workflows/chain-smoke.yml` 的 preflight 未就绪时三步 chain 全被 `if` 跳过，
        job 仍显示绿色 —— 末尾补 `Gate · 未执行断言不得判绿` 步骤，未就绪即 `exit 1`。
      ③ `bw-chain-1` 的「15.retry 幂等」原先是打印 SKIP 不计结果的空档，改为断言
        「重推被拒（code≠0）且拒绝后 ERP 单号不变」，把这条防线真正纳入断言集。


26. **「支付成功通知用户」从能力缺口补成闭环：mall 提交后发站内信（2026-11-29 晚）**。
    - 背景：第 21 条查证 pay/mall **既无 message 客户端也无 MQ**、`msg_template` 只有 `SYSTEM_NOTICE`，
      用户付完钱收不到任何通知。本次补**最小可用闭环**：只接站内信（`INAPP`），
      邮件/短信留待产品确认——`channels` 本来就是数组，扩渠道不动模板与调用方结构。
    - **发送点必须在事务提交之后**：`OrderAppServiceImpl#notifyOrderPaidAfterCommit` 用
      `TransactionSynchronizationManager.registerSynchronization(...afterCommit)`。若在事务内发，
      回滚时订单还是待支付，用户却已收到「支付成功」；`TenantContext` 是 ThreadLocal，
      租户 ID 与订单字段在**注册前取成局部变量**，不能指望回调执行时上下文还在。
      无事务上下文（单测直调）时直接发，行为可预期。
    - **幂等边界落在状态判断上**：`markPaid` 对非 `PENDING_PAYMENT` 直接 return，重复回调既不置位
      也不发通知；客户端再兜一层 `idempotencyKey = mall-order-paid:{orderNo}`（消息服务同租户同键返既有消息）。
    - **`MallMessageClient`**：只调 `POST /message/v1/internal/send`，传 `templateCode` + `payload`
      而不是拼中文标题正文——站内信按接收者语言渲染（V10 口径），拼中文会把语言固化在生产者侧。
      默认服务名用**真实注册名** `whale-service-message`（写 `whale-message` 是第 24 条那个静默缺陷）。
      失败只 `log.warn`，绝不抛回支付回调：钱已经收了，通知发不出去不能把回调打成失败，
      否则支付方会无限重试。开关 `WHALE_MALL_ORDER_PAID_NOTIFY_ENABLED=false` 只停通知、不影响入账。
    - **模板中英成对**：`V11__mall_order_paid_template.sql`（同时补 `init.sql`，供既有库与全新库两条路），
      `${orderNo}` / `${amount}`；实跑记录 `title=订单支付成功`、`content=您的订单 MO… 已支付成功，实付金额 199.00 元。`
    - **验证**：`scripts/mall-pay-chain-smoke.py` 从 24 项扩到 **31 项全绿**，新增第 5 段
      「支付成功站内信（mall → message）」7 项：记录存在 / `templateCode=MALL_ORDER_PAID` /
      `channels=INAPP` / `status=SENT` / 占位符已渲染（含订单号且不留 `${`）/ `locale=zh-CN` / **只有 1 条**。
      单测另加 `MallMessageClientTest`（6 项：模板与渠道/开关关闭不发/缺接收人跳过/金额为空容错/
      服务不可用不抛/业务码非 0 不抛）与 `OrderAppServiceImplTest` 两项（金额取实付、重复回调不重复发）。
    - **英文渲染单独取证**：显式 `locale=en-US` 直调内网接口（临时 `bizType=mall-order-paid-en-check`），
      记录为 `Payment successful / Your order MO-EN-CHECK has been paid successfully. Amount paid: 12.34.`，
      说明 V11 的 en 行与 V10 的语言裁决链路都通，不必等真实英文用户来试。
    - 口径提醒：`msg_record.channels` 落的是 `INAPP`（枚举值），不是 `IN_APP`；
      查记录走 `/message/v1/record/page`（已版本化），权限码 `sys:message:record:list`。

27. **内网令牌生效后的连带失效：冒烟脚本直调 `/internal/**` 全 403（2026-11-29 晚）**。
    - 第 25 条把 `WHALE_INTERNAL_TOKEN` 真正打开后，**脚本这一层没人跟着改**：
      脚本在本机直连容器端口（不经网关），`/mall/internal/**`、`/file/v1/internal/**`、
      `/doc/v1/internal/**` 一律回 `403 内网接口令牌缺失或不正确`。
      `mall-smoke.py` 当场从 77/77 掉到 **73/77**（4 项内网断言红），`file-smoke.py`、
      `pay-concurrency-smoke.py` 同口径——它们绿过，但那是在令牌为空（fail-open）的时候。
    - **修法（统一取令牌，不各写一份）**：Python 侧新增 `scripts/lib/smoke_internal_token.py`
      （环境变量 `WHALE_INTERNAL_TOKEN` > 仓库 `deploy/backend/.env`，容器就是吃这个文件起的；
      取不到打印 WARN 并照常发请求，由服务侧 403 暴露，**不做静默跳过**），
      在请求头合并点统一 `apply(headers, path)`。PS 侧在 `scripts/smoke/lib/common.ps1` 增
      `Get-WhaleInternalToken` / `New-InternalHeaders`，8 个直连内网的脚本改为 `New-InternalHeaders @{...}`。
    - **口径边界**：故意**没有**给「经网关断言 403」的负向用例加令牌
      （`bw-doc-smoke`、`bw-doc-m1` 的 `internalDeny`、`bw-music-m5`/`bw-video-m5` 的网关探针）——
      带了令牌就验不出「网关拦截」。
    - **验证**：`mall-smoke` **77/77**、`file-smoke` **9/9**（`internalUpload` 由 403 转 200）、
      `pay-concurrency-smoke` **33/33**（8 并发档）实跑全绿；内网令牌辅助函数用
      `/mall/internal/order/paid` 探针实机验证（带令牌回业务码 45030「订单不存在」、不带令牌 403），
      8 个改动脚本语法解析全部通过。
      **未实跑**：doc/contract/agent 系列脚本（对应服务未起），仅语法校验与辅助函数实机验证。

28. **doc/contract/agent 九条冒烟脚本实机跑通（8 条全绿）；顺带挖出 4 个真缺陷（2026-11-29 晚）**。
    - 背景：第 27 条遗留「doc/contract/agent 系列未实跑」。起 doc/contract/agent/workflow 四个服务后
      发现跑不起来，根因不在服务而在**脚本自己过期**：API 版本化那批改了路径（`/auth/v{version}`、
      `/contract/v{version}`、`/workflow/v{version}`、`/agent/v{version}`、`/user/v{version}`），
      而这批脚本仍写 `/auth/login`、`/contract/...`；`doc` 的内网接口是**不带 v1** 的
      `/doc/internal/page/changes`，file 的内网接口反而**带 v1**（`/file/v1/internal/upload`），
      脚本把两处写混了。
    - **结果**：`bw-doc-smoke`(6)、`bw-doc-m1`(65)、`bw-doc-m2b`、`bw-doc-m3`、`bw-doc-m5`、
      `bw-contract-m2`(26)、`bw-agent-doc-m4`、`bw-agent-knowledge-bucket` **全部 PASSED**；
      `bw-contract-m3` **阻塞**：需要 e签宝 `base-url/app-id/app-secret`（compose 未注入、也无沙箱凭据），
      按「未验证不得判绿」记为阻塞，脚本侧改动（版本化路径、multipart、`confirmWillingness`、
      `CONTRACT_APPROVAL_DEFINITION_ID` 必填）只验到 `03.startEsignbao` 之前。
    - **缺陷 1（真 bug）：doc 附件上传线上必挂**。`DocFileClient` 硬编码 `whale-file`，文件服务注册名是
      `whale-service-file` → `getInstances` 空 → 500「文件服务不可用」。同批旧名共 **14 处**：
      `whale-file`(doc/oa×3/pdm/music)、`whale-message`(lms/oa/party/pdm×2)、
      `whale-workflow`(oa/party/pdm)。全改为真实注册名后 m1 的附件 5 项由 FAIL 转 OK。
    - **缺陷 2（门禁盲区）：`check-discovery-service-names.py` 只认 `private String xxxServiceName`**，
      不认 `private static final String SERVICE_NAME = "..."` 与 `getInstances("...")` 字面量，
      所以上面 14 处一路绿。已补这两类扫描（只扫 main，测试里的「任意标签」不算），
      并加零对象守卫（两类都扫不到即 FAIL）。候选从 16 处涨到 **81 处**；
      负向验证：把 `DocFileClient` 常量改回 `whale-file` → FAIL 并给出 `是否想写 whale-service-file？`，还原后 PASS。
    - **缺陷 3（真 bug）：网关权限头在缓存未命中 + 并发时随机 403**。`PermissionHeaderGlobalFilter`
      只读 Redis 权限缓存、**从不回写**，本环境该 key 一个都没有 → 每个请求都回落 `/auth/me`，
      20 并发时部分请求撞上 800ms 超时 → 注入空权限头 → 下游 fail-closed 回 403「无权限」
      （doc m5 的 20 路并发保存复现：1 成功 / 1 冲突 / **18 个 403**）。修法：回落成功后按同一 key
      回写 Redis（TTL 默认 5m，与 auth 侧一致；空串不回写，避免把用户钉死成无权限），
      新增 `whale.gateway.permission-header.cache-ttl`。修后 20 并发全部拿到 40901（并发冲突语义正确）。
    - **缺陷 4（配置漏注入）**：`whale-contract` 的 `approval.definition-id` 读
      `${CONTRACT_APPROVAL_DEFINITION_ID:}`，但 compose 从没把它传进容器，`.env` 里配了也无效 →
      submit 恒 400「合同审批流程未配置」。已注入并把定义 ID 落 `.env`；定义本身由
      `/workflow/v1/internal/definition/ensure`（code=`CONTRACT_APPROVAL`，单级 `tenant_admin` 审批）幂等生成。
    - **测试脚手架三处 Windows PowerShell 5.1 适配**（脚本头写的是 pwsh 7，本机只有 5.1 且装不了）：
      ① `Invoke-RestMethod` 在响应无 `charset` 时按 ISO-8859-1 解 → 中文变 `ä¸­æ`，**中文等值断言全假红**；
      公共库新增 `Invoke-Json`（读原始字节按 UTF-8 解），脚本内调用统一替换。
      ② `-Form` 是 pwsh 7 专有 → 新增 `Invoke-Multipart` 手工拼 multipart（5 处上传改用它）。
      ③ `-SkipHttpErrorCheck` 是 6+ 专有 → 改为 try/catch 读错误体。
    - **脚本语义修正**（不是环境问题，是脚本假设过期）：绑定租户接口是平台租户专属
      （`sys:user:tenant`，tenant_admin 恒 403）→ 改为断言「建号即绑定当前租户」（reader 登录后 tenantId 一致）；
      首登强制改密 → 补自助改密 + 重新登录；合同签署新增必填 `confirmWillingness`；
      签署按「本人」校验、印章按「授权给本人」校验 → `ownerId`/`signerUserId` 由硬编码 `1` 改为当前账号。
    - **数据修复（老坑复发）**：`ct_seal.name` 与 `msg_template.title/template_name` 被存成 `???????`
      （早前导 `.sql` 没带 `--default-character-set=utf8mb4`），按基线值回填；其余种子表扫描无同类污染。
    - **未做**：`bw-contract-m3` 需 e签宝沙箱凭据（或本地桩）；oa/pdm/lms/party/music 只做了编译校验，
      未起服务实跑（改动仅服务名字面量）。

29. **whale-music 起服实跑：4 条功能脚本全绿，性能门禁在本机不达标（已定性，非回归）（2026-11-29 晚）**。
    - **背景**：第 28 条遗留「music 只做编译校验」。本轮重建 jar（源码 15:11 改、旧 jar 12:14，必重打）
      与 `bluewhale/whale-music:dev` 镜像，`--profile demo` 起 music + message，跑完 5 条脚本。
    - **结果**：`bw-music-m2`（播放票据 + Range 200/206/416 + 越权，走 `FileAudioContentClient`）、
      `m3`（歌单与发现）、`m4`（评论互动与审核）、`m5`（上传白名单 / 越权矩阵 / 版权申诉闭环，含网关 403）
      **全部 `SMOKE-ALL-PASS`** ——第 28 条那处 `getInstances("whale-file")`→`whale-service-file` 的改动
      由 `m2` 的 206/416 分段实测端到端验证通过。
      内网令牌三态探针：直连 8096 无令牌 403「内网接口令牌缺失或不正确」、错令牌 403、正确令牌过闸；
      网关 8080 无论带不带令牌一律 403（`InternalApiDenyGlobalFilter` 设计如此）。
    - **未达标项**：`bw-music-m5-load` 的 `4.detailConcurrentP95`（50 并发 P95 阈值 200ms）实测
      **285 / 322 / 326 / 352 / 370ms**，`streamTtfbP95`（阈值 300ms）约 740–1030ms；`homeConcurrentP95`（阈值 300ms）
      与零错误断言全部通过。**判定：本机口径下不达标，不是本次改动引入的回归**，证据链：
      ① music 模块本轮 diff 只有 1 行（服务名字面量），且详情路径只做 2 次 DB 查询、根本不调 file 客户端；
      ② 服务端自身计时 `http_server_requests_seconds`（不含网络/压测客户端开销）平均 **322ms/请求**，
         说明排队发生在服务内，不是 PowerShell 压测端拖累；
      ③ 并发梯度呈线性排队：P50 = 1→19.5ms、5→32.9、10→65.4、20→127、50→262（有效并行度 ~3.7）；
      ④ 调参无效：Hikari 池 5→15 后 50 并发 352ms（更差），堆 256m→384m 后 322ms（无改善）——
         两处改动都已还原，工作区无漂移；
      ⑤ 停掉 auth/gateway/message/workflow 清场后仍 326ms，排除容器间 CPU 争抢；
         压测期间 music 峰值约 4/6 核、宿主与 VM 均未打满；
      ⑥ 与历史基线（2026-10-31 记录 detail 顺序 P95 8.8ms、流 TTFB P95 220ms）差 5–10 倍，
         本轮顺序 P95 已到 39–89ms，说明是**本机绝对性能口径整体变慢**（MySQL 在
         `host.docker.internal:3306`，即 Windows 原生库过 Docker Desktop NAT，每请求 2 次往返）。
    - **结论与后续**：50 并发 200ms 这条线需要「独立库同网段 / 8C 以上」的机器复测，本机不作为判据；
      若要提升本机绝对值，方向是**数据库与压测同网段**（容器内 MySQL 或本机直连），而不是加大连接池/堆。

30. **lms/party 起服实跑：服务名改动生效，顺带挖出「种子缺失」这一类静默缺陷（2026-11-29 晚）**。
    - **背景**：第 28 条遗留「lms/party 只做编译校验」。重建 jar + 镜像后起 `bw-lms`(9008)/`bw-party`(9009)
      与依赖 `message`/`workflow`，四个容器 healthy，Flyway 均 up to date（`bluewhale_lms`/`bluewhale_party` 库早已存在）。
    - **服务名改动验证通过**：现象取证在**双侧日志**——
      lms 报名通知落到 message 的 `/message/v1/internal/send`（remote 172.18.0.8），
      party 提案反馈同样命中；若服务名还是旧值，`getInstances()` 会返回空、旁路只留 WARN。
    - **缺陷 A（通知模板全缺，10 个场景）**：message 库里只有 `SYSTEM_NOTICE` / `MALL_ORDER_PAID`，
      lms 的 4 个（报名/开班/催办/证书）与 party 的 6 个（预备期/党费/组织生活/换届/工会活动/提案反馈）
      `template_code` **一个都没种**；发送入口 `templateLookup.require()` 对模板是硬必填，缺了回
      `404 消息模板不存在`，而 lms/party 都是「失败只 WARN、主流程不回滚」→ 每条通知都落 `FAILED`，
      接口却一直 200。修法：新增 `message` `V12__lms_party_notify_templates.sql`（10 场景 × 中英各一份、幂等）
      + `init.sql` 双写；修后实测 `lr_notify_log` 由 `FAILED` 转 `SENT`、message 侧 `code=0`。
      顺带记录：`migration-5.86-oa-m0-notify.sql` 这类**手工脚本**（OA 6 条模板）至今也没被执行过，
      同一个坑——种子要么进 Flyway、要么进带门禁的脚本。
    - **缺陷 B（流程定义缺失）**：party 按 `definitionCode=UNION_RELIEF` 发起慰问审批，workflow 里从未建过该定义，
      workflow 回 `404 流程定义不存在`，party 统一映射成「审批服务不可用，已保存为草稿」→ 审批永远发不出去。
      修法：新增 `scripts/seed-workflow-definitions.py`（幂等 ensure，含 `CONTRACT_APPROVAL` 一并收敛），
      修后 `approvalStarted` 由 `false` 变 `true`、拿到 `approvalInstanceId`。
    - **防御：新增种子覆盖门禁** `scripts/check-seed-coverage.py`（CI 作业 26 → 27）：引用侧扫
      `NotifyScene` 枚举与 `*DefinitionCode` 常量，种子侧扫 message 迁移 SQL 与定义种子脚本；
      **两侧任一解析出 0 个对象即 FAIL**。负向验证三条：改掉 `LMS_URGE` → rc=1 并点名源码文件；
      改掉 `UNION_RELIEF` → rc=1；扫描根指到空目录 → 两条均 FAIL。
      坑：`archiveDefinitionCode = "DOC_PAGE"` 是**归档分类编码**、与 workflow 无关且是未使用字段，
      按「文件里提到 workflow」筛会误报，最终改为按字段名前缀 `archive` 排除。
    - **坑：镜像标签与模块名不一致**——compose 用 `bluewhale/whale-message:dev`，模块却叫
      `whale-service-message`，按模块名打标签会「构建成功但容器仍跑旧镜像」，且 `up -d` 不会重建
      （只有 `--force-recreate` 或配置变化才重建）。同类还有 `-pl ... -am` 不能省（漏了报
      「找不到符号 com.bluewhale.common.core.result.Result」）。
    - **未做/遗留**：`meta.boundary.*` 与 `result.forum.notify-delivery-failed` 等文案里的旧服务名已改仓库侧
      （词条 + 中文兜底，`check_result_messages` 130 key/140 引用转绿），但**生效值在各自服务库的
      `sys_i18n_message` 表**（数据库优先于 properties），线上要对齐需数据迁移。
      oa/pdm 仍未起服实跑；`bw-contract-m3` 仍卡 e签宝凭据。
    - **未做**：oa / pdm / lms / party 四个服务的服务名改动仍未起服实跑（内存只够再起 2–3 个，需分批）；
      `bw-contract-m3` 仍阻塞于 e签宝凭据。

31. **oa/pdm 起服实跑：两条通知链路全绿，根因是「JSON 长 ID 只认 Number」（2026-11-29 夜）**。
    - **背景**：第 30 条遗留「oa/pdm 只做了编译校验」。重建 jar + 镜像（`bluewhale/whale-oa:dev`、
      `whale-pdm:dev`，标签不等于模块名，compose 必须 `--force-recreate`）后起 `bw-oa`(9004)/`bw-pdm`(9003)，
      连同 `gateway`/`job`/`message`/`workflow`/`auth`/`file`/`nacos`/`redis`/`rabbitmq` 共 11 个容器 healthy。
    - **服务名口径**：`whale-services/*` 用 `whale-service-*`（auth/message/workflow/file），
      `whale-apps/*` 用 `whale-<app>`（oa/pdm/crm…），网关 `gateway-routes-fallback.yaml` 的 `lb://` 与之一致；
      双侧日志已确认 `whale-service-auth` 的 `/user/v1/internal/directory`、`whale-service-workflow` 的
      `/internal/instance/**` 均命中。
    - **缺陷 C（租户不传播）**：审批通知跑在 `oaNotificationExecutor` 池（`@Async` +
      `@TransactionalEventListener(AFTER_COMMIT)`），`TenantContext` 是普通 ThreadLocal 不传子线程，
      线程里没租户 → 目录接口回「缺少租户上下文」→ 通知全部静默跳过。修法：执行器挂
      `TenantContextTaskDecorator`（pdm/pm 早就挂了，OA 漏了）。修后 SQL 里可见 `tenant_id = 1`。
    - **缺陷 D（真根因：长 ID 只认 Number）**：租户修好后仍然一句
      `WARN 审批人账号未匹配到用户: account=qa_admin`，通知依旧不发。容器内直调目录接口正常返回
      `{"id":"900000101","username":"qa_admin"}`——**`id` 是 JSON 字符串**（平台「Long 一律字符串」口径），
      而 `UserDirectoryGatewayImpl.parse()` 只收 `Number.class::isInstance`，字符串形态被
      `filter` 静默丢弃 → `Optional.empty()` → 该接收人直接跳过。修法：Number/String 双接。
    - **同类缺陷（门禁扫出来的另外 3 处）**：`whale-oa` 的 `DriveDeptGatewayImpl`（部门树 `deptId`，
      同样 `filter(Number.class::isInstance)`，会让组织架构对不上）、`whale-lms` 的 `LeaveGatewayImpl`
      （`applicantId` 恒为 null）、`whale-pdm` 的 `PdmIntErpClientImpl`（ERP 物料/仓库 `id` 恒为 null）。
      已全部改为宽松解析。
    - **缺陷 E（OA 模板缺失）**：`msg_template` 里 5 个 OA 场景（TODO/RESULT/CC/URGE/TRIP_REPORT_REMINDER）
      一个都没种，发送入口对 `templateCode` 硬必填 → 404「消息模板不存在」→ 只 WARN。修法：message
      `V13__oa_notify_templates.sql`（中英各一份、幂等）+ `init.sql` 双写；原两个手工脚本
      `migration-5.86-oa-m0-notify.sql` 里的 `OA_LEAVE_BALANCE` 是死码、且漏了差旅报告提醒，已合并修正。
    - **防御：新增门禁** `scripts/check-json-id-parsing.py`（CI 作业 27 → 28）：扫 `whale-backend` 主代码，
      命中「`get("id"/"xxxId"/FIELD_ID")` 后跟 `instanceof Number` 且 ±3 行无 String 分支」与
      「`.filter(Number.class::isInstance)`」即 FAIL；**扫描对象为 0 时 rc=2**。负向验证三条：
      把 `UserDirectoryGatewayImpl` 回拷成旧写法 → rc=1 并点名行号；扫描根指空目录 → rc=2；
      非 id 字段的 `instanceof Number`（`Sample.java`）→ 不误报。
    - **防御：新增链路脚本** `scripts/oa-pdm-chain-smoke.py`（OA 7 条 + PDM 13 条断言）：
      OA 走「登记审批实例 → workflow 内网起流程 → 绑定 → 轮询 message 记录落 `SENT`」，顺带断言
      模板编码与正文变量替换（`申请人/审批事项/当前节点/处理入口` 全部渲染）；
      PDM 走「ECR 建/提/批 → ECO 建/评估/加任务/提/批 → 通知单发布 → `pdm_chg_notify_log` 落 `SUCCESS`」。
      实测 **20/20 PASS**，`docker logs bw-oa` 近 8 分钟 0 条「未匹配」。
    - **坑（脚本侧）**：OA 审批实例登记按 `(businessType, businessId)` 幂等，固定 `businessId` 会拿到
      上一轮已绑定的旧实例（回「审批实例已绑定其他流程实例」），每次跑必须换业务ID；
      PDM 的 ECR 提交要求 `impactObjects` 非空、ECO 提交前必须先 `assess` 且至少 1 条变更任务。
    - **未做**：`scripts/oa-pdm-chain-smoke.py` 未接 `chain-smoke.yml`——它除了网关还要直连 workflow
      `18083`（内网令牌 + `X-Tenant-Id`），CI runner 上不可达；接进去只会得到一条永远 SKIP 的假绿，
      故保持本机手工跑。`bw-contract-m3` 仍卡 e签宝凭据；B2 国产库已于 2026-12-02 用本机 KingbaseES 完成实机验证（见 §二 B2）。

32. **`qa_admin` 从「每个环境手工建号」收敛为启动期供给（2026-12-13）**。
    起因：`deploy/backend/.env` 的 `QA_ADMIN_*` 是 6 个冒烟脚本的唯一凭据，但 auth 迁移里
    从来没有 `INSERT INTO sys_user`——每个新环境都要手工建一次，否则全部脚本 401，而 401
    看起来像「口令错了」。**不做成 Flyway 种子**：迁移脚本跨环境共享（含私有化交付），
    已知口令入库等于留后门。落地：auth 启动期 `QaAccountInitializer`（开关
    `WHALE_QA_ACCOUNT_ENABLED`、默认 false、`prod` profile 恒跳过、失败只告警不阻断启动）
    + `QaAccountProvisioner`（`JdbcTemplate`，与 Python 脚本同口径：id 段 900000101、按
    `role_code` 解析角色与租户、BCrypt、三张表、口令一致时零写入）。
    **compose 必须显式传变量**：`x-common` 没有 `env_file`，`QA_ADMIN_*` 只在宿主机 shell，
    漏传就永远不触发（静默无效果）。验证：新增 8 例单测（开关默认关闭 / prod 跳过 / 缺口令
    跳过 / 建号 / 幂等零写入 / 角色缺失失败关闭 / 失败不外抛），auth starter 构建 + checkstyle 全绿。

33. **12-13 CI 三处存量红灯与王城性能门禁四项红（2026-12-09～12-13）**。
    真因都不是「功能缺陷」：prettier 在 main 上长期红（前端 26 应用并行，没人跑）；
    城池布局门禁要求所有节点在城内，把 12-09 新增的南郊农庄（SCENERY + `outer-city`）判红；
    whale-bi 未登记子应用语言白名单＝不在扫描范围，页面写死中文也全绿；王城三条帧率断言
    用「1.5s 推进 >10 帧」判主循环停滞，软渲染下分不清「慢」与「停」。
    修法：机械 `prettier --write` 拆独立 style 提交；门禁改「非 REGION 默认须城内，
    SCENERY 且 parentKey ∈ {outer-city} 豁免」+ 负向验证；whale-bi 643 键完整迁移；
    帧率改「等推进 12 帧、最多 40s」的帧数预算（不放宽阈值）。
    性能门禁四项红由 `043c0461f` 收口（树冠树干降面 748k→640k、门线并回 `performance-budget.json`
    单一真源 700k、流水线样板 `dianji-pavilion*` 移出运行时期望清单）。
    证据：HEAD `663cd5a3e` 触发的 5 个 workflow 全 success；`world-perf-gate` 真机
    438 DC / 649,963 tri / 37.0fps。

34. **GitHub 镜像漏推 + Docker 构建 Maven 429（2026-12-13）**。
    `origin`=Gitee、CI 跑在 `github` 远端，两笔提交只推 Gitee → GitHub 端 0 条 run（不是绿，是没跑）；
    补推后 `Backend CI` success、`Docker Build & Deploy` 的 `whale-bi` 失败，真因是 34 个镜像并行
    各自拉 Maven Central 触发 `429 Too Many Requests`（`maven-checkstyle-plugin` pom 解析失败），
    与代码无关，rerun 后 34 job 全 success。加固：backend 矩阵 `max-parallel: 8`、
    `sample/Dockerfile` 重试 3→5 次且退避改指数 20/40/80/120 封顶；用假 mvn 双向仿真实测
    （两次 429 后成功 rc=0 / 全程 429 五次后 rc=1）。

35. **`qa_admin` 的容器口径补齐验证 + Nacos 本地启动脚本修复（2026-12-13）**。
    上一轮只验离线 jar，本轮按真实 compose 复跑：`bluewhale/whale-auth:dev` 重建后
    `--force-recreate --no-deps` 起容器 **30s healthy**，日志 `QA 账号 qa_admin 已就绪`；
    建号路径在容器内实测（探针 `qa_seed_probe3` → 3 个动作：建用户 id=900000102 / 绑 super_admin /
    登记租户，二次启动零动作），`POST /auth/v1/login` 返回 200 + accessToken + `roles=['super_admin']`。
    顺带修 `scripts/dev/start-nacos.ps1`：原在 PS 5.1 下因 `java -XshowSettings` 写 stderr 而 EAP=Stop
    必抛 NativeCommandError；并钉死「Nacos 只准用该脚本起」——手搓 java 命令行会漏
    `--spring.config.additional-location` / `--add-opens` / identity / `nacos.deployment.type=merged`
    四个参数，最后一个的症状是注册报 `302 RequestHandler Not Found`，极易误判成 client/server 版本不匹配。

36. **702 个权限码从未入库，OA/PDM 链路冒烟 403（2026-12-13）**。
    现象是 `HTTP 200` + `{"code":403,"message":"无权限"}`（服务侧 `RequirePermissionInterceptor`，
    不是网关）。真因：超管的权限等于 `listAllCodes()`（库里已存在的码），而代码里
    `@RequirePermission` 要求 812 个码、Flyway 只登记 123 个——**没入库的码超管也拿不到**；
    网关注入的权限码头非空又让拦截器的 `super_admin` 分支永不生效（配合既定的「超管退役」策略）。
    库里看似有 212 个，其中 89 个来自 `migration-5.x-*.sql` 手工脚本，私有化交付后会消失。
    定性为回归：11-29 那次「20/20 绿」时这些创建接口还没有权限注解，注解是后加的、种子没跟着加。
    修法：`V67__permission_seed_coverage.sql` 补 701 条种子（名称取 javadoc 首句、路径/方法取真实映射，
    **执行期取号 `MAX(id)+ROW_NUMBER()`** 避免撞主键——仓库既有「撞号即整条跳过」写法正是本类缺陷病根）；
    新增门禁 `scripts/security/gen-perm-seeds.py --check`（真源只认 Flyway V 脚本，不连库），
    四类负向验证通过（正常 0／源码空 1／真源空 1／植入假码 1），已接 CI `permission-seed-coverage`。
    验证：库内权限码 212→807、V67 success、**链路冒烟 20/20**。

37. **BI 嵌入 `frame-ancestors` 静态 `*` 不随分享域名白名单收紧；3D 联机未在 Nginx/真实网关下验过 WS 升级（2026-12-19）**。
    ① `whale-bi` 新增领域工具 `BiFrameAncestors.policyOf(whitelist)`（恒含 `'self'`，域名按
    `http(s)://<domain>:*` 展开、支持 `*.` 通配，非法条目丢弃防头注入，空名单 `'self'`）与
    `BiOpenService.embedFrameAncestors(shareCode)`（分享缺失/停用/过期/匿名且白名单空 → `'none'` 失败关闭）；
    新端点 `GET /bi/open/v1/embed/frame-ancestors` 从 `X-Bi-Original-Uri`（或 `?code=`）解析分享码，
    返回 `X-Bi-Frame-Ancestors` 响应头；资源治理失败关闭同步新增
    `V88__bi_embed_frame_ancestors_resource.sql`（`WHITELIST/INTERNAL`，v2 清单格式，`MAX(id)+ROW_NUMBER()` 取号；
    初版单列 `SELECT base.max_id + 1` 不被 `perm_scan` 识别 → 门禁报 2 项 FAIL，改写后通过）。
    Nginx `micro-frontend.conf`：内部子请求 `/_bi_embed_frame_ancestors` 把 `$request_uri` 以 `X-Bi-Original-Uri`
    透传给网关；`/bi/embed` location 用 `auth_request` + `auth_request_set $upstream_http_x_bi_frame_ancestors`
    取回，经 `map` 空值映射 `'none'` 后 `add_header Content-Security-Policy "frame-ancestors $bi_frame_ancestors" always`；
    因 `add_header` 不继承，显式重写 HSTS/nosniff/`Referrer-Policy: strict-origin`，**故意不发 `X-Frame-Options`**。
    验证：空库 Flyway V1→V88 通过（88 migrations，V88 行 id=2570 落库）；动态头实测——合法分享 →
    `'self' http://127.0.0.1:* https://127.0.0.1:* http://localhost:* https://localhost:*`、未知分享/停用/过期 → `'none'`、
    白名单改 `*.example.com` 即时生效、撤销即时变 `'none'`（库内已复原）；`bi-embed-chain-smoke.py` 16/16；
    `bi-embed-360.mjs` 8/8（场景 3 已适配：evil.localhost 被 CSP 直接拦截、嵌入页不加载，断言「frame 未出现 + 无图表数据」）；
    `BiFrameAncestorsTest` 4/4、whale-bi 154/154；`check-resource-coverage.py` 全绿（2571 端点 / 2570 种子 / 2568 校验）。
    ② 3D 联机（R3）：`micro-frontend.conf` 增加 `location ~ ^/im/(?:ws|world)(?=/|$)` 透传 `Upgrade`/`Connection` 到网关；
    顺带修复 `scripts/dev/build-service-images.sh` 取 jar 改 `ls -t`（原字典序 `head -1` 取到改名前的旧 `whale-im.jar`，
    镜像内 `spring.application.name=whale-im`，网关 `lb:ws://whale-service-im` 无实例，WS 握手超时）；发布 Nacos 网关路由制品；
    `world-ws.mjs` 直连 `ws://127.0.0.1:8080` 与经 Nginx `wss://app.localhost` 各 14/14 PASS（连前清空残留 `whale:im:ticket:*`）。
    注：Windows 不解析 `*.localhost`，本机验证用 `curl --resolve` / Node `--require dns_patch.js`。

38. **总账 D4/D5 两条「已知未修」实为已修复未回填（2026-12-19）**。
    D4「幽灵在线」由 `e7cff3f2e`（2026-12-08）修复：`WsSessionRegistry.unregister` 摘除最后连接时调用
    `presenceService.offline(userId)`，推送失败与 `afterConnectionClosed` 两条路径统一经该方法（已摘除后再回调为幂等空操作）；
    D5 回执日志误导由 `7fafaaadf`（2026-12-07）修复：`receiptClient.reportDelivered` 已移出投递 try，独立 catch
    记「送达回执上报失败（消息已投递）」。两处均在 HEAD 中且有单测守卫
    （`WsSessionRegistryTest` 8/8、`ImNotifyServiceTest` 7/7，2026-12-19 离线复跑通过），仅总账 §三 未随修复回填。

39. **文档一致性门禁因构建残留目录假红（2026-12-19）**。
    现象：`scripts/check-doc-consistency.ps1` 报 3 项 `service-catalog.md 缺少 target / whale-map 的主表行`。
    真因：`whale-apps/target`、`whale-services/target`（12-15 mvn 误在父目录运行留下的 checkstyle 输出）与改名后
    遗留的纯 `target/` 目录 `whale-services/whale-map`（303 个类/配置全在 target 下，零跟踪文件）被当成服务模块。
    修法：清理三处残留目录；门禁枚举收紧为「含 `pom.xml` 的目录」。验证：清理后 `DOC-CONSISTENCY-PASS`（rc=0）；
    负向临时新增无目录行的 `zz-doc-gate-probe/pom.xml` 模块 → `FAIL（1 项）` rc=1，移除后恢复 PASS。

40. **并发报工压测脚本两处缺陷：报工路径缺 `/v1`、前置容量按最大档而非各档之和（2026-12-19）**。
    首跑 `scripts/perf/report-concurrent.ps1` 0/520 全失败（业务码 404「资源不存在」）：MES 报工控制器为
    `@RequestMapping(path="/mes/v{version}/execution", version="1")`，脚本却调 `/mes/execution/report`
    （`api_log` 显示 404 请求 URI 为 `/mes/execution/report`，成功请求为 `/mes/v1/execution/report`）。
    改路径后重跑，500 件任务出现 22 个失败：前置校验 `required = max(levels)×20 = 400` 算错，
    三档实际共 `(1+5+20)×20 = 520` 次报工，任务容量耗尽（2 件预探测 + 498 次报工 = 500 触顶）。
    修法：脚本路径改 `/mes/v1/execution/report`、前置改为 `sum(levels)×RunsPerWorker×qty`（=520），
    并新增 `scripts/perf/prepare-report-task.ps1`（`bw-chain-2` 会把任务跑成 COMPLETED，不能留给压测）。
    验证：新建 700 件已派工任务重跑 → 并发 1/5/20 = 20/100/400 全成功、**0 失败**（520/520；
    库内 `mes_ex_production_report` 520 行 / 累计 520 件），P50/P95/P99 = 49.0/63.5/142.8、73.8/166.3/334.4、
    423.5/739.5/915.1 ms；基线已回填 `docs/ops/m1-perf-baseline.md`（修复前旧表保留对照），
    临时创建 `bluewhale_erp` / `bluewhale_mes` 空库（Flyway ERP 68 / MES 12 迁移）并重建 erp/mes 镜像。

41. **视频子应用逐页点检：详情页雪花 ID 丢精度、计数运算 NaN（2026-12-20）**。
    现象：11 个详情页入口全部报「内容不存在 / 视频不存在 / 系列不存在 / 电影不存在 / 片单不存在」；
    抓包见 `/video/v1/shorts/2134253179261898754` 实际发出 `/video/v1/shorts/2134253179261898800`。
    真因：后端雪花 ID 超出 JS 安全整数（2^53-1）以字符串返回，而 5 个详情页都写了 `Number(params.id)`
    （同类写法已在 2026-12-20 全站排查收口，见 §八第 42 条）。修法：`api/video.ts` 新增 `EntityId` 与
    `parseEntityId()`（纯数字且非 0 才原样返回字符串），ID 入参类型统一改 `EntityId`，5 个详情页改用
    `parseEntityId(params.id)`；组件 `ContentPlayer`/`ContentComments` 的 contentId 同改。
    同时修掉点赞/收藏计数运算：后端 `likeCount` 等计数同样是字符串，`"1" + (-1)` → `Math.max(NaN, 0)`，
    取消点赞后按钮变「点赞 0」、再次点赞计数停在 0。`utils/videoDisplay.tsx` 新增 `toCount()`，
    ShortsPage / 三个详情页 / ContentComments 的 6 处加减统一 `toCount()` 归一。
    新增脚本：`scripts/video-ui-seed.py`（内联 3 秒 VP9 WebM——原伪造 mp4 头无法解码会让播放器一直报加载失败）、
    `whale-frontend/e2e/tools/video-ui-check.mjs`（11 页 + 页签/查询/编辑弹窗/评论抽屉/点赞切换还原/表单校验/非法 ID 兜底）。
    验证：逐页点检 **43/43 PASS**（0 页面异常、0 接口失败）；`whale-video` 单测 27/27（新增 `parseEntityId` 12 例 +
    `toCount` 2 例）、lint 0、`tsc --noEmit` 通过；截图见 `.toolchains/tmp/video-ui-shots/`。

42. **雪花 ID 在前端被 Number() 数值化：全站同类排查收口 + 新增门禁（2026-12-20）**。
    第 41 条点检暴露的 `Number(params.id)` 不是视频单点：全前端扫描命中 **13 个应用 30+ 处**，
    同样是「后端 Long 字符串 → JS Number 丢精度 → 详情 404 / 选中错对象 / 计数 NaN」。分四类：
    ① 路由参数：music 歌单/歌曲详情、crm 客户详情、scene 场景编辑、lms 课程/试卷/培训班详情、
    mall 订单/商品详情、doc 空间工作台（`spaceIdParam`/`pageId`）；② 下拉选项：assistant 助手切换、
    portal 建会话、contract 印章/授权/签署、erp 供应商/客户/物料（应收应付、MRP、价目、采购单/申请、销售单）、
    mes 劳动力（班组/排班/交接/工时/技能）、pdm 变更通知、pm 看板拖拽/成员/项目/迭代/附件/关联、twin 通知接收人；
    ③ 表单 ID 数字控件（`InputNumber`）：crm 收款合同号与筛选、lms 题目号/补签学员号、contract 印章保管人/被授权人、
    doc 页面 ACL 用户、pdm 通知目标 tags；④ 其它：lms 判分/作答 questionId、批量指派学员 userIds、
    crm/mall/pdm `getCurrentUserId()` 返回 Number、pm `sprintApi.addItems` 把 itemIds 逐个 Number。
    修法：共享工具 `@bluewhale/whale-common-tools` 新增 `src/entityId.ts`（`EntityId`、`parseEntityId`、
    `toEntityIdString`），所有受影响路由改用 `parseEntityId`；API/DTO/组件/类型声明的 ID 统一改 `EntityId`
    （doc 28 文件 138 处 `*Id: number`）；ID 输入控件改 `Input`；`getCurrentUserId()` 返回原样字符串；
    所有 `Number(...)` 直接拆除，字符串原样透传（Jackson 对 Long 兼容数字字符串）。
    新门禁 `scripts/check-snowflake-number-casts.py`（CI `code-quality.yml` 新增 `snowflake-number-casts`）：
    扫 `platform-apps/*/src` 全部 ts/tsx（去注释/字符串后解析 `Number()/parseInt()` 调用），
    命中「路由参数（useParams 解构名/params.x）」或「参数含 id/ids/*Id/*Ids 标识符或成员」即 FAIL；
    唯一豁免 `whale-world/src/world/`（屏幕 mock 行 id 是 7000+ 小整数）。
    验证：门禁 **PASS**（扫描 1070 文件、useParams 32 文件、Number/parseInt 447 处、0 违规）；
    负向验证：空 root → `rc=1`（未扫描到源码）、在 `SongDetailPage.tsx` 注入 `Number(params.id)` 与
    `Number(item.id)` 两处 → `rc=1` 且两条都列出 → cp 备份回拷后恢复 PASS；14 个应用
    `tsc --noEmit` + `eslint --max-warnings 0` 全绿、`vitest` 全通过（assistant/contract/crm/doc/erp/lms/mall/mes/
    music/pdm/pm/portal/scene/twin）；改动文件 prettier 检查通过（`--end-of-line auto`，不夹带行尾批量重写）。
