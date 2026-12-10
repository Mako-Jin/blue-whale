# 前端 3D 项目评审（2026-12-04）

| 项 | 内容 |
|---|---|
| 评审对象 | `whale-frontend` 下的 3D 相关工程：`whale-world`（主）、`whale-showcase`、`whale-scene` 的 3D 页、`shared-packages/whale-common-three`、`e2e/tools/world-*.mjs` |
| 评审方式 | 代码走查（结构 / 生命周期 / 安全 / 性能 / i18n / 测试）+ 实际执行 lint、单测与语言门禁 |
| 结论 | 工程化底子扎实（生命周期回收、失败降级、i18n 与性能门禁齐全），**主要风险集中在核心场景单文件被类型检查豁免、一处跨用户 XSS、以及远端玩家离场时的显存泄漏** |
| 本轮验证 | `whale-world` lint PASS、单测 73/73 PASS、语言设施门禁 PASS（59 项）；`whale-showcase` lint PASS、单测 3/3 PASS。e2e 未起服务，未复跑，不作「已验证」声明 |

## 一、项目构成

| 工程 | 定位 | 规模 | 备注 |
|---|---|---|---|
| `platform-apps/whale-world` | 3D 王城主应用（qiankun 子应用，`/world`，8124） | 52 个 TS/TSX，约 33,088 行 | `city.ts` 单文件 8,089 行 / 324KB；屏风页 `screenpage.ts` 2,541 行 / 137KB |
| `platform-apps/whale-showcase` | 3D 美术样板间（河谷渡口，不接后端） | 22 个文件，约 6,596 行 | `props.ts` 单文件 122KB；未注册为子应用 |
| `platform-apps/whale-scene` | 场景服务 2D 编辑器 + 3D 页 | 26 个文件，约 3,681 行 | 3D 页复用 `@bluewhale/whale-common-three` |
| `shared-packages/whale-common-three` | 3D 共享内核（`WhaleSceneManager` + loader） | 2 个源文件，约 9.8KB | 无单测；目前仅 whale-scene 使用 |
| `e2e/tools/world-*.mjs` | 3D 验收与取景脚本 | 93 个脚本 | 覆盖冒烟、性能、首屏、i18n、联机、逐殿屏风 |

## 二、问题清单

### P1

#### P1-1 其他玩家昵称经 `innerHTML` 注入（跨用户 XSS）

- **证据**
  - `whale-world/src/world/city.ts:3061`、`:3075`：
    ```ts
    el.innerHTML = `<b>${ct(peer.name)}</b><span>${ct('在线')}</span>`;
    ```
  - `ct()` 只做词表查找，未做 HTML 转义（`city-terms.ts:659-675`，查不到即返回原文）。
  - 昵称来源：`net.ts:362` `name: String(item.name ?? '过客')`，来自 WS 下行帧。
  - 服务端仅 `trim` + 截断 24 字符，不校验字符集（`whale-service-im/.../world/WorldChannelService.java:463-469`）。
  - 反例：同项目的 `npcchat.ts:85-91` 已明确「先转义再套标签」，说明口径存在但不统一。
- **影响**：任意已登录用户把昵称设为 `<svg/onload=alert(1)>`（21 字符，未超 24 限制），同场景其他玩家的页面即执行脚本；属于多租户系统中的存储型 XSS。
- **修复建议**
  1. 客户端统一 `escapeHtml`（或改用 `textContent` 构建 `<b>`），并将 `ctf` 插值变量一并转义；
  2. 服务端 `safeName` 增加白名单（去掉 `< > & " '` 或只允许中英文数字常用符号）；
  3. 补一条 e2e：注入恶意昵称，断言页面以纯文本显示且无脚本执行。

#### P1-2 核心场景 8,089 行被 `@ts-nocheck` + `eslint-disable` 整体豁免

- **证据**：`city.ts:1-2` 为 `/* eslint-disable */`、`// @ts-nocheck`；文件 8,089 行 / 324KB，文件头自带 `TODO(P2)：拆分本文件的城墙/宫殿/天气等子系统并补全类型`。
- **影响**：
  - `tsc -b` 与 `eslint --max-warnings 0` 的绿灯**不覆盖**城内核心渲染逻辑；类型错误、未使用变量、Hook 之外的生命周期错误都不会被拦住。
  - 单文件同时承担地形、城墙、宫殿、天气、输入、HUD、传送门、屏风接线，回归定位成本高。
- **修复建议**（渐进式，不要求一次重写）
  1. 按既有 TODO 抽模块：`terrain` / `citywall` / `halls` / `weather` / `input` / `hud` / `portals`，先抽纯函数（几何、坐标、合批），抽出的模块立即纳入类型检查；
  2. 加一道门禁：统计 `src/world` 下 `@ts-nocheck` 数量与单文件行数上限（例如 2,000 行，只减不增）；
  3. 验收：`src/world` 无 `@ts-nocheck`，`city.ts` 行数降到 2,000 以内，lint/tsc 覆盖全部渲染代码。

### P2

#### P2-1 远端玩家离场未释放角色资源（显存泄漏）

- **证据**：`city.ts:3094-3099` 对离场 peer 只做 `scene.remove` + `el.remove` + `Map.delete`，未调用 `item.rig.dispose()`；`avatar.ts` 每个角色都 `new` 几何体与材质（83 处 `new THREE.*`），并提供了 `disposeTree`。卸载时只回收「当时仍在场」的 peer（`city.ts:8047`）。
- **影响**：长时间运行、玩家频繁进出时，离场角色的几何/材质不会释放，`renderer.info.memory` 持续上涨。
- **修复**：删除前调用 `item.rig.dispose()`；补一条 e2e/探针断言「peer 进出若干轮后显存计数回到基线」。

#### P2-2 体量与测试金字塔失衡

- **证据**：`whale-world` 仅 5 个单测文件 / 73 例（`city-terms`、`collision`、`quest-terms`、`screen-terms`、`uiLang`），`city.ts`、`net.ts`、`screenpage.ts` 等核心文件无单测；补偿手段是 93 个 e2e 脚本。
- **影响**：行为回归主要依赖 Playwright，反馈慢、定位粗；纯函数层（碰撞/布局）已有测试，说明可测性不是不可为，而是大文件阻碍了拆分。
- **建议**：随 P1-2 拆分，为几何/合批/寻路/帧解析补单测；e2e 继续守住「真链路 + 视觉」，不重复覆盖纯函数。

#### P2-3 单包体积与模型首屏加载

- **证据**：`vite.config.ts` 未配置 `rollupOptions.manualChunks`；现有 `dist/assets/index-*.js` 单文件 1,625KB（three + antd + 应用代码同包）；`public/assets/models` 24 个 GLB 共 5.7MB，场景构建阶段按殿批量 `loadModelBatch`，未见按距离/进殿的懒加载分支。
- **影响**：弱网首屏成本高；本机局域网首屏中位 1,677ms（devlog 2026-12-02），广域网会显著放大。
- **建议**：拆分 `three` / `antd` vendor chunk；远处殿宇模型延迟加载；评估 Draco/meshopt（会引入解码器，需与 e2e 软渲染路径一起验证）；改完用 `world-first-screen.mjs` + `world-perf-gate.mjs` 复测。

#### P2-4 三套 3D 栈并行，存在漂移风险

- **证据**：`whale-world` 自建渲染底座（`city.ts:250` 注释「渲染增强底座（自 whale-showcase 移植）」）；`whale-showcase` 保留自己的一套 `scene/`；`whale-scene` 使用 `@bluewhale/whale-common-three`（仅 9.8KB、无测试）。
- **影响**：后处理、环境光、加载器、生命周期修一处漏两处；`whale-showcase` 未注册子应用但仍被 turbo 构建，定位不清（样板间 / 参考实现 / 待退役）。
- **建议**：明确 `whale-showcase` 的定位与保留期限；把可复用部分（渲染器生命周期、postfx、env、GLB 加载）收敛进 `whale-common-three`，或至少规定「whale-world 为唯一事实源，showcase 只读」。

#### P2-5 移动端仅布局适配，无触控移动能力

- **证据**：`world-ui.css:430` 仅一处 `@media (max-width: 760px)`；`city.ts` 无 `touchstart/touchmove/joystick/摇杆` 实现，移动依赖 WASD/Shift。
- **影响**：移动端可打开但不可正常游玩；蓝图 §十 的「移动端」仍待拍板（B6），当前实现与决策未对齐。
- **建议**：若纳入范围，补虚拟摇杆 + 触控转视角 + 手势与屏风滚动冲突处理；若不纳入，在 README/操作说明中显式声明「桌面端」。

### P3

#### P3-1 微前端挂载缺少空节点守卫

- **证据**：`main.tsx:29-31` `container.querySelector('#root') as HTMLElement`，为空时 `createRoot(null)` 直接抛错，表现为白屏无提示。
- **建议**：显式判空并渲染错误占位，或抛出带上下文的消息，便于基座侧定位。

#### P3-2 `whale-showcase` 缺文档与验收口径

- **证据**：工程根目录无 README；仅 `App.test.tsx` 3 例；未出现在 `platform-apps/whale-platform/src/qiankun/apps.ts`。
- **建议**：补一页定位说明（参考实现 / 取景工具 / 不承诺维护），或迁入 `docs` 作为历史资产，避免被误当业务应用维护。

#### P3-3 93 个 world e2e 脚本未纳入 CI 编排

- **证据**：`frontend-ci.yml` 只跑 `pnpm -r lint`、`turbo build`、`turbo test`；`frontend-e2e.yml` 未出现 world 关键字；`world-city-smoke`、`world-perf-gate`、`world-first-screen` 等仍是手工脚本。
- **建议**：至少把 `world-city-smoke` 与 `world-perf-gate` 接入前端 E2E 作业（软渲染降级已有实现），其余取景脚本保持手工。

## 三、值得肯定的设计

1. **生命周期回收完整**：`dispose()` 统一取消 rAF、interval、timeout、MediaStream，`renderer.dispose()` 后移除画布，屏风/数据厅/浑天仪各自 `dispose`（`city.ts:7995-8069`）。
2. **WebGL 上下文丢失兜底**：`preventDefault` 换取恢复机会 + 可见提示 + 埋点（`city.ts:221-248`），并区分软渲染强制 low 档。
3. **接口出口统一**：`worldApi.ts` 收口 token、语言头、6s 超时、401/403 分类、空体与信封拆包，失败口径可直接展示。
4. **联机安全口径正确**：WS 不把 JWT 放 URL，先 `POST /im/ws-ticket` 换 60 秒一次性票据；失败退避并回落到本地模拟，不阻塞用户。
5. **i18n 设施门禁化**：`check_world_language.py` 59 项断言（统一请求出口、`formatValue` 传 locale、507 条数据文案、35 座殿坊题头、切换后就地重绘），本次实跑 PASS。
6. **性能工程化**：画质三档 + autoTune、阴影节流、静态合批/材质合并、首屏探针与集显 fps 门禁，且把「Docker 不可用 → 软渲染降级」写进代码而不是绕过。

## 四、本轮实际执行

| 检查 | 命令 | 结果 |
|---|---|---|
| whale-world lint | `pnpm --filter whale-world lint` | PASS（0 warning；注意 `city.ts` 因文件级 `eslint-disable` 不在覆盖范围） |
| whale-world 单测 | `pnpm --filter whale-world test` | 5 文件 / 73 例全通过 |
| 3D 语言设施门禁 | `python scripts/i18n/check_world_language.py` | PASS（59 项） |
| whale-showcase lint/test | 同名命令 | lint PASS；单测 3/3 通过 |
| 3D e2e | — | 未执行（需先起 8124 dev/preview 与 Playwright 环境） |

## 五、建议的处理顺序

1. 立即修 P1-1（客户端转义 + 服务端白名单 + e2e 恶意昵称用例）。
2. 修 P2-1（离场 peer `dispose`）并加显存回归断言。
3. 启动 P1-2 的渐进拆分：先抽纯函数模块并纳入类型检查，同时加「`@ts-nocheck` 只减不增」门禁。
4. 做 P2-3（vendor 分包 + 模型懒加载/压缩），用既有首屏与性能门禁验收。
5. 澄清 P2-4 / P2-5 / P3-2：`whale-showcase` 定位、三套 3D 栈收敛边界、移动端是否在范围内。
6. 把 `world-city-smoke` 与 `world-perf-gate` 接入 CI（P3-3）。

## 六、整改进度（2026-12-04）

| 项 | 状态 | 落地内容 |
|---|---|---|
| P1-1 昵称 XSS | 已修复 | `ab5533075`：名牌改 `textContent` + 服务端剥离 `<>`/控制字符 + 恶意昵称单测 |
| P2-1 离场显存泄漏 | 已修复 | `ab5533075`：离场调用 `rig.dispose()` |
| P3-1 挂载空节点 | 已修复 | `ab5533075`：`#root` 缺失时抛出带应用名的错误 |
| P1-2 大文件/类型豁免 | 进行中（已拆地形/几何/贴图/气候/气象粒子/传送门/HUD 文案/植被/城墙/门楼/殿宇/自动寻路/交互判定/相机避让/委托视图/交互提示/移动输入/画质调档/相机轨道/资产换模/小鲸宝/屏风接线/对端登记/进出殿过场/静态合批/场景探针/键盘意图） | 门禁：`scripts/check-world-debt.mjs` + `scripts/check-world-undefined-identifiers.mjs` + CI `world-tech-debt` / `world-undefined-identifiers`；已抽出 `terrain.ts`（6 例）、`city-geometry.ts`（4 例）、`climate.ts`（5 例）、`weather-fx.ts`（4 例）、`portals.ts`（3 例）、`hud-text.ts`（5 例）、`vegetation.ts`（4 例）、`city-wall.ts`（5 例）、`city-gate.ts`（3 例）、`palace.ts`（4 例）、`autowalk.ts`（7 例）、`proximity.ts`（5 例）、`camera-rig.ts`（6 例）、`quest-view.ts`（4 例）、`interaction-hint.ts`（5 例）、`movement.ts`（7 例）、`quality-tune.ts`（7 例）、`orbit.ts`（拖拽/变焦/复位构图，4 例）、`city-assets.ts`（GLB 换模/注册表/UV 重铺，10 例）、`whale-pet.ts`（小鲸宝几何/姿态/跟随取位/闲聊节奏，13 例）、`city-screens.ts`（31 块屏风接线 + 坊落位公式，4 例）、`input-keys.ts`（键盘优先级与互斥，23 例）、`peers.ts`（对端登记/形象派生，6 例）、`hall-transition.ts`（门槛位姿/进出殿取景/闸门判定，13 例）、`static-batch.ts`（静态建筑按材质分桶合批，7 例）、`scene-probe.ts`（子树下钻/场景构成统计，7 例），匾额贴图归入 `textures.ts`，`city.ts` 8,089 → 4,310 行 |
| P2-3 分包 | 部分完成 | `manualChunks` 拆出 `vendor-three`（690KB）/`vendor-antd`（294KB）/`vendor-react`（224KB），入口 490KB；GLB 懒加载与压缩待做 |
| P3-3 world 冒烟入 CI | 部分完成 | 新增 `.github/workflows/world-smoke.yml`：构建 + preview + `world-city-smoke`（Chromium 软渲染，27 项断言）；`world-perf-gate` 需真实 GPU，保持集显真机手工执行 |
| P2-2 / P2-4 / P2-5 / P3-2 | 待排期 | 单测补齐、三套 3D 栈收敛、移动端范围、showcase 定位 |

