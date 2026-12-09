# 蓝鲸城 3D「可进入 · 游戏化」验收单（Phase 6 · P6.1）

| 项 | 内容 |
|---|---|
| 日期 | 2026-12-09 |
| 范围 | `whale-frontend/platform-apps/whale-world` 全部 32 座可进入建筑 |
| 依据 | [3D 城池改造计划](../plans/2026-12-04-3d-capital-gameplay-upgrade.md) §3.2 分级标准、§3.4 五条硬标准、Phase 6 |
| 数据源 | `src/world/city-acceptance.ts` 的 `buildAcceptanceMatrix()`（单测 `city-acceptance.test.ts` 10 例钉住） |
| 一句话结论 | 32 座按 S/A/B/C/D 五级逐项对账，**六项零缺项**；穿模与帧率不由单测假装覆盖，分别交给 `world-indoor-tour`（51 项）与 `world-perf-gate`（真机门禁），本次实测均通过。 |

---

## 1. 口径

计划 P6.1 写的是「可进入、3 记忆点、屏风可用、无穿模、FPS、i18n」，六项里只有四项能被单测判定。这张验收单的原则是：**能自动判的自动判，判不了的说清谁判**，不把 e2e 与真机读数抄进单测冒充覆盖。

| 项 | 判据 | 由谁判 |
|---|---|---|
| 可进入 | `HALL_ENTRIES` 里有这座殿的门槛（D 级豁免） | 单测自动 |
| 主题陈设 | `INTERIOR_THEMES[key].props` 件数 ≥ 本级下限 | 单测自动 |
| 记忆点 | 有独立布局则 `memoryPoints ≥ 3`；无布局的 C/D 级不做要求 | 单测自动 |
| 屏风可用 | `SCREEN_HALL` 与布局 `screen.screenId` 指向同一块屏（无布局则只认注册表） | 单测自动 |
| 无穿模 | 逐殿瞬移入殿、落点 y≈400、屏风 rect 与 id 对得上、出殿收尾干净 | `world-indoor-tour`（51 项） |
| FPS | 静止 ≥ 14fps（集显真机），DC / tri 守预算 JSON | `world-perf-gate` |

### 「3 记忆点」不是「3 件陈设」

计划 §3.4 的原话是「每座至少一个主题家具、一个主题纹样/色彩、一个主题声景或光影」；§3.2 又按等级规定了室内标准。两处合起来才是尺子：

| 级 | 建筑 | 陈设下限 | 记忆点文案 | 业务屏风 | 可进入 |
|---|---|---|---|---|---|
| S | 数枢殿 | 3 | 3 | 必须 | 必须 |
| A | 皇城八中枢 | 2 | 3 | 必须 | 必须 |
| B | 内城十二坊 | 1 | 3 | 必须 | 必须 |
| C | 外城九处 | 1 | 不要求（无独立布局） | 必须 | 必须 |
| D | 典籍阁 / 玉衡阁 | 1 | 不要求 | 豁免 | 可选（实际可进） |

一刀切要求所有殿三件陈设，会把外城九处门厅与两座配殿全判红——那不是质量问题，是拿错了尺子。

### 为什么是 32 行而不是 30 行

「30 座」的口径来自 `SCREEN_HALL`（有业务屏风的 30 座）。典籍阁与玉衡阁可进、有主题、有陈设，只是 D 级无业务屏风。只列 30 行会让人误以为城里只有 30 座建筑，所以矩阵按 `city-layout.json` 的 32 座 `BUILDING` 出，缺屏风的两座显式标成 D 级豁免。

---

## 2. 验收矩阵

| 建筑 | 分区 | 级 | 可进入 | 陈设 | 记忆点 | 业务屏风 | 独立布局 | i18n | 穿模 | FPS | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 数枢殿 `shushu-hall` | royal | S | ✅ | 3 | 3 | shushu | 4 间 | ✅ | e2e | gate | 通过 |
| 典籍阁 `dianji-pavilion` | royal | D | ✅ | 2 | 2 | 豁免（D 级） | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 玉衡阁 `yuheng-pavilion` | royal | D | ✅ | 1 | 1 | 豁免（D 级） | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 户部 `hubu-hall` | inner | B | ✅ | 2 | 3 | hubu-erp | 4 间 | ✅ | e2e | gate | 通过 |
| 工部 `gongbu-hall` | inner | B | ✅ | 2 | 3 | gongbu | 4 间 | ✅ | e2e | gate | 通过 |
| 吏部 `libu-hall` | inner | B | ✅ | 1 | 3 | libu | 4 间 | ✅ | e2e | gate | 通过 |
| 礼部 `libu-ritual-hall` | inner | B | ✅ | 1 | 3 | libu-ritual | 4 间 | ✅ | e2e | gate | 通过 |
| 兵部 `bingbu-hall` | inner | B | ✅ | 1 | 3 | bingbu | 4 间 | ✅ | e2e | gate | 通过 |
| 翰林院 `hanlin-academy` | inner | B | ✅ | 2 | 3 | hanlin | 4 间 | ✅ | e2e | gate | 通过 |
| 杏坛 `xingtan-hall` | inner | B | ✅ | 2 | 3 | xingtan | 4 间 | ✅ | e2e | gate | 通过 |
| 市舶司 `shibosi-hall` | inner | B | ✅ | 1 | 3 | shibo | 4 间 | ✅ | e2e | gate | 通过 |
| 将作监 `jiangzuo-bureau` | inner | B | ✅ | 1 | 3 | jiangzuo | 4 间 | ✅ | e2e | gate | 通过 |
| 营造司 `yingzao-bureau` | inner | B | ✅ | 1 | 3 | yingzao | 4 间 | ✅ | e2e | gate | 通过 |
| 盟府 `mengfu-hall` | inner | B | ✅ | 1 | 3 | mengfu | 4 间 | ✅ | e2e | gate | 通过 |
| 宣抚院 `xuanfu-court` | inner | B | ✅ | 1 | 3 | xuanfu | 4 间 | ✅ | e2e | gate | 通过 |
| 枢密殿 `shumi-hall` | royal | A | ✅ | 3 | 3 | shumi | 4 间 | ✅ | e2e | gate | 通过 |
| 度支殿 `duzhi-hall` | royal | A | ✅ | 3 | 3 | duzhi | 4 间 | ✅ | e2e | gate | 通过 |
| 藏书殿 `cangshu-hall` | royal | A | ✅ | 3 | 3 | cangshu | 4 间 | ✅ | e2e | gate | 通过 |
| 时辰殿 `shichen-hall` | royal | A | ✅ | 3 | 3 | shichen | 4 间 | ✅ | e2e | gate | 通过 |
| 政事殿 `zhengshi-hall` | royal | A | ✅ | 3 | 3 | zhengshi | 4 间 | ✅ | e2e | gate | 通过 |
| 考功殿 `kaogong-hall` | royal | A | ✅ | 3 | 3 | kaogong | 4 间 | ✅ | e2e | gate | 通过 |
| 通政殿 `tongzheng-hall` | royal | A | ✅ | 3 | 3 | tongzheng | 4 间 | ✅ | e2e | gate | 通过 |
| 起居殿 `qiju-hall` | royal | A | ✅ | 3 | 3 | qiju | 4 间 | ✅ | e2e | gate | 通过 |
| 乐坊 `yuefang-stage` | outer | C | ✅ | 2 | 2 | yuefang | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 影戏院 `yingxi-stage` | outer | C | ✅ | 2 | 2 | yingxi | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 清议堂 `qingyi-stage` | outer | C | ✅ | 2 | 2 | qingyi | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 邮驿 `youyi-stage` | outer | C | ✅ | 1 | 1 | youyi | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 传信司 `chuanxin-stage` | outer | C | ✅ | 2 | 2 | chuanxin | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 舆图司 `yutu-stage` | outer | C | ✅ | 1 | 1 | yutu | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 观星台 `guanxing-stage` | outer | C | ✅ | 1 | 1 | guanxing | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 智囊院 `zhinang-stage` | outer | C | ✅ | 1 | 1 | zhinang | 通用厅壳 | ✅ | e2e | gate | 通过 |
| 文库 `wenku-stage` | outer | C | ✅ | 2 | 2 | wenku | 通用厅壳 | ✅ | e2e | gate | 通过 |

小计：S 1 / A 8 / B 12 / C 9 / D 2；有业务屏风 30 座，D 级豁免 2 座；有独立布局 21 座，走通用厅壳 11 座（外城 9 + 两阁）。

---

## 3. 本次对账揪出的三处漂移（已修）

矩阵第一次跑出来时，户部、市舶司、数枢殿三座的「布局屏风」与运行时注册表指向的不是同一个 id：

| 殿 | 布局 `screen.screenId` | `SCREEN_HALL`（运行时权威） | 处理 |
|---|---|---|---|
| 数枢殿 `shushu-hall` | `portal` | `shushu` | 布局改为 `shushu` |
| 户部 `hubu-hall` | `hubu` | `hubu-erp` | 布局改为 `hubu-erp` |
| 市舶司 `shibosi-hall` | `shibosi` | `shibo` | 布局改为 `shibo` |

运行期没坏，是因为 `screenForHall()` 只读 `SCREEN_HALL`，布局里的 `screen.screenId` 一直只是个"说明"。但正因为运行时不读，它错了三年也没人发现——哪天有人改成按布局建屏，进户部就会拿到一块不存在的屏。现在由 `city-acceptance.test.ts` 的「有独立布局的 21 座屏风与注册表同 id」钉住。

---

## 4. 门禁读数（2026-12-09 本机实测）

| 门禁 | 读数 | 门线 | 结论 |
|---|---|---|---|
| `world-perf-gate` | 438 DC / 649,963 tri / 37.0fps（lvl0 mid，Intel Iris Xe） | DC ≤500、tri ≤700,000、fps ≥14.8 | 通过 |
| `world-perf-gate` 资产证据 | 22 个 GLB 全部上屏，树 / 路灯换装成功 | 逐个留证 | 通过 |
| `world-dc-breakdown` | 420 DC / 649,960 tri，皇城 49 次 / 61 网格，殿匾图集 32 块，匿名容器 0 | 420 ≤620、tri ≤700,000、匿名 ≤0 | 11/11 通过 |
| `world-indoor-tour` | 44 门槛目录、逐殿落点与屏风、换殿三轮显存零增长 | 51 项 | 通过（第二次复跑；首次收尾断言偶发红，见 §6） |
| `world-first-screen` | **热启** interactive 1.67 / 1.79 / 1.84 / 1.88 / 2.08s（中位 1.88s）；**冷启** 4.29 / 4.40 / 4.61s | 热启中位 ≤3,000ms | 热启通过；冷启超线 1.5 倍（首访着色器编译，见 §6） |

两处 DC 读数差 18 次（438 / 420）不是矛盾：`perf-gate` 采的是出生点静置 26 秒后的**用户实际画质**（含 autoTune 收敛过程），`dc-breakdown` 采的是相机视锥剔除后的**归因快照**，机位与采样时刻不同。

---

## 5. 怎么刷新这张单

矩阵不是手抄的：

```bash
cd whale-frontend/platform-apps/whale-world
PRINT_ACCEPTANCE=1 pnpm test city-acceptance     # 打印整张表
pnpm test city-acceptance                        # 零缺项断言（缺哪座缺什么直接报）
```

改了殿、加了布局、换了屏风绑定，先跑后者；红了再按下一条打印，把 §2 的表整体替换掉。**不要手工编辑表格**——手抄的验收单第二次改动就过期了。

---

## 6. 已知不稳定项

`world-indoor-tour` 的收尾断言「busy 放开了，人还在殿内」在本次第一次运行时红过一次：户部殿进殿耗时 688.7ms（`fadeMs 659` + `workMs 29.7`），收尾轮询在遮罩还没收完时就判了「busy 未释放」。同一产物紧接着复跑 51 项全过。软渲染机器上遮罩节拍会抖，这条断言宜改成"等到 busy 落下或超时 1.5s"，而不是固定节拍判一次——记在这里，不与本轮改动混做。

**首屏冷启 4.4s 不是回归。** `world-first-screen.mjs` 每批的 run 1 都是新起的浏览器进程，驱动着色器缓存为空，首次 `interactive` 要等整批程序编译完（4.29–4.61s）；同进程后续 run 走缓存，落到 1.67–2.08s。同一份产物、同一台机器，差 2.5 倍只取决于缓存热不热。所以拿单次读数说「首屏 4.4s 超线」或「1.8s 达标」都不成立——必须成对看。要压冷启，方向是首屏只编译出生点实际用到的程序（当前 `assets` 里 22 个 GLB 的材质全在首帧建），不是继续减资产体量。

---

## 7. 与计划的对账

| 编号 | 任务 | 本次状态 |
|---|---|---|
| P6.1 | 每建筑验收清单 | ✅ 32 座 × 六项自动化，零缺项；本文件为验收单 |
| P6.2 | e2e 扩展 | ✅ `world-indoor-tour` 51 项覆盖 44 门槛（30 座殿 + 12 坊东厢房 + 2 配殿），本次复跑通过 |
| P6.3 | 性能门禁 | ✅ 真机 `world-perf-gate` 全绿（438 DC / 650k tri / 37fps），`world-dc-breakdown` 11/11 |
| P6.4 | 文档更新 | ✅ 计划状态、本验收单、devlog 同日回填；总纲与分区说明见同日文档提交 |
