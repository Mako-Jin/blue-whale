# 蓝鲸城四级分区与建筑映射（city-zoning）

> 状态：**P0.2 初稿（2026-12-05）**
> 上位决策：[ADR-004](../design/adr/ADR-004-3d-city-gameplay-scope.md)
> 数据源：`whale-frontend/platform-apps/whale-world/src/world/city-layout.json`
> 关联计划：[3D 城池可进入改造计划](../plans/2026-12-04-3d-capital-gameplay-upgrade.md)

## 1. 用途与规则

本清单是「分区—建筑—服务—权限码」的唯一口径。建模、内景配置、入口跳转、权限校验
都以本表为准；新增或调整建筑必须先改本表，再改 `city-layout.json` 与内景配置。

规则：

1. **四级分区**：`royal`（皇城）/ `inner`（内城）/ `outer`（外城）/ `outside`（城外）。
2. **每座建筑只属于一个分区**，且只有一个主服务与一个入口权限码。
3. **权限码**取该建筑落地页的入口权限；唯一例外是数枢殿门户（登录即可，记为 `—`）。
4. **分级**：S / A / B / C / D，定义见改造计划 §3.2；D 级不计入 30 座主建筑。
5. **内景范围**：`必进` / `门厅` / `不进入`，首期必进共 24 座。
6. `nodeKey` 必须与 `city-layout.json` 一致；迁移或改键名需同步本表。
7. 内景配置结构由 `src/world/interior-layout.schema.json` 约束，逐座 JSON 放
   `src/world/interior-layouts/`，用 `pnpm --filter whale-world check:interior` 校验。

## 2. 四级分区

| 分区 | key | 现有建筑 | 定位 |
|---|---|---|---|
| 皇城 | `royal` | 9 中枢殿（+ 典籍阁 / 玉衡阁为 D 级附属） | 平台总控与中枢服务，中轴礼制 |
| 内城 | `inner` | 12 坊 | 十二业务子系统，坊墙 + 主宅 |
| 外城 | `outer` | 9 处 | 工具与内容服务，环城市集与娱乐场馆 |
| 城外 | `outside` | 1 处玩法节点（`nanjiao-farm` 南郊农庄） | 娱乐 / 游戏层：首个游戏类玩法，本地存档，不占业务建筑与权限码 |

## 3. 皇城九中枢殿（9 座，S/A 级）

| # | nodeKey | 名称 | 服务 / 模块 | 入口权限码 | 分级 | 内景范围 | 主题记忆点 |
|---|---|---|---|---|---|---|---|
| 1 | `shushu-hall` | 数枢殿 | 门户 / 总控（PORTAL） | `—`（登录即可） | S | 必进 | 中轴、藻井、前殿后殿、可看广场 |
| 2 | `shumi-hall` | 枢密殿 | AUTH · 权限认证 | `sys:user:list` | A | 必进 | 印信、名册、朱印 |
| 3 | `duzhi-hall` | 度支殿 | PAY · 支付结算 | `sys:pay:list` | A | 必进 | 钱柜、账册、算盘 |
| 4 | `cangshu-hall` | 藏书殿 | FILE · 文件存储 | `sys:file:list` | A | 必进 | 书架、卷轴、函匣 |
| 5 | `shichen-hall` | 时辰殿 | JOB · 定时任务 | `sys:job:list` | A | 必进 | 漏刻、更鼓、日晷 |
| 6 | `zhengshi-hall` | 政事殿 | WORKFLOW · 工作流 | `sys:workflow:instance:list` | A | 必进 | 案牍、批红、印架 |
| 7 | `kaogong-hall` | 考功殿 | FORM · 表单引擎 | `sys:form:list` | A | 必进 | 名册、朱笔、考簿 |
| 8 | `tongzheng-hall` | 通政殿 | MESSAGE · 消息通知 | `sys:message:record:list` | A | 必进 | 信匣、驿铃、传票 |
| 9 | `qiju-hall` | 起居殿 | AUDIT · 审计留痕 | `sys:audit:log:list` | A | 必进 | 史册、灯烛、档架 |

> 数枢殿入口在 `city-layout.json` 中为 `/portal` 且 `permission: null`，属于公开门户；
> 其余 8 殿的入口路径与权限在 Phase 1 接入内景时一并补齐，权限码以本表为准。

## 4. 内城十二坊（12 座，B 级）

| # | nodeKey | 名称 | 服务 / 模块 | 入口权限码 | 分级 | 内景范围 | 主题记忆点 |
|---|---|---|---|---|---|---|---|
| 10 | `hubu-hall` | 户部 | ERP · 企业资源 | `sys:erp:item:list` | B | 必进 | 钱粮库、粮囤、账台 |
| 11 | `gongbu-hall` | 工部 | MES · 智能制造 | `sys:mes:workorder:list` | B | 必进 | 匠作院、工牌、料架 |
| 12 | `libu-hall` | 吏部 | OA · 协同办公 | `sys:oa:leave:list` | B | 必进 | 衙署、公文、签押 |
| 13 | `libu-ritual-hall` | 礼部 | CRM · 客户经营 | `sys:crm:browse` | B | 必进 | 仪典堂、礼器、客册 |
| 14 | `bingbu-hall` | 兵部 | IoT · 物联感知 | `sys:iot:device` | B | 必进 | 武备库、兵器架、令旗 |
| 15 | `hanlin-academy` | 翰林院 | DOC · 文档知识 | `sys:doc:space:list` | B | 必进 | 书院、书案、笔架 |
| 16 | `xingtan-hall` | 杏坛 | LMS · 学习培训 | `sys:lms:browse` | B | 必进 | 学宫、讲席、课册 |
| 17 | `shibosi-hall` | 市舶司 | MALL · 商城交易 | `sys:mall:browse` | B | 必进 | 商号、货架、算盘 |
| 18 | `jiangzuo-bureau` | 将作监 | PDM · 产品数据 | `sys:pdm:bom:list` | B | 必进 | 工坊、图纸、样件 |
| 19 | `yingzao-bureau` | 营造司 | PM · 工程项目 | `sys:pm:item:list` | B | 必进 | 工地、脚手架、图板 |
| 20 | `mengfu-hall` | 盟府 | CONTRACT · 合同印章 | `sys:contract:list` | B | 必进 | 盟誓堂、印信、契书 |
| 21 | `xuanfu-court` | 宣抚院 | PARTY · 党务党建 | `sys:party:browse` | B | 必进 | 衙署、旗幔、誓词 |

## 5. 外城九处（9 座，C 级）

| # | nodeKey | 名称 | 服务 / 模块 | 入口权限码 | 分级 | 内景范围 | 主题记忆点 |
|---|---|---|---|---|---|---|---|
| 22 | `yuefang-stage` | 乐坊 | MUSIC · 音乐工坊 | `sys:music:browse` | C | 必进 | 戏台、琴师、看台 |
| 23 | `yingxi-stage` | 影戏院 | VIDEO · 影像放映 | `sys:video:browse` | C | 必进 | 影幕、灯箱、长凳 |
| 24 | `guanxing-stage` | 观星台 | TWIN · 星象与孪生 | `sys:twin:scene` | C | 必进 | 浑仪、星盘、观星栏 |
| 25 | `qingyi-stage` | 清议堂 | FORUM · 议事公论 | `sys:forum:browse` | C | 门厅 | 茶楼、长案、讲席 |
| 26 | `youyi-stage` | 邮驿 | MAIL · 驿站传书 | `sys:mail:message:list` | C | 门厅 | 驿站、信囊、马桩 |
| 27 | `chuanxin-stage` | 传信司 | IM · 即时传信 | `sys:im:chat` | C | 门厅 | 信匣、飞鸽、铜铃 |
| 28 | `yutu-stage` | 舆图司 | MAP · 舆图与疆界 | `sys:map:fence:query` | C | 门厅 | 地图石、罗盘、界碑 |
| 29 | `zhinang-stage` | 智囊院 | AGENT · 问策与谋士 | `sys:agent:chat` | C | 门厅 | 讲席、卷册、沙盘 |
| 30 | `wenku-stage` | 文库 | ARCHIVE · 归档与销毁 | `sys:archive:item:list` | C | 门厅 | 书车、档架、封条 |

## 6. D 级附属与城外预留

| nodeKey | 名称 | 分区 | 说明 | 处理 |
|---|---|---|---|---|
| `dianji-pavilion` | 典籍阁 | 皇城西 | 皇城配阁，无独立业务入口 | D 级，仅地标，不进入 |
| `yuheng-pavilion` | 玉衡阁 | 皇城东 | 皇城配阁，无独立业务入口 | D 级，仅地标，不进入 |
| （城门楼） | 午门 / 内城门 / 外城门 | 各城墙 | 现有城门结构 | D 级，仅地标 |
| `nanjiao-farm` | 南郊农庄 | `outside` | 城外首个玩法节点：32 块菜畦，本地存档，不占业务建筑与权限码 | 已落地，果树 / 委托可后补 |

## 7. 验收口径（P0.2）

- 主表 30 行，`nodeKey` 唯一，且与 `city-layout.json` 一一对应；
- 每行分区唯一，取值仅为 `royal` / `inner` / `outer` / `outside`；
- 每行服务唯一，权限码非空（数枢殿公开门户除外，记为 `—`）；
- 首期必进 24 座 = 皇城 9 + 内城 12 + 外城 3；外城其余 6 座为门厅，D 级不进入；
- 新增建筑必须先更新本表、`city-layout.json` 与内景配置，再进入建模与验收。
