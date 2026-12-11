# 视觉主题双线：2D「深空指挥舱」+ 3D「城池进化」场景主题

| 项 | 内容 |
|---|---|
| 状态 | **2D P1/P2 已落地；3D N0→N3f 已落地（2026-12-11，含 city.ts 拆分、技术债门禁转绿）；浏览器观感待补采** |
| 日期 | 2026-12-11 |
| 输入 | 参考实现 `ai_qc_platform`（截图 + `web/styles.css` 实测） |
| 评审对象 | `shared-packages/whale-common-theme`、`platform-apps/whale-world` |
| 关联 | [三维王城总纲 v2](2026-11-19-3d-capital-master-plan.md)、[3D 城池游戏化改造](2026-12-04-3d-capital-gameplay-upgrade.md)、[ADR-002 2D 优先 3D 可选](../design/adr/ADR-002-scene-2d-first-3d-optional.md) |

---

## 0. 结论先行（回答两个问题）

### 0.1 「给蓝鲸也来一套这种主题」——能做，但要分两层

参考样式不是"一套配色"，而是**配色 + 表面语言**两件事：

| 层 | 内容 | 蓝鲸现状 | 结论 |
|---|---|---|---|
| A 配色层 | 深底 + 青蓝强调 + 冷灰文本 | 主题包已有 7 套、9 个色变量，29 个应用共用 | **加 1 套 `ABYSS_CYBER` 即可全局生效**，成本 S |
| B 表面层 | 42px 网格底纹、等宽小标签、1px 描边层级、辉光/扫描线、三栏工作台 | 主题包只有 9 个颜色变量，没有表面 token | **必须新增「风格包」概念**，否则只能"换色"，出不来截图里的指挥舱质感，成本 M |

只做 A 会得到"蓝鲸变青色"，不是"指挥舱"。建议 A 先落（立刻可见），B 做成 **opt-in 风格包**（先给 whale-ops / admin / 平台工作台），不全局铺开，避免 29 个业务应用密度被打乱。

### 0.2 「3D 除古城主题，能不能切到未来科幻」——能切，但三种"切"的成本差一个数量级

| 方案 | 含义 | 改动面 | 结论 |
|---|---|---|---|
| A 整城未来科幻 | 28 个古建 GLB（5.8MB）全部换成未来城资产，布局/碰撞/动画重做 | 资产级 | 技术可行，但等于重建一座城，且丢掉"中华文化"识别度。**不推荐作为主题，另立项"平行世界"** |
| B 赛博古城（皮肤级） | 同一座城：材质表 + 天空/雾 + 后处理调色 + 地面网格 + HUD/屏风换肤，**不改几何、不换模型** | 1 个新模块 + 4 处接线 + CSS | **推荐，先做这个**。古建轮廓 + 霓虹边光 = 赛博古城，视觉自洽 |
| C 城池进化（叙事级） | B + 城印/等级驱动的「古韵 → 霓虹 → 星河」三纪切换，把换肤变成玩法进度 | B + 玩法接线 | **推荐的最终产品形态**；星河纪涉及资产，单独排期 |

一句话：**不做"一键变成未来都市"；做"同一座城的三纪进化"，先把霓虹纪做出来。**

---

## 1. 参考样式拆解（`ai_qc_platform/web/styles.css` 实测）

| 维度 | 取值 |
|---|---|
| 底色/面板 | `#050912` / `#0b1424` / `#0f1b30` |
| 描边 | `#1c2f4b` / `#25456b`（两级） |
| 文本 | `#dce9ff` / 弱化 `#7d96b8` |
| 强调 | 青 `#22d3ee`、蓝 `#5b8cff`、绿 `#2ee6a8`、红 `#ff5c78`、琥珀 `#ffc46b` |
| 字体 | 正文 14px 无衬线；标签 9–10px **等宽** + `letter-spacing .16em` + 大写 |
| 底纹 | 42px 网格，`radial-gradient` 遮罩到中心，透明度 3.5% |
| 版式 | `250px / 1fr / 318px` 三栏，56px 顶栏，卡片 2–12px 小圆角 |
| 装饰 | 菱形品牌标、状态 chip、管道点、进度轨、辉光 `box-shadow`、左竖线引用块 |

**关键判断**：这套视觉的辨识度 70% 来自"网格 + 等宽小标签 + 1px 冷色描边 + 辉光"，而不是主色。只加一个青色主题不会产生同样观感。

---

## 2. 蓝鲸现状盘点（证据）

### 2.1 2D 主题包（集中度极高，改一处全局生效）

| 事实 | 位置 |
|---|---|
| 主题 ID 联合类型（7 套） | [types.ts](../../whale-frontend/shared-packages/whale-common-theme/src/types.ts#L4-L11) |
| 9 色 × 明暗两套 | [palettes.ts](../../whale-frontend/shared-packages/whale-common-theme/src/palettes.ts#L8-L197) |
| 注入 `--color-*` / `--bw-*` 与 `data-theme-*` | [core.ts](../../whale-frontend/shared-packages/whale-common-theme/src/core.ts#L88-L124) |
| antd token 映射（success/warning/error 写死） | [antd-config.ts](../../whale-frontend/shared-packages/whale-common-theme/src/antd-config.ts#L19-L62)、[tokens.ts](../../whale-frontend/shared-packages/whale-common-theme/src/tokens.ts#L9-L20) |
| 切换组件挂载点（仅 2 处） | [AdminLayout.tsx](../../whale-frontend/admin/src/layouts/AdminLayout.tsx#L175)、[MainLayout.tsx](../../whale-frontend/platform-apps/whale-platform/src/layouts/MainLayout.tsx#L237) |
| 依赖主题包的应用 | 29 个 `platform-apps` + `admin` / `ops` / `whale-ui` 的 `package.json` |

结论：加主题只需改 `types.ts` + `palettes.ts`（+ 名称），所有应用自动出现在下拉里；但**表面语言无处可放**，必须扩结构。

### 2.2 3D 城（可换肤的抓手已经存在）

| 事实 | 位置 |
|---|---|
| 20 种材质集中一处，贴图只做 ±8% 调制、不承担颜色 | [city-materials.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-materials.ts#L106-L174) |
| 材质表只在这里建一次 | [city.ts](../../whale-frontend/platform-apps/whale-world/src/world/city.ts#L546-L570) |
| 天空为 shader，昼夜只改 uniform | [env-sky.ts](../../whale-frontend/platform-apps/whale-world/src/world/env-sky.ts#L194-L250) |
| 六色天空 / 灯笼 / 季候色为常量 | [climate.ts](../../whale-frontend/platform-apps/whale-world/src/world/climate.ts#L25-L42) |
| 后处理已支持暗部/高光染色、泛光、暗角 | [postfx.ts](../../whale-frontend/platform-apps/whale-world/src/world/postfx.ts#L100-L171) |
| 静态合批**保留材质对象**（改色即时生效） | [static-batch.ts](../../whale-frontend/platform-apps/whale-world/src/world/static-batch.ts#L74-L82) |
| 地面是顶点色（不是贴图） | [city-ground.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-ground.ts#L32-L70) |
| 匾额绘制函数已参数化背景/前景色 | [textures.ts](../../whale-frontend/platform-apps/whale-world/src/world/textures.ts#L587-L620) |
| HUD 固定金/纸色 | [index.css](../../whale-frontend/platform-apps/whale-world/src/index.css#L3-L17) |

**实测规模（本次扫描）**：

- `src/world/*.ts` 共 **523 处** `0xRRGGBB` 硬编码，分布在 **343 个文件**；最集中的是非测试文件 `interior-shell.ts`（27）、`interior-schema.ts`（23）、`climate.ts`（23）、`city-materials.ts`（21）。
- `public/assets/models` 共 **28 个 GLB / 5.8MB**，全部是古建（殿、门楼、城墙），最大 `main-hall.glb` 355KB。
- 屏风 31 块，是真实 DOM 业务页（[city-screens.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-screens.ts#L1-L10)），**会自动继承 2D 主题**——这是 2D 风格包与 3D 换肤的天然协同点。
- 技术债门禁：`city.ts` 上限 2454 行（[world-debt-baseline.json](../../scripts/world-debt-baseline.json)），新模块必须 < 2000 行。

---

## 3. 2D 方案：`ABYSS_CYBER` 配色 + `console` 风格包

### 3.1 P1 配色层（规模 S）

新增一套主题，数值直接对齐参考实现：

| 变量 | dark | light（兜底） |
|---|---|---|
| primary | `#22D3EE` | `#0E7490` |
| secondary | `#5B8CFF` | `#2563EB` |
| accent | `#2EE6A8` | `#0F766E` |
| neutralDark | `#DCE9FF` | `#0B1B26` |
| neutralLight | `#0B1424` | `#E6F2F7` |
| background | `#050912` | `#F2F7FA` |
| cardBackground | `#0B1424` | `#FFFFFF` |
| text | `#DCE9FF` | `#0B1B26` |
| border | `#1C2F4B` | `#C7DBE6` |

改动点：

1. `types.ts`：`ThemeId` 增加 `ABYSS_CYBER`。
2. `palettes.ts`：增加配置 + 中英文名（「深空指挥舱」/“Abyss Console”）。
3. `types.ts` + `core.ts`：`ThemeConfig` 增加可选 `preferredMode?: ThemeMode`；`setTheme` 在用户未手动改过模式时自动切到 `dark`（这套主题的亮色只是兜底，不是主形态）。
4. `antd-config.ts`：`ThemePalette` 增加可选 `success/warning/error`，缺省回退现有 `tokens` 常量——否则青蓝底上仍是 AntD 原味绿黄红，一眼假。
5. 新增单测：9 变量齐全、文本/背景对比度 ≥ 4.5:1、名称双语。

**验收**：平台顶栏下拉出现「深空指挥舱」，选中后 29 个应用同步变色（同源 `theme_preference` + BroadcastChannel），明暗切换仍可用。

### 3.2 P2 风格包（规模 M，opt-in）

在主题包内新增 `stylePack: 'ink' | 'console'`（默认 `ink` = 现状），落 CSS 变量 + 表面样式，写入 `<html data-theme-style>`：

```css
/* styles/console.css（节选，变量名与现有 --color-* 并列，不覆盖） */
:root[data-theme-style='console'] {
  --color-border-strong: #25456b;
  --color-text-muted: #7d96b8;
  --color-glow: rgb(34 211 238 / 28%);
  --font-mono-label: 'JetBrains Mono', Consolas, monospace;
  --surface-grid: 42px;
  --panel-blur: 7px;
}
```

落地内容：

1. **网格底纹**只作用于 `.console-surface`（卡片/工作台容器），**不做全局 `body::before`**——避免污染打印、导出与低端机合成。
2. **标签体系统一**：新增 `.console-label`（9–10px、等宽、`.16em` 字距、大写），供统计卡、表头、分组标题复用。
3. **antd 组件皮肤**：Card / Table / Tabs / Input / Modal / Descriptions / Statistic 的描边、hover、表头底色、辉光；只在 `.console-surface` 作用域内。
4. **尊重 `prefers-reduced-motion`**：关闭扫描线与呼吸辉光。
5. 接入顺序：`whale-ops`（监控/日志最贴题）→ `admin` → `whale-platform` 工作台 → `whale-portal`。每个应用一个 prop 开关，不批量铺。

**为什么不一步到位全局**：29 个应用以表单/表格为主，网格底纹 + 辉光在中密度表格里会显著降低可读性；指挥舱语言适合"看板/监控/工作台"，不适合"录单"。

### 3.3 P3 语义色与图表（规模 S，可选）

- 图表色板从主题派生（ECharts/AntV 统一取 `--color-*` + 语义色），避免青色主题里出现 AntD 默认蓝紫。
- 新增一张"主题 × 组件"视觉基线截图，进 CI 截图对比（复用 `.screenshots/`）。

---

## 4. 3D 方案：城池进化（古韵 → 霓虹 → 星河）

### 4.1 为什么皮肤级可行（技术依据）

- 全城材质集中在 `createCityMaterials`，且**静态合批后仍共用同一批材质对象** → 运行时改 `color/emissive/map` 立即全城生效，无需重建场景。
- 天空是 shader + uniform，雾、星、云、日月都在同一处 → 换天空=换一组调色盘，不重编译几何。
- 后处理已暴露 `setTint / setBloom / setVignette` → 冷暖分离、辉光强度可直接由主题驱动。
- 地面是顶点色：霓虹纪不重算顶点色，而是叠一张 1 draw call 的网格平面（可随时移除，零残留）。
- HUD 是普通 CSS，屏风是真实 DOM → 换肤成本低，且 2D 风格包可直接复用到屏风。

### 4.2 三纪设计（同一座城，不换模型）

| 纪 | 定位 | 视觉要点 | 资产需求 |
|---|---|---|---|
| 古韵（现状） | 石木砖瓦、暖金纸色 | 保持不动，作为基准与回退 | 无 |
| **霓虹（赛博古城）** | 古建轮廓 + 未来光语言 | 冷灰蓝石墙、青色边光/灯、绛红礼制色压暗、金色构件提高金属度、地面 24m 网格、星尘天空、青绿高光 + 深蓝暗部 | 无（纯程序化） |
| 星河（未来城） | 城中城：皇城中轴 + 数枢殿先未来化 | 玻璃/合金体块、悬浮构件、全息匾额 | 需新 GLB，单独立项 |

霓虹纪具体调色（可直接实现）：

| 材质键 | 现值 | 霓虹值 | 备注 |
|---|---|---|---|
| wall / wallDark | `0x8b8478` / `0x6f695f` | `0x2b3440` / `0x1d2530` | 冷灰蓝石 |
| stone / ashlar / road | `0xd6cfbd` / `0xb9b09b` / `0x9a9384` | `0x3a4756` / `0x2f3a47` / `0x1a222c` | 压暗、留反光 |
| red / redDark | `0x8f3a2c` / `0x6b2a20` | `0x6e2540` / `0x451a2c` | 礼制红转绛紫，保留文化锚点 |
| gold | `0xc9a13a` | `0xd9b45a`，metalness 0.8 | 提高金属反射 |
| wood / leaf | `0x5d3a25` / `0x3f6b45` | `0x2a2d3a` / `0x1f4a44` | 冷化木作与植被 |
| water | `0x2f5a66` | `0x0d3b4a` + emissive `0x0a2a33` | 夜水自发光 |
| lantern / glow | `0xff5a3c` / `0xff6a3c` | `0x22d3ee` / `0x22d3ee` @0.22 | 灯笼转青，辉光加强 |
| royalRoof / sideRoof | `0x9c7426` / `0x3c6b5a` | emissive 边光 `0x0e3a4a` | 檐口霓虹线 |

天空与调色：

- 日间：天顶 `0x061428`、地平线 `0x0e3a52`；夜间：`0x02040a` / `0x071622`；黄昏：`0x1b1140` / `0x2aa0b8`。
- 云量下调到 0.15、星空 0.6；雾色偏青灰 `0x0a1a24`。
- Grade：暗部染 `0x0a1b3a`、高光染 `0x2ee6a8`、夜间 bloom 0.55、vignette 0.55。

HUD/屏风：

- `--bww-gold` → `--bww-accent`（青），纸色 → `#dce9ff`；数字改等宽。
- 匾额用现成参数 `paintPlaqueTexture(text, bg, fg)` 换 `#0b1424 / #22d3ee`，不用改绘制逻辑。
- 31 块屏风优先继承 2D `console` 风格包；未接入前保持现状（不阻塞）。

### 4.3 技术设计（新增 1 个模块，改造 4 处接线）

新增 `src/world/scene-theme.ts`（预计 < 400 行，远低于 2000 行债务线）：

```ts
export type SceneThemeId = 'classic' | 'neon' | 'stellar';

export interface SceneThemePack {
  id: SceneThemeId;
  /** 材质覆盖：只写差异，未写的键沿用 classic */
  materials: Partial<Record<keyof CityMaterials, MatThemeSpec>>;
  /** 贴图策略：古韵挂砖/石/灰泥；霓虹不挂，避免"古建纹理 + 霓虹"互相打架 */
  maps: 'inherit' | 'none';
  sky: { dayTop; dayBottom; nightTop; nightBottom; duskTop; duskBottom; fog; stars; cloud };
  grade: { shadowTint; highTint; shadowAmount; bloom; vignette };
  groundGrid?: { color: number; cell: number; opacity: number };
  ui: { cssTheme: 'ink' | 'console' };
}
```

接线点（全部为参数化，不破坏既有调用）：

1. `city-materials.ts`：`createCityMaterials(quality, textures, palette = CLASSIC_MATERIALS)`——默认值保证 343 个文件零改动；同时把贴图挂载改为按 `maps` 策略。
2. `city.ts`：建城时读取 `?theme=` 与本地偏好；调用处只多传一个参数。
3. `city-daynight.ts` / `climate.ts`：`computeSky` 接收主题天空盘（常量表导出，默认古韵），保持纯函数与现有单测。
4. `postfx.ts`：无需改接口，用 `setTint/setBloom/setVignette` 施加主题值。
5. 新增 `applySceneTheme()`：0.6s 颜色 lerp + 贴图摘除 + 天空 uniform 渐变 + CSS `data-scene-theme` 切换 + 地面网格增删。**全程不重建世界**。

切换入口与持久化：

- HUD 工具栏新增「城池纪年」按钮（替代不易发现的快捷键），默认键 `Y`；本地 `localStorage['bww.scene-theme']`，与 `bww.view-mode` 同一模式（[view-mode.ts](../../whale-frontend/platform-apps/whale-world/src/world/view-mode.ts#L16-L56)）。
- URL `?theme=neon` 供验收截图与演示，不写偏好。
- 首次进入按 `classic` 渲染，避免"打开就是霓虹"削弱古韵主线。

性能口径：

- 霓虹纪只增加 1 个地面网格 draw call 与少量 emissive；不开新 pass。
- 低画质（`low`）仍允许换色，但跳过网格与额外 bloom——与"低档是少图不是少色"的既有口径一致。
- 门槛：`scene-budget` / `performance-budget` 测试不回归；首屏与巡城帧率按现有集显基线验收。

### 4.4 分阶段任务

| 阶段 | 内容 | 规模 | 退出条件 |
|---|---|---|---|
| N0 | ADR：明确"场景主题只换表面、不换几何/布局/碰撞"；列出允许出现色值的位置 | S | ADR 评审通过 |
| N1 | 主题包抽取：classic 走新接口，行为零变化 | M | 截图与现状逐像素对齐；单测全绿 |
| N2 | 霓虹纪 MVP：材质 + 天空 + Grade + 地面网格 + HUD 换肤 | M | 可一键往返；无重建；帧率不回退 |
| N3 | 进化叙事：城印/等级解锁、切换过场、屏风与匾额同步、音效 | M | 与任务系统联动；偏好可持久化 |
| N4 | 星河纪：新资产 + 局部未来化（另立项） | L | 独立资产预算与验收 |

---

## 5. 双线共用的一条护城河

**色值收敛**：当前 523 处硬编码色值是后续任何换肤的漏色源。N1 同时落一个扫描脚本（参照 `check-world-debt.mjs` 的"只减不增"模式）：

- 扫描 `src/world/**/*.ts` 的 `0xRRGGBB`，维护白名单（主题表、材质表、测试夹具）；
- 白名单外新增色值即失败，迫使新代码走主题 token。

这样 2D 加主题、3D 加纪年都不会出现"城墙变了、灯笼没变"的半成品。

---

## 6. 验收清单

**2D**

- 主题下拉出现「深空指挥舱」，中英文名正确；选中后自动切暗色。
- 29 个应用构建通过；`admin` 与 `whale-platform` 截图对比无布局位移。
- 正文/背景对比度 ≥ 4.5:1；`prefers-reduced-motion` 下无动画。

**3D**

- `Y` 键或工具栏可在古韵/霓虹间往返，**无整页刷新、无场景重建**。
- 刷新后偏好保留；`?theme=neon` 不污染偏好。
- 古韵模式与改造前截图一致（N1 的核心验收）。
- 霓虹模式下 20 种材质、天空、雾、HUD、匾额全部生效，无残留暖金/纸色。
- `node scripts/check-world-debt.mjs`、`pnpm --filter whale-world test`、`pnpm --filter whale-world lint`、`pnpm --filter whale-world build` 全绿。

---

## 7. 明确不做

1. 不做"整城一键未来都市"——资产级重建，另立项。
2. 不做全局网格底纹与全局辉光——只在 `.console-surface` 内。
3. 不改 3D 几何、碰撞、布局、任务与后端；场景主题纯粹是表现层。
4. 不为换肤引入新的渲染 pass（Bloom 复用现有链）。

---

## 8. 建议的启动顺序

1. 2D P1（`ABYSS_CYBER` 配色 + 语义色 + 单测）——立刻可见，风险最低。
2. 3D N0/N1（ADR + classic 等价重构 + 色值扫描）——把地基打平，后续才敢换肤。
3. 3D N2（霓虹纪 MVP）与 2D P2（`console` 风格包）并行——两者共用"表面语言"，一起验收最省事。
4. N3 进化叙事接入城印与等级，形成"城池进化"的完整叙事。

---

## 9. 实施进展

### P1 2D 配色（2026-12-11 已落地）

- `whale-common-theme` 新增 `ABYSS_CYBER`（深空指挥舱 / Abyss Console）：亮暗两套 9 色 + 语义色 `success/warning/error`。
- `ThemeConfig.preferredMode`：用户未手动选过明暗时，选中该主题自动切暗色；手动选过则尊重用户（`init` 与 `setTheme` 同口径）。
- `getAntdTheme` 优先采用主题语义色，避免青蓝底上出现 AntD 默认绿黄红。
- 新增 `palettes.test.ts` / `core.test.ts`（10 条）：色值完整性、WCAG AA 对比度、双语名称、偏好模式行为。
- 验证：`pnpm --filter @bluewhale/whale-common-theme test|build|lint` 全绿。
- 效果范围：29 个依赖主题包的应用顶栏下拉自动出现该主题，无需逐应用改动。
- 待办（P2）：`console` 风格包（网格底纹 / 等宽标签 / 描边层级 / 辉光），先接 `whale-ops`、`admin`、`whale-platform`。

### P2 2D `console` 风格包（2026-12-11 已落地）

- 主题包新增 `StylePack = 'ink' | 'console'`；`ThemeProvider` 增加 `stylePack`（只写 `<html data-theme-style>`，不持久化）与 `defaultThemeId`（仅在用户无主题偏好时生效，且**不写** `theme_preference`，避免同源应用互相改色）。
- 新增 `styles/console.css`：追加 `--color-border-strong / --color-text-muted / --color-glow / --font-mono-label / --surface-grid / --panel-blur`；42px 网格只作用于 `.console-surface`，不写 `body`；Card / Table / Tabs / Input / Button / Statistic / Descriptions / Modal 皮肤；`prefers-reduced-motion` 下关闭扫描线与过渡。
- 皮肤只在 `data-theme-style='console'` 且 `data-theme-mode='dark'` 下生效，亮色回落 `ink`，避免出现"白底 + 霓虹"的半成品。
- 首个接入方：`whale-ops`（`stylePack="console"` + `defaultThemeId="ABYSS_CYBER"`，登录页与内容区挂 `.console-surface`），顺手把登录页浅蓝渐变与顶栏 `#fff` 改为主题变量。
- 验证：主题包 `test`（10 条）/`build`/`lint`、`prettier --check`、`whale-ops build` 全绿；浏览器实测 `<html>` 三属性齐全、背景 `#050912`、42px 网格、卡片 `rgba(11,20,36,.84)` + `blur(7px)`，控制台无错误。
- 下一步：`admin` / `whale-platform` 工作台逐个接入（不整应用铺，改为页面级，见下节）；`whale-portal` 视需要。

### P2 续 页面级风格包作用域（2026-12-11 已落地）

- 新增 `StylePackScope`（主题包 `react.tsx`）：挂载期间切换 `<html data-theme-style>`，卸载还原应用基准。内部走「基准 + 覆盖栈」——React 副作用自下而上执行，页面会先于 `ThemeProvider` 生效再被覆盖回 `ink`，栈式出口消掉这个顺序耦合。不新增持久化、不改 antd token。
- `admin`：`main.tsx` 引入 `styles/console.css`；只给「视频运营 · 播放统计」（`pages/video/StatPage`，只读 KPI 看板）包 `StylePackScope` + `.console-surface`，其余表单/列表页与全局 Modal 保持 `ink`。
- `whale-platform`：`main.tsx` 引入同一份 CSS；只给基座首页「工作台」（`pages/Dashboard`，只读概览）加作用域，qiankun 子应用容器与系统管理页不受影响。
- 生效条件不变：`console` 只在暗色生效；两应用都**没有**设 `defaultThemeId`，用户选「深空指挥舱」即可看到，已有配色不被改写（同一份 `theme_preference` 不掺入应用默认值）。
- 验证：主题包 `build|lint|test`（10 条）全绿；`whale-platform`（14 条）与 `whale-admin`（75 条）`lint|test|build` 全绿；两个产物 CSS 均含 `.console-surface` 规则。
- 下一步：`whale-portal` 视需要；3D 的 31 块屏风是真实 DOM 业务页，优先复用这套页面级机制而不是另写 3D 皮肤。

### 3D N0/N1（2026-12-11 已落地）

- N0 决策：[ADR-005 场景主题只换表面](../design/adr/ADR-005-scene-theme-surface-only.md)（古韵 / 霓虹 / 星河；允许色值位置清单；整城未来化另立项）。
- N1 换色入口：
  - `createCityMaterials(quality, textures?, palette = CLASSIC_MATERIALS)`：20 项材质集中成 `MaterialPalette`（色值 + 粗糙度/金属度/自发光/透明度），贴图挂载规则不随主题变化。
  - `computeSky(frame, input, sky = CLASSIC_SKY_PALETTE)`：天空六色 + 日月/半球光 + 雾/暗部染色 + 泛光/暗角/环境光端点集中成 `SkyPalette`，插值逻辑不含色值。
- 默认值逐位等于抽取前取值，古韵行为零变化；新增 2 条单测（自定义调色盘只换色、贴图规则不变；自定义天光在正午/夜间按调色盘落地）。
- 验证：`vitest` 材质/天光/昼夜 28 条全绿、`whale-world lint`、`tsc -b` 通过。
- 已知阻塞（既有，非本次引入）：`node scripts/check-world-debt.mjs` 在本次改动前即为红——`city.ts` 3027 行 > 基线 2454 行；本次未改 `city.ts`，未加剧。N2 接线前需先决策"拆分 city.ts"或"评审后重定基线"。
- 下一步 N2：新增 `scene-theme.ts`（classic + neon 主题包）、`applySceneTheme()`（0.6s 插值 / 天空 uniform / 地面网格 / `data-scene-theme`）、HUD「城池纪年」入口与持久化。

### 3D N2a 主题包数据（2026-12-11 已落地）

- 新增 `src/world/scene-theme.ts`：`SceneThemePack`（材质调色盘 + 天光调色盘 + 高光染色）、`SCENE_THEMES`、`isSceneThemeId` / `getSceneTheme`（脏 ID 一律回退古韵）。
- 古韵包**直接引用** `CLASSIC_MATERIALS` / `CLASSIC_SKY_PALETTE`（`toBe` 断言钉死），不存在第二份取值。
- 霓虹包：20 项材质全部给出（冷灰蓝石墙 `#2b3440`、礼制红转绛紫 `#6e2540`、金构件 metalness 0.8、檐口 `emissive #0e3a4a`、夜水自发光 `#0a2a33`、灯笼 `#22d3ee`）+ 25 项天光端点（日间 `#061428/#0e3a52`、夜间 `#02040a/#071622`、黄昏 `#1b1140/#2aa0b8`、星空 ×0.6、底云 0.15、夜间 bloom 0.55 / vignette 0.55）+ 高光染色 `#2ee6a8`。
- `applyMaterialPalette(materials, palette)`：就地改共享材质对象的颜色/粗糙度/金属度/自发光/透明度，**换回古韵不残留上一纪的金属度与自发光**（静态合批共用材质对象，改色即全城生效，零 draw call 增量）。
- 验证：`scene-theme` 5 条 + 材质/天光/昼夜共 33 条单测全绿；`whale-world lint`、`tsc -b` 通过；未改 `city.ts`，技术债门禁状态与改动前一致。
- N2b（下一步）：`city.ts` 接线（材质表 + 天光包 + HUD「城池纪年」入口）、`bww.scene-theme` / `?theme=`、0.6s 换纪插值、地面网格、匾额与屏风换肤、贴图策略（霓虹不挂砖/石/灰泥）。

### 3D N2b 换纪接线（2026-12-11 已落地）

- 新增 `src/world/scene-theme-apply.ts`（约 470 行，含单测 12 条）：换纪应用层。
  - **材质**：`applyMaterialPaletteMix` 逐帧插值 20 项规格，过渡起点取"此刻材质读数"（连点两下不回跳），结尾落 `applyMaterialPalette` 精确值；金属度/自发光/透明度不留上一纪残值。
  - **贴图**：建城时记一份原图；霓虹纪摘下砖/石/灰泥（`map=null` + `needsUpdate`），退纪原样挂回。
  - **天光**：维护一份可变 `SkyPalette`，`computeSky(frame, input, liveSky)` 直接读它——天空/雾/日月/泛光/暗角一起走，不重建快照、不加 pass。
  - **灯笼**：`SceneThemePack.lantern`（古韵直接引用 `climate` 的 `LANTERN_BASE_COLOR/LANTERN_LIT_COLOR`，零漂移）随换纪插值，`city-daynight` 每帧读它——否则昼夜层会把霓虹灯笼重写成暖橙。
  - **地面网格**：`GridHelper(192, 8)` = 1 个 draw call，24m 格距；只在中高画质建，退纪移除零残留。
  - **HUD**：`<html data-scene-theme>` 立即切（0.6s 只过渡 3D），配色覆盖全在 `index.css` 的 `[data-scene-theme='neon']` 段，布局尺寸不动；古韵无该属性时逐像素不变。
  - **偏好**：`bww.scene-theme` 与 `bww.view-mode` 同模式；`?theme=` 只认已实现 ID（脏值忽略且不写偏好），首次进入默认古韵。
- `city.ts` 接线（+57 行，仍超既有债务线）：材质表保留 `createCityMaterials` 单入口（建城按古韵建），控制器在材质与地面就位时创建（工具栏文案要读它，晚建撞 TDZ），首帧前 `apply(bootTheme, true)`；主循环 `themeSwitch.update(dt)` 紧跟 `updateSky()` 之前。
- 入口：工具栏新增「纪年：古韵/霓虹 · Y」牌子（React 留空、文案由 `city-toolbar.ts` 托管）+ `Y` 键（`input-keys.ts` 新意图 `toggle-theme`）；切换弹 toast（英文文案已进 `CITY_TERMS`）。
- 验证：`whale-world` 全量单测 **154 文件 / 1239 条全绿**（含新增 12 条）、`lint`、`tsc -b`、`build` 全绿。
- 已知未完成/边界：
  - 技术债门禁当时为既有红：`city.ts` 3027 → **3084 行**（基线 2454 早于本次工作即超）。本片把换纪逻辑全部放新模块，`city.ts` 仅留接线；后续已在 N3f 拆分收口（3141 → 2425 行，门禁转绿）。
  - 匾额（`plaqueTexture`/图集）与 31 块屏风换肤按 §4.4 归入 N3（匾额要逐块重绘贴图并重建图集，屏风应先接 2D 风格包）；灯笼光池（`night-lamps.ts`）与门楼檐灯仍是暖色，随 N3 一起收口。
  - 浏览器观感（`?theme=neon` 实机截图）尚未采；N2b 验收以此为准，不做像素级承诺。

### 3D N3a 城印解锁换纪（2026-12-11 已落地）

- 新增 `src/world/scene-theme-unlock.ts`（纯函数 + 4 条单测）：`NEON_UNLOCK_STAMPS = 8`（全城 32 枚的四分之一，走完皇城一圈即可）；`neonUnlock(stamps)` 给「能否换 / 还差几枚」，脏城印数（负数/小数/NaN）一律按 0；`isEraUnlocked` 古韵恒可用；`eraToggleTarget` 返回按 Y 的目标与被门槛挡住的标记。
- 接线：
  - 本地偏好要过门槛——存档里写着 `bww.scene-theme=neon` 但城印不足时起手落古韵（不擦偏好，解锁后自动生效）；`?theme=neon` 是验收通道，覆盖门槛。
  - 工具栏「纪年」牌未解锁时写「纪年：古韵 · 需 N 枚城印」，解锁后恢复「· Y」——否则按 Y 没反应会被当成按键坏了。
  - 按 Y 未解锁：toast「霓虹纪未启 / 再集 N 枚城印解锁」；已解锁：切换 + 写偏好 + 说明。
  - 入殿得印后刷新纪年牌；第 8 枚城印那一枚把普通「得印」换成「霓虹纪已启 · 按 Y 入霓虹纪」，解锁瞬间说清新玩法（不自动切视角，避免打断探索）。
- 验证：`whale-world` 全量单测 **155 文件 / 1244 条全绿**（含新增 4 条）、`lint`、`tsc -b`、`build` 全绿。
- N3 剩余（下一片）：切换过场（现在只有 0.6s 颜色过渡，无遮罩/音效）、匾额与屏风换肤、星河纪（资产级，另立项）。

### 3D N3b 匾额换肤（2026-12-11 已落地）

- 主题包新增 `plaque: { bg, fg }`：古韵直接引用贴图层 `PLAQUE_CLASSIC_COLORS`（`textures.ts` 的绘制默认值同源，零漂移）；霓虹 `#0b1424 / #22d3ee`（深蓝漆地 + 青题字）。
- 两条绘制路径都改成"就地重绘同一张 canvas + `needsUpdate`"，不换材质、不动 UV、不重编译：
  - **殿匾图集**（`plaque-atlas.ts`）：句柄新增 `reskin(bg, fg)`，记住当前两色，`relabel()`（换语言）沿用它们；同色重复调不白重画。
  - **单张匾**（`textures.ts`）：`paintPlaqueTexture` 登记 canvas+texture+题字；新增 `reskinLivePlaques(bg, fg)` 就地重绘全部已画匾，`reskinPendingPlaques(bg, fg)` 把懒建待画闭包换成新两色（走近升级时即是新纪配色）。
- 接线（`city.ts`）：换纪回调里调 `applyPlaqueSkin()`（图集 / 单张 / 待画三处）；图集建于主题控制器之后，用 `plaqueSkinReady` 标记 + 建好后补一次，避免起手 `?theme=neon` 漏掉匾额。
- 验证：`whale-world` 全量 **155 文件 / 1247 条全绿**（新增匾额 3 条）、`lint`、`tsc -b`、`build` 全绿。
- 仍未覆盖：31 块屏风是 `.bws-*` 纸窗 DOM 业务页，换肤要重做纸张/木质层级（不属于"只换表面"的低成本项），归入后续；城门匾已在 N3d 收口。

### 3D N3c 换纪过场与音效（2026-12-11 已落地）

- 新增 `src/world/city-era-fade.ts`（+4 条单测）：`pointer-events: none` 的全屏覆盖层，0.9s 淡入淡出 + 纪年大字（「城池纪年 · 霓虹 / 古韵」，走 `ct` 双语），连续换纪重启动画不叠加。
- 无障碍：系统 `prefers-reduced-motion: reduce` 时整段不播（模块层直接返回 + CSS `display: none` 双保险），不是"播快一点"。
- 音效复用「传送门启动」那一声（`audio.portal()`）：换纪是一次世界切换，不是点了个开关；不引入新音频资源。
- 出屏时机：`themeSwitch.apply()` 之后立刻播——HUD 换肤与过场同时起，3D 颜色在 0.6s 内落定，过场 0.9s 收尾。
- 验证：**156 文件 / 1251 条全绿**（新增 4 条）、`lint`、`tsc -b`、`build` 全绿。

### 3D N3d 城门匾换肤（2026-12-11 已落地）

- `plaque.ts` 把城门金字匾的漆色抽成 `GatePlaqueInk`（描金边框 / 三色渐变 / 深色描边 / 落影 / 自发光）：
  - `GATE_PLAQUE_CLASSIC` 逐位等于原硬编码，古韵零变化；
  - 新增模块级「当前漆色」：懒建闭包不带颜色参数，画的那一刻才读它——先换纪、再走近城门，升级出来就是新纪的匾，不会退回金色；
  - 新增 `setGatePlaqueInk()`：已画的 canvas 就地重绘（先 `clearRect` 再画，材质与 UV 不动），已建材质 `emissive.setHex` 换自发光色，返回重绘张数。
- 主题包 `plaque` 从「两色」扩成 `{ bg, fg, gate }`：古韵的 `gate` 直接引用 `GATE_PLAQUE_CLASSIC`（`toBe` 钉死），霓虹给青漆（边框 `rgba(34,211,238,.62)`、渐变 `#d6f9ff → #67e8f9 → #22b8d4`、描边深蓝、自发光 `#22d3ee`）。
- `city.ts#applyPlaqueSkin` 多一行 `setGatePlaqueInk(plaque.gate)`：五座门楼与殿匾、单张匾在同一次换纪里一起换，不会出现"青殿匾 + 金城门匾"。
- 验证：`whale-world` 全量 **156 文件 / 1253 条全绿**（新增 2 条：漆色引用关系、就地重绘 + 自发光复位）、`lint`、`tsc -b`、`build` 全绿。`city.ts` 因接线 +2 行；技术债门禁的红已在下一节（N3f）收口。

### 技术债 N3f `city.ts` 拆分（2026-12-11 已落地，门禁转绿）

- 问题：`city.ts` 3141 行 > 基线 2454 行，`node scripts/check-world-debt.mjs` 自 2026-11 起长期为红（红线早于视觉主题工作，但与后续几片接线叠加）。决策：**拆分，不重定基线**。
- 拆法（新模块全部 < 2000 行、头部写明"为什么拆"、不 import `city.ts`，依赖一律 `options` 注入）：
  - [city-farm.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-farm.ts)（约 625 行）：农庄几何装配 + 服务端同步（SSE / 15 秒对账 / 旧存档一次性导入）+ 邻居参观 + 农事动作 + 木牌面板 + 逐帧 tick + dispose；在线态、版本号、参观快照、忙标、SSE 中止器收成同一份闭包状态。
  - [city-input.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-input.ts)（约 288 行）：26 个 `KeyHandlers` 动作表 + keydown/keyup/blur/visibilitychange/focus 五个监听器。
  - [city-topbar.ts](../../whale-frontend/platform-apps/whale-world/src/world/city-topbar.ts)（约 284 行）：导览 HUD、传送面板、传送门标签、工具栏与 `toggleTheme`（换纪解锁判定 + 过场 + 音效）。
- `city.ts` **3141 → 2425 行**（−716），`git diff` +118 / −834；门禁 `PASS`（超 2000 行的 3 个文件均未增长，`@ts-nocheck` 与文件级 `eslint-disable` 仍为 0）。
- 行为口径：只做"搬运 + 依赖注入"，不改逻辑/参数/文案；为打通类型仅有 `Set<string>` 显式标注、`charPanel` 改 getter 现取、`viewport()` 注入三处等价调整。监听器注册点从第 12 节前下移到 `hint` 之后，仍在同一次同步构造内、首帧前生效。
- 验证：`whale-world` 156 文件 / 1253 条单测、`lint`（0 warning）、`tsc -b`、`build` 全绿；`node scripts/check-world-debt.mjs` PASS。
- 剩余：实机截图观感验收（登录页需要账号，浏览器实测未采）；31 块屏风已在 N3e 收口。

### 3D N3e 屏风换肤（2026-12-11 已落地）

- `screen.css` 末尾新增 `[data-scene-theme='neon']` 段（约 380 行，全部是颜色/底纹/投影覆盖）：纸窗 → 深蓝玻璃面板（极淡青色格线，方向与纸纹同为 `92deg`，不新增摩尔纹）、木框与铜包角 → 冷蓝金属边光、墨字 → 浅冷白、印泥红 → 绛紫。
- 不动任何尺寸/间距/字号：换纪不换城，屏风布局也不该挪；古韵没有该属性，逐像素不变。
- 覆盖范围：屏风本体（框/背板/穿带/纸面/题头/脚注/滚动条）、通用小部件（KPI / 列表 / 输入框 / 空态）、业务页全部件（KPI、柱状/折线/环图容器、页签、按钮与主按钮、吸顶表头、分页、空态短牍、详情 KV、徽标、横幅、表单标签与校验态）。
- 语义色保持在"绿 / 琥珀 / 红"的语义上，只调到暗底可读的亮度（`#2ee6a8 / #ffc46b / #ff5c78`）——三种都染成青会失去一屏表格的红黄绿扫读性。
- 与计划的差异：计划原写"屏风优先复用 2D 页面级 `StylePackScope`"，实际改走 `data-scene-theme`——屏风是 3D 城内 DOM，与 HUD 同层、同属一次换纪，走同一开关比引入 `console` 风格包更省；指挥舱的网格+辉光语言也不适合纸窗屏风。
- 验证：`whale-world lint` 与 `build` 全绿（CSS 产物 51.73 kB → 58.89 kB，gzip +1.0 kB），单测未受影响（无逻辑改动）。
